const mongoose = require('mongoose');

const emergencySchema = new mongoose.Schema(
  {
    emergencyId: { type: String, required: true, unique: true },
    callerId: { type: String, default: '' },
    callerName: { type: String, required: true },
    callerPhone: { type: String, required: true },
    symptoms: { type: String, required: true },
    severity: { type: String, enum: ['CRITICAL', 'HIGH', 'MODERATE'], default: 'HIGH' },
    requiredBedType: {
      type: String,
      enum: ['icu', 'oxygen', 'ventilator', 'general'],
      default: 'icu'
    },
    pickupLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        required: true
      },
      label: { type: String, default: 'Pickup Location' }
    },
    assignedHospitalId: { type: String, required: true },
    assignedHospitalName: { type: String, required: true },
    assignedAmbulanceId: { type: String, required: true },
    assignedVehicleNumber: { type: String, default: '' },
    driverName: { type: String, default: '' },
    bedReserved: { type: Boolean, default: true },
    status: {
      type: String,
      enum: [
        'dispatched',
        'en_route_patient',
        'patient_picked_up',
        'en_route_hospital',
        'arrived_er',
        'completed',
        'cancelled'
      ],
      default: 'dispatched'
    },
    etaMinutes: { type: Number, default: 8 },
    distanceKm: { type: Number, default: 3.5 },
    preArrivalAlert: {
      sent: { type: Boolean, default: false },
      sentAt: { type: Date, default: null },
      acknowledged: { type: Boolean, default: false },
      acknowledgedAt: { type: Date, default: null },
      vitalsNote: { type: String, default: '' },
      etaMinutes: { type: Number, default: 0 }
    },
    timeline: [
      {
        status: String,
        note: String,
        timestamp: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Emergency', emergencySchema);
