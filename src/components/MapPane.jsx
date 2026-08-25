import { useEffect, useMemo, useState, useRef, Fragment, memo } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Circle, Popup, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import { allLegs, applyRoutes, totalKm, totalMins, fmtDur, haversine } from '../geo.js';
import { useLiveLocation } from '../geoLive.js';

/* Labelled pin, built as HTML so it inherits the CSS theme.
   Places read 0, 2, 3…; areas inside a place read 1A, 1B, 1C… */
const iconCache = new Map();
const pin = (label, state) => {
  const key = `${label}|${state}`;
  let ic = iconCache.get(key);
  if (!ic) {
    ic = L.divIcon({
      className: '',
      html: `<div class="numpin ${state}${label.length > 1 ? ' wide' : ''}">${label}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    iconCache.set(key, ic);
  }
  return ic;
};

/* A region groups spots — drawn as a soft boundary around all of them,
   not another pin cluttering the map. Radius covers the farthest spot
   from the region's centroid, plus padding. */
function regionBounds(r) {
  const pts = r.spots?.length ? r.spots.map(sp => sp.coord) : [r.coord];
  const lat = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const lon = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const center = [lat, lon];
  const radius = Math.max(350, Math.max(...pts.map(p => haversine(center, p))) * 1000 * 1.3 + 200);
  return { center, radius };
}

const labelCache = new Map();
const regionLabel = (r) => {
  let ic = labelCache.get(r.id);
  if (!ic) {
    ic = L.divIcon({
      className: '',
      html: `<div class="regionlabel"><b>${r.n}</b>${r.name}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    labelCache.set(r.id, ic);
  }
  return ic;
};

/* Fly to a stop when you actually pick a different one — keyed on the id, not
   the object. Depending on the object meant a new reference on every render
   re-triggered the flight, which cancelled whatever pan or zoom you were in
   the middle of and made the map feel stuck. */
function Fly({ id, lat, lon }) {
  const map = useMap();
  useEffect(() => {
    if (lat == null || lon == null) return;
    map.flyTo([lat, lon], Math.max(map.getZoom(), 14), { duration: 0.8 });
  }, [id, map]);
  return null;
}

/* recenters once when a live fix first lands, then leaves the user free to pan */
function FlyOnce({ coord }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (coord && !done.current) { done.current = true; map.flyTo(coord, 15, { duration: 0.9 }); }
    if (!coord) done.current = false;
  }, [coord, map]);
  return null;
}

const dotIcon = L.divIcon({
  className: '', html: '<div class="livedot"><i></i></div>',
  iconSize: [18, 18], iconAnchor: [9, 9],
});

function MapPane({ stops, regions = [], legMode, activeId, onPick, routes = {}, status = 'idle', routeFrom = 0, routeTo = -1, dayStart = -1, dayEnd = -1, dayLocal = -1, fx = 1 }) {
  const [tracking, setTracking] = useState(false);
  const { pos: live, error: liveError } = useLiveLocation(tracking);

  /* pop the destination pin whenever a tick reveals a new next-stop */
  const [popId, setPopId] = useState(null);
  const prevTo = useRef(routeTo);
  useEffect(() => {
    const changed = routeTo !== prevTo.current;
    prevTo.current = routeTo;
    if (!changed) return;
    const dest = stops[routeTo + 1];
    if (!dest) return;
    setPopId(dest.id);
    const t = setTimeout(() => setPopId(null), 650);
    return () => clearTimeout(t);
  }, [routeTo, stops]);
  const legs = useMemo(() => applyRoutes(allLegs(stops, legMode), routes), [stops, legMode, routes]);
  const line = stops.map(s => s.coord);
  const active = stops.find(s => s.id === activeId);

  const bounds = useMemo(() => (line.length ? L.latLngBounds(line) : null), [stops]);
  const fit = bounds ? { bounds, boundsOptions: { padding: [60, 60], maxZoom: 13 } } : { center: [7.5, 80.7], zoom: 12 };

  return (
    <div className="pane-map">
      <div className="map-badge">
        {stops.length
          ? <>
              <span><b>{stops.length}</b> stops</span>
              <i />
              <span><b>{Math.round(totalKm(legs))}</b> km</span>
              <i />
              <span><b>{fmtDur(totalMins(legs))}</b> moving</span>
              {status === 'loading' && <><i /><span className="mb-wait">finding roads…</span></>}
              {status === 'offline' && <><i /><span className="mb-off">offline · straight lines</span></>}
              {dayLocal >= 0 && stops[dayLocal] && (
                <><i /><span className="mb-at">📍 at {stops[dayLocal].label} {stops[dayLocal].name}</span></>
              )}
            </>
          : <span>no stops yet</span>}
      </div>

      <button
        className={`locate-btn${tracking ? ' on' : ''}`}
        title={tracking ? 'Stop live location' : 'Show my live location'}
        onClick={() => setTracking(t => !t)}
      >{tracking ? '◉' : '◎'}</button>

      <MapContainer {...fit} scrollWheelZoom zoomControl={false}>
        <ZoomControl position="bottomright" />
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          subdomains="abcd"
          maxZoom={20}
        />

        {/* One polyline per leg, revealed as you go: a leg only draws once you've
            actually reached its starting stop (ticked that row on the Itinerary
            tab). Legs behind you are done — thin, muted green. The one leg
            you're currently on draws full strength. Nothing beyond that shows
            yet, so the map never dumps the whole future trip on you at once. */}
        {legs.map(l => {
          if (l.i < routeFrom || l.i > routeTo) return null;   // scoped to the open day
          const done = l.i < dayLocal;
          const road = routes[l.i];
          const rail = l.mode === 'train';
          const color = done ? '#5f8f57' : rail ? '#2b7d9b' : '#bf7a1c';
          return road ? (
            <Polyline key={l.i} positions={road.coords} pathOptions={{
              color, weight: done ? 3 : 4.5, opacity: done ? 0.5 : 0.92,
              lineCap: 'round', lineJoin: 'round',
              dashArray: done ? '1 8' : null,   /* must be explicit — Leaflet keeps the old dash otherwise */
            }} />
          ) : (
            <Polyline key={l.i} positions={[l.from.coord, l.to.coord]} pathOptions={{
              color, weight: done ? 2 : 3, opacity: done ? 0.4 : 0.55,
              dashArray: done ? '1 8' : '6 9', lineCap: 'round',
            }} />
          );
        })}

        {regions.map(r => {
          const { center, radius } = regionBounds(r);
          return (
            <Fragment key={`r-${r.id}`}>
              <Circle center={center} radius={radius} pathOptions={{
                color: '#1f8a72', weight: 1.5, dashArray: '5 7', opacity: 0.5,
                fillColor: '#1f8a72', fillOpacity: 0.05,
              }} interactive={false} />
              <Marker position={[center[0] + radius / 111000, center[1]]} icon={regionLabel(r)}
                interactive={false} keyboard={false} zIndexOffset={-500} />
            </Fragment>
          );
        })}

        {stops.map((s, i) => (
          <Marker
            key={s.id}
            position={s.coord}
            icon={pin(s.label ?? String(i + 1), `${s.id === activeId ? 'on' : (i >= dayStart && i <= dayEnd && i <= dayLocal) ? 'done' : ''}${s.id === popId ? ' pop' : ''}`)}
            eventHandlers={{ click: () => onPick(s.id) }}
          >
            <Popup>
              <b>{s.name}</b>
              <em>{s.kind === 'spot' ? `${s.label} · in ${s.placeName}` : `Place ${s.label}`}</em>
              {(s.day || s.nights) && (
                <em>{s.day}{s.nights ? `${s.day ? ' · ' : ''}${s.nights} night${s.nights > 1 ? 's' : ''}` : ''}</em>
              )}
              {(s.stay || s.est) && (
                <div className="pop-plan">
                  {s.stay && <span><i>Stay</i>{s.stay}</span>}
                  {s.est && !s.fares && (
                    <span>
                      <i>Cost</i>{s.est}
                      {!!s.estLkr && <b> (₹{Math.round(s.estLkr / fx).toLocaleString('en-US')})</b>}
                    </span>
                  )}
                </div>
              )}
              {!!s.fares?.length && (
                <table className="pop-fares">
                  <tbody>
                    {s.fares.map(([cls, lkr]) => (
                      <tr key={cls}>
                        <td>{cls}</td>
                        <td>LKR {lkr}</td>
                        <td>₹{Math.round(lkr / fx).toLocaleString('en-US')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {!!s.links?.length && (
                <div className="pop-links">
                  {s.links.map(([label, href]) => (
                    <a key={href} href={href} target="_blank" rel="noopener noreferrer">{label} ↗</a>
                  ))}
                </div>
              )}
            </Popup>
          </Marker>
        ))}

        {live && (
          <>
            <Circle center={live.coord} radius={Math.max(live.accuracy, 15)}
              pathOptions={{ color: '#2b7d9b', weight: 1, fillColor: '#2b7d9b', fillOpacity: 0.12 }} />
            <Marker position={live.coord} icon={dotIcon} interactive={false} />
            <FlyOnce coord={live.coord} />
          </>
        )}

        <Fly id={active?.id} lat={active?.coord[0]} lon={active?.coord[1]} />
      </MapContainer>

      {tracking && (
        <div className={`live-badge${liveError ? ' err' : ''}`}>
          {liveError ? liveError : live ? `live · ±${Math.round(live.accuracy)} m` : 'finding you…'}
        </div>
      )}
    </div>
  );
}

/* Ticking a box or logging a price re-renders the whole trip page. None of
   that changes the map, but without this every one of those renders walked
   27 markers and their popups again. */
export default memo(MapPane);
