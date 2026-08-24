import { useState, useRef, useEffect } from 'react';

const fmt = n => Math.round(n).toLocaleString('en-US');

/* Expected price, tap to overwrite with what you actually paid.
   Shows the delta underneath. Clearing the box reverts to expected. */
export default function Price({ cost, pax, actual, onChange, fx }) {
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
      <div className="price editing">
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

  /* nothing to pay — say it once, quietly, and stay out of the way */
  if (expTot === 0 && !has) {
    return <div className="price"><span className="nofee">free</span></div>;
  }

  return (
    <div className="price">
      <button
        className={has ? 'act' : 'exp'}
        title={has ? 'What you actually paid — tap to change' : 'Estimate — tap to log what you actually paid'}
        onClick={() => { setV(has ? String(actual) : ''); setEdit(true); }}
      >
        <span className="amt">{fmt(has ? actTot : expTot)}</span>
        <i className="pen" aria-hidden="true">✎</i>
      </button>

      <small className={has ? (diff > 0 ? 'up' : diff < 0 ? 'down' : 'paid') : 'plan'}>
        {has
          ? <>₹{fmt(actTot / fx)}{diff !== 0 && <em>{diff > 0 ? ' +' : ' −'}{fmt(Math.abs(diff))}</em>}</>
          : <>₹{fmt(expTot / fx)} · est.</>}
      </small>
    </div>
  );
}
