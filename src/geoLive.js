import { useEffect, useState } from 'react';

/* Live GPS position via the browser's own Geolocation API — nothing external,
   works offline once the page is loaded. Off by default (it prompts for
   permission and drains battery), so it's an opt-in toggle on the map. */
export function useLiveLocation(enabled) {
  const [pos, setPos] = useState(null);   // { coord:[lat,lon], accuracy, heading }
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!enabled) { setPos(null); return; }
    if (!navigator.geolocation) { setError('not supported on this device'); return; }

    const id = navigator.geolocation.watchPosition(
      p => {
        setError(null);
        setPos({
          coord: [p.coords.latitude, p.coords.longitude],
          accuracy: p.coords.accuracy,
          heading: p.coords.heading,
        });
      },
      err => setError(err.code === 1 ? 'location permission denied' : 'signal lost'),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled]);

  return { pos, error };
}
