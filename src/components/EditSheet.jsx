import { useState, useEffect, useMemo } from 'react';
import SmartLocation from './SmartLocation.jsx';
import { mapsUrl } from '../geocode.js';

/* The one editor. Adding a stop and editing one are the same form, and adding
   a stop writes both records at once — the place (so it lands on the map and
   in the route) and the itinerary row (so it lands in the day). Doing those
   separately is exactly the busywork this is meant to avoid.

   Distance and duration are deliberately absent: the app already works them
   out from the coordinates, so typing "8–10 km" by hand is a worse number
   than the one it can compute. */

function Field({ label, hint, children }) {
  return (
    <label className="fld">
      <span className="fld-l">{label}{hint && <em>{hint}</em>}</span>
      {children}
    </label>
  );
}

export default function EditSheet({ open, onClose, trip, ops, dayN, edit }) {
  const isEdit = !!edit;
  const [f, setF] = useState(null);
  const [reloc, setReloc] = useState(false);

  const dayStops = useMemo(() => {
    const d = trip.days.find(x => x.n === dayN);
    if (!d) return [];
    const seen = new Set();
    return d.rows.map(r => r.at).filter(id => id && !seen.has(id) && seen.add(id))
      .map(id => trip.stops.find(s => s.id === id)).filter(Boolean);
  }, [trip, dayN]);

  useEffect(() => {
    if (!open) return;
    if (edit) {
      const stop = edit.row.at ? trip.stops.find(s => s.id === edit.row.at) : null;
      setF({
        s: edit.row.s || '',
        note: edit.row.note || '',
        t: edit.row.t || '',
        exp: edit.row.cost?.exp ?? 0,
        per: edit.row.cost?.per || 'total',
        fare: edit.row.tcost?.exp ?? 0,
        place: stop ? { name: stop.name, tag: stop.tag || '', coord: stop.coord } : null,
        after: null,
      });
      setReloc(!edit.row.at);
    } else {
      setF({ s: '', note: '', t: '', exp: 0, per: 'total', fare: 0, place: null,
             after: dayStops[dayStops.length - 1]?.id || null });
      setReloc(true);
    }
  }, [open, edit, dayN]);

  useEffect(() => {
    if (!open) return;
    const k = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open, onClose]);

  if (!open || !f) return null;

  const set = patch => setF(p => ({ ...p, ...patch }));
  const canSave = !!f.place && (f.s.trim() || f.place.name);

  const save = () => {
    const cost = { exp: Number(f.exp) || 0, per: f.per };
    /* an empty fare stays absent rather than becoming a zero, so the hop
       shows the "+ fare" invitation instead of claiming the ride was free */
    const tcost = Number(f.fare) > 0 ? { exp: Number(f.fare), per: 'total' } : undefined;
    const label = f.s.trim() || f.place.name;

    if (isEdit) {
      ops.updateRow(dayN, edit.row.id, {
        s: label,
        note: f.note.trim() || undefined,
        t: f.t.trim() || undefined,
        cost, tcost,
      });
      if (edit.row.at) {
        ops.updateStop(edit.row.at, {
          name: f.place.name, coord: f.place.coord, tag: f.place.tag,
        });
      } else {
        const anchor = dayStops[dayStops.length - 1];
        const id = ops.addStop(
          { name: f.place.name, coord: f.place.coord, tag: f.place.tag,
            links: [['Maps', mapsUrl(f.place.coord)]] },
          { placeId: anchor?.placeId, afterStopId: anchor?.id });
        ops.updateRow(dayN, edit.row.id, { at: id });
      }
    } else {
      const anchor = f.after ? trip.stops.find(s => s.id === f.after) : dayStops[dayStops.length - 1];
      const id = ops.addStop(
        { name: f.place.name, coord: f.place.coord, tag: f.place.tag,
          links: [['Maps', mapsUrl(f.place.coord)]] },
        { placeId: anchor?.placeId, afterStopId: anchor?.id });
      ops.addRow(dayN, { s: label, note: f.note.trim() || undefined, t: f.t.trim() || undefined, at: id, cost, tcost });
    }
    onClose();
  };

  const remove = () => {
    ops.removeRow(dayN, edit.row.id);
    if (edit.row.at) ops.removeStop(edit.row.at);
    onClose();
  };

  return (
    <div className="sheet-wrap" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true">
        <header className="sheet-h">
          <div>
            <span className="daytag">{isEdit ? 'Edit stop' : 'Add a stop'}</span>
            <h3>{isEdit ? (edit.row.s || 'This stop') : `Day ${dayN}`}</h3>
          </div>
          <button className="sheet-x" onClick={onClose} title="Close (Esc)">✕</button>
        </header>

        <div className="sheet-b">
          {f.place && !reloc ? (
            <div className="picked">
              <div className="picked-b">
                <b>{f.place.name}</b>
                <span>{f.place.tag || 'no address'}</span>
                <em>{f.place.coord[0].toFixed(5)}, {f.place.coord[1].toFixed(5)}</em>
              </div>
              <button onClick={() => setReloc(true)}>change</button>
            </div>
          ) : (
            <Field label="Where is it" hint="coordinates, a Maps link, or a name">
              <SmartLocation
                autoFocus
                near={trip.stops[0]?.coord}
                onPick={p => {
                  set({ place: p, s: f.s || p.name });
                  setReloc(false);
                }}
              />
            </Field>
          )}

          <Field label="What are you doing there" hint="optional — defaults to the place name">
            <input value={f.s} onChange={e => set({ s: e.target.value })}
              placeholder={f.place?.name || 'Lunch, check in, sunset…'} />
          </Field>

          <Field label="Note" hint="optional">
            <textarea rows="2" value={f.note} onChange={e => set({ note: e.target.value })}
              placeholder="Anything you'll want to remember on the day" />
          </Field>

          <Field label={`Getting there costs`} hint="the cab, the train ticket — leave blank if nothing">
            <input type="number" min="0" value={f.fare}
              onChange={e => set({ fare: e.target.value })} placeholder="0" />
          </Field>

          <div className="fld-row">
            <Field label="Time" hint="optional">
              <input value={f.t} onChange={e => set({ t: e.target.value })} placeholder="09:00" />
            </Field>

            <Field label={`Cost in ${trip.currency}`}>
              <div className="cost-in">
                <input type="number" min="0" value={f.exp}
                  onChange={e => set({ exp: e.target.value })} />
                <div className="seg">
                  <button className={f.per === 'total' ? 'on' : ''} onClick={() => set({ per: 'total' })}>total</button>
                  <button className={f.per === 'pp' ? 'on' : ''} onClick={() => set({ per: 'pp' })}>each</button>
                </div>
              </div>
            </Field>
          </div>

          {!isEdit && !!dayStops.length && (
            <Field label="Goes after" hint="where it sits on the route">
              <select value={f.after || ''} onChange={e => set({ after: e.target.value || null })}>
                {dayStops.map(s => <option key={s.id} value={s.id}>{s.label} · {s.name}</option>)}
              </select>
            </Field>
          )}

          <p className="sheet-note">
            Distance and travel time fill themselves in from the coordinates — only the fare needs you.
          </p>
        </div>

        <footer className="sheet-f">
          {isEdit
            ? <button className="btn-del" onClick={remove}>Delete</button>
            : <span />}
          <div>
            <button className="btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn-go" disabled={!canSave} onClick={save}>
              {isEdit ? 'Save' : 'Add stop'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
