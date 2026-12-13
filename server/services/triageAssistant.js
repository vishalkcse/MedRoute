const { haversineDistanceKm, estimateEtaMinutes, getAvailableBedCount } = require('./geoService');

const CLINICAL_RULES = [
  {
    keywords: ['chest', 'heart', 'cardiac', 'attack', 'palpitation', 'angina', 'collapse'],
    severity: 'CRITICAL',
    requiredBedType: 'icu',
    preferredAmbulanceType: 'Cardiac',
    conditionLabel: 'Suspected Acute Cardiac Emergency',
    firstAidSteps: [
      'Keep the patient seated or semi-reclined and calm; loosen tight clothing.',
      'Do not allow the patient to walk or exert physical effort.',
      'If conscious and not allergic, chew one 300mg aspirin while waiting for ambulance.',
      'Begin chest compressions (CPR) immediately if the patient becomes unresponsive and stops breathing.'
    ]
  },
  {
    keywords: ['breath', 'oxygen', 'asthma', 'choking', 'spo2', 'suffocat', 'lung', 'respirat'],
    severity: 'CRITICAL',
    requiredBedType: 'ventilator',
    fallbackBedType: 'oxygen',
    preferredAmbulanceType: 'ALS',
    conditionLabel: 'Acute Respiratory Distress / Hypoxia',
    firstAidSteps: [
      'Keep the patient upright in a tripod sitting position to maximize lung expansion.',
      'Ensure fresh airflow and loosen collars or belts.',
      'If prescribed, assist with rescue inhaler; avoid laying the patient flat.'
    ]
  },
  {
    keywords: ['accident', 'bleed', 'fracture', 'head', 'trauma', 'crash', 'unconscious', 'stroke', 'seizure'],
    severity: 'CRITICAL',
    requiredBedType: 'icu',
    preferredAmbulanceType: 'ALS',
    conditionLabel: 'Severe Trauma / Neurological Emergency',
    firstAidSteps: [
      'Do not move the neck or spine unless there is immediate fire or traffic danger.',
      'Apply firm, continuous direct pressure on active bleeding with a clean cloth.',
      'If unconscious but breathing, place gently in the lateral recovery position and clear airway.'
    ]
  },
  {
    keywords: ['burn', 'poison', 'snake', 'allergy', 'anaphylaxis', 'swelling', 'sugar', 'diabetic'],
    severity: 'HIGH',
    requiredBedType: 'oxygen',
    preferredAmbulanceType: 'ALS',
    conditionLabel: 'Acute Medical / Systemic Emergency',
    firstAidSteps: [
      'For burns, cool under clean running water for 15 minutes; do not apply ice or ointments.',
      'Keep note of any ingested substance, medication, or allergy trigger for the ER team.',
      'Monitor consciousness and breathing continuously until paramedics arrive.'
    ]
  }
];

function classifySymptomsRuleBased(symptomsText = '') {
  const normalized = symptomsText.toLowerCase();

  for (const rule of CLINICAL_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return {
        severity: rule.severity,
        requiredBedType: rule.requiredBedType,
        fallbackBedType: rule.fallbackBedType || 'oxygen',
        preferredAmbulanceType: rule.preferredAmbulanceType,
        conditionLabel: rule.conditionLabel,
        firstAidSteps: rule.firstAidSteps
      };
    }
  }

  return {
    severity: 'MODERATE',
    requiredBedType: 'general',
    fallbackBedType: 'oxygen',
    preferredAmbulanceType: 'BLS',
    conditionLabel: 'General Emergency Evaluation',
    firstAidSteps: [
      'Keep the patient comfortable and monitor breathing and responsiveness.',
      'Keep identity documents and current medication list ready for ambulance handover.'
    ]
  };
}

async function generateOptionalGeminiSummary(symptoms, triage, topHospital) {
  const apiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim();
  if (!apiKey) return null;

  try {
    const prompt = [
      'You are an emergency medical dispatch assistant.',
      `Caller symptoms: "${symptoms}".`,
      `Classified severity: ${triage.severity}, recommended bed: ${triage.requiredBedType.toUpperCase()}.`,
      topHospital
        ? `Nearest available hospital: ${topHospital.name} (${topHospital.distanceKm} km, ~${topHospital.etaMinutes} min ETA, ${topHospital.matchingBeds} ${triage.requiredBedType.toUpperCase()} beds open).`
        : 'No matching hospital found within search radius.',
      'Provide a concise 2-sentence dispatch brief for the caller and ER coordinator. Plain text only, no markdown.'
    ].join(' ');

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    if (!response.ok) return null;
    const json = await response.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || null;
  } catch {
    return null;
  }
}

async function analyzeEmergencyWithAssistant({ symptoms, coordinates, hospitals }) {
  const triage = classifySymptomsRuleBased(symptoms);

  let ranked = hospitals
    .filter((h) => h.acceptingEmergencies !== false)
    .map((h) => {
      const distanceKm = haversineDistanceKm(coordinates, h.location.coordinates);
      const matchingBeds = getAvailableBedCount(h, triage.requiredBedType);
      return {
        id: h.id,
        name: h.name,
        address: h.address,
        traumaLevel: h.traumaLevel,
        distanceKm,
        etaMinutes: estimateEtaMinutes(distanceKm),
        matchingBeds,
        beds: h.beds
      };
    })
    .filter((h) => h.matchingBeds > 0)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  let effectiveBedType = triage.requiredBedType;
  if (ranked.length === 0 && triage.fallbackBedType) {
    effectiveBedType = triage.fallbackBedType;
    ranked = hospitals
      .filter((h) => h.acceptingEmergencies !== false)
      .map((h) => {
        const distanceKm = haversineDistanceKm(coordinates, h.location.coordinates);
        const matchingBeds = getAvailableBedCount(h, effectiveBedType);
        return {
          id: h.id,
          name: h.name,
          address: h.address,
          traumaLevel: h.traumaLevel,
          distanceKm,
          etaMinutes: estimateEtaMinutes(distanceKm),
          matchingBeds,
          beds: h.beds
        };
      })
      .filter((h) => h.matchingBeds > 0)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }

  const topHospital = ranked[0] || null;
  const geminiSummary = await generateOptionalGeminiSummary(symptoms, triage, topHospital);

  const summary =
    geminiSummary ||
    (topHospital
      ? `Triage assessed ${triage.conditionLabel} (${triage.severity}). Recommended ${effectiveBedType.toUpperCase()} bed at ${topHospital.name} (${topHospital.distanceKm} km away, ~${topHospital.etaMinutes} min ETA, ${topHospital.matchingBeds} beds available).`
      : `Triage assessed ${triage.conditionLabel} (${triage.severity}). No immediate ${effectiveBedType.toUpperCase()} beds reported nearby; dispatching priority ER coordination.`);

  return {
    conditionLabel: triage.conditionLabel,
    severity: triage.severity,
    recommendedBedType: effectiveBedType,
    preferredAmbulanceType: triage.preferredAmbulanceType,
    firstAidSteps: triage.firstAidSteps,
    recommendedHospital: topHospital,
    alternativeHospitals: ranked.slice(1, 3),
    summary,
    engine: geminiSummary ? 'gemini+clinical-rules' : 'clinical-triage-engine'
  };
}

module.exports = {
  analyzeEmergencyWithAssistant
};
