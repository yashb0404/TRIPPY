import { useState, useEffect, useRef } from 'react';
import { parseLocation, reverseGeocode, searchPlaces } from '../geocode.js';

/* One box that takes whatever you've got.

   Coordinates, a Google Maps link, an OpenStreetMap link, a geo: link, degrees
   and minutes, or just a name — it works out which and comes back with a real
   place. You never pick a mode; the input figures it out as you paste. */

const fmtCoord = c => `${c[0].toFixed(5)}, ${c[1].toFixed(5)}`;

export default function SmartLocation({ near, onPick, autoFocus, initial = '' }) {
  const [text, setText] = useState(initial);
  const [st, setSt] = useState({ phase: 'idle' });
  const ref = useRef();
  const runId = useRef(0);

  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);

  useEffect(() => {
    const q = text.trim();
    if (!q) { setSt({ phase: 'idle' }); return; }

    const parsed = parseLocation(q);
    if (!parsed) { setSt({ phase: 'none' }); return; }

    if (parsed.kind === 'shortlink') { setSt({ phase: 'shortlink' }); return; }

    /* a coordinate is already an answer — say so immediately, then fill in the
       name behind it. a name needs the round trip before anything can show. */
    if (parsed.kind === 'coord') {
      setSt({ phase: 'coord', coord: parsed.coord, via: parsed.via, swapped: parsed.swapped, looking: true });
    } else {
      setSt({ phase: 'searching' });
    }

    const id = ++runId.current;
    const t = setTimeout(async () => {
      if (parsed.kind === 'coord') {
        const hit = await reverseGeocode(parsed.coord);
        if (id !== runId.current) return;
        setSt(s => s.phase === 'coord'
          ? { ...s, looking: false, name: hit?.name, tag: hit?.tag }
          : s);
      } else {
        const list = await searchPlaces(parsed.q, near);
        if (id !== runId.current) return;
        setSt({ phase: list.length ? 'list' : 'empty', list, q: parsed.q });
      }
    }, parsed.kind === 'coord' ? 250 : 550);

    return () => clearTimeout(t);
  }, [text, near && near.join(',')]);

  const take = p => { onPick(p); setText(''); setSt({ phase: 'idle' }); };

  return (
    <div className="sl">
      <div className="sl-in">
        <span className="sl-ico" aria-hidden="true">◎</span>
        <input
          ref={ref}
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Paste coordinates, a Maps link, or a place name"
          spellCheck="false"
        />
        {text && <button className="sl-x" onClick={() => setText('')} title="Clear">✕</button>}
      </div>

      {st.phase === 'idle' && (
        <p className="sl-hint">
          <b>6.9271, 79.8612</b> · a Google Maps link · <b>Sigiriya</b> — any of them work
        </p>
      )}

      {st.phase === 'none' && <p className="sl-hint warn">Can't read a place out of that yet.</p>}

      {st.phase === 'shortlink' && (
        <p className="sl-hint warn">
          Short Maps links (<b>maps.app.goo.gl</b>) hide the coordinates behind a redirect the
          browser isn't allowed to follow. Open it once, then paste the full link from the
          address bar — or long-press the pin in Maps and copy the coordinates.
        </p>
      )}

      {st.phase === 'searching' && <p className="sl-hint">Looking that up…</p>}
      {st.phase === 'empty' && <p className="sl-hint warn">Nothing found for “{st.q}”.</p>}

      {st.phase === 'coord' && (
        <button
          className="sl-hit"
          onClick={() => take({ name: st.name || '', tag: st.tag || '', coord: st.coord })}
        >
          <div className="sl-hit-b">
            <b>{st.looking ? 'Reading the map…' : (st.name || 'Unnamed spot')}</b>
            <span>{st.looking ? fmtCoord(st.coord) : (st.tag || fmtCoord(st.coord))}</span>
            <em>
              Took {st.via}
              {st.swapped && ' · they were the wrong way round, so I flipped them'}
            </em>
          </div>
          <span className="sl-use">use</span>
        </button>
      )}

      {st.phase === 'list' && (
        <div className="sl-list">
          {st.list.map((p, i) => (
            <button key={i} className="sl-hit" onClick={() => take(p)}>
              <div className="sl-hit-b">
                <b>{p.name}</b>
                <span>{p.tag}</span>
                <em>{fmtCoord(p.coord)}{p.kind ? ` · ${p.kind.replace(/_/g, ' ')}` : ''}</em>
              </div>
              <span className="sl-use">use</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
