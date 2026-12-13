const mongoose = require('mongoose');

const ambulanceSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    vehicleNumber: { type: String, required: true, unique: true },
    driverName: { type: String, required: true },
    driverPhone: { type: String, required: true },
    type: { type: String, enum: ['ALS', 'BLS', 'Cardiac'], default: 'ALS' },
    status: { type: String, enum: ['available', 'dispatched', 'offline'], default: 'available' },
    activeEmergencyId: { type: String, default: '' },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        required: true
      }
    },
    heading: { type: Number, default: 0 },
    speedKmh: { type: Number, default: 0 },
    lastPingAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

ambulanceSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Ambulance', ambulanceSchema);
