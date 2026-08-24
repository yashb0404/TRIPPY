import { useState, useEffect } from 'react';

/* Real road geometry from OSRM (the public demo server — no key, no signup).
   Straight-line haversine in geo.js stays as the fallback, so the map still
   draws something sensible when this is unreachable.

   Everything fetched is cached in localStorage forever: roads don't move, and
   this app gets used abroad on bad hotel wifi. Once a leg has been routed on
   your home connection it keeps drawing offline. */

const OSRM = 'https://router.project-osrm.org/route/v1';

/* which modes actually follow a road */
const ROUTABLE = { car: 'driving', tuk: 'driving', jeep: 'driving', walk: 'driving' };

const ck = (a, b, mode) =>
  `trippy:route:${mode}:${a[0].toFixed(5)},${a[1].toFixed(5)}>${b[0].toFixed(5)},${b[1].toFixed(5)}`;

const readCache = k => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; }
};
const writeCache = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota — not worth failing over */ }
};

/* One leg → { coords:[[lat,lon]…], km, mins }, or null if it can't be routed. */
export async function routeLeg(a, b, mode = 'car', { signal } = {}) {
  const profile = ROUTABLE[mode];
  if (!profile) return null;

  const key = ck(a, b, mode);
  const hit = readCache(key);
  if (hit) return hit;

  /* OSRM takes lon,lat — the opposite order to Leaflet */
  const url = `${OSRM}/${profile}/${a[1]},${a[0]};${b[1]},${b[0]}` +
              `?overview=full&geometries=geojson`;

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const json = await res.json();
  if (json.code !== 'Ok' || !json.routes?.length) throw new Error(json.code || 'no route');

  const r = json.routes[0];
  const out = {
    coords: r.geometry.coordinates.map(([lon, lat]) => [+lat.toFixed(5), +lon.toFixed(5)]),
    km: r.distance / 1000,
    mins: r.duration / 60,
  };
  writeCache(key, out);
  return out;
}

/* Routes for a whole list of legs, keyed by leg index.
   Returns { routes, status } where status is 'idle' | 'loading' | 'done' | 'offline'. */
export function useRoutes(legs) {
  const [routes, setRoutes] = useState({});
  const [status, setStatus] = useState('idle');

  /* only refetch when the actual endpoints change */
  const sig = legs.map(l => `${l.from.coord}|${l.to.coord}|${l.mode}`).join(';');

  useEffect(() => {
    if (!legs.length) { setRoutes({}); setStatus('idle'); return; }
    const ctrl = new AbortController();
    let live = true;
    setStatus('loading');

    (async () => {
      const found = {};
      let failed = false;
      /* sequential on purpose — the demo server rate-limits parallel bursts */
      for (const l of legs) {
        try {
          const r = await routeLeg(l.from.coord, l.to.coord, l.mode, { signal: ctrl.signal });
          if (r) found[l.i] = r;
        } catch (e) {
          if (e.name === 'AbortError') return;
          failed = true;
        }
      }
      if (!live) return;
      setRoutes(found);
      setStatus(failed && !Object.keys(found).length ? 'offline' : 'done');
    })();

    return () => { live = false; ctrl.abort(); };
  }, [sig]);

  return { routes, status };
}
