/* Turning whatever you paste into a real place.

   The whole point is that you never fill in a form: you drop in coordinates,
   or a Google Maps link, or just a name, and this works out which of those it
   was and comes back with a name, an address and a [lat, lon].

   Lookups go to Nominatim (OpenStreetMap's geocoder — free, no key). Their
   usage policy asks for max 1 request/second and no bulk querying, so every
   call goes through a queue and every answer is cached in localStorage
   forever. Places don't move, and this app gets used abroad on bad wifi. */

const NOM = 'https://nominatim.openstreetmap.org';

const r6 = n => +Number(n).toFixed(6);

const readCache = k => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; }
};
const writeCache = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota — not worth failing over */ }
};

/* ── one request at a time, at most one per 1.1s ─────────────────── */
let chain = Promise.resolve();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let lastAt = 0;

function queued(fn) {
  const run = chain.then(async () => {
    const gap = 1100 - (Date.now() - lastAt);
    if (gap > 0) await sleep(gap);
    lastAt = Date.now();
    return fn();
  });
  chain = run.catch(() => {});   // one failure must not wedge the queue
  return run;
}

/* ── reading coordinates out of whatever got pasted ───────────────── */

/* Accepts the two numbers plus a note about where they came from. Returns
   null rather than a bad pin if they can't be real coordinates. */
function asCoord(a, b, via) {
  let lat = Number(a), lon = Number(b);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  /* lat/lon the wrong way round is the single most common paste mistake, and
     it's only ambiguous when both are ≤90 — otherwise we can just fix it */
  let swapped = false;
  if (Math.abs(lat) > 90 && Math.abs(lon) <= 90) { [lat, lon] = [lon, lat]; swapped = true; }
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  if (lat === 0 && lon === 0) return null;

  return { kind: 'coord', coord: [r6(lat), r6(lon)], via, swapped };
}

/* 6°55'37.6"N 79°51'40.3"E  and friends */
function parseDms(s) {
  const one = /(\d{1,3})\s*[°d]\s*(\d{1,2})\s*['′]\s*([\d.]+)\s*["″]?\s*([NSEW])/gi;
  const found = [];
  let m;
  while ((m = one.exec(s))) {
    const val = +m[1] + +m[2] / 60 + +m[3] / 3600;
    const hemi = m[4].toUpperCase();
    found.push({ val: 'SW'.includes(hemi) ? -val : val, axis: 'NS'.includes(hemi) ? 'lat' : 'lon' });
  }
  if (found.length < 2) return null;
  const lat = found.find(f => f.axis === 'lat'), lon = found.find(f => f.axis === 'lon');
  if (!lat || !lon) return null;
  return [r6(lat.val), r6(lon.val)];
}

/* What did they just paste? Returns one of:
     { kind:'coord', coord, via, swapped }
     { kind:'query', q }        — a name to search for
     { kind:'shortlink' }       — a goo.gl link the browser can't expand
     null                       — nothing usable  */
export function parseLocation(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;

  /* a Google place link carries the viewport centre as @lat,lng AND the actual
     pin as !3d…!4d… — the pin is the one you meant, so it wins */
  let m = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (m) { const c = asCoord(m[1], m[2], 'the pin in that Google Maps link'); if (c) return c; }

  m = s.match(/[?&](?:q|query|ll|sll|daddr|destination|center)=(-?\d+(?:\.\d+)?)(?:%2C|,)\s*(-?\d+(?:\.\d+)?)/i);
  if (m) { const c = asCoord(m[1], m[2], 'the coordinates in that link'); if (c) return c; }

  m = s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (m) { const c = asCoord(m[1], m[2], 'the centre of that Google Maps view'); if (c) return c; }

  m = s.match(/#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
  if (m) { const c = asCoord(m[1], m[2], 'that OpenStreetMap link'); if (c) return c; }

  m = s.match(/^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);
  if (m) { const c = asCoord(m[1], m[2], 'that geo: link'); if (c) return c; }

  const dms = parseDms(s);
  if (dms) return { kind: 'coord', coord: dms, via: 'degrees, minutes and seconds' };

  /* a bare pair, but only if that's essentially the whole string — otherwise
     "Hotel 6 on 79 Road" would read as a coordinate */
  m = s.match(/^\(?\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/);
  if (m) { const c = asCoord(m[1], m[2], 'those coordinates'); if (c) return c; }

  /* maps.app.goo.gl hides the coordinates behind a redirect, and the browser
     can't follow it cross-origin to find out where it goes */
  if (/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(s)) return { kind: 'shortlink' };

  if (/^https?:\/\//i.test(s)) return { kind: 'shortlink' };

  return { kind: 'query', q: s };
}

/* ── Nominatim ────────────────────────────────────────────────────── */

/* Nominatim's display_name is a long comma-run ("Seema Malaka, Sir James
   Pieris Mawatha, Colombo, Western Province, 00200, Sri Lanka"). The first
   segment is the name; the next few are the address line this app shows. */
function shape(d) {
  const parts = String(d.display_name || '').split(',').map(x => x.trim()).filter(Boolean);
  const name = (d.name && d.name.trim()) || parts[0] || 'Unnamed place';
  const tag = parts.filter(p => p !== name).slice(0, 3).join(', ');
  return {
    name,
    tag,
    coord: [r6(d.lat), r6(d.lon)],
    kind: d.type || d.category || '',
    full: d.display_name || '',
  };
}

/* [lat, lon] → what's there. Never throws: a dead network just means you
   name the stop yourself. */
export async function reverseGeocode(coord) {
  const [lat, lon] = coord;
  const key = `trippy:geo:rev:${lat.toFixed(5)},${lon.toFixed(5)}`;
  const hit = readCache(key);
  if (hit) return hit;

  try {
    const url = `${NOM}/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${lat}&lon=${lon}`;
    const res = await queued(() => fetch(url, { headers: { Accept: 'application/json' } }));
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || json.error) return null;
    const out = shape(json);
    out.coord = [r6(lat), r6(lon)];    // keep the exact pin they gave us
    writeCache(key, out);
    return out;
  } catch { return null; }
}

/* A name → up to 5 candidates. `near` biases results toward the trip. */
export async function searchPlaces(q, near) {
  const query = String(q || '').trim();
  if (query.length < 3) return [];
  const key = `trippy:geo:q:${query.toLowerCase()}|${near ? near.join(',') : ''}`;
  const hit = readCache(key);
  if (hit) return hit;

  try {
    let url = `${NOM}/search?format=jsonv2&addressdetails=1&limit=5&q=${encodeURIComponent(query)}`;
    if (near) {
      /* a 3° box around the trip, so "station" finds the one in Kandy */
      const [la, lo] = near;
      url += `&viewbox=${lo - 3},${la + 3},${lo + 3},${la - 3}`;
    }
    const res = await queued(() => fetch(url, { headers: { Accept: 'application/json' } }));
    if (!res.ok) return [];
    const json = await res.json();
    const out = Array.isArray(json) ? json.map(shape) : [];
    writeCache(key, out);
    return out;
  } catch { return []; }
}

/* The Maps link every stop carries, built from its coordinates. */
export const mapsUrl = coord =>
  `https://www.google.com/maps/search/?api=1&query=${coord[0]},${coord[1]}`;
