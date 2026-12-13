const Ambulance = require('../models/Ambulance');
const Emergency = require('../models/Emergency');
const { isMongoReady } = require('../config/db');
const { getStore, persistStore } = require('../data/dataStore');

function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    socket.join('global_dispatch');

    socket.on('room:join', ({ emergencyId, hospitalId }) => {
      if (emergencyId) socket.join(`emergency:${emergencyId}`);
      if (hospitalId) socket.join(`hospital:${hospitalId}`);
    });

    socket.on('driver:location_update', async (payload) => {
      try {
        const { emergencyId, ambulanceId, coordinates, speedKmh = 42, heading = 0, etaMinutes } = payload;
        if (!ambulanceId || !Array.isArray(coordinates) || coordinates.length !== 2) return;

        let updatedAmbulance = null;

        if (isMongoReady()) {
          updatedAmbulance = await Ambulance.findOneAndUpdate(
            { id: ambulanceId },
            {
              $set: {
                'location.coordinates': coordinates,
                speedKmh,
                heading,
                lastPingAt: new Date()
              }
            },
            { new: true }
          ).lean();

          if (emergencyId && etaMinutes !== undefined) {
            await Emergency.findOneAndUpdate({ emergencyId }, { $set: { etaMinutes } });
          }
        } else {
          const store = getStore();
          const amb = store.ambulances.find((a) => a.id === ambulanceId);
          if (amb) {
            amb.location.coordinates = coordinates;
            amb.speedKmh = speedKmh;
            amb.heading = heading;
            amb.lastPingAt = new Date().toISOString();
            updatedAmbulance = amb;
          }
          if (emergencyId && etaMinutes !== undefined) {
            const emg = store.emergencies.find((e) => e.emergencyId === emergencyId);
            if (emg) emg.etaMinutes = etaMinutes;
          }
          persistStore();
        }

        if (updatedAmbulance) {
          io.emit('ambulance:moved', updatedAmbulance);
        }
        if (emergencyId) {
          io.to(`emergency:${emergencyId}`).emit('emergency:location_update', {
            emergencyId,
            ambulanceId,
            coordinates,
            speedKmh,
            heading,
            etaMinutes
          });
        }
      } catch (err) {
        console.error('Socket location update error:', err.message);
      }
    });
  });
}

module.exports = {
  registerSocketHandlers
};
