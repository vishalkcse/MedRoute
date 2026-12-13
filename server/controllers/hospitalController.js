const { v4: uuidv4 } = require('uuid');
const Hospital = require('../models/Hospital');
const { isMongoReady } = require('../config/db');
const { getStore, persistStore } = require('../data/dataStore');
const {
  BED_FIELD_MAP,
  estimateEtaMinutes,
  getAvailableBedCount,
  haversineDistanceKm
} = require('../services/geoService');

async function getHospitals(req, res) {
  try {
    const hospitals = isMongoReady()
      ? await Hospital.find({}).lean()
      : getStore().hospitals;
    return res.json({ hospitals });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function searchNearbyHospitals(req, res) {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = Number(req.query.radiusKm || 35);
    const bedType = req.query.bedType || 'icu';
    const onlyAvailable = req.query.onlyAvailable !== 'false';

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ message: 'Valid lat and lng query parameters are required' });
    }

    const bedField = BED_FIELD_MAP[bedType] || 'icuAvailable';

    if (isMongoReady()) {
      const matchQuery = { acceptingEmergencies: true };
      if (onlyAvailable) {
        matchQuery[`beds.${bedField}`] = { $gt: 0 };
      }

      const docs = await Hospital.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [lng, lat] },
            distanceField: 'distanceMeters',
            maxDistance: radiusKm * 1000,
            spherical: true,
            query: matchQuery
          }
        }
      ]);

      const results = docs.map((h) => {
        const distanceKm = Number((h.distanceMeters / 1000).toFixed(2));
        return {
          ...h,
          distanceKm,
          etaMinutes: estimateEtaMinutes(distanceKm),
          matchingBeds: getAvailableBedCount(h, bedType)
        };
      });

      return res.json({ hospitals: results });
    }

    const store = getStore();
    const results = store.hospitals
      .filter((h) => h.acceptingEmergencies !== false)
      .map((h) => {
        const distanceKm = haversineDistanceKm([lng, lat], h.location.coordinates);
        return {
          ...h,
          distanceKm,
          etaMinutes: estimateEtaMinutes(distanceKm),
          matchingBeds: getAvailableBedCount(h, bedType)
        };
      })
      .filter((h) => h.distanceKm <= radiusKm && (!onlyAvailable || h.matchingBeds > 0))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return res.json({ hospitals: results });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function updateHospitalBeds(req, res) {
  try {
    const { id } = req.params;
    const { beds, acceptingEmergencies } = req.body;

    let updatedHospital = null;

    if (isMongoReady()) {
      const hospital = await Hospital.findOne({ id });
      if (!hospital) return res.status(404).json({ message: 'Hospital not found' });

      if (beds) {
        Object.keys(beds).forEach((key) => {
          if (hospital.beds[key] !== undefined) {
            hospital.beds[key] = Math.max(0, Number(beds[key]));
          }
        });
      }
      if (acceptingEmergencies !== undefined) {
        hospital.acceptingEmergencies = Boolean(acceptingEmergencies);
      }
      hospital.lastUpdatedAt = new Date();
      updatedHospital = (await hospital.save()).toObject();
    } else {
      const store = getStore();
      const hospital = store.hospitals.find((h) => h.id === id);
      if (!hospital) return res.status(404).json({ message: 'Hospital not found' });

      if (beds) {
        Object.keys(beds).forEach((key) => {
          if (hospital.beds[key] !== undefined) {
            hospital.beds[key] = Math.max(0, Number(beds[key]));
          }
        });
      }
      if (acceptingEmergencies !== undefined) {
        hospital.acceptingEmergencies = Boolean(acceptingEmergencies);
      }
      hospital.lastUpdatedAt = new Date().toISOString();
      persistStore();
      updatedHospital = hospital;
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('hospital:beds_updated', updatedHospital);
    }

    return res.json({ hospital: updatedHospital });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function createHospital(req, res) {
  try {
    const { name, address, phone, traumaLevel, lat, lng, icuTotal, oxygenTotal, ventilatorTotal, generalTotal } = req.body;
    if (!name || !address || !phone || lat === undefined || lng === undefined) {
      return res.status(400).json({ message: 'Name, address, phone, lat, and lng are required' });
    }

    const icu = Number(icuTotal || 10);
    const oxy = Number(oxygenTotal || 20);
    const vent = Number(ventilatorTotal || 5);
    const gen = Number(generalTotal || 30);

    const payload = {
      id: `hosp-${uuidv4().slice(0, 6)}`,
      name: name.trim(),
      address: address.trim(),
      city: 'New Delhi',
      phone: phone.trim(),
      traumaLevel: traumaLevel || 'Level I',
      specialties: ['Emergency Trauma', 'ICU Care'],
      location: {
        type: 'Point',
        coordinates: [Number(lng), Number(lat)]
      },
      beds: {
        icuTotal: icu,
        icuAvailable: icu,
        oxygenTotal: oxy,
        oxygenAvailable: oxy,
        ventilatorTotal: vent,
        ventilatorAvailable: vent,
        generalTotal: gen,
        generalAvailable: gen
      },
      acceptingEmergencies: true,
      lastUpdatedAt: new Date().toISOString()
    };

    if (isMongoReady()) {
      const created = (await Hospital.create(payload)).toObject();
      const io = req.app.get('io');
      if (io) io.emit('hospital:beds_updated', created);
      return res.status(201).json({ hospital: created });
    }

    const store = getStore();
    store.hospitals.push(payload);
    persistStore();
    const io = req.app.get('io');
    if (io) io.emit('hospital:beds_updated', payload);
    return res.status(201).json({ hospital: payload });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

module.exports = {
  getHospitals,
  searchNearbyHospitals,
  updateHospitalBeds,
  createHospital
};
