import { useState, useEffect } from 'react';

/* Photos live in /public/photos/ and are listed per stop in trips.js:
     photos: ['galle-face-1.jpg', 'galle-face-2.jpg']
   Anything in that folder is served at /photos/<name>.
   A full URL (http…) in the same array is used as-is, unprefixed. */
const src = p => /^https?:\/\//.test(p) ? p : `/photos/${p}`;

export default function Photos({ stops }) {
  const [box, setBox] = useState(null); // { list, i }

  useEffect(() => {
    if (!box) return;
    const k = e => {
      if (e.key === 'Escape') setBox(null);
      if (e.key === 'ArrowRight') setBox(b => ({ ...b, i: (b.i + 1) % b.list.length }));
      if (e.key === 'ArrowLeft') setBox(b => ({ ...b, i: (b.i - 1 + b.list.length) % b.list.length }));
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [box]);

  /* most stops have no photos yet, and one empty dashed box per stop is
     twenty-odd identical placeholders. The ones with pictures get a section
     each; the rest collapse into a single line at the bottom. */
  const shot = stops.filter(st => st.photos?.length);
  const bare = stops.filter(st => !st.photos?.length);
  const total = shot.reduce((n, st) => n + st.photos.length, 0);

  return (
    <>
      {!stops.length &&
        <div className="empty"><b>No stops yet</b><p>Add places to the trip and their photos land here.</p></div>}

      {!!stops.length && !total && (
        <div className="empty">
          <b>No photos yet</b>
          <p>Drop files into <code>public/photos/</code>, then list them on a stop in <code>src/data/trips.js</code>.</p>
        </div>
      )}

      {shot.map(st => (
        <section key={st.id} className="tgroup">
          <h3>{st.name}<b>{st.photos.length} photo{st.photos.length === 1 ? '' : 's'}</b></h3>
          <div className="photos">
            {st.photos.map((p, i) => (
              <button key={p} className="phbtn" onClick={() => setBox({ list: st.photos, i, name: st.name })}>
                <img src={src(p)} alt={`${st.name} ${i + 1}`} loading="lazy" />
              </button>
            ))}
          </div>
        </section>
      ))}

      {!!bare.length && !!total && (
        <div className="pdrop pdrop-list">
          <b>{bare.length} stop{bare.length === 1 ? '' : 's'} still without photos</b>
          <p>{bare.map(st => st.name).join(' · ')}</p>
        </div>
      )}

      {box && (
        <div className="lightbox" onClick={() => setBox(null)}>
          <img src={src(box.list[box.i])} alt="" onClick={e => e.stopPropagation()} />
          <div className="lb-bar" onClick={e => e.stopPropagation()}>
            <button onClick={() => setBox(b => ({ ...b, i: (b.i - 1 + b.list.length) % b.list.length }))}>←</button>
            <span>{box.name} · {box.i + 1} / {box.list.length}</span>
            <button onClick={() => setBox(b => ({ ...b, i: (b.i + 1) % b.list.length }))}>→</button>
            <button onClick={() => setBox(null)}>✕</button>
          </div>
        </div>
      )}
    </>
  );
}
