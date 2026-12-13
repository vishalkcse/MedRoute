import React, { useMemo, useState } from 'react';
import { Building2, Ambulance, Search, X } from 'lucide-react';

export function SpotlightSearch({
  isOpen,
  onClose,
  hospitals = [],
  ambulances = [],
  onSelectHospital,
  onSelectAmbulance,
}) {
  const [query, setQuery] = useState('');

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const hospitalMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return hospitals.slice(0, 5);
    return hospitals
      .filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          h.address.toLowerCase().includes(q) ||
          (h.specialties || []).some((s) => s.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [hospitals, query]);

  const ambulanceMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ambulances.slice(0, 3);
    return ambulances
      .filter(
        (a) =>
          a.vehicleNumber.toLowerCase().includes(q) ||
          a.driverName.toLowerCase().includes(q) ||
          a.type.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [ambulances, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[2000] bg-black/50 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-200 dark:border-gray-700">
          <Search className="w-5 h-5 text-gray-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hospitals, specialties, or ambulance units..."
            className="flex-1 bg-transparent text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none text-sm"
          />
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-88 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
          {hospitalMatches.length === 0 && ambulanceMatches.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
              No matching hospitals or ambulance units found.
            </div>
          ) : (
            <>
              {hospitalMatches.map((hosp) => (
                <button
                  key={hosp.id}
                  type="button"
                  onClick={() => {
                    onSelectHospital(hosp);
                    handleClose();
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-blue-50/60 dark:hover:bg-gray-700/60 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                        {hosp.name}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {hosp.address}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <span
                      className={`text-xs font-bold ${
                        hosp.beds.icuAvailable > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      ICU: {hosp.beds.icuAvailable}/{hosp.beds.icuTotal}
                    </span>
                    <p className="text-[11px] text-gray-400">O2: {hosp.beds.oxygenAvailable}</p>
                  </div>
                </button>
              ))}

              {ambulanceMatches.map((amb) => (
                <button
                  key={amb.id}
                  type="button"
                  onClick={() => {
                    onSelectAmbulance(amb);
                    handleClose();
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-blue-50/60 dark:hover:bg-gray-700/60 text-left transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                      <Ambulance className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {amb.vehicleNumber} ({amb.type})
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Driver: {amb.driverName}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md ${
                      amb.status === 'available'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                    }`}
                  >
                    {amb.status}
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
