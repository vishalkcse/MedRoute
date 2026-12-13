import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  BedDouble,
  Building2,
  MapPin,
  Navigation,
  Siren,
} from 'lucide-react';
import LiveRoutingMap from '../../components/Map/LiveRoutingMap';
import TriageAssistantPanel from '../../components/Triage/TriageAssistantPanel';
import { StatsCard } from '../../components/Common/StatsCard';
import {
  dispatchEmergency,
  fetchNearbyHospitals,
  setActiveEmergencyId,
} from '../../redux/slices/dispatchSlice';
import { fetchRoadRoute } from '../../services/routingService';
import { getSocket } from '../../services/socket';

const HOTSPOTS = [
  { label: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
  { label: 'Karol Bagh', lat: 28.6514, lng: 77.1907 },
  { label: 'AIIMS Circle', lat: 28.5679, lng: 77.209 },
  { label: 'Lajpat Nagar', lat: 28.5677, lng: 77.2433 },
];

const CallerPage = ({ selectedFocusHospital, onNotify }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { hospitals, nearbyHospitals, ambulances, emergencies, activeEmergencyId } = useSelector(
    (state) => state.dispatch
  );

  const [pickupLatLng, setPickupLatLng] = useState([28.6315, 77.2167]);
  const [pickupLabel, setPickupLabel] = useState('Connaught Place');
  const [bedType, setBedType] = useState('icu');
  const [radiusKm, setRadiusKm] = useState(25);
  const [onlyAvailable, setOnlyAvailable] = useState(true);

  const [form, setForm] = useState({
    callerName: user?.name || 'Vishal Caller',
    callerPhone: user?.phone || '9876543210',
    symptoms: '',
    severity: 'HIGH',
    preferredHospitalId: '',
  });

  const [dispatching, setDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState('');
  const [hospitalRoute, setHospitalRoute] = useState([]);
  const [ambulanceRoute, setAmbulanceRoute] = useState([]);

  const activeEmergency =
    emergencies.find((e) => e.emergencyId === activeEmergencyId) ||
    emergencies.find((e) => !['completed', 'cancelled'].includes(e.status));

  useEffect(() => {
    if (selectedFocusHospital) {
      const [lng, lat] = selectedFocusHospital.location.coordinates;
      setPickupLatLng([lat, lng]);
      setPickupLabel(selectedFocusHospital.name);
      setForm((prev) => ({ ...prev, preferredHospitalId: selectedFocusHospital.id }));
    }
  }, [selectedFocusHospital]);

  useEffect(() => {
    dispatch(
      fetchNearbyHospitals({
        lat: pickupLatLng[0],
        lng: pickupLatLng[1],
        bedType,
        radiusKm,
        onlyAvailable,
      })
    );
  }, [dispatch, pickupLatLng, bedType, radiusKm, onlyAvailable, hospitals]);

  useEffect(() => {
    if (!activeEmergency) {
      setHospitalRoute([]);
      setAmbulanceRoute([]);
      return;
    }

    const socket = getSocket();
    socket.emit('room:join', { emergencyId: activeEmergency.emergencyId });

    const assignedHospital = hospitals.find((h) => h.id === activeEmergency.assignedHospitalId);
    const assignedAmb = ambulances.find((a) => a.id === activeEmergency.assignedAmbulanceId);
    const [pLng, pLat] = activeEmergency.pickupLocation.coordinates;

    if (assignedHospital) {
      const [hLng, hLat] = assignedHospital.location.coordinates;
      fetchRoadRoute([pLat, pLng], [hLat, hLng]).then((res) => setHospitalRoute(res.path));
    }

    if (assignedAmb) {
      const [aLng, aLat] = assignedAmb.location.coordinates;
      const target =
        ['patient_picked_up', 'en_route_hospital', 'arrived_er'].includes(activeEmergency.status) &&
        assignedHospital
          ? [assignedHospital.location.coordinates[1], assignedHospital.location.coordinates[0]]
          : [pLat, pLng];
      fetchRoadRoute([aLat, aLng], target).then((res) => setAmbulanceRoute(res.path));
    }
  }, [activeEmergency, hospitals, ambulances]);

  const totalOpenIcu = hospitals.reduce((s, h) => s + (h.beds?.icuAvailable || 0), 0);
  const totalOpenO2 = hospitals.reduce((s, h) => s + (h.beds?.oxygenAvailable || 0), 0);
  const readyAmbs = ambulances.filter((a) => a.status === 'available').length;
  const activeEmgCount = emergencies.filter(
    (e) => !['completed', 'cancelled'].includes(e.status)
  ).length;

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickupLatLng([
          Number(pos.coords.latitude.toFixed(5)),
          Number(pos.coords.longitude.toFixed(5)),
        ]);
        setPickupLabel('Current Browser GPS');
      },
      () => {
        setDispatchError('Browser GPS unavailable. Click anywhere on the map to set pickup.');
      }
    );
  };

  const handleApplyTriage = (triageData) => {
    setBedType(triageData.requiredBedType);
    setForm((prev) => ({
      ...prev,
      symptoms: triageData.symptoms,
      severity: triageData.severity,
      preferredHospitalId: triageData.preferredHospitalId,
    }));
    if (onNotify) onNotify('Clinical triage assessment applied to dispatch form');
  };

  const handleRequestDispatch = async (e) => {
    e.preventDefault();
    setDispatchError('');
    try {
      setDispatching(true);
      const res = await dispatch(
        dispatchEmergency({
          callerName: form.callerName,
          callerPhone: form.callerPhone,
          symptoms: form.symptoms,
          severity: form.severity,
          requiredBedType: bedType,
          lat: pickupLatLng[0],
          lng: pickupLatLng[1],
          pickupLabel,
          preferredHospitalId: form.preferredHospitalId,
        })
      ).unwrap();
      dispatch(setActiveEmergencyId(res.emergency.emergencyId));
      if (onNotify) {
        onNotify(
          `Dispatched ${res.ambulance.vehicleNumber} -> ${res.hospital.name}`
        );
      }
    } catch (errMsg) {
      setDispatchError(typeof errMsg === 'string' ? errMsg : 'Could not dispatch ambulance');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatsCard
          title="Open ICU Beds"
          value={totalOpenIcu}
          subtitle={`Across ${hospitals.length} ER facilities`}
          subtitleType="positive"
          icon={BedDouble}
          iconColor="bg-emerald-600"
        />
        <StatsCard
          title="Open Oxygen Beds"
          value={totalOpenO2}
          subtitle="Live ER telemetry sync"
          subtitleType="neutral"
          icon={Activity}
          iconColor="bg-blue-600"
        />
        <StatsCard
          title="Ready Ambulances"
          value={`${readyAmbs} / ${ambulances.length}`}
          subtitle="GPS units standby"
          subtitleType={readyAmbs > 0 ? 'positive' : 'negative'}
          icon={Ambulance}
          iconColor="bg-indigo-600"
        />
        <StatsCard
          title="Active Emergencies"
          value={activeEmgCount}
          subtitle={activeEmergency ? `Tracking ${activeEmergency.emergencyId}` : 'No active trips'}
          subtitleType={activeEmgCount > 0 ? 'warning' : 'neutral'}
          icon={Siren}
          iconColor="bg-rose-600"
        />
      </div>

      {activeEmergency && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-rose-200 dark:border-rose-800/70 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-900/30 text-rose-600">
                <Ambulance className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900 dark:text-white">
                  Active Dispatch: {activeEmergency.emergencyId}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {activeEmergency.assignedVehicleNumber} ({activeEmergency.driverName}) &rarr;{' '}
                  {activeEmergency.assignedHospitalName}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-xs font-bold uppercase">
                {activeEmergency.status.replace(/_/g, ' ')}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-bold">
                ETA ~{activeEmergency.etaMinutes} min
              </span>
              <Link
                to="/driver"
                className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                Open Driver Console
              </Link>
            </div>
          </div>

          {activeEmergency.preArrivalAlert?.sent && (
            <div className="mt-3 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200">
              ER Pre-Arrival Alert Sent ({activeEmergency.preArrivalAlert.etaMinutes} min ETA) —{' '}
              {activeEmergency.preArrivalAlert.acknowledged
                ? 'Acknowledged by Hospital ER'
                : 'Waiting for ER acknowledgment'}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          <LiveRoutingMap
            center={pickupLatLng}
            pickupLatLng={pickupLatLng}
            onPickupSelect={(coords) => {
              setPickupLatLng(coords);
              setPickupLabel(`Pinned (${coords[0]}, ${coords[1]})`);
            }}
            hospitals={hospitals}
            ambulances={ambulances}
            routePath={hospitalRoute}
            ambulanceRoutePath={ambulanceRoute}
            assignedHospitalId={activeEmergency?.assignedHospitalId || ''}
          />

          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-4.5 h-4.5 text-blue-600" />
                  <span>Nearest Hospitals (2dsphere Proximity)</span>
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Sorted by live distance from {pickupLabel} within {radiusKm} km
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bedType}
                  onChange={(e) => setBedType(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs font-medium text-gray-700 dark:text-gray-200"
                >
                  <option value="icu">ICU Beds</option>
                  <option value="oxygen">Oxygen Beds</option>
                  <option value="ventilator">Ventilator Beds</option>
                  <option value="general">General Beds</option>
                </select>

                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs font-medium text-gray-700 dark:text-gray-200"
                >
                  <option value={5}>5 km</option>
                  <option value={15}>15 km</option>
                  <option value={25}>25 km</option>
                  <option value={50}>50 km</option>
                </select>

                <label className="inline-flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300 px-2">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                  />
                  <span>Open only</span>
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700">
                    <th className="px-5 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Hospital
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Distance / ETA
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      ICU
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider hidden sm:table-cell">
                      Oxygen
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider hidden md:table-cell">
                      Ventilator
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Route
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/70">
                  {nearbyHospitals.map((h) => {
                    const isSelected = form.preferredHospitalId === h.id;
                    return (
                      <tr
                        key={h.id}
                        className={`hover:bg-blue-50/40 dark:hover:bg-gray-700/40 transition-colors ${
                          isSelected ? 'bg-blue-50/70 dark:bg-blue-900/20' : ''
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="text-sm font-semibold text-gray-900 dark:text-white">
                            {h.name}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">{h.address}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <span className="text-sm font-semibold text-gray-900 dark:text-white">
                            {h.distanceKm} km
                          </span>
                          <div className="text-xs text-blue-600 dark:text-blue-400">
                            ~{h.etaMinutes} min
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-bold ${
                              h.beds.icuAvailable > 0
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                            }`}
                          >
                            {h.beds.icuAvailable}/{h.beds.icuTotal}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap text-sm font-medium text-gray-700 dark:text-gray-300 hidden sm:table-cell">
                          {h.beds.oxygenAvailable}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap text-sm font-medium text-gray-700 dark:text-gray-300 hidden md:table-cell">
                          {h.beds.ventilatorAvailable}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={h.matchingBeds <= 0}
                            onClick={() =>
                              setForm((prev) => ({ ...prev, preferredHospitalId: h.id }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              isSelected
                                ? 'bg-blue-600 text-white'
                                : 'border border-gray-200 dark:border-gray-600 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700'
                            } disabled:opacity-40`}
                          >
                            {isSelected ? 'Target' : 'Select'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="xl:col-span-4 space-y-5">
          <TriageAssistantPanel pickupLatLng={pickupLatLng} onApplyTriage={handleApplyTriage} />

          <form
            onSubmit={handleRequestDispatch}
            className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center gap-2">
              <Navigation className="w-4.5 h-4.5 text-rose-600" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                Request Emergency Ambulance
              </h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Click on the map or choose a quick zone to set pickup location.
            </p>

            <div className="flex flex-wrap gap-1.5">
              {HOTSPOTS.map((spot) => (
                <button
                  key={spot.label}
                  type="button"
                  onClick={() => {
                    setPickupLatLng([spot.lat, spot.lng]);
                    setPickupLabel(spot.label);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-700/70 hover:bg-gray-200 dark:hover:bg-gray-700 text-[11px] font-medium text-gray-700 dark:text-gray-200"
                >
                  {spot.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleUseBrowserGps}
                className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1"
              >
                <MapPin className="w-3 h-3" />
                <span>My GPS</span>
              </button>
            </div>

            <div className="px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300">
              Pickup: <strong>{pickupLabel}</strong> ({pickupLatLng[0]}, {pickupLatLng[1]})
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                  Caller Name
                </label>
                <input
                  type="text"
                  required
                  value={form.callerName}
                  onChange={(e) => setForm({ ...form, callerName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  required
                  value={form.callerPhone}
                  onChange={(e) => setForm({ ...form, callerPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                  Required Bed
                </label>
                <select
                  value={bedType}
                  onChange={(e) => setBedType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
                >
                  <option value="icu">ICU Bed</option>
                  <option value="oxygen">Oxygen Bed</option>
                  <option value="ventilator">Ventilator Bed</option>
                  <option value="general">General Bed</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                  Severity
                </label>
                <select
                  value={form.severity}
                  onChange={(e) => setForm({ ...form, severity: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
                >
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MODERATE">MODERATE</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                Emergency Symptoms / Notes
              </label>
              <textarea
                rows={2}
                required
                placeholder="Describe condition (e.g. chest pain, road trauma)"
                value={form.symptoms}
                onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
              />
            </div>

            {dispatchError && <p className="text-xs font-semibold text-rose-600">{dispatchError}</p>}

            <button
              type="submit"
              disabled={dispatching}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {dispatching ? 'Dispatching Nearest Unit...' : 'Dispatch Ambulance & Reserve Bed'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};

export default CallerPage;
