import { useState, useEffect, useCallback } from 'react';

/* One localStorage blob per trip: actual prices, ticks, pax, notes. */
const key = tripId => `trippy:${tripId}`;

const EMPTY = { actual: {}, done: {}, tasks: {}, pax: 2, notes: {} };

export function useTripState(tripId) {
  const [s, setS] = useState(() => {
    try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(key(tripId)) || '{}') }; }
    catch { return { ...EMPTY }; }
  });

  useEffect(() => { localStorage.setItem(key(tripId), JSON.stringify(s)); }, [s, tripId]);

  const setActual = useCallback((id, v) => setS(p => {
    const actual = { ...p.actual };
    if (v === null || v === '' || Number.isNaN(v)) delete actual[id]; else actual[id] = Number(v);
    return { ...p, actual };
  }), []);

  const toggleDone = useCallback(id => setS(p => ({ ...p, done: { ...p.done, [id]: !p.done[id] } })), []);
  const toggleTask = useCallback(id => setS(p => ({ ...p, tasks: { ...p.tasks, [id]: !p.tasks[id] } })), []);
  const setPax = useCallback(n => setS(p => ({ ...p, pax: n })), []);
  const reset = useCallback(() => setS({ ...EMPTY }), []);

  return { s, setActual, toggleDone, toggleTask, setPax, reset };
}

/* cost of one row given pax; prefers actual over expected */
export const rowCost = (cost, pax, actual) => {
  const v = actual != null ? actual : cost.exp;
  return cost.per === 'pp' ? v * pax : v;
};
