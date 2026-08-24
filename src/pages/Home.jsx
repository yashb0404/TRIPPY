import { Link } from 'react-router-dom';
import { TRIPS, tripSummary } from '../data/trips.js';

export default function Home() {
  return (
    <div className="home">
      <div className="home-top">
        <div>
          <div className="brand">TRIPPY</div>
          <h1>Where <em>next</em></h1>
          <p>A real map, the day-by-day plan, and prices you correct as you actually pay them.</p>
        </div>
      </div>

      <div className="cards">
        {TRIPS.map(t => (
          <Link
            key={t.id}
            to={`/trip/${t.id}`}
            className="tcard"
            style={{ '--a': t.accent }}
          >
            <span className={`tc-status ${t.status}`} style={{ '--a': t.accent }}>{t.status}</span>
            <div className="tc-flag">{t.cover}</div>
            <h2>{t.country}</h2>
            <div className="tc-sub">{t.sub}</div>
            <div className="tc-foot">
              <span>{tripSummary(t)}</span>
              <span className="tc-go">open →</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
