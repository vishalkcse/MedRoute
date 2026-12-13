import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { BedDouble, BellRing, Building2, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { loginUser } from '../../redux/slices/authSlice';
import { upsertEmergencyLive, upsertHospitalLive } from '../../redux/slices/dispatchSlice';
import { getSocket } from '../../services/socket';

const BED_TYPES = [
  { key: 'icuAvailable', totalKey: 'icuTotal', label: 'ICU Beds' },
  { key: 'oxygenAvailable', totalKey: 'oxygenTotal', label: 'Oxygen Beds' },
  { key: 'ventilatorAvailable', totalKey: 'ventilatorTotal', label: 'Ventilator Beds' },
  { key: 'generalAvailable', totalKey: 'generalTotal', label: 'General Beds' },
];

const HospitalErPage = ({ onNotify }) => {
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { hospitals, emergencies } = useSelector((state) => state.dispatch);

  const [selectedHospId, setSelectedHospId] = useState('');
  const [feedback, setFeedback] = useState('');

  const hasAccess = isAuthenticated && ['hospital_er', 'admin'].includes(user?.role);

  const activeHospital =
    hospitals.find((h) => h.id === selectedHospId) ||
    hospitals.find((h) => h.id === user?.hospitalId) ||
    hospitals[0] ||
    null;

  useEffect(() => {
    if (!activeHospital) return;
    const socket = getSocket();
    socket.emit('room:join', { hospitalId: activeHospital.id });
  }, [activeHospital]);

  const handleDemoErLogin = () => {
    dispatch(loginUser({ email: 'er@aiims.medroute.in', password: 'Demo@123' }));
  };

  const handleBedAdjust = async (bedKey, totalKey, delta) => {
    if (!activeHospital) return;
    const currentVal = activeHospital.beds[bedKey] || 0;
    const maxVal = activeHospital.beds[totalKey] || 999;
    const nextVal = Math.max(0, Math.min(maxVal, currentVal + delta));

    try {
      const { data } = await api.patch(`/hospitals/${activeHospital.id}/beds`, {
        beds: { [bedKey]: nextVal },
      });
      dispatch(upsertHospitalLive(data.hospital));
      const msg = `Updated ${bedKey} to ${nextVal} and broadcasted via Socket.io.`;
      setFeedback(msg);
      if (onNotify) onNotify(msg);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to update bed count');
    }
  };

  const handleToggleAccepting = async () => {
    if (!activeHospital) return;
    try {
      const { data } = await api.patch(`/hospitals/${activeHospital.id}/beds`, {
        acceptingEmergencies: !activeHospital.acceptingEmergencies,
      });
      dispatch(upsertHospitalLive(data.hospital));
      const msg = data.hospital.acceptingEmergencies
        ? 'Hospital is accepting incoming emergencies.'
        : 'Hospital switched to diversion status.';
      setFeedback(msg);
      if (onNotify) onNotify(msg);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Update failed');
    }
  };

  const handleAcknowledgeAlert = async (emergencyId) => {
    try {
      const { data } = await api.post(`/emergencies/${emergencyId}/acknowledge-alert`);
      dispatch(upsertEmergencyLive(data.emergency));
      const msg = `Pre-arrival alert acknowledged for ${emergencyId}.`;
      setFeedback(msg);
      if (onNotify) onNotify(msg);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to acknowledge alert');
    }
  };

  if (!hasAccess) {
    return (
      <div className="max-w-lg mx-auto mt-10 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-8 text-center space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          Hospital ER Desk Portal
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Sign in with a Hospital ER Desk or Admin account to update real-time bed counts and
          acknowledge inbound ambulance pre-arrival alerts.
        </p>
        <button
          type="button"
          onClick={handleDemoErLogin}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
        >
          Sign in as Demo AIIMS ER Desk
        </button>
      </div>
    );
  }

  const inboundEmergencies = activeHospital
    ? emergencies.filter(
        (e) =>
          e.assignedHospitalId === activeHospital.id &&
          !['completed', 'cancelled'].includes(e.status)
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">
              {activeHospital ? activeHospital.name : 'Hospital ER Desk'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">{activeHospital?.address}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={activeHospital?.id || ''}
            onChange={(e) => setSelectedHospId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs font-medium text-gray-800 dark:text-gray-200"
          >
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          {activeHospital && (
            <button
              type="button"
              onClick={handleToggleAccepting}
              className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors ${
                activeHospital.acceptingEmergencies
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {activeHospital.acceptingEmergencies
                ? 'Accepting Emergencies'
                : 'On Diversion (Paused)'}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-800 dark:text-blue-200">
          {feedback}
        </div>
      )}

      {activeHospital && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {BED_TYPES.map((item) => {
            const avail = activeHospital.beds[item.key] ?? 0;
            const total = activeHospital.beds[item.totalKey] ?? 0;
            return (
              <div
                key={item.key}
                className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    {item.label}
                  </span>
                  <BedDouble className="w-4 h-4 text-gray-400" />
                </div>
                <div className="flex items-baseline gap-2">
                  <strong
                    className={`text-3xl font-bold ${
                      avail === 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {avail}
                  </strong>
                  <span className="text-xs text-gray-500 dark:text-gray-400">/ {total} total</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleBedAdjust(item.key, item.totalKey, -1)}
                    className="py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200"
                  >
                    -1 Occupied
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBedAdjust(item.key, item.totalKey, 1)}
                    className="py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200"
                  >
                    +1 Freed
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-600">
            <BellRing className="w-4.5 h-4.5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              Inbound Ambulances &amp; Pre-Arrival Alerts ({inboundEmergencies.length})
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Synchronized live with dispatched units
            </p>
          </div>
        </div>

        {inboundEmergencies.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No ambulances currently inbound to this hospital.
          </p>
        ) : (
          <div className="space-y-3">
            {inboundEmergencies.map((em) => (
              <div
                key={em.emergencyId}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  em.preArrivalAlert?.sent
                    ? 'border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-900/20'
                    : 'border-gray-200 dark:border-gray-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm text-gray-900 dark:text-white">
                    <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-[10px] font-bold uppercase mr-2">
                      {em.severity}
                    </span>
                    <strong>{em.emergencyId}</strong> &middot; {em.assignedVehicleNumber} (
                    {em.driverName})
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-bold">
                    ETA ~{em.etaMinutes} min &middot; {em.requiredBedType.toUpperCase()} Reserved
                  </span>
                </div>

                <p className="text-xs text-gray-700 dark:text-gray-300">
                  <strong>Patient:</strong> {em.callerName} ({em.callerPhone}) &mdash; {em.symptoms}
                </p>

                {em.preArrivalAlert?.sent && (
                  <div className="px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border-l-4 border-rose-600 text-xs text-gray-800 dark:text-gray-200">
                    <strong>Pre-Arrival Vitals:</strong> {em.preArrivalAlert.vitalsNote}
                  </div>
                )}

                <div>
                  {em.preArrivalAlert?.sent ? (
                    em.preArrivalAlert.acknowledged ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>ER Ready &amp; Acknowledged</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAcknowledgeAlert(em.emergencyId)}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                      >
                        Acknowledge Pre-Arrival Alert
                      </button>
                    )
                  ) : (
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Awaiting driver pre-arrival alert
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default HospitalErPage;
