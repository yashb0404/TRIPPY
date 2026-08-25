import { useState, useRef, useEffect } from 'react';

const fmt = n => Math.round(n).toLocaleString('en-US');

/* Expected price, tap to overwrite with what you actually paid.
   Shows the delta underneath. Clearing the box reverts to expected. */
export default function Price({ cost, pax, actual, onChange, fx, fare }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState('');
  const ref = useRef();

  useEffect(() => { if (edit) { ref.current?.focus(); ref.current?.select(); } }, [edit]);

  const mult = cost.per === 'pp' ? pax : 1;
  const expTot = cost.exp * mult;
  const has = actual != null;
  const actTot = has ? actual * mult : null;
  const diff = has ? actTot - expTot : 0;

  const commit = () => {
    setEdit(false);
    const n = v.trim() === '' ? null : Number(v.replace(/[^\d.]/g, ''));
    onChange(n === null || Number.isNaN(n) ? null : n);
  };

  if (edit) {
    return (
      <div className={`price editing${fare ? ' fare' : ''}`}>
        <input
          ref={ref}
          value={v}
          placeholder={String(cost.exp)}
          onChange={e => setV(e.target.value)}
          onBlur={commit}
          onKeyDown={e => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') { setEdit(false); }
          }}
        />
        <small className="plan">{cost.per === 'pp' ? 'each' : 'total'} · enter to save</small>
      </div>
    );
  }

  /* a fare with nothing in it yet is an invitation, not a fact — the ride
     had a cost even if it hasn't been filled in */
  if (fare && expTot === 0 && !has) {
    return (
      <div className="price fare">
        <button className="addfare" title="Add what the ride cost"
          onClick={() => { setV(''); setEdit(true); }}>+ fare</button>
      </div>
    );
  }

  /* nothing to pay — say it once, quietly, and stay out of the way */
  if (expTot === 0 && !has) {
    return <div className="price"><span className="nofee">free</span></div>;
  }

  /* One look, always. A price you've confirmed is still just a price —
     recolouring it and tacking a +/- delta on made a corrected number shout
     louder than a planned one, and made a deliberate 0 read as an 800 loss. */
  return (
    <div className={`price${fare ? ' fare' : ''}`}>
      <button
        className="exp"
        title={has ? 'What you paid — tap to change' : 'Estimate — tap to log what you actually paid'}
        onClick={() => { setV(has ? String(actual) : ''); setEdit(true); }}
      >
        <span className="amt">{fmt(has ? actTot : expTot)}</span>
        <i className="pen" aria-hidden="true">✎</i>
      </button>
      <small className="plan">₹{fmt((has ? actTot : expTot) / fx)}</small>
    </div>
  );
}
