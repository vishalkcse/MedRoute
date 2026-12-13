import React, { useState } from 'react';
import { Stethoscope, ArrowRight } from 'lucide-react';
import api from '../../services/api';

const QUICK_SYMPTOMS = [
  'Severe chest pain, sweating, and left arm numbness',
  'Difficulty breathing and oxygen saturation below 88%',
  'Road accident with head trauma and heavy bleeding',
  'High fever and mild dehydration',
];

const TriageAssistantPanel = ({ pickupLatLng, onApplyTriage }) => {
  const [symptomsInput, setSymptomsInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const runTriage = async (textOverride = '') => {
    const queryText = (textOverride || symptomsInput).trim();
    if (!queryText) {
      setError('Enter patient symptoms to evaluate clinical priority.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const { data } = await api.post('/emergencies/triage/assist', {
        symptoms: queryText,
        lat: pickupLatLng[0],
        lng: pickupLatLng[1],
      });
      setResult({ ...data, inputSymptoms: queryText });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to run clinical triage check.');
    } finally {
      setLoading(false);
    }
  };

  const severityClasses =
    result?.severity === 'CRITICAL'
      ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
      : result?.severity === 'HIGH'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
      : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300';

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm space-y-3">
      <div className="flex items-center gap-2.5">
        <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
          <Stethoscope className="w-4.5 h-4.5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            Clinical Triage &amp; Bed Matcher
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Determine urgency, bed requirement, and pre-arrival first aid
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_SYMPTOMS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              setSymptomsInput(preset);
              runTriage(preset);
            }}
            className="text-left text-[11px] px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-700/70 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-600 transition-colors"
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <textarea
          rows={2}
          placeholder="Describe patient symptoms (e.g. chest pain, low SpO2, trauma)..."
          value={symptomsInput}
          onChange={(e) => setSymptomsInput(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => runTriage()}
          className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
        >
          {loading ? 'Evaluating Symptoms...' : 'Run Clinical Triage'}
        </button>
      </div>

      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

      {result && (
        <div className="pt-3 border-t border-gray-200 dark:border-gray-700 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${severityClasses}`}>
              {result.severity}
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
              Bed: {result.recommendedBedType}
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              Unit: {result.preferredAmbulanceType}
            </span>
          </div>

          <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
            {result.summary}
          </p>

          {result.recommendedHospital && (
            <div className="text-xs bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-2 text-blue-900 dark:text-blue-200">
              <strong>Nearest Match:</strong> {result.recommendedHospital.name} (
              {result.recommendedHospital.distanceKm} km &middot; ~
              {result.recommendedHospital.etaMinutes} min &middot;{' '}
              {result.recommendedHospital.matchingBeds} open)
            </div>
          )}

          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 text-xs text-amber-950 dark:text-amber-200">
            <strong className="block mb-1">Pre-Ambulance First Aid:</strong>
            <ul className="list-disc pl-4 space-y-0.5">
              {result.firstAidSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() =>
              onApplyTriage({
                symptoms: result.inputSymptoms,
                severity: result.severity,
                requiredBedType: result.recommendedBedType,
                preferredHospitalId: result.recommendedHospital?.id || '',
              })
            }
            className="w-full py-2 rounded-lg border border-blue-200 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>Apply Assessment to Dispatch Form</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};

export default TriageAssistantPanel;
