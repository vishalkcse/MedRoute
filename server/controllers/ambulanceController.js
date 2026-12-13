const { v4: uuidv4 } = require('uuid');
const Ambulance = require('../models/Ambulance');
const { isMongoReady } = require('../config/db');
const { getStore, persistStore } = require('../data/dataStore');

async function getAmbulances(req, res) {
  try {
    const ambulances = isMongoReady()
      ? await Ambulance.find({}).lean()
      : getStore().ambulances;
    return res.json({ ambulances });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function createAmbulance(req, res) {
  try {
    const { vehicleNumber, driverName, driverPhone, type = 'ALS', lat = 28.6139, lng = 77.209 } = req.body;
    if (!vehicleNumber || !driverName || !driverPhone) {
      return res.status(400).json({ message: 'Vehicle number, driver name, and phone are required' });
    }

    const payload = {
      id: `amb-${uuidv4().slice(0, 6)}`,
      vehicleNumber: vehicleNumber.trim().toUpperCase(),
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      type,
      status: 'available',
      activeEmergencyId: '',
      location: {
        type: 'Point',
        coordinates: [Number(lng), Number(lat)]
      },
      heading: 0,
      speedKmh: 0,
      lastPingAt: new Date().toISOString()
    };

    if (isMongoReady()) {
      const created = (await Ambulance.create(payload)).toObject();
      const io = req.app.get('io');
      if (io) io.emit('ambulance:moved', created);
      return res.status(201).json({ ambulance: created });
    }

    const store = getStore();
    store.ambulances.push(payload);
    persistStore();
    const io = req.app.get('io');
    if (io) io.emit('ambulance:moved', payload);
    return res.status(201).json({ ambulance: payload });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

module.exports = {
  getAmbulances,
  createAmbulance
};
