const mongoose = require('mongoose');

let mongoConnected = false;

async function connectDatabase() {
  const uri = process.env.MONGO_URI && process.env.MONGO_URI.trim();
  if (!uri) {
    console.log('MONGO_URI not configured. Running with built-in local JSON store + Haversine geo engine.');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 4500
    });
    mongoConnected = true;
    console.log('MongoDB connected with 2dsphere geospatial support');
    return true;
  } catch (err) {
    console.warn('MongoDB unavailable, falling back to local JSON store:', err.message);
    mongoConnected = false;
    return false;
  }
}

function isMongoReady() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

module.exports = {
  connectDatabase,
  isMongoReady
};
