import { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getTrip } from '../data/trips.js';
import { allLegs, applyRoutes, totalKm, totalMins, fmtDur } from '../geo.js';
import { useRoutes } from '../route.js';
import { useTripState, rowCost } from '../store.js';
import MapPane from '../components/MapPane.jsx';
import Price from '../components/Price.jsx';
import Photos from '../components/Photos.jsx';

const fmt = n => Math.round(n).toLocaleString('en-US');
const TABS = ['Itinerary', 'Legs', 'Stay', 'Tasks', 'Photos'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* the data writes stop names as sentences ("Kandy Lake.") — as a heading the
   full stop just reads like a typo, so it comes off here rather than being
   edited out of every row in trips.js */
const heading = s => String(s || '').replace(/\s*\.\s*$/, '');

/* How you get to a stop. No mode is stored per row, but the duration and the
   note always say it in words, so read the mode off those. */
function hopOf(r) {
  const t = `${r.dur || ''} ${r.note || ''} ${r.s || ''}`.toLowerCase();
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
  const trip = useMemo(() => getTrip(id), [id]);
  const { stops, regions, legMode, days, stay, tasks } = trip;
  const { s, setActual, toggleDone, toggleTask } = useTripState(trip.id);
  const [tab, setTab] = useState('Itinerary');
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

  /* the route line is scoped to the open day only — day 2's legs shouldn't
     draw while you're still looking at day 1, and vice versa. floor = the
     leg that arrives into this day's first stop; ceil = as far as you've
     ticked today, capped at this day's own last leg. */
  const currentDay = useMemo(() => days.find(d => d.n === open) || null, [days, open]);
  const routeRange = useMemo(() => {
    if (!currentDay) return { from: 0, to: -1, start: -1, end: -1, local: -1 };
    const idxs = currentDay.rows.map(r => r.at && stopIdx[r.at]).filter(v => v != null);
    if (!idxs.length) return { from: 0, to: -1, start: -1, end: -1, local: -1 };
    const startIdx = Math.min(...idxs), endIdx = Math.max(...idxs);
    const floor = Math.max(startIdx - 1, 0);
    let local = -1;
    for (const r of currentDay.rows) {
      if (r.at && s.done[r.id] && stopIdx[r.at] > local) local = stopIdx[r.at];
    }
    const to = Math.min(local === -1 ? floor : local, Math.max(endIdx - 1, floor));
    /* start/end/local stay day-scoped so a stop from another day never reads
       'done' just because you finished something elsewhere in the trip */
    return { from: floor, to, start: startIdx, end: endIdx, local };
  }, [currentDay, stopIdx, s.done]);

  /* every priced row on the trip */
  const allRows = useMemo(() => [
    ...days.flatMap(d => d.rows),
    /* a row's travel cost is its own priced line — it rides on the hop strip
       above the stop, but it counts toward the day and the trip like any other */
    ...days.flatMap(d => d.rows).filter(r => r.travel).map(r => ({ id: `${r.id}:tr`, cost: r.travel })),
    ...stay.map(x => ({ id: x.id, cost: x.cost })),
  ], [days, stay]);

  const money = useMemo(() => {
    let exp = 0, real = 0, filled = 0;
    for (const r of allRows) {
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

  const dayCost = d => d.rows.reduce((a, r) => a + rowCost(r.cost, pax, s.actual[r.id])
    + (r.travel ? rowCost(r.travel, pax, s.actual[`${r.id}:tr`]) : 0), 0);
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

  const dayPos = days.findIndex(x => x.n === open);
  const stepDay = k => { const d = days[dayPos + k]; if (d) pickDay(d, true); };

  return (
    <div className="shell">
      <MapPane stops={stops} regions={regions} legMode={legMode} activeId={activeId} onPick={setActiveId}
        routes={routes} status={routeStatus} progress={progress} fx={trip.fx}
        routeFrom={routeRange.from} routeTo={routeRange.to}
        dayStart={routeRange.start} dayEnd={routeRange.end} dayLocal={routeRange.local} />

      <div className="pane-side" ref={paneRef}>
        <header className="thead">
          <Link to="/" className="back"><span aria-hidden="true">←</span> all trips</Link>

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

        <div className="body">
          {tab === 'Itinerary' && cal.length > 1 && (
            <div className="cal">
              {cal.map((c, i) => {
                const on = c.day && open === c.day.n;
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

          {tab === 'Itinerary' && !days.length &&
            <div className="empty"><b>Nothing planned yet</b><p>Send me day 1 and it lands right here.</p></div>}

          {tab === 'Itinerary' && (() => {
            /* only the selected day ever renders here — other days live in
               the calendar strip only, never stacked underneath as clutter */
            const d = days.find(x => x.n === open);
            if (!d) return null;
            const countable = d.rows.filter(r => !r.sub);
            const done = countable.filter(r => s.done[r.id]).length;
            const base = stops.find(x => x.id === d.base);

            return (
              <article key={d.n} className="day">
                <header className="day-h">
                  <div className="day-h-top">
                    <span className="daytag">Day {d.n}</span>
                    {d.date && <span className="daydate">{d.date}</span>}
                    <div className="daynav">
                      <button onClick={() => stepDay(-1)} disabled={dayPos <= 0} title="Previous day">‹</button>
                      <button onClick={() => stepDay(1)} disabled={dayPos >= days.length - 1} title="Next day">›</button>
                    </div>
                  </div>

                  <h2>{heading(d.title)}</h2>

                  <div className="day-meta">
                    {base && <span className="pin"><i>◈</i>{base.label} · {base.name}</span>}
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

                {money.filled === 0 && (
                  <p className="hint">
                    <b>Tick the circle</b> when a thing is done · <b>tap a price</b> to log what you actually paid
                  </p>
                )}

                <div className="tl">
                  {d.rows.map((r, i) => {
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
                    const move = (r.dist || r.dur) ? hopOf(r) : null;
                    const first = !d.rows.slice(0, i).some(x => !x.sub);

                    return (
                      <div key={r.id} className="node">
                        {move && (
                          <div className="hop">
                            <span className="hop-ico">{move.icon}</span>
                            <p>
                              {first ? 'Get there ' : 'Then '}{move.word}
                              {r.dist && <b>{r.dist}</b>}
                              {r.dur && <b>{r.dur}</b>}
                            </p>
                            {r.travel && (
                              <b className="hop-cost">LKR {cur(rowCost(r.travel, pax, s.actual[`${r.id}:tr`]))}
                                <span> ({inr(rowCost(r.travel, pax, s.actual[`${r.id}:tr`]))})</span>
                              </b>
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
                <b>{h.name}</b>
                <p>{h.note || `${h.nights} night${h.nights > 1 ? 's' : ''}`}</p>
                <a href={h.url} target="_blank" rel="noopener noreferrer">Open the booking ↗</a>
              </div>
              <div className="stay-r">
                <span className="nights">{h.nights} night{h.nights > 1 ? 's' : ''}</span>
                <Price cost={h.cost} pax={pax} fx={trip.fx}
                  actual={s.actual[h.id]} onChange={v => setActual(h.id, v)} />
              </div>
            </div>
          ))}

          {tab === 'Tasks' && !tasks.length &&
            <div className="empty"><b>No tasks yet</b><p>Things to sort before you fly will collect here.</p></div>}

          {tab === 'Tasks' && tasks.map(g => {
            const left = g.items.filter(([tid]) => !s.tasks[tid]).length;
            return (
              <section key={g.cat} className="tgroup">
                <h3>{g.cat}<b className={left ? '' : 'clear'}>{left ? `${left} left` : 'all done'}</b></h3>
                {g.items.map(([tid, label]) => (
                  <div key={tid} className={`titem${s.tasks[tid] ? ' done' : ''}`} onClick={() => toggleTask(tid)}>
                    <span className="tick">{s.tasks[tid] ? '✓' : ''}</span>
                    <span className="tlabel">{label}</span>
                  </div>
                ))}
              </section>
            );
          })}

          {tab === 'Photos' && <Photos stops={stops} />}
        </div>
      </div>
    </div>
  );
}
