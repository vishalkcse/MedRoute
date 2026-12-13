import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { BellRing, Clock, Navigation, Play, Square, Truck } from 'lucide-react';
import LiveRoutingMap from '../../components/Map/LiveRoutingMap';
import { StatsCard } from '../../components/Common/StatsCard';
import api from '../../services/api';
import { loginUser } from '../../redux/slices/authSlice';
import { upsertEmergencyLive } from '../../redux/slices/dispatchSlice';
import { fetchRoadRoute } from '../../services/routingService';
import { getSocket } from '../../services/socket';

const TRIP_STAGES = [
  { id: 'en_route_patient', label: 'En Route to Patient' },
  { id: 'patient_picked_up', label: 'Patient Picked Up' },
  { id: 'en_route_hospital', label: 'En Route to Hospital' },
  { id: 'arrived_er', label: 'Arrived at ER' },
  { id: 'completed', label: 'Complete & Release Unit' },
];

const DriverPage = ({ onNotify }) => {
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { hospitals, ambulances, emergencies } = useSelector((state) => state.dispatch);

  const [selectedId, setSelectedId] = useState('');
  const [vitalsNote, setVitalsNote] = useState(
    'BP 100/70, SpO2 91%, Conscious - Prepare Trauma Bay'
  );
  const [simulating, setSimulating] = useState(false);
  const [routePath, setRoutePath] = useState([]);
  const [actionMsg, setActionMsg] = useState('');
  const simTimerRef = useRef(null);

  const hasAccess = isAuthenticated && ['driver', 'admin'].includes(user?.role);

  const activeEmergencies = emergencies.filter(
    (e) => !['completed', 'cancelled'].includes(e.status)
  );

  const currentTrip =
    activeEmergencies.find((e) => e.emergencyId === selectedId) ||
    activeEmergencies.find((e) => e.assignedAmbulanceId === user?.ambulanceId) ||
    activeEmergencies[0] ||
    null;

  const assignedAmbulance = currentTrip
    ? ambulances.find((a) => a.id === currentTrip.assignedAmbulanceId)
    : null;
  const assignedHospital = currentTrip
    ? hospitals.find((h) => h.id === currentTrip.assignedHospitalId)
    : null;

  useEffect(() => {
    if (!currentTrip || !assignedHospital) {
      setRoutePath([]);
      return;
    }
    const [pLng, pLat] = currentTrip.pickupLocation.coordinates;
    const [hLng, hLat] = assignedHospital.location.coordinates;
    fetchRoadRoute([pLat, pLng], [hLat, hLng]).then((res) => setRoutePath(res.path));

    const socket = getSocket();
    socket.emit('room:join', { emergencyId: currentTrip.emergencyId });
  }, [currentTrip, assignedHospital]);

  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
    };
  }, []);

  const handleDemoDriverLogin = () => {
    dispatch(loginUser({ email: 'driver@medroute.in', password: 'Demo@123' }));
  };

  const handleStatusChange = async (status) => {
    if (!currentTrip) return;
    try {
      const { data } = await api.patch(`/emergencies/${currentTrip.emergencyId}/status`, {
        status,
      });
      dispatch(upsertEmergencyLive(data.emergency));
      const msg = `Trip status updated to ${status.replace(/_/g, ' ')}.`;
      setActionMsg(msg);
      if (onNotify) onNotify(msg);
      if (status === 'completed' && simTimerRef.current) {
        clearInterval(simTimerRef.current);
        setSimulating(false);
      }
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Status update failed');
    }
  };

  const handlePreArrivalAlert = async () => {
    if (!currentTrip) return;
    try {
      const { data } = await api.post(
        `/emergencies/${currentTrip.emergencyId}/pre-arrival-alert`,
        {
          vitalsNote,
          etaMinutes: currentTrip.etaMinutes,
        }
      );
      dispatch(upsertEmergencyLive(data.emergency));
      const msg = `One-tap ER Pre-Arrival Alert sent to ${currentTrip.assignedHospitalName}.`;
      setActionMsg(msg);
      if (onNotify) onNotify(msg);
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Could not send alert');
    }
  };

  const toggleLiveGpsSimulation = async () => {
    if (simulating) {
      clearInterval(simTimerRef.current);
      setSimulating(false);
      setActionMsg('Live GPS telemetry stopped.');
      return;
    }

    if (!currentTrip || !assignedAmbulance || !assignedHospital) return;

    const [aLng, aLat] = assignedAmbulance.location.coordinates;
    const [pLng, pLat] = currentTrip.pickupLocation.coordinates;
    const [hLng, hLat] = assignedHospital.location.coordinates;

    const leg1 = await fetchRoadRoute([aLat, aLng], [pLat, pLng]);
    const leg2 = await fetchRoadRoute([pLat, pLng], [hLat, hLng]);
    const fullPath = [...leg1.path, ...leg2.path];

    if (fullPath.length < 2) return;

    const stepJump = Math.max(1, Math.floor(fullPath.length / 24));
    let idx = 0;
    const socket = getSocket();

    setSimulating(true);
    setActionMsg('Streaming live GPS coordinates via Socket.io...');
    if (onNotify) onNotify('Live GPS simulation started');

    simTimerRef.current = setInterval(() => {
      if (idx >= fullPath.length) {
        clearInterval(simTimerRef.current);
        setSimulating(false);
        setActionMsg('Ambulance simulation reached destination hospital.');
        return;
      }

      const [lat, lng] = fullPath[idx];
      const remainingRatio = Math.max(0, (fullPath.length - idx) / fullPath.length);
      const etaMinutes = Math.max(
        1,
        Math.round(remainingRatio * (leg1.durationMin + leg2.durationMin))
      );

      socket.emit('driver:location_update', {
        emergencyId: currentTrip.emergencyId,
        ambulanceId: assignedAmbulance.id,
        coordinates: [lng, lat],
        speedKmh: 46,
        heading: 90,
        etaMinutes,
      });

      idx += stepJump;
    }, 1100);
  };

  if (!hasAccess) {
    return (
      <div className="max-w-lg mx-auto mt-10 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-8 text-center space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          Ambulance Driver Console
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Sign in with a Driver or Admin account to stream live GPS coordinates and trigger ER
          pre-arrival alerts.
        </p>
        <button
          type="button"
          onClick={handleDemoDriverLogin}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
        >
          Sign in as Demo Driver (DL-01-EM-101)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard
          title="Assigned Unit"
          value={currentTrip ? currentTrip.assignedVehicleNumber : 'Standby'}
          subtitle={currentTrip ? currentTrip.driverName : 'Awaiting dispatch'}
          icon={Truck}
          iconColor="bg-blue-600"
        />
        <StatsCard
          title="Estimated Arrival"
          value={currentTrip ? `${currentTrip.etaMinutes} min` : '--'}
          subtitle={currentTrip ? `${currentTrip.distanceKm} km route` : 'No active route'}
          subtitleType="warning"
          icon={Clock}
          iconColor="bg-indigo-600"
        />
        <StatsCard
          title="Telemetry Stream"
          value={simulating ? 'LIVE' : 'IDLE'}
          subtitle={simulating ? 'Broadcasting via Socket.io' : 'Click Start Live GPS'}
          subtitleType={simulating ? 'positive' : 'neutral'}
          icon={Navigation}
          iconColor={simulating ? 'bg-emerald-600' : 'bg-slate-600'}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-5">
          {!currentTrip ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-10 text-center space-y-2">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                No Active Emergency Dispatches
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Create a dispatch on the Emergency Dispatch view, then return here to run live GPS
                tracking.
              </p>
            </div>
          ) : (
            <>
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-[10px] font-bold uppercase">
                      {currentTrip.severity}
                    </span>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                      {currentTrip.emergencyId} &mdash; {currentTrip.assignedVehicleNumber}
                    </h2>
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      Patient: <strong>{currentTrip.callerName}</strong> ({currentTrip.callerPhone}
                      ) &middot; {currentTrip.symptoms}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      Destination: <strong>{currentTrip.assignedHospitalName}</strong> (Reserved{' '}
                      {currentTrip.requiredBedType.toUpperCase()} bed)
                    </p>
                  </div>

                  {activeEmergencies.length > 1 && (
                    <select
                      value={currentTrip.emergencyId}
                      onChange={(e) => setSelectedId(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs"
                    >
                      {activeEmergencies.map((em) => (
                        <option key={em.emergencyId} value={em.emergencyId}>
                          {em.emergencyId} - {em.callerName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={toggleLiveGpsSimulation}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 text-white transition-colors ${
                      simulating
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {simulating ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{simulating ? 'Stop GPS Simulation' : 'Start Live GPS Stream'}</span>
                  </button>

                  {TRIP_STAGES.map((stage) => (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => handleStatusChange(stage.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        currentTrip.status === stage.id
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-gray-900 border-transparent'
                          : 'bg-gray-50 dark:bg-gray-900/50 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      {stage.label}
                    </button>
                  ))}
                </div>

                {actionMsg && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                    {actionMsg}
                  </div>
                )}
              </div>

              <LiveRoutingMap
                center={
                  assignedAmbulance
                    ? [
                        assignedAmbulance.location.coordinates[1],
                        assignedAmbulance.location.coordinates[0],
                      ]
                    : [28.6139, 77.209]
                }
                pickupLatLng={[
                  currentTrip.pickupLocation.coordinates[1],
                  currentTrip.pickupLocation.coordinates[0],
                ]}
                hospitals={assignedHospital ? [assignedHospital] : hospitals}
                ambulances={assignedAmbulance ? [assignedAmbulance] : ambulances}
                routePath={routePath}
                assignedHospitalId={currentTrip.assignedHospitalId}
                height="410px"
              />
            </>
          )}
        </div>

        <aside className="xl:col-span-4 space-y-5">
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-600">
                <BellRing className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  One-Tap ER Pre-Arrival Alert
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Instant room push to target Hospital ER desk
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                Patient Vitals &amp; Trauma Brief
              </label>
              <textarea
                rows={3}
                value={vitalsNote}
                onChange={(e) => setVitalsNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
              />
            </div>

            <button
              type="button"
              disabled={!currentTrip}
              onClick={handlePreArrivalAlert}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-semibold transition-colors"
            >
              Send One-Tap ER Pre-Arrival Alert
            </button>

            {currentTrip?.preArrivalAlert?.sent && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 space-y-1">
                <div>
                  <strong>Alert Sent:</strong> {currentTrip.preArrivalAlert.etaMinutes} min ETA
                </div>
                <div>
                  <strong>ER Status:</strong>{' '}
                  {currentTrip.preArrivalAlert.acknowledged
                    ? 'Acknowledged by ER Desk'
                    : 'Pending ER Acknowledgment'}
                </div>
              </div>
            )}
          </div>

          {currentTrip && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3 shadow-sm">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                Dispatch Audit Timeline
              </h3>
              <ul className="space-y-2.5">
                {(currentTrip.timeline || []).map((entry, idx) => (
                  <li
                    key={idx}
                    className="border-l-2 border-blue-600 pl-3 text-xs space-y-0.5"
                  >
                    <strong className="block text-gray-900 dark:text-white capitalize">
                      {entry.status.replace(/_/g, ' ')}
                    </strong>
                    <span className="text-gray-500 dark:text-gray-400">{entry.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default DriverPage;
