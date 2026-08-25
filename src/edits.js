import { useState, useEffect, useMemo, useCallback } from 'react';
import { waypoints, regions as regionsOf } from './data/trips.js';

/* Edits made in the app, layered over whatever trips.js says.

   A collection (places / days / stay / tasks) is only overlaid once you touch
   it: before that the file is used verbatim, so editing trips.js by hand keeps
   working. The first edit snapshots that collection into localStorage and from
   then on the snapshot wins — which is why every one of them has its own
   "back to the file" button, and why there's an export that turns the
   snapshot back into code you can paste into trips.js. */

const key = tripId => `trippy:edit:${tripId}`;

const read = k => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* quota */ } };

/* A cheap fingerprint of a collection as the file had it when we snapshotted.
   If trips.js later changes underneath an overlay, the app is quietly showing
   stale data — this is what lets it notice and say so. */
const stamp = v => {
  const j = JSON.stringify(v ?? null);
  let h = 5381;
  for (let i = 0; i < j.length; i++) h = ((h << 5) + h + j.charCodeAt(i)) | 0;
  return `${j.length}:${h}`;
};

let seq = 0;
const uid = p => `${p}${Date.now().toString(36).slice(-4)}${(seq++).toString(36)}`;

export const COLLECTIONS = ['places', 'days', 'stay', 'tasks'];

/* ── merge ───────────────────────────────────────────────────────── */
export function applyEdits(base, ov) {
  if (!base) return base;
  const places = ov.places || base.places;
  return {
    ...base,
    places,
    stops: waypoints(places),
    regions: regionsOf(places),
    days: ov.days || base.days,
    stay: ov.stay || base.stay,
    tasks: ov.tasks || base.tasks,
  };
}

/* ── export back to source ───────────────────────────────────────── */

const isName = k => /^[A-Za-z_$][\w$]*$/.test(k);
const str = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

/* Compact but readable JS — arrays of primitives stay on one line, objects
   break. Close enough to the hand-written style already in trips.js. */
function lit(v, ind = 0) {
  const pad = '  '.repeat(ind), pad1 = '  '.repeat(ind + 1);
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v === 'string') return str(v);
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    const flat = v.every(x => typeof x !== 'object' || x === null);
    if (flat) return `[${v.map(x => lit(x, 0)).join(', ')}]`;
    const inner = v.every(x => Array.isArray(x) && x.every(y => typeof y !== 'object'));
    if (inner) return `[\n${v.map(x => pad1 + lit(x, 0)).join(',\n')},\n${pad}]`;
    return `[\n${v.map(x => pad1 + lit(x, ind + 1)).join(',\n')},\n${pad}]`;
  }
  const ks = Object.keys(v).filter(k => v[k] !== undefined);
  if (!ks.length) return '{}';
  const short = ks.length <= 3 && ks.every(k => typeof v[k] !== 'object' || v[k] === null);
  if (short) return `{ ${ks.map(k => `${isName(k) ? k : str(k)}: ${lit(v[k], 0)}`).join(', ')} }`;
  return `{\n${ks.map(k => `${pad1}${isName(k) ? k : str(k)}: ${lit(v[k], ind + 1)}`).join(',\n')},\n${pad}}`;
}

export function exportCode(trip, ov) {
  const touched = COLLECTIONS.filter(c => ov[c]);
  if (!touched.length) return '// nothing edited yet — trips.js is already up to date\n';
  return (
    `/* Trippy — edits made in the app on ${new Date().toISOString().slice(0, 10)}.\n` +
    `   Paste each block over the matching one in src/data/trips.js. */\n\n` +
    touched.map(c => `${c}: ${lit(ov[c] ?? trip[c], 1)},`).join('\n\n') + '\n'
  );
}

/* ── the hook ────────────────────────────────────────────────────── */
export function useTripEdits(base) {
  const tripId = base?.id;
  const [ov, setOv] = useState(() => read(key(tripId)));

  useEffect(() => { setOv(read(key(tripId))); }, [tripId]);
  useEffect(() => { if (tripId) write(key(tripId), ov); }, [ov, tripId]);

  const trip = useMemo(() => applyEdits(base, ov), [base, ov]);

  /* every op runs against the live collection — the overlay if there is one,
     otherwise the file's, which is what makes the first edit a snapshot */
  const edit = useCallback((coll, fn) => {
    setOv(o => {
      const cur = o[coll] ?? base[coll] ?? [];
      const next = fn(structuredClone(cur));
      if (next === undefined) return o;
      /* remember what the file said at the moment we forked from it */
      const from = { ...o.__from, [coll]: o.__from?.[coll] ?? stamp(base[coll]) };
      return { ...o, [coll]: next, __from: from };
    });
  }, [base]);

  const revert = useCallback(coll => setOv(o => { const n = { ...o }; delete n[coll]; return n; }), []);
  const revertAll = useCallback(() => setOv({}), []);

  /* ── stops ──────────────────────────────────────────────────── */

  /* A stop is either a place with no spots, or a spot inside one. Callers
     shouldn't have to care which, so every op looks in both. */
  const findStop = useCallback(id => {
    for (const p of trip.places) {
      if (p.id === id && !p.spots?.length) return { place: p, spot: null };
      const sp = p.spots?.find(x => x.id === id);
      if (sp) return { place: p, spot: sp };
    }
    return null;
  }, [trip.places]);

  const addStop = useCallback((fields, { placeId, afterStopId } = {}) => {
    const id = uid('st');
    const stop = { id, name: 'New stop', coord: [0, 0], nights: 0, tag: '', photos: [], links: [], ...fields };
    edit('places', ps => {
      const host = placeId && ps.find(p => p.id === placeId && p.spots);
      if (host) {
        const at = afterStopId ? host.spots.findIndex(s => s.id === afterStopId) : -1;
        host.spots.splice(at >= 0 ? at + 1 : host.spots.length, 0, stop);
      } else {
        const n = ps.reduce((m, p) => Math.max(m, p.n ?? 0), 0) + 1;
        ps.push({ ...stop, n });
      }
      return ps;
    });
    return id;
  }, [edit]);

  const updateStop = useCallback((id, patch) => edit('places', ps => {
    for (const p of ps) {
      if (p.id === id && !p.spots?.length) { Object.assign(p, patch); return ps; }
      const sp = p.spots?.find(x => x.id === id);
      if (sp) { Object.assign(sp, patch); return ps; }
    }
    return ps;
  }), [edit]);

  const removeStop = useCallback(id => {
    edit('places', ps => {
      const i = ps.findIndex(p => p.id === id && !p.spots?.length);
      if (i >= 0) { ps.splice(i, 1); return ps; }
      for (const p of ps) {
        const j = p.spots?.findIndex(x => x.id === id) ?? -1;
        if (j >= 0) { p.spots.splice(j, 1); return ps; }
      }
      return ps;
    });
    /* rows pointing at a stop that no longer exists would put a dead
       reference on the map, so they lose the link rather than the row */
    edit('days', ds => { for (const d of ds) for (const r of d.rows) if (r.at === id) delete r.at; return ds; });
  }, [edit]);

  const moveStop = useCallback((id, delta) => edit('places', ps => {
    const swap = (arr, i) => {
      const j = i + delta;
      if (j < 0 || j >= arr.length) return false;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return true;
    };
    const i = ps.findIndex(p => p.id === id && !p.spots?.length);
    if (i >= 0) { swap(ps, i); return ps; }
    for (const p of ps) {
      const j = p.spots?.findIndex(x => x.id === id) ?? -1;
      if (j >= 0) { swap(p.spots, j); return ps; }
    }
    return ps;
  }), [edit]);

  /* ── itinerary rows ─────────────────────────────────────────── */
  const addRow = useCallback((dayN, row = {}) => {
    const id = uid('r');
    edit('days', ds => {
      const d = ds.find(x => x.n === dayN);
      if (d) d.rows.push({ id, s: 'New thing', cost: { exp: 0, per: 'total' }, ...row });
      return ds;
    });
    return id;
  }, [edit]);

  const updateRow = useCallback((dayN, rowId, patch) => edit('days', ds => {
    const r = ds.find(x => x.n === dayN)?.rows.find(x => x.id === rowId);
    if (r) { Object.assign(r, patch); for (const k of Object.keys(patch)) if (patch[k] === undefined) delete r[k]; }
    return ds;
  }), [edit]);

  const removeRow = useCallback((dayN, rowId) => edit('days', ds => {
    const d = ds.find(x => x.n === dayN);
    if (d) d.rows = d.rows.filter(r => r.id !== rowId);
    return ds;
  }), [edit]);

  /* Shift a hand-entered journey onto the neighbouring stop. It's a swap, not
     an overwrite, so moving travel into a slot that already has some trades
     the two rather than destroying one of them. Auto-derived hops aren't
     movable — they're computed from coordinates and follow their stop. */
  const moveTravel = useCallback((dayN, rowId, delta) => edit('days', ds => {
    const d = ds.find(x => x.n === dayN);
    if (!d) return ds;
    const i = d.rows.findIndex(r => r.id === rowId), j = i + delta;
    if (i < 0 || j < 0 || j >= d.rows.length) return ds;
    const take = r => {
      const t = { dist: r.dist, dur: r.dur, tcost: r.tcost };
      delete r.dist; delete r.dur; delete r.tcost;
      return t;
    };
    const put = (r, t) => {
      if (t.dist !== undefined) r.dist = t.dist;
      if (t.dur !== undefined) r.dur = t.dur;
      if (t.tcost !== undefined) r.tcost = t.tcost;
    };
    const a = take(d.rows[i]), b = take(d.rows[j]);
    put(d.rows[i], b); put(d.rows[j], a);
    return ds;
  }), [edit]);

  const moveRow = useCallback((dayN, rowId, delta) => edit('days', ds => {
    const d = ds.find(x => x.n === dayN);
    if (!d) return ds;
    const i = d.rows.findIndex(r => r.id === rowId), j = i + delta;
    if (i < 0 || j < 0 || j >= d.rows.length) return ds;
    [d.rows[i], d.rows[j]] = [d.rows[j], d.rows[i]];
    return ds;
  }), [edit]);

  /* ── days ───────────────────────────────────────────────────── */
  const addDay = useCallback(() => {
    let n = 0;
    edit('days', ds => {
      n = ds.reduce((m, d) => Math.max(m, d.n), 0) + 1;
      ds.push({ n, base: trip.stops[trip.stops.length - 1]?.id || '', date: '', title: `Day ${n}`, rows: [], flags: [] });
      return ds;
    });
    return n;
  }, [edit, trip.stops]);

  const updateDay = useCallback((n, patch) => edit('days', ds => {
    const d = ds.find(x => x.n === n); if (d) Object.assign(d, patch); return ds;
  }), [edit]);

  const removeDay = useCallback(n => edit('days', ds => ds.filter(d => d.n !== n)), [edit]);

  /* ── stay ───────────────────────────────────────────────────── */
  const addStay = useCallback((s = {}) => {
    const id = uid('h');
    edit('stay', xs => { xs.push({ id, name: 'New booking', nights: 1, note: '', url: '', cost: { exp: 0, per: 'total' }, ...s }); return xs; });
    return id;
  }, [edit]);
  const updateStay = useCallback((id, patch) => edit('stay', xs => {
    const h = xs.find(x => x.id === id); if (h) Object.assign(h, patch); return xs;
  }), [edit]);
  const removeStay = useCallback(id => edit('stay', xs => xs.filter(x => x.id !== id)), [edit]);

  /* ── tasks ──────────────────────────────────────────────────── */
  /* returns the new id so the caller can put the cursor straight into it —
     an empty row you have to go and click is exactly the friction to avoid */
  const addTask = useCallback((cat, label) => {
    const id = uid('t');
    edit('tasks', gs => {
      const g = gs.find(x => x.cat === cat) || (gs.push({ cat, items: [] }), gs[gs.length - 1]);
    g.items.push([id, label ?? '']);
      return gs;
    });
    return id;
  }, [edit]);
  const updateTask = useCallback((tid, label) => edit('tasks', gs => {
    for (const g of gs) { const it = g.items.find(i => i[0] === tid); if (it) { it[1] = label; return gs; } }
    return gs;
  }), [edit]);
  const removeTask = useCallback(tid => edit('tasks', gs =>
    gs.map(g => ({ ...g, items: g.items.filter(i => i[0] !== tid) })).filter(g => g.items.length)), [edit]);
  const renameCat = useCallback((cat, next) => edit('tasks', gs => {
    const g = gs.find(x => x.cat === cat); if (g) g.cat = next; return gs;
  }), [edit]);

  const dirty = COLLECTIONS.filter(c => ov[c]);
  /* overlaid, and trips.js has moved on since — what you see is your snapshot */
  const stale = COLLECTIONS.filter(c => ov[c] && ov.__from?.[c] && ov.__from[c] !== stamp(base[c]));

  return {
    trip,
    dirty, stale,
    revert, revertAll,
    code: () => exportCode(trip, ov),
    ops: {
      findStop, addStop, updateStop, removeStop, moveStop,
      addRow, updateRow, removeRow, moveRow, moveTravel,
      addDay, updateDay, removeDay,
      addStay, updateStay, removeStay,
      addTask, updateTask, removeTask, renameCat,
    },
  };
}
