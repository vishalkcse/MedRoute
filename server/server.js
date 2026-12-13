require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const { connectDatabase, isMongoReady } = require('./config/db');
const { initLocalStore } = require('./data/dataStore');
const { HOSPITALS, AMBULANCES, createInitialUsers } = require('./data/seedData');
const User = require('./models/User');
const Hospital = require('./models/Hospital');
const Ambulance = require('./models/Ambulance');
const { registerSocketHandlers } = require('./sockets/socketManager');

const authRoutes = require('./routes/authRoutes');
const hospitalRoutes = require('./routes/hospitalRoutes');
const ambulanceRoutes = require('./routes/ambulanceRoutes');
const emergencyRoutes = require('./routes/emergencyRoutes');

const app = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT || 5050;

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']
  }
});

app.set('io', io);
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Live Hospital Bed and Emergency Ambulance Router',
    database: isMongoReady() ? 'mongodb-2dsphere' : 'local-json-geo',
    realtime: 'socket.io',
    author: 'Vishal Kumar'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/hospitals', hospitalRoutes);
app.use('/api/ambulances', ambulanceRoutes);
app.use('/api/emergencies', emergencyRoutes);

registerSocketHandlers(io);

async function seedMongoIfEmpty() {
  const hospitalCount = await Hospital.countDocuments();
  if (hospitalCount === 0) {
    await Hospital.insertMany(HOSPITALS);
    console.log('Seeded hospitals with 2dsphere coordinates into MongoDB');
  }

  const ambulanceCount = await Ambulance.countDocuments();
  if (ambulanceCount === 0) {
    await Ambulance.insertMany(AMBULANCES);
    console.log('Seeded ambulances into MongoDB');
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const users = await createInitialUsers();
    await User.insertMany(users);
    console.log('Seeded role demo users into MongoDB');
  }
}

async function startServer() {
  await initLocalStore();
  const mongoOk = await connectDatabase();
  if (mongoOk) {
    await seedMongoIfEmpty();
  }

  httpServer.listen(PORT, () => {
    console.log(`Emergency Router API + Socket.io server running on http://localhost:${PORT}`);
  });
}

startServer();
