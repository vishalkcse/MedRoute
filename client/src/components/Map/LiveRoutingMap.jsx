import React, { useEffect } from 'react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import './LiveRoutingMap.css';

function createPinIcon(label, bgColor) {
  return L.divIcon({
    className: 'mr-custom-pin-wrapper',
    html: `<div class="mr-map-pin" style="background:${bgColor};">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

const PICKUP_ICON = createPinIcon('SOS', '#dc2626');
const AMBULANCE_ACTIVE_ICON = createPinIcon('AMB', '#2563eb');
const AMBULANCE_IDLE_ICON = createPinIcon('AMB', '#475569');

function getHospitalIcon(hospital) {
  const icu = hospital?.beds?.icuAvailable ?? 0;
  if (icu >= 4) return createPinIcon('H', '#16a34a');
  if (icu >= 1) return createPinIcon('H', '#d97706');
  return createPinIcon('H', '#b91c1c');
}

const MapClickHandler = ({ onMapSelect }) => {
  useMapEvents({
    click(e) {
      if (onMapSelect) {
        onMapSelect([Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5))]);
      }
    },
  });
  return null;
};

const MapRecenter = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    if (center && center.length === 2) {
      map.panTo(center, { animate: true });
    }
  }, [center, map]);
  return null;
};

const LiveRoutingMap = ({
  center = [28.6139, 77.209],
  pickupLatLng = null,
  onPickupSelect = null,
  hospitals = [],
  ambulances = [],
  routePath = [],
  ambulanceRoutePath = [],
  assignedHospitalId = '',
  height = '450px',
}) => {
  return (
    <div
      className="relative isolate z-0 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm"
      style={{ height }}
    >
      <MapContainer center={center} zoom={12} style={{ width: '100%', height: '100%' }}>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler onMapSelect={onPickupSelect} />
        <MapRecenter center={center} />

        {pickupLatLng && (
          <Marker position={pickupLatLng} icon={PICKUP_ICON}>
            <Popup>
              <strong>Emergency Pickup Location</strong>
              <br />
              Lat: {pickupLatLng[0]}, Lng: {pickupLatLng[1]}
            </Popup>
          </Marker>
        )}

        {hospitals.map((hosp) => {
          const [lng, lat] = hosp.location.coordinates;
          const isAssigned = hosp.id === assignedHospitalId;
          return (
            <Marker key={hosp.id} position={[lat, lng]} icon={getHospitalIcon(hosp)}>
              <Popup>
                <div className="mr-popup">
                  <strong>
                    {hosp.name} {isAssigned ? '(Assigned)' : ''}
                  </strong>
                  <div className="mr-popup-addr">{hosp.address}</div>
                  <div className="mr-popup-beds">
                    <span>ICU: {hosp.beds.icuAvailable}/{hosp.beds.icuTotal}</span>
                    <span>O2: {hosp.beds.oxygenAvailable}/{hosp.beds.oxygenTotal}</span>
                    <span>Vent: {hosp.beds.ventilatorAvailable}/{hosp.beds.ventilatorTotal}</span>
                    <span>Gen: {hosp.beds.generalAvailable}/{hosp.beds.generalTotal}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {ambulances.map((amb) => {
          const [lng, lat] = amb.location.coordinates;
          const isBusy = amb.status === 'dispatched';
          return (
            <Marker
              key={amb.id}
              position={[lat, lng]}
              icon={isBusy ? AMBULANCE_ACTIVE_ICON : AMBULANCE_IDLE_ICON}
            >
              <Popup>
                <div className="mr-popup">
                  <strong>{amb.vehicleNumber} ({amb.type})</strong>
                  <div>Driver: {amb.driverName}</div>
                  <div>Status: {amb.status.toUpperCase()}</div>
                  {amb.speedKmh > 0 && <div>Speed: {amb.speedKmh} km/h</div>}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {routePath.length > 1 && (
          <Polyline
            positions={routePath}
            pathOptions={{ color: '#dc2626', weight: 5, opacity: 0.88 }}
          />
        )}

        {ambulanceRoutePath.length > 1 && (
          <Polyline
            positions={ambulanceRoutePath}
            pathOptions={{ color: '#2563eb', weight: 4, dashArray: '8 8', opacity: 0.85 }}
          />
        )}
      </MapContainer>

      <div className="absolute bottom-3 left-3 z-[900] bg-white/95 dark:bg-gray-900/95 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-gray-700 dark:text-gray-200 shadow-sm">
        <span className="inline-flex items-center gap-1.5">
          <i className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block" /> ICU Open
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" /> Low ICU
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="w-2.5 h-2.5 rounded-full bg-red-700 inline-block" /> ICU Full
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> Ambulance
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Pickup SOS
        </span>
      </div>
    </div>
  );
};

export default LiveRoutingMap;
