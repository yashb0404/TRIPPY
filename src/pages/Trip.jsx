import { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getTrip } from '../data/trips.js';
import { allLegs, applyRoutes, totalKm, totalMins, fmtDur } from '../geo.js';
import { useRoutes } from '../route.js';
import { useTripState, rowCost } from '../store.js';
import { useTripEdits } from '../edits.js';
import MapPane from '../components/MapPane.jsx';
import Price from '../components/Price.jsx';
import Photos from '../components/Photos.jsx';
import EditSheet from '../components/EditSheet.jsx';

const fmt = n => Math.round(n).toLocaleString('en-US');
const TABS = ['Itinerary', 'Legs', 'Stay', 'Tasks', 'Photos'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* the data writes stop names as sentences ("Kandy Lake.") — as a heading the
   full stop just reads like a typo, so it comes off here rather than being
   edited out of every row in trips.js */
/* the fare for getting to a row's stop is stored against its own key, so
   correcting the cab never touches what the place itself cost */
const fareId = r => `${r.id}~fare`;
const ZERO = { exp: 0, per: 'total' };

const heading = s => String(s || '').replace(/\s*\.\s*$/, '');

/* How you get to a stop. No mode is stored per row, but the duration and the
   note always say it in words, so read the mode off those. */
function hopOf(txt) {
  const t = String(txt || '').toLowerCase();
  if (/train|rail/.test(t)) return { icon: '🚂', word: 'by train' };
  if (/walk|on foot/.test(t)) return { icon: '🚶', word: 'on foot' };
  if (/flight|fly to/.test(t)) return { icon: '✈️', word: 'by air' };
  if (/tuk/.test(t)) return { icon: '🛺', word: 'by tuk-tuk' };
  if (/safari|jeep/.test(t)) return { icon: '🚙', word: 'by jeep' };
  return { icon: '🚗', word: 'by road' };
}

/* one cell per calendar day of the trip, whether or not it's planned yet */
function buildCalendar(trip, days) {
  if (!trip.start) return [];
  const [y, m, d] = trip.start.split('-').map(Number);
  const today = iso(new Date());
  return Array.from({ length: trip.span || days.length || 1 }, (_, i) => {
    const dt = new Date(y, m - 1, d + i);
    return {
      i, key: iso(dt), dow: DOW[dt.getDay()], num: dt.getDate(), mon: MON[dt.getMonth()],
      day: days.find(x => x.n === i + 1) || null,
      isToday: iso(dt) === today,
    };
  });
}

/* "10–16 Sep 2026", collapsing the month and year when they repeat */
function spanLabel(trip) {
  if (!trip.start) return '';
  const [y, m, d] = trip.start.split('-').map(Number);
  const a = new Date(y, m - 1, d);
  const b = new Date(y, m - 1, d + (trip.span || 1) - 1);
  const same = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  return same
    ? `${a.getDate()}–${b.getDate()} ${MON[b.getMonth()]} ${b.getFullYear()}`
    : `${a.getDate()} ${MON[a.getMonth()]} – ${b.getDate()} ${MON[b.getMonth()]} ${b.getFullYear()}`;
}

export default function Trip() {
  const { id } = useParams();
  const base = useMemo(() => getTrip(id), [id]);
  const { trip, dirty, stale, revert, revertAll, code, ops } = useTripEdits(base);

  const { stops, regions, legMode, days, stay, tasks } = trip;
  const { s, setActual, toggleDone, toggleTask } = useTripState(trip.id);
  const [tab, setTab] = useState('Itinerary');
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState(null);      // { dayN, edit? }
  const [copied, setCopied] = useState(false);
  const [freshTask, setFreshTask] = useState(null);   // put the cursor in a task the moment it appears

  const cal = useMemo(() => buildCalendar(trip, days), [trip, days]);
  const [open, setOpen] = useState(() => {
    const t = cal.find(c => c.isToday && c.day);
    return t ? t.day.n : days[0]?.n;
  });
  const [openFlag, setOpenFlag] = useState(null);
  const paneRef = useRef(null);

  const pax = trip.pax;
  const rawLegs = useMemo(() => allLegs(stops, legMode), [stops, legMode]);
  const { routes, status: routeStatus } = useRoutes(rawLegs);
  const legs = useMemo(() => applyRoutes(rawLegs, routes), [rawLegs, routes]);
  const stopIdx = useMemo(() => Object.fromEntries(stops.map((x, i) => [x.id, i])), [stops]);

  /* how far along the route you actually are: the furthest stop whose row
     you've ticked. Legs beyond this haven't happened yet, so the map only
     draws up to here instead of the whole trip at once. */
  const progress = useMemo(() => {
    let idx = -1;
    for (const r of days.flatMap(d => d.rows)) {
      if (r.at && s.done[r.id] && stopIdx[r.at] > idx) idx = stopIdx[r.at];
    }
    return idx;
  }, [days, s.done, stopIdx]);

  /* wherever progress has actually gotten to — that's "current", and every
     map jump (first load, opening a day) should land there, not reset to day 1 */
  const currentId = (progress >= 0 && stops[progress]?.id) || stops[0]?.id || null;
  const [activeId, setActiveId] = useState(currentId);

  /* a day can be deleted out from under the selection */
  const openDay = useMemo(() => days.find(d => d.n === open) || days[0] || null, [days, open]);

  /* the route line is scoped to the open day only — day 2's legs shouldn't
     draw while you're still looking at day 1, and vice versa. floor = the
     leg that arrives into this day's first stop; ceil = as far as you've
     ticked today, capped at this day's own last leg. */
  const routeRange = useMemo(() => {
    if (!openDay) return { from: 0, to: -1, start: -1, end: -1, local: -1 };
    const idxs = openDay.rows.map(r => r.at && stopIdx[r.at]).filter(v => v != null);
    if (!idxs.length) return { from: 0, to: -1, start: -1, end: -1, local: -1 };
    const startIdx = Math.min(...idxs), endIdx = Math.max(...idxs);
    const floor = Math.max(startIdx - 1, 0);
    let local = -1;
    for (const r of openDay.rows) {
      if (r.at && s.done[r.id] && stopIdx[r.at] > local) local = stopIdx[r.at];
    }
    const to = Math.min(local === -1 ? floor : local, Math.max(endIdx - 1, floor));
    /* start/end/local stay day-scoped so a stop from another day never reads
       'done' just because you finished something elsewhere in the trip */
    return { from: floor, to, start: startIdx, end: endIdx, local };
  }, [openDay, stopIdx, s.done]);

  /* every priced row on the trip */
  const allRows = useMemo(() => [
    ...days.flatMap(d => d.rows),
    /* getting somewhere costs money too — the fare is its own line, keyed
       off the row it arrives at so it can be corrected independently */
    ...days.flatMap(d => d.rows).filter(r => r.tcost).map(r => ({ id: fareId(r), cost: r.tcost })),
    ...stay.map(x => ({ id: x.id, cost: x.cost })),
  ], [days, stay]);

  const money = useMemo(() => {
    let exp = 0, real = 0, filled = 0;
    for (const r of allRows) {
      /* the row shows the room's price, but Stay is where it's counted —
         adding it here as well is what double-counted the hotels */
      exp += rowCost(r.cost, pax, null);
      real += rowCost(r.cost, pax, s.actual[r.id]);
      if (s.actual[r.id] != null) filled++;
    }
    return { exp, real, diff: real - exp, filled, count: allRows.length };
  }, [allRows, pax, s.actual]);

  /* a sub-item (mosque nested under Pettah, check-in nested under the
     transfer) is a footnote of its parent row, not a separate checklist
     entry — it shouldn't inflate "N of M done" as its own unit */
  const countableRows = days.flatMap(d => d.rows).filter(r => !r.sub);
  const ticked = countableRows.filter(r => s.done[r.id]).length;
  const totalTicks = countableRows.length;
  const pct = totalTicks ? Math.round((ticked / totalTicks) * 100) : 0;

  const tasksLeft = tasks.flatMap(g => g.items).filter(([tid]) => !s.tasks[tid]).length;
  const photoCount = stops.reduce((n, x) => n + (x.photos?.length || 0), 0);
  const counts = {
    Itinerary: days.length, Legs: legs.length, Stay: stay.length,
    Tasks: tasksLeft, Photos: photoCount,
  };

  const dayCost = d => d.rows.reduce((a, r) =>
    a + rowCost(r.cost, pax, s.actual[r.id])
      + (r.tcost ? rowCost(r.tcost, pax, s.actual[fareId(r)]) : 0), 0);
  const cur = n => fmt(n);
  const inr = n => `₹${fmt(n / trip.fx)}`;
  const cx = trip.currency;

  /* how much ground the open day actually covers, taken from the real legs
     rather than adding up the "20–25 min" strings, which are ranges */
  const dayMove = useMemo(() => {
    if (routeRange.end < 0) return null;
    const seg = legs.slice(routeRange.from, routeRange.end);
    if (!seg.length) return null;
    return { km: totalKm(seg), dur: fmtDur(totalMins(seg)) };
  }, [legs, routeRange]);

  /* picking a date should always land you at the top of the page — not a
     computed position relative to that day's card, which broke depending
     on what was expanded/collapsed above it */
  const [scrollFlag, setScrollFlag] = useState(0);
  useLayoutEffect(() => {
    if (!scrollFlag) return;
    paneRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [scrollFlag, open]);

  /* header taps open (or, if already open, snap back to the top of that
     card instead of closing — closing on re-click ate the "scroll me back
     up" gesture). calendar taps always open. */
  const pickDay = (d, force = false) => {
    setOpen(p => (force || p !== d.n) ? d.n : p);
    setScrollFlag(f => f + 1);
    /* jump to wherever you actually are, not the day's start */
    setActiveId(currentId || d.base);
  };

  /* the fare you actually paid is keyed to the row, so when the journey moves
     the logged amount has to move with it or it ends up on the wrong leg */
  const shiftTravel = (dayN, r, delta) => {
    const d = days.find(x => x.n === dayN);
    const i = d.rows.findIndex(x => x.id === r.id), j = i + delta;
    if (j < 0 || j >= d.rows.length) return;
    const a = fareId(r), b = fareId(d.rows[j]);
    const av = s.actual[a], bv = s.actual[b];
    ops.moveTravel(dayN, r.id, delta);
    setActual(a, bv ?? null);
    setActual(b, av ?? null);
  };

  const dayPos = days.findIndex(x => x.n === openDay?.n);
  const stepDay = k => { const d = days[dayPos + k]; if (d) pickDay(d, true); };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code());
      setCopied(true); setTimeout(() => setCopied(false), 2200);
    } catch { /* clipboard blocked — the revert button still works */ }
  };

  /* Which leg each hand-written distance is talking about.

     The model is "dist/dur = the travel into this stop", but the data doesn't
     always follow it — day 1 hangs the airport→hostel drive on the *arrival*
     row, whose own incoming leg doesn't exist. So a row with no incoming leg
     is read as describing the leg out of it instead. Legs spoken for here are
     off-limits to auto-fill, otherwise the next row repeats the same journey. */
  const claims = useMemo(() => {
    const m = new Map();
    for (const d of days) {
      for (const r of d.rows) {
        if (r.sub || !r.at || !(r.dist || r.dur)) continue;
        const i = stopIdx[r.at];
        if (i == null) continue;
        const leg = i - 1 >= 0 ? i - 1 : i;
        if (!m.has(leg)) m.set(leg, r.id);
      }
    }
    return m;
  }, [days, stopIdx]);

  /* Distance and duration for the hop into a stop. A row may state them by
     hand; when it doesn't, the leg the app already worked out from the two
     sets of coordinates is a better number than anything typed in. */
  const hopFor = r => {
    if (!r.at) return null;
    const legIdx = stopIdx[r.at] - 1;
    const auto = legs[legIdx];
    const taken = claims.has(legIdx) && claims.get(legIdx) !== r.id;
    /* under 50 m apart means it's the same place, not a journey */
    const usable = auto && auto.km >= 0.05 && !taken;
    const dist = r.dist || (usable ? `${auto.km < 10 ? auto.km.toFixed(1) : Math.round(auto.km)} km` : null);
    const dur = r.dur || (usable ? auto.dur : null);
    if (!dist && !dur) return null;
    const mode = hopOf(`${r.dur || ''} ${r.note || ''} ${r.s || ''} ${!r.dur && usable ? auto.label : ''}`);
    return { ...mode, dist, dur, auto: !r.dist && !r.dur };
  };

  return (
    <div className="shell">
      <MapPane stops={stops} regions={regions} legMode={legMode} activeId={activeId} onPick={setActiveId}
        routes={routes} status={routeStatus} progress={progress} fx={trip.fx}
        routeFrom={routeRange.from} routeTo={routeRange.to}
        dayStart={routeRange.start} dayEnd={routeRange.end} dayLocal={routeRange.local} />

      <div className="pane-side" ref={paneRef}>
        <header className="thead">
          <div className="thead-top">
            <Link to="/" className="back"><span aria-hidden="true">←</span> all trips</Link>
            <button className={`editbtn${editing ? ' on' : ''}`} onClick={() => setEditing(e => !e)}>
              {editing ? '✓ Done' : '✎ Edit'}
            </button>
          </div>

          <div className="tid">
            <span className="iso">{trip.iso || trip.country.slice(0, 2).toUpperCase()}</span>
            <div className="tid-txt">
              <h1>{trip.country}</h1>
              <p>{spanLabel(trip)} · {pax} travelling · {days.length} of {trip.span || days.length} days planned</p>
            </div>
          </div>

          <div className="stats">
            <div className="stat">
              <em>{money.filled ? 'Spent so far' : 'Planned spend'}</em>
              <b className={money.diff > 0 ? 'over' : money.diff < 0 ? 'under' : ''}>
                <i>{cx}</i>{cur(money.real)}
              </b>
              <span>{inr(money.real)} · {cur(money.real / pax)} each</span>
            </div>

            <div className="stat">
              <em>Against the plan</em>
              {money.diff === 0
                ? <b className="calm">on budget</b>
                : <b className={money.diff > 0 ? 'over' : 'under'}>
                    {money.diff > 0 ? '+' : '−'}{cur(Math.abs(money.diff))}
                  </b>}
              <span>{money.filled} of {money.count} prices confirmed</span>
            </div>

            <div className="stat">
              <em>Checked off</em>
              <b><span className="ratio">{ticked}<i>/{totalTicks}</i></span></b>
              <div className="bar" title={`${pct}% done`}><i style={{ width: `${pct}%` }} /></div>
            </div>
          </div>

          <nav className="tabs">
            {TABS.map(t => (
              <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                {t}
                {counts[t] > 0 && <b>{counts[t]}</b>}
              </button>
            ))}
          </nav>
        </header>

        {/* shown whether or not you're editing: this is exactly the case where
            the screen disagrees with the file and there's no way to tell */}
        {!!stale.length && (
          <div className="editbar stalebar">
            <span>
              <b>trips.js has changed</b> — {stale.join(' and ')} {stale.length > 1 ? 'are' : 'is'} still
              showing edits you saved here, so the file's newer version isn't visible.
            </span>
            <div className="editbar-a">
              {stale.map(c => (
                <button key={c} onClick={() => revert(c)}>use file version of {c}</button>
              ))}
            </div>
          </div>
        )}

        {editing && (
          <div className="editbar">
            <span>
              {dirty.length
                ? <>Editing <b>{dirty.join(', ')}</b> — saved on this device only</>
                : <>Nothing changed yet. Anything you edit is saved here, not in <b>trips.js</b>.</>}
            </span>
            {!!dirty.length && (
              <div className="editbar-a">
                <button onClick={copyCode}>{copied ? '✓ copied' : 'copy for trips.js'}</button>
                <button className="warn" onClick={() => { if (confirm('Throw away every edit on this trip?')) revertAll(); }}>
                  discard
                </button>
              </div>
            )}
          </div>
        )}

        <div className="body">
          {tab === 'Itinerary' && cal.length > 1 && (
            <div className="cal">
              {cal.map((c, i) => {
                const on = c.day && openDay?.n === c.day.n;
                const newMon = i === 0 || c.mon !== cal[i - 1].mon;
                return (
                  <button
                    key={c.key}
                    className={`calday${on ? ' on' : ''}${c.day ? '' : ' blank'}${c.isToday ? ' today' : ''}`}
                    title={c.day ? c.day.title : 'Nothing planned yet'}
                    onClick={() => c.day && pickDay(c.day, true)}
                  >
                    <em>{newMon ? c.mon : c.dow}</em>
                    <b>{c.num}</b>
                    {c.day
                      ? <span>{cur(dayCost(c.day))}</span>
                      : <span className="calnil">—</span>}
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'Itinerary' && !days.length && (
            <div className="empty">
              <b>Nothing planned yet</b>
              <p>Add your first day and start dropping stops into it.</p>
              {editing && <button className="btn-go" onClick={() => setOpen(ops.addDay())}>Add day 1</button>}
            </div>
          )}

          {tab === 'Itinerary' && openDay && (() => {
            const d = openDay;
            const countable = d.rows.filter(r => !r.sub);
            const done = countable.filter(r => s.done[r.id]).length;
            const baseStop = stops.find(x => x.id === d.base);

            return (
              <article key={d.n} className="day">
                <header className="day-h">
                  <div className="day-h-top">
                    <span className="daytag">Day {d.n}</span>
                    {editing
                      ? <input className="inline-in sm" defaultValue={d.date} placeholder="12 Sep 2026"
                          key={`dt${d.n}`} onBlur={e => ops.updateDay(d.n, { date: e.target.value })} />
                      : d.date && <span className="daydate">{d.date}</span>}
                    <div className="daynav">
                      <button onClick={() => stepDay(-1)} disabled={dayPos <= 0} title="Previous day">‹</button>
                      <button onClick={() => stepDay(1)} disabled={dayPos >= days.length - 1} title="Next day">›</button>
                    </div>
                  </div>

                  {editing
                    ? <input className="inline-in big" defaultValue={d.title} placeholder="What happens today"
                        key={`tt${d.n}`} onBlur={e => ops.updateDay(d.n, { title: e.target.value })} />
                    : <h2>{heading(d.title)}</h2>}

                  <div className="day-meta">
                    {baseStop && <span className="pin"><i>◈</i>{baseStop.label} · {baseStop.name}</span>}
                    <span>{countable.length} stop{countable.length === 1 ? '' : 's'}</span>
                    {dayMove && <span>{dayMove.km < 10 ? dayMove.km.toFixed(1) : Math.round(dayMove.km)} km · {dayMove.dur} moving</span>}
                  </div>

                  <div className="day-foot">
                    <div className="day-cost">
                      <b>{cx} {cur(dayCost(d))}</b>
                      <small>{inr(dayCost(d))} for {pax}</small>
                    </div>
                    <div className="day-done">
                      <div className="bar"><i style={{ width: `${countable.length ? (done / countable.length) * 100 : 0}%` }} /></div>
                      <span>{done} of {countable.length} done</span>
                    </div>
                  </div>
                </header>

                {money.filled === 0 && !editing && (
                  <p className="hint">
                    <b>Tick the circle</b> when a thing is done · <b>tap a price</b> to log what you actually paid
                  </p>
                )}

                <div className={`tl${editing ? ' editing' : ''}`}>
                  {!d.rows.length && <p className="tl-empty">No stops in this day yet.</p>}

                  {d.rows.map(r => {
                    if (r.sub) {
                      return (
                        <div key={r.id} className={`sub${s.done[r.id] ? ' done' : ''}`}>
                          <button className="subtick" onClick={() => toggleDone(r.id)} aria-label="Mark done">
                            {s.done[r.id] ? '✓' : ''}
                          </button>
                          <div className="subbody">
                            <span className="subkicker">also here</span>
                            <p>{heading(r.s)}</p>
                          </div>
                          <Price cost={r.cost} pax={pax} fx={trip.fx}
                            actual={s.actual[r.id]} onChange={v => setActual(r.id, v)} />
                        </div>
                      );
                    }

                    const st = r.at ? stops[stopIdx[r.at]] : null;
                    const move = hopFor(r);

                    return (
                      <div key={r.id} className="node">
                        {move && (
                          <div className="hop">
                            <span className="hop-ico">{move.icon}</span>
                            <p>
                              {move.word}
                              {move.dist && <b className={move.auto ? 'auto' : ''}
                                title={move.auto ? 'worked out from the coordinates' : undefined}>{move.dist}</b>}
                              {move.dur && <b className={move.auto ? 'auto' : ''}
                                title={move.auto ? 'worked out from the coordinates' : undefined}>{move.dur}</b>}
                            </p>
                            <Price cost={r.tcost || ZERO} pax={pax} fx={trip.fx} fare
                              actual={s.actual[fareId(r)]} onChange={v => setActual(fareId(r), v)} />

                            {editing && !move.auto && (
                              <div className="rowops">
                                <button onClick={() => shiftTravel(d.n, r, -1)} title="Move this journey up">↑</button>
                                <button onClick={() => shiftTravel(d.n, r, 1)} title="Move this journey down">↓</button>
                              </div>
                            )}
                          </div>
                        )}

                        <div className={`stop${s.done[r.id] ? ' done' : ''}`}>
                          <button className="tick" onClick={() => toggleDone(r.id)} aria-label="Mark done">
                            {s.done[r.id] ? '✓' : ''}
                          </button>

                          <div className="stop-b">
                            <div className="stop-h">
                              {st && <span className="legtag">{st.label}</span>}
                              <h3
                                onClick={() => r.at && setActiveId(r.at)}
                                className={r.at ? 'link' : undefined}
                                title={r.at ? 'Show this on the map' : undefined}
                              >{heading(r.s)}</h3>
                              {r.t && <span className="clock">{r.t}</span>}
                            </div>
                            {r.note && <p className="note">{r.note}</p>}
                          </div>

                          <Price cost={r.cost} pax={pax} fx={trip.fx}
                            actual={s.actual[r.id]} onChange={v => setActual(r.id, v)} />

                          {editing && (
                            <div className="rowops">
                              <button onClick={() => ops.moveRow(d.n, r.id, -1)} title="Move up">↑</button>
                              <button onClick={() => ops.moveRow(d.n, r.id, 1)} title="Move down">↓</button>
                              <button onClick={() => setSheet({ dayN: d.n, edit: { row: r } })} title="Edit">✎</button>
                            </div>
                          )}
                        </div>

                        {r.alt && (
                          <div className="alt">
                            <span>instead</span>
                            <p>{r.alt.s}</p>
                            <b>{r.alt.cost}</b>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {editing && (
                    <button className="addrow" onClick={() => setSheet({ dayN: d.n })}>
                      ＋ Add a stop to this day
                    </button>
                  )}
                </div>

                {!!d.flags?.length && (
                  <section className="flags">
                    <h4>Make sure <b>{d.flags.length}</b></h4>
                    {d.flags.map((f, i) => {
                      const o = typeof f === 'string' ? { id: `f${i}`, t: f } : f;
                      const isOpen = openFlag === o.id;
                      return (
                        <div key={o.id} className={`flag${isOpen ? ' on' : ''}`}>
                          <button onClick={() => setOpenFlag(isOpen ? null : o.id)}>
                            <i className={o.lvl === 'must' ? 'must' : 'note'} />
                            <span>{o.t}</span>
                            {o.s && <em>{isOpen ? '▴' : '▾'}</em>}
                          </button>
                          {isOpen && o.s && <p>{o.s}</p>}
                        </div>
                      );
                    })}
                  </section>
                )}

                {editing && (
                  <div className="dayops">
                    <button onClick={() => setOpen(ops.addDay())}>＋ Add another day</button>
                    <button className="warn" onClick={() => {
                      if (confirm(`Delete day ${d.n} and everything in it?`)) ops.removeDay(d.n);
                    }}>Delete day {d.n}</button>
                  </div>
                )}
              </article>
            );
          })()}

          {tab === 'Legs' && !legs.length &&
            <div className="empty"><b>No legs yet</b><p>Add stops with coordinates and the route builds itself.</p></div>}

          {tab === 'Legs' && !!legs.length && (
            <>
              <div className="leg leg-sum">
                <div className="leg-ico">Σ</div>
                <div className="leg-b">
                  <b>The whole route</b>
                  <p>{stops.length} stops across {regions.length + stops.filter(x => x.kind === 'place').length} places · {
                    routeStatus === 'loading' ? 'finding real roads…'
                      : Object.keys(routes).length ? 'following real roads' : 'straight-line estimate'}</p>
                </div>
                <div className="leg-num">{Math.round(totalKm(legs))}<i>km</i><small>{fmtDur(totalMins(legs))}</small></div>
              </div>

              {legs.map(l => (
                <div key={l.i} className="leg" onClick={() => setActiveId(l.to.id)}>
                  <div className="leg-ico">{l.icon}</div>
                  <div className="leg-b">
                    <b>
                      <span className="legtag">{l.from.label}</span>{l.from.name}
                      <em>→</em>
                      <span className="legtag">{l.to.label}</span>{l.to.name}
                    </b>
                    <p>
                      <span className={`src ${l.source}`}>{
                        l.source === 'pinned' ? 'your number' : l.source === 'road' ? 'by road' : 'estimate'
                      }</span>
                      {l.label}
                      {l.source === 'pinned' && l.roadKm ? ` · ${l.roadKm.toFixed(1)} km by road` : ''}
                      {l.source === 'road' ? ` · ${l.crowKm.toFixed(1)} km direct` : ''}
                      {l.source === 'est' ? ` · ${l.crowKm.toFixed(1)} km direct ×${l.factor} @ ${l.kmh} km/h` : ''}
                    </p>
                  </div>
                  <div className={`leg-num${l.source === 'est' ? '' : ' exact'}`}>
                    {l.km < 10 ? l.km.toFixed(1) : l.km.toFixed(0)}<i>km</i><small>{l.dur}</small>
                  </div>
                </div>
              ))}
            </>
          )}

          {tab === 'Stay' && !stay.length &&
            <div className="empty"><b>No bookings yet</b><p>Rooms you book show up here with what they cost.</p></div>}

          {tab === 'Stay' && stay.map((h, i) => (
            <div key={h.id} className="stay">
              <div className="stay-n">{i + 1}</div>
              <div className="stay-b">
                {editing ? (
                  <div className="stack">
                    <input className="inline-in" defaultValue={h.name} placeholder="Where you're staying"
                      key={`sn${h.id}`} onBlur={e => ops.updateStay(h.id, { name: e.target.value })} />
                    <input className="inline-in sm" defaultValue={h.note} placeholder="Room, check-in, anything worth remembering"
                      key={`so${h.id}`} onBlur={e => ops.updateStay(h.id, { note: e.target.value })} />
                    <input className="inline-in sm" defaultValue={h.url} placeholder="Booking link"
                      key={`su${h.id}`} onBlur={e => ops.updateStay(h.id, { url: e.target.value })} />
                  </div>
                ) : (
                  <>
                    <b>{h.name}</b>
                    <p>{h.note || `${h.nights} night${h.nights > 1 ? 's' : ''}`}</p>
                    {h.url && <a href={h.url} target="_blank" rel="noopener noreferrer">Open the booking ↗</a>}
                  </>
                )}
              </div>
              <div className="stay-r">
                {editing ? (
                  <div className="stay-edit">
                    <input className="inline-in xs" type="number" min="0" defaultValue={h.nights}
                      key={`sg${h.id}`} onBlur={e => ops.updateStay(h.id, { nights: Number(e.target.value) || 0 })} />
                    <span className="nights">nights</span>
                    <button className="rowops-x" onClick={() => {
                      if (confirm(`Remove ${h.name}?`)) ops.removeStay(h.id);
                    }}>✕</button>
                  </div>
                ) : (
                  <span className="nights">{h.nights} night{h.nights > 1 ? 's' : ''}</span>
                )}
                <Price cost={h.cost} pax={pax} fx={trip.fx}
                  actual={s.actual[h.id]} onChange={v => setActual(h.id, v)} />
              </div>
            </div>
          ))}

          {tab === 'Stay' && editing && (
            <button className="addrow standalone" onClick={() => ops.addStay()}>＋ Add a booking</button>
          )}

          {tab === 'Tasks' && !tasks.length && !editing &&
            <div className="empty"><b>No tasks yet</b><p>Things to sort before you fly will collect here.</p></div>}

          {tab === 'Tasks' && tasks.map(g => {
            const left = g.items.filter(([tid]) => !s.tasks[tid]).length;
            return (
              <section key={g.cat} className="tgroup">
                <h3>
                  {editing
                    ? <input className="inline-in sm" defaultValue={g.cat} key={`tc${g.cat}`}
                        onBlur={e => e.target.value !== g.cat && ops.renameCat(g.cat, e.target.value)} />
                    : g.cat}
                  <b className={left ? '' : 'clear'}>{left ? `${left} left` : 'all done'}</b>
                </h3>
                {g.items.map(([tid, label]) => (
                  <div key={tid} className={`titem${s.tasks[tid] ? ' done' : ''}`}>
                    <span className="tick" onClick={() => toggleTask(tid)}>{s.tasks[tid] ? '✓' : ''}</span>
                    {editing
                      ? <input className="inline-in" defaultValue={label} key={`tl${tid}`}
                          autoFocus={tid === freshTask} placeholder="What needs doing"
                          onBlur={e => ops.updateTask(tid, e.target.value)} />
                      : <span className="tlabel" onClick={() => toggleTask(tid)}>{label || 'Untitled'}</span>}
                    {editing && <button className="rowops-x" onClick={() => ops.removeTask(tid)}>✕</button>}
                  </div>
                ))}
                {editing && (
                  <button className="addrow inline" onClick={() => setFreshTask(ops.addTask(g.cat, ''))}>＋ Add to this list</button>
                )}
              </section>
            );
          })}

          {tab === 'Tasks' && editing && (
            <button className="addrow standalone" onClick={() => {
              const cat = prompt('Name this list', 'Before we fly');
              if (cat) setFreshTask(ops.addTask(cat, ''));
            }}>＋ Add a new list</button>
          )}

          {tab === 'Photos' && <Photos stops={stops} />}
        </div>
      </div>

      <EditSheet
        open={!!sheet}
        onClose={() => setSheet(null)}
        trip={trip}
        ops={ops}
        dayN={sheet?.dayN}
        edit={sheet?.edit}
      />
    </div>
  );
}
