import L from 'leaflet';
import { HeatLayer as Heat } from 'leaflet.heat';
import { LocateFixed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { ago, PRIORITY, STATUS } from '../lib/format.js';
import { Button, Field, Notice, PriorityBadge, StatusBadge } from './ui.jsx';

export const DEFAULT_CENTRE = [Number(import.meta.env.VITE_DEFAULT_LAT || 18.5204), Number(import.meta.env.VITE_DEFAULT_LNG || 73.8567)];
const TILE_URL = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export function BaseMap({ centre = DEFAULT_CENTRE, zoom = 13, className = 'h-96', label, children }) {
  return (
    <div role="region" aria-label={label} className={`isolate overflow-hidden rounded-lg border border-line ${className}`}>
      <MapContainer center={centre} zoom={zoom} className="h-full w-full" scrollWheelZoom>
        <TileLayer url={TILE_URL} maxZoom={19} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
        {children}
      </MapContainer>
    </div>
  );
}
const pin = (html, colour, size = 26) => L.divIcon({ className: '', html: `<span class="pin" style="width:${size}px;height:${size}px;background:${colour}">${html}</span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
const PINS = Object.fromEntries(Object.entries(PRIORITY).map(([k, p]) => [k, pin(p.letter, p.colour)]));
const PLACE_PIN = pin('●', '#0b5148', 30);

export function FitTo({ points }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    const list = JSON.parse(key);
    if (list.length === 1) map.setView(list[0], 15);
    else if (list.length) map.fitBounds(list, { padding: [40, 40], maxZoom: 16 });
  }, [key, map]);
  return null;
}
export const OnePlaceMap = ({ latitude, longitude, className = 'h-56' }) => (
  <BaseMap centre={[latitude, longitude]} zoom={16} className={className} label="Map of the reported location"><Marker position={[latitude, longitude]} icon={PLACE_PIN} alt="Reported location" /></BaseMap>
);

export const IssueMarkers = ({ items, detailPath }) => items.map((i, n) => (
  <Marker key={i.id ?? `x${n}`} position={[i.latitude, i.longitude]} icon={PINS[i.priority]} alt={`${i.category.name}, ${PRIORITY[i.priority].label} priority, ${STATUS[i.status].label}`}>
    <Popup>
      <div className="space-y-1.5 text-sm">
        <strong className="block">{i.category.name}</strong>
        <span className="flex gap-1.5"><StatusBadge status={i.status} /><PriorityBadge priority={i.priority} /></span>
        <span className="block text-muted">Reported {ago(i.createdAt)}. Impact score {Math.round(i.impactScore)}.</span>
        {i.id ? <Link to={detailPath(i.id)}>Open {i.code}</Link> : <span className="block text-muted">Reported by another citizen</span>}
      </div>
    </Popup>
  </Marker>
));
export const ClusterMarkers = ({ items }) => items.map((c) => (
  <Marker key={`${c.latitude},${c.longitude}`} position={[c.latitude, c.longitude]} icon={pin(c.count, PRIORITY[c.highestPriority].colour, Math.min(64, 28 + c.count * 4))} alt={`Cluster of ${c.count} issues`}>
    <Popup><strong>{c.count} {c.count === 1 ? 'issue' : 'issues'} here</strong><ul className="mt-1 list-disc pl-4">{c.categories.map((k) => <li key={k.name}>{k.name}: {k.count}</li>)}</ul></Popup>
  </Marker>
));
export const RecurringMarkers = ({ items }) => items.map((r) => (
  <Marker key={`${r.category.code}${r.latitude},${r.longitude}`} position={[r.latitude, r.longitude]} icon={pin(`${r.incidents}×`, '#6b2fa0', 38)} alt={`Recurring problem: ${r.category.name}`}>
    <Popup><strong>{r.category.name}</strong><br />{r.incidents} separate incidents, {r.open} still open</Popup>
  </Marker>
));

export function HeatLayer({ items }) {
  const map = useMap();
  useEffect(() => {
    const layer = new Heat(items.map((i) => [i.latitude, i.longitude, 0.35 + i.impactScore / 150]), { radius: 34, blur: 24, maxZoom: 12, minOpacity: 0.4, gradient: { 0.3: '#ffd27a', 0.6: '#ef7d1a', 1: '#a3160d' } }).addTo(map);
    return () => layer.remove();
  }, [items, map]);
  return null;
}

function ClickToPick({ onPick }) {
  useMapEvents({ click: (e) => onPick({ latitude: e.latlng.lat, longitude: e.latlng.lng }) });
  return null;
}
const GPS_ERRORS = { 1: 'Location permission was refused. Choose the place on the map instead.', 2: 'Your position is not available right now. Choose the place on the map instead.', 3: 'Finding your position took too long. Try again or choose the place on the map.' };

/** GPS, map click, draggable marker, or typed coordinates (the keyboard route). value: {latitude, longitude} or null. */
export function LocationPicker({ value, onChange, error }) {
  const [gps, setGps] = useState({});
  const [typed, setTyped] = useState({ latitude: '', longitude: '' });
  useEffect(() => { if (value) setTyped({ latitude: value.latitude.toFixed(6), longitude: value.longitude.toFixed(6) }); }, [value]);
  const locate = () => {
    if (!navigator.geolocation) return setGps({ error: 'This browser cannot share your position. Choose the place on the map instead.' });
    setGps({ busy: true });
    return navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setGps({ accuracy: coords.accuracy }); onChange({ latitude: coords.latitude, longitude: coords.longitude }); },
      (e) => setGps({ error: GPS_ERRORS[e.code] }), { enableHighAccuracy: true, timeout: 15000 });
  };
  const pick = (v) => { setGps({}); onChange(v); };
  const type = (key, text) => {
    const next = { ...typed, [key]: text };
    setTyped(next);
    const [lat, lng] = [next.latitude, next.longitude].map((t) => (t.trim() === '' ? NaN : Number(t)));
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) pick({ latitude: lat, longitude: lng });
  };
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Button variant="secondary" icon={LocateFixed} busy={gps.busy} onClick={locate}>Use my GPS location</Button>
        <span className="text-sm text-muted">or click the map. You can drag the marker.</span>
      </div>
      {gps.error && <Notice tone="warn" className="mb-3">{gps.error}</Notice>}
      {gps.accuracy && <Notice tone={gps.accuracy > 100 ? 'warn' : 'ok'} className="mb-3">Position found, accurate to about {Math.round(gps.accuracy)} m.{gps.accuracy > 100 && ' Please correct the marker on the map.'}</Notice>}
      <BaseMap className="h-72" label="Choose the location of the problem">
        <ClickToPick onPick={pick} />
        {value && <><FitTo points={[[value.latitude, value.longitude]]} /><Marker draggable position={[value.latitude, value.longitude]} icon={PLACE_PIN} alt="Chosen location" eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); pick({ latitude: p.lat, longitude: p.lng }); } }} /></>}
      </BaseMap>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label="Latitude">{(p) => <input {...p} inputMode="decimal" value={typed.latitude} onChange={(e) => type('latitude', e.target.value)} />}</Field>
        <Field label="Longitude">{(p) => <input {...p} inputMode="decimal" value={typed.longitude} onChange={(e) => type('longitude', e.target.value)} />}</Field>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
