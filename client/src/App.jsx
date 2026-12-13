import React, { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Menu, Moon, RefreshCw, Search, Sun, X } from 'lucide-react';
import { Sidebar } from './components/Common/Sidebar';
import { SpotlightSearch } from './components/Common/SpotlightSearch';
import AuthDialog from './components/Auth/AuthDialog';
import CallerPage from './pages/Caller/CallerPage';
import DriverPage from './pages/Driver/DriverPage';
import HospitalErPage from './pages/Hospital/HospitalErPage';
import AdminOpsPage from './pages/Admin/AdminOpsPage';
import { restoreAuthSession } from './redux/slices/authSlice';
import {
  fetchInitialNetwork,
  pushPreArrivalAlert,
  setActiveEmergencyId,
  updateEmergencyLocationLive,
  upsertAmbulanceLive,
  upsertEmergencyLive,
  upsertHospitalLive,
} from './redux/slices/dispatchSlice';
import { getSocket } from './services/socket';

function Shell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { hospitals, ambulances, preArrivalAlerts } = useSelector((state) => state.dispatch);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [selectedFocusHospital, setSelectedFocusHospital] = useState(null);
  const [toastText, setToastText] = useState('');

  const unackCount = preArrivalAlerts.filter((a) => !a.preArrivalAlert?.acknowledged).length;

  const showToast = (msg) => {
    setToastText(msg);
    setTimeout(() => setToastText(''), 3400);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  useEffect(() => {
    dispatch(restoreAuthSession());
    dispatch(fetchInitialNetwork());

    const socket = getSocket();
    setSocketConnected(socket.connected);

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);
    const onBedsUpdated = (hospital) => {
      dispatch(upsertHospitalLive(hospital));
      setLastUpdated(new Date());
    };
    const onAmbulanceMoved = (amb) => {
      dispatch(upsertAmbulanceLive(amb));
      setLastUpdated(new Date());
    };
    const onEmergencyCreated = (emg) => {
      dispatch(upsertEmergencyLive(emg));
      setLastUpdated(new Date());
    };
    const onEmergencyUpdated = (emg) => {
      dispatch(upsertEmergencyLive(emg));
      setLastUpdated(new Date());
    };
    const onLocationUpdate = (payload) => {
      dispatch(updateEmergencyLocationLive(payload));
      setLastUpdated(new Date());
    };
    const onPreArrivalAlert = (emg) => {
      dispatch(pushPreArrivalAlert(emg));
      showToast(`ER Alert: ${emg.assignedVehicleNumber} -> ${emg.assignedHospitalName}`);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('hospital:beds_updated', onBedsUpdated);
    socket.on('ambulance:moved', onAmbulanceMoved);
    socket.on('emergency:created', onEmergencyCreated);
    socket.on('emergency:updated', onEmergencyUpdated);
    socket.on('emergency:location_update', onLocationUpdate);
    socket.on('hospital:pre_arrival_alert', onPreArrivalAlert);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('hospital:beds_updated', onBedsUpdated);
      socket.off('ambulance:moved', onAmbulanceMoved);
      socket.off('emergency:created', onEmergencyCreated);
      socket.off('emergency:updated', onEmergencyUpdated);
      socket.off('emergency:location_update', onLocationUpdate);
      socket.off('hospital:pre_arrival_alert', onPreArrivalAlert);
    };
  }, [dispatch]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await dispatch(fetchInitialNetwork());
    setLastUpdated(new Date());
    setIsRefreshing(false);
    showToast('Live network data refreshed');
  };

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900 text-slate-900 dark:text-gray-100">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        unackCount={unackCount}
      />

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[1100] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-10">
          <div className="px-4 lg:px-8 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                aria-label="Toggle navigation menu"
              >
                {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white">
                  Live Hospital Bed &amp; Emergency Ambulance Router
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Last telemetry sync: {lastUpdated.toLocaleTimeString()} &middot; Socket.io:{' '}
                  <span
                    className={
                      socketConnected
                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        : 'text-amber-600 font-semibold'
                    }
                  >
                    {socketConnected ? 'Connected' : 'Connecting'}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <Search className="w-4 h-4" />
                <span className="hidden sm:inline">Quick Search</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                aria-label="Toggle color theme"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleManualRefresh}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 text-blue-600 dark:text-blue-400 ${
                    isRefreshing ? 'animate-spin' : ''
                  }`}
                />
                <span className="hidden md:inline">Refresh</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Routes>
            <Route
              path="/"
              element={
                <CallerPage
                  selectedFocusHospital={selectedFocusHospital}
                  onNotify={showToast}
                />
              }
            />
            <Route path="/driver" element={<DriverPage onNotify={showToast} />} />
            <Route path="/hospital" element={<HospitalErPage onNotify={showToast} />} />
            <Route path="/admin" element={<AdminOpsPage onNotify={showToast} />} />
            <Route
              path="*"
              element={
                <CallerPage
                  selectedFocusHospital={selectedFocusHospital}
                  onNotify={showToast}
                />
              }
            />
          </Routes>
        </main>
      </div>

      <AuthDialog />

      <SpotlightSearch
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        hospitals={hospitals}
        ambulances={ambulances}
        onSelectHospital={(hosp) => {
          setSelectedFocusHospital(hosp);
          navigate('/');
        }}
        onSelectAmbulance={(amb) => {
          if (amb.activeEmergencyId) {
            dispatch(setActiveEmergencyId(amb.activeEmergencyId));
          }
          navigate('/driver');
        }}
      />

      {toastText && (
        <div className="fixed bottom-5 right-5 z-[2100] px-4 py-3 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-semibold shadow-xl">
          {toastText}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
