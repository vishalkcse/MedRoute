const EARTH_RADIUS_KM = 6371;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

function haversineDistanceKm(coordA, coordB) {
  const [lng1, lat1] = coordA;
  const [lng2, lat2] = coordB;

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

function estimateEtaMinutes(distanceKm, avgSpeedKmh = 38) {
  if (!distanceKm || distanceKm <= 0) return 1;
  return Math.max(1, Math.round((distanceKm / avgSpeedKmh) * 60));
}

const BED_FIELD_MAP = {
  icu: 'icuAvailable',
  oxygen: 'oxygenAvailable',
  ventilator: 'ventilatorAvailable',
  general: 'generalAvailable'
};

function getAvailableBedCount(hospital, bedType = 'icu') {
  const field = BED_FIELD_MAP[bedType] || 'icuAvailable';
  return hospital?.beds?.[field] ?? 0;
}

module.exports = {
  haversineDistanceKm,
  estimateEtaMinutes,
  BED_FIELD_MAP,
  getAvailableBedCount
};
