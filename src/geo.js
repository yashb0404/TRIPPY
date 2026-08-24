/* Distance + travel time between real coordinates.
   Straight-line (haversine) × a road-winding factor, then ÷ an average speed.
   Sri Lankan roads are slow and bendy — the factors below are tuned for that. */

const MODES = {
  car:   { label:'Car',        factor:1.35, kmh:38, icon:'🚗' },
  tuk:   { label:'Tuk-tuk',    factor:1.30, kmh:28, icon:'🛺' },
  train: { label:'Train',      factor:1.25, kmh:22, icon:'🚂' },
  jeep:  { label:'Safari jeep',factor:1.40, kmh:25, icon:'🚙' },
  boat:  { label:'Boat',       factor:1.05, kmh:20, icon:'⛵' },
  walk:  { label:'Walk',       factor:1.25, kmh:4.5, icon:'🚶' },
  flight:{ label:'Flight',     factor:1.00, kmh:700, icon:'✈️' },
};

export function haversine([lat1, lon1], [lat2, lon2]) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const fmtDur = m =>
  m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m`;

/* spec is either a mode string ('car') or an object:
   { mode:'car', km:37, mins:55 }  — km/mins override the estimate when you
   have a real number (a quoted fare, a timetable, a measured drive). */
export function leg(a, b, spec = 'car') {
  const o = typeof spec === 'string' ? { mode: spec } : (spec || {});
  const mode = o.mode || 'car';
  const m = MODES[mode] || MODES.car;
  const crow = haversine(a.coord, b.coord);

  const km = o.km != null ? o.km : crow * m.factor;
  const mins = o.mins != null ? o.mins : (km / m.kmh) * 60;

  return {
    mode, ...m,
    crowKm: crow,
    km,
    mins,
    dur: fmtDur(mins),
    exact: o.km != null || o.mins != null,
  };
}

export function allLegs(stops, legMode = {}) {
  return stops.slice(0, -1).map((s, i) => ({
    from: s, to: stops[i + 1], i, ...leg(s, stops[i + 1], legMode[i] || 'car'),
  }));
}

export const totalKm = legs => legs.reduce((s, l) => s + l.km, 0);
export const totalMins = legs => legs.reduce((s, l) => s + l.mins, 0);

/* Overlay real road results onto estimated legs.
   Precedence: a number you pinned by hand > the road router > the estimate.
   `source` says which one won, so the UI can be honest about it. */
export function applyRoutes(legs, routes = {}) {
  return legs.map(l => {
    const r = routes[l.i];
    if (!r) return { ...l, source: l.exact ? 'pinned' : 'est' };
    if (l.exact) return { ...l, roadKm: r.km, source: 'pinned' };

    /* OSRM's duration assumes a car, so a walk leg keeps walking speed
       and only borrows the road distance. */
    const mins = l.mode === 'walk' ? (r.km / l.kmh) * 60 : r.mins;
    return { ...l, km: r.km, mins, dur: fmtDur(mins), roadKm: r.km, source: 'road' };
  });
}
