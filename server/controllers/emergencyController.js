const { v4: uuidv4 } = require('uuid');
const Hospital = require('../models/Hospital');
const Ambulance = require('../models/Ambulance');
const Emergency = require('../models/Emergency');
const { isMongoReady } = require('../config/db');
const { getStore, persistStore } = require('../data/dataStore');
const {
  BED_FIELD_MAP,
  estimateEtaMinutes,
  getAvailableBedCount,
  haversineDistanceKm
} = require('../services/geoService');
const { analyzeEmergencyWithAssistant } = require('../services/triageAssistant');

async function triageAssist(req, res) {
  try {
    const { symptoms, lat = 28.6315, lng = 77.2167 } = req.body;
    if (!symptoms || !symptoms.trim()) {
      return res.status(400).json({ message: 'Please describe the emergency symptoms' });
    }

    const hospitals = isMongoReady() ? await Hospital.find({}).lean() : getStore().hospitals;
    const result = await analyzeEmergencyWithAssistant({
      symptoms: symptoms.trim(),
      coordinates: [Number(lng), Number(lat)],
      hospitals
    });

    return res.json(result);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function createEmergency(req, res) {
  try {
    const {
      callerName,
      callerPhone,
      symptoms,
      severity = 'HIGH',
      requiredBedType = 'icu',
      lat,
      lng,
      pickupLabel = 'Emergency Pickup Point',
      preferredHospitalId = ''
    } = req.body;

    if (!callerName || !callerPhone || !symptoms || lat === undefined || lng === undefined) {
      return res.status(400).json({ message: 'Caller details, symptoms, and coordinates are required' });
    }

    const coords = [Number(lng), Number(lat)];
    const bedField = BED_FIELD_MAP[requiredBedType] || 'icuAvailable';

    let assignedHospital = null;
    let assignedAmbulance = null;

    if (isMongoReady()) {
      if (preferredHospitalId) {
        assignedHospital = await Hospital.findOneAndUpdate(
          { id: preferredHospitalId, acceptingEmergencies: true, [`beds.${bedField}`]: { $gt: 0 } },
          { $inc: { [`beds.${bedField}`]: -1 }, $set: { lastUpdatedAt: new Date() } },
          { new: true }
        ).lean();
      }

      if (!assignedHospital) {
        const candidates = await Hospital.aggregate([
          {
            $geoNear: {
              near: { type: 'Point', coordinates: coords },
              distanceField: 'distanceMeters',
              spherical: true,
              query: { acceptingEmergencies: true, [`beds.${bedField}`]: { $gt: 0 } }
            }
          },
          { $limit: 5 }
        ]);

        for (const candidate of candidates) {
          const reserved = await Hospital.findOneAndUpdate(
            { id: candidate.id, [`beds.${bedField}`]: { $gt: 0 } },
            { $inc: { [`beds.${bedField}`]: -1 }, $set: { lastUpdatedAt: new Date() } },
            { new: true }
          ).lean();
          if (reserved) {
            assignedHospital = reserved;
            break;
          }
        }
      }

      if (!assignedHospital) {
        return res.status(409).json({
          message: `No hospitals currently have available ${requiredBedType.toUpperCase()} beds`
        });
      }

      const ambCandidates = await Ambulance.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: coords },
            distanceField: 'distanceMeters',
            spherical: true,
            query: { status: 'available' }
          }
        },
        { $limit: 3 }
      ]);

      const emergencyId = `EMG-${Date.now().toString().slice(-5)}-${uuidv4().slice(0, 4).toUpperCase()}`;

      for (const amb of ambCandidates) {
        const claimed = await Ambulance.findOneAndUpdate(
          { id: amb.id, status: 'available' },
          { $set: { status: 'dispatched', activeEmergencyId: emergencyId, lastPingAt: new Date() } },
          { new: true }
        ).lean();
        if (claimed) {
          assignedAmbulance = claimed;
          break;
        }
      }

      if (!assignedAmbulance) {
        await Hospital.findOneAndUpdate(
          { id: assignedHospital.id },
          { $inc: { [`beds.${bedField}`]: 1 } }
        );
        return res.status(409).json({ message: 'All ambulances are currently dispatched on active emergencies' });
      }

      const distanceKm = haversineDistanceKm(coords, assignedHospital.location.coordinates);
      const etaMinutes = estimateEtaMinutes(distanceKm);

      const emergencyDoc = (
        await Emergency.create({
          emergencyId,
          callerId: req.user?.id || '',
          callerName: callerName.trim(),
          callerPhone: callerPhone.trim(),
          symptoms: symptoms.trim(),
          severity,
          requiredBedType,
          pickupLocation: { type: 'Point', coordinates: coords, label: pickupLabel },
          assignedHospitalId: assignedHospital.id,
          assignedHospitalName: assignedHospital.name,
          assignedAmbulanceId: assignedAmbulance.id,
          assignedVehicleNumber: assignedAmbulance.vehicleNumber,
          driverName: assignedAmbulance.driverName,
          bedReserved: true,
          status: 'dispatched',
          etaMinutes,
          distanceKm,
          timeline: [
            {
              status: 'dispatched',
              note: `${assignedAmbulance.vehicleNumber} dispatched; 1 ${requiredBedType.toUpperCase()} bed reserved at ${assignedHospital.name}`
            }
          ]
        })
      ).toObject();

      const io = req.app.get('io');
      if (io) {
        io.emit('hospital:beds_updated', assignedHospital);
        io.emit('ambulance:moved', assignedAmbulance);
        io.emit('emergency:created', emergencyDoc);
      }

      return res.status(201).json({ emergency: emergencyDoc, hospital: assignedHospital, ambulance: assignedAmbulance });
    }

    const store = getStore();
    if (preferredHospitalId) {
      const target = store.hospitals.find(
        (h) => h.id === preferredHospitalId && h.acceptingEmergencies !== false && getAvailableBedCount(h, requiredBedType) > 0
      );
      if (target) assignedHospital = target;
    }

    if (!assignedHospital) {
      assignedHospital = store.hospitals
        .filter((h) => h.acceptingEmergencies !== false && getAvailableBedCount(h, requiredBedType) > 0)
        .sort(
          (a, b) =>
            haversineDistanceKm(coords, a.location.coordinates) -
            haversineDistanceKm(coords, b.location.coordinates)
        )[0];
    }

    if (!assignedHospital) {
      return res.status(409).json({
        message: `No hospitals currently have available ${requiredBedType.toUpperCase()} beds`
      });
    }

    assignedAmbulance = store.ambulances
      .filter((a) => a.status === 'available')
      .sort(
        (a, b) =>
          haversineDistanceKm(coords, a.location.coordinates) -
          haversineDistanceKm(coords, b.location.coordinates)
      )[0];

    if (!assignedAmbulance) {
      return res.status(409).json({ message: 'All ambulances are currently dispatched on active emergencies' });
    }

    const emergencyId = `EMG-${Date.now().toString().slice(-5)}-${uuidv4().slice(0, 4).toUpperCase()}`;
    assignedHospital.beds[bedField] = Math.max(0, assignedHospital.beds[bedField] - 1);
    assignedHospital.lastUpdatedAt = new Date().toISOString();

    assignedAmbulance.status = 'dispatched';
    assignedAmbulance.activeEmergencyId = emergencyId;
    assignedAmbulance.lastPingAt = new Date().toISOString();

    const distanceKm = haversineDistanceKm(coords, assignedHospital.location.coordinates);
    const etaMinutes = estimateEtaMinutes(distanceKm);

    const newEmergency = {
      emergencyId,
      callerId: req.user?.id || '',
      callerName: callerName.trim(),
      callerPhone: callerPhone.trim(),
      symptoms: symptoms.trim(),
      severity,
      requiredBedType,
      pickupLocation: { type: 'Point', coordinates: coords, label: pickupLabel },
      assignedHospitalId: assignedHospital.id,
      assignedHospitalName: assignedHospital.name,
      assignedAmbulanceId: assignedAmbulance.id,
      assignedVehicleNumber: assignedAmbulance.vehicleNumber,
      driverName: assignedAmbulance.driverName,
      bedReserved: true,
      status: 'dispatched',
      etaMinutes,
      distanceKm,
      preArrivalAlert: {
        sent: false,
        sentAt: null,
        acknowledged: false,
        acknowledgedAt: null,
        vitalsNote: '',
        etaMinutes: 0
      },
      timeline: [
        {
          status: 'dispatched',
          note: `${assignedAmbulance.vehicleNumber} dispatched; 1 ${requiredBedType.toUpperCase()} bed reserved at ${assignedHospital.name}`,
          timestamp: new Date().toISOString()
        }
      ],
      createdAt: new Date().toISOString()
    };

    store.emergencies.unshift(newEmergency);
    persistStore();

    const io = req.app.get('io');
    if (io) {
      io.emit('hospital:beds_updated', assignedHospital);
      io.emit('ambulance:moved', assignedAmbulance);
      io.emit('emergency:created', newEmergency);
    }

    return res.status(201).json({
      emergency: newEmergency,
      hospital: assignedHospital,
      ambulance: assignedAmbulance
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function getEmergencies(req, res) {
  try {
    const emergencies = isMongoReady()
      ? await Emergency.find({}).sort({ createdAt: -1 }).lean()
      : getStore().emergencies;
    return res.json({ emergencies });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function updateEmergencyStatus(req, res) {
  try {
    const { emergencyId } = req.params;
    const { status, note = '' } = req.body;

    const validStatuses = [
      'dispatched',
      'en_route_patient',
      'patient_picked_up',
      'en_route_hospital',
      'arrived_er',
      'completed',
      'cancelled'
    ];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid emergency status' });
    }

    let updatedEmergency = null;
    let releasedAmbulance = null;
    let restoredHospital = null;

    if (isMongoReady()) {
      const emergency = await Emergency.findOne({ emergencyId });
      if (!emergency) return res.status(404).json({ message: 'Emergency not found' });

      emergency.status = status;
      emergency.timeline.push({
        status,
        note: note || `Status updated to ${status.replace(/_/g, ' ')}`,
        timestamp: new Date()
      });
      updatedEmergency = (await emergency.save()).toObject();

      if (status === 'completed' || status === 'cancelled') {
        releasedAmbulance = await Ambulance.findOneAndUpdate(
          { id: emergency.assignedAmbulanceId },
          { $set: { status: 'available', activeEmergencyId: '', speedKmh: 0 } },
          { new: true }
        ).lean();

        if (status === 'cancelled' && emergency.bedReserved) {
          const bedField = BED_FIELD_MAP[emergency.requiredBedType] || 'icuAvailable';
          restoredHospital = await Hospital.findOneAndUpdate(
            { id: emergency.assignedHospitalId },
            { $inc: { [`beds.${bedField}`]: 1 } },
            { new: true }
          ).lean();
        }
      }
    } else {
      const store = getStore();
      const emergency = store.emergencies.find((e) => e.emergencyId === emergencyId);
      if (!emergency) return res.status(404).json({ message: 'Emergency not found' });

      emergency.status = status;
      emergency.timeline.push({
        status,
        note: note || `Status updated to ${status.replace(/_/g, ' ')}`,
        timestamp: new Date().toISOString()
      });
      updatedEmergency = emergency;

      if (status === 'completed' || status === 'cancelled') {
        const amb = store.ambulances.find((a) => a.id === emergency.assignedAmbulanceId);
        if (amb) {
          amb.status = 'available';
          amb.activeEmergencyId = '';
          amb.speedKmh = 0;
          releasedAmbulance = amb;
        }
        if (status === 'cancelled' && emergency.bedReserved) {
          const hosp = store.hospitals.find((h) => h.id === emergency.assignedHospitalId);
          const bedField = BED_FIELD_MAP[emergency.requiredBedType] || 'icuAvailable';
          if (hosp) {
            hosp.beds[bedField] += 1;
            restoredHospital = hosp;
          }
        }
      }
      persistStore();
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('emergency:updated', updatedEmergency);
      if (releasedAmbulance) io.emit('ambulance:moved', releasedAmbulance);
      if (restoredHospital) io.emit('hospital:beds_updated', restoredHospital);
    }

    return res.json({ emergency: updatedEmergency });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function sendPreArrivalAlert(req, res) {
  try {
    const { emergencyId } = req.params;
    const { vitalsNote = 'Critical patient inbound, prepare ER trauma bay', etaMinutes } = req.body;

    let updated = null;
    if (isMongoReady()) {
      const emergency = await Emergency.findOne({ emergencyId });
      if (!emergency) return res.status(404).json({ message: 'Emergency not found' });

      emergency.preArrivalAlert = {
        sent: true,
        sentAt: new Date(),
        acknowledged: false,
        acknowledgedAt: null,
        vitalsNote,
        etaMinutes: Number(etaMinutes || emergency.etaMinutes || 5)
      };
      emergency.timeline.push({
        status: emergency.status,
        note: `ER pre-arrival alert sent (ETA ${emergency.preArrivalAlert.etaMinutes} min): ${vitalsNote}`,
        timestamp: new Date()
      });
      updated = (await emergency.save()).toObject();
    } else {
      const store = getStore();
      const emergency = store.emergencies.find((e) => e.emergencyId === emergencyId);
      if (!emergency) return res.status(404).json({ message: 'Emergency not found' });

      emergency.preArrivalAlert = {
        sent: true,
        sentAt: new Date().toISOString(),
        acknowledged: false,
        acknowledgedAt: null,
        vitalsNote,
        etaMinutes: Number(etaMinutes || emergency.etaMinutes || 5)
      };
      emergency.timeline.push({
        status: emergency.status,
        note: `ER pre-arrival alert sent (ETA ${emergency.preArrivalAlert.etaMinutes} min): ${vitalsNote}`,
        timestamp: new Date().toISOString()
      });
      persistStore();
      updated = emergency;
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`hospital:${updated.assignedHospitalId}`).emit('hospital:pre_arrival_alert', updated);
      io.emit('emergency:updated', updated);
    }

    return res.json({ emergency: updated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function acknowledgePreArrivalAlert(req, res) {
  try {
    const { emergencyId } = req.params;
    let updated = null;

    if (isMongoReady()) {
      const emergency = await Emergency.findOne({ emergencyId });
      if (!emergency) return res.status(404).json({ message: 'Emergency not found' });
      emergency.preArrivalAlert.acknowledged = true;
      emergency.preArrivalAlert.acknowledgedAt = new Date();
      emergency.timeline.push({
        status: emergency.status,
        note: `ER team at ${emergency.assignedHospitalName} acknowledged pre-arrival alert`,
        timestamp: new Date()
      });
      updated = (await emergency.save()).toObject();
    } else {
      const store = getStore();
      const emergency = store.emergencies.find((e) => e.emergencyId === emergencyId);
      if (!emergency) return res.status(404).json({ message: 'Emergency not found' });
      emergency.preArrivalAlert.acknowledged = true;
      emergency.preArrivalAlert.acknowledgedAt = new Date().toISOString();
      emergency.timeline.push({
        status: emergency.status,
        note: `ER team at ${emergency.assignedHospitalName} acknowledged pre-arrival alert`,
        timestamp: new Date().toISOString()
      });
      persistStore();
      updated = emergency;
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('emergency:updated', updated);
    }

    return res.json({ emergency: updated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

module.exports = {
  triageAssist,
  createEmergency,
  getEmergencies,
  updateEmergencyStatus,
  sendPreArrivalAlert,
  acknowledgePreArrivalAlert
};
