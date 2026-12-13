import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Activity, Ambulance, BedDouble, Building2 } from 'lucide-react';
import { StatsCard } from '../../components/Common/StatsCard';
import api from '../../services/api';
import { loginUser } from '../../redux/slices/authSlice';
import { upsertAmbulanceLive, upsertHospitalLive } from '../../redux/slices/dispatchSlice';

const AdminOpsPage = ({ onNotify }) => {
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { hospitals, ambulances, emergencies } = useSelector((state) => state.dispatch);

  const [hospForm, setHospForm] = useState({
    name: '',
    address: '',
    phone: '',
    lat: '28.6139',
    lng: '77.2090',
    icuTotal: '10',
    oxygenTotal: '20',
  });

  const [ambForm, setAmbForm] = useState({
    vehicleNumber: '',
    driverName: '',
    driverPhone: '',
    type: 'ALS',
    lat: '28.6139',
    lng: '77.2090',
  });

  const [notice, setNotice] = useState('');

  const isAdmin = isAuthenticated && user?.role === 'admin';

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto mt-10 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-8 text-center space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          Operations Admin Control
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Sign in with an Admin account to manage city hospitals, ambulance units, and system logs.
        </p>
        <button
          type="button"
          onClick={() => dispatch(loginUser({ email: 'admin@medroute.in', password: 'Demo@123' }))}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
        >
          Sign in as Demo Admin
        </button>
      </div>
    );
  }

  const totalOpenIcu = hospitals.reduce((s, h) => s + (h.beds?.icuAvailable || 0), 0);
  const totalOpenO2 = hospitals.reduce((s, h) => s + (h.beds?.oxygenAvailable || 0), 0);
  const freeAmbs = ambulances.filter((a) => a.status === 'available').length;

  const handleAddHospital = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/hospitals', hospForm);
      dispatch(upsertHospitalLive(data.hospital));
      const msg = `Registered hospital ${data.hospital.name}.`;
      setNotice(msg);
      if (onNotify) onNotify(msg);
      setHospForm({
        name: '',
        address: '',
        phone: '',
        lat: '28.6139',
        lng: '77.2090',
        icuTotal: '10',
        oxygenTotal: '20',
      });
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to register hospital');
    }
  };

  const handleAddAmbulance = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/ambulances', ambForm);
      dispatch(upsertAmbulanceLive(data.ambulance));
      const msg = `Added ambulance unit ${data.ambulance.vehicleNumber}.`;
      setNotice(msg);
      if (onNotify) onNotify(msg);
      setAmbForm({
        vehicleNumber: '',
        driverName: '',
        driverPhone: '',
        type: 'ALS',
        lat: '28.6139',
        lng: '77.2090',
      });
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to add ambulance');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatsCard
          title="Hospitals Connected"
          value={hospitals.length}
          subtitle="2dsphere geo nodes"
          icon={Building2}
          iconColor="bg-blue-600"
        />
        <StatsCard
          title="Open ICU Beds"
          value={totalOpenIcu}
          subtitle="Live capacity"
          subtitleType="positive"
          icon={BedDouble}
          iconColor="bg-emerald-600"
        />
        <StatsCard
          title="Open Oxygen Beds"
          value={totalOpenO2}
          subtitle="Available citywide"
          icon={Activity}
          iconColor="bg-indigo-600"
        />
        <StatsCard
          title="Available Units"
          value={`${freeAmbs} / ${ambulances.length}`}
          subtitle="Fleet readiness"
          icon={Ambulance}
          iconColor="bg-orange-500"
        />
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-800 dark:text-blue-200">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleAddHospital}
          className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3 shadow-sm"
        >
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            Register Hospital Node
          </h3>
          <input
            type="text"
            required
            placeholder="Hospital Name"
            value={hospForm.name}
            onChange={(e) => setHospForm({ ...hospForm, name: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
          />
          <input
            type="text"
            required
            placeholder="Street Address"
            value={hospForm.address}
            onChange={(e) => setHospForm({ ...hospForm, address: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              placeholder="ER Phone"
              value={hospForm.phone}
              onChange={(e) => setHospForm({ ...hospForm, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
            />
            <input
              type="number"
              placeholder="ICU Capacity"
              value={hospForm.icuTotal}
              onChange={(e) => setHospForm({ ...hospForm, icuTotal: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              placeholder="Latitude"
              value={hospForm.lat}
              onChange={(e) => setHospForm({ ...hospForm, lat: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
            />
            <input
              type="text"
              required
              placeholder="Longitude"
              value={hospForm.lng}
              onChange={(e) => setHospForm({ ...hospForm, lng: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            Add Hospital
          </button>
        </form>

        <form
          onSubmit={handleAddAmbulance}
          className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3 shadow-sm"
        >
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            Register Ambulance Unit
          </h3>
          <input
            type="text"
            required
            placeholder="Vehicle Number (e.g. DL-01-EM-109)"
            value={ambForm.vehicleNumber}
            onChange={(e) => setAmbForm({ ...ambForm, vehicleNumber: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
          />
          <input
            type="text"
            required
            placeholder="Driver Name"
            value={ambForm.driverName}
            onChange={(e) => setAmbForm({ ...ambForm, driverName: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              placeholder="Driver Phone"
              value={ambForm.driverPhone}
              onChange={(e) => setAmbForm({ ...ambForm, driverPhone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
            />
            <select
              value={ambForm.type}
              onChange={(e) => setAmbForm({ ...ambForm, type: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
            >
              <option value="ALS">ALS</option>
              <option value="Cardiac">Cardiac</option>
              <option value="BLS">BLS</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Start Latitude"
              value={ambForm.lat}
              onChange={(e) => setAmbForm({ ...ambForm, lat: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
            />
            <input
              type="text"
              placeholder="Start Longitude"
              value={ambForm.lng}
              onChange={(e) => setAmbForm({ ...ambForm, lng: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            Add Ambulance
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            Recent Emergency Dispatches ({emergencies.length})
          </h3>
        </div>
        {emergencies.length === 0 ? (
          <p className="p-6 text-sm text-gray-500 dark:text-gray-400">
            No emergency dispatches recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700">
                  <th className="px-5 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Emergency ID
                  </th>
                  <th className="px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Caller
                  </th>
                  <th className="px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Bed
                  </th>
                  <th className="px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Hospital
                  </th>
                  <th className="px-4 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Ambulance
                  </th>
                  <th className="px-5 py-3 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/70">
                {emergencies.map((em) => (
                  <tr key={em.emergencyId} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                    <td className="px-5 py-3 text-xs font-bold text-gray-900 dark:text-white">
                      {em.emergencyId}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700 dark:text-gray-300">
                      {em.callerName}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold uppercase text-blue-600 dark:text-blue-400">
                      {em.requiredBedType}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700 dark:text-gray-300">
                      {em.assignedHospitalName}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700 dark:text-gray-300">
                      {em.assignedVehicleNumber}
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold capitalize text-gray-900 dark:text-white">
                      {em.status.replace(/_/g, ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminOpsPage;
