export async function fetchRoadRoute(startLatLng, endLatLng) {
  const [startLat, startLng] = startLatLng;
  const [endLat, endLng] = endLatLng;

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('OSRM request failed');

    const data = await response.json();
    const route = data?.routes?.[0];
    if (!route) throw new Error('No OSRM route returned');

    const path = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    return {
      path,
      distanceKm: Number((route.distance / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      source: 'osrm'
    };
  } catch {
    const steps = 16;
    const path = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      path.push([
        startLat + (endLat - startLat) * t,
        startLng + (endLng - startLng) * t
      ]);
    }
    const distanceKm = haversineKm([startLat, startLng], [endLat, endLng]);
    return {
      path,
      distanceKm,
      durationMin: Math.max(1, Math.round((distanceKm / 36) * 60)),
      source: 'fallback-direct'
    };
  }
}

export function haversineKm([lat1, lng1], [lat2, lng2]) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}
