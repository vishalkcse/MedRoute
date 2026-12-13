const mongoose = require('mongoose');

const hospitalSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true },
    city: { type: String, default: 'New Delhi' },
    phone: { type: String, required: true },
    traumaLevel: { type: String, enum: ['Level I', 'Level II', 'Level III'], default: 'Level I' },
    specialties: [{ type: String }],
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
    beds: {
      icuTotal: { type: Number, default: 10 },
      icuAvailable: { type: Number, default: 0 },
      oxygenTotal: { type: Number, default: 25 },
      oxygenAvailable: { type: Number, default: 0 },
      ventilatorTotal: { type: Number, default: 6 },
      ventilatorAvailable: { type: Number, default: 0 },
      generalTotal: { type: Number, default: 40 },
      generalAvailable: { type: Number, default: 0 }
    },
    acceptingEmergencies: { type: Boolean, default: true },
    lastUpdatedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

hospitalSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Hospital', hospitalSchema);
