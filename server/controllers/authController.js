const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const { isMongoReady } = require('../config/db');
const { getStore, persistStore } = require('../data/dataStore');
const { JWT_SECRET } = require('../middleware/authMiddleware');

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    hospitalId: user.hospitalId || '',
    ambulanceId: user.ambulanceId || ''
  };
}

function issueToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      hospitalId: user.hospitalId || '',
      ambulanceId: user.ambulanceId || ''
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

async function register(req, res) {
  try {
    const { name, email, password, phone, role = 'caller', hospitalId = '', ambulanceId = '' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);
    const allowedRole = ['caller', 'driver', 'hospital_er'].includes(role) ? role : 'caller';

    if (isMongoReady()) {
      const exists = await User.findOne({ email: normalizedEmail });
      if (exists) return res.status(409).json({ message: 'Email is already registered' });

      const user = await User.create({
        id: `usr-${uuidv4().slice(0, 8)}`,
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        phone: phone || '',
        role: allowedRole,
        hospitalId,
        ambulanceId
      });
      return res.status(201).json({ token: issueToken(user), user: sanitizeUser(user) });
    }

    const store = getStore();
    if (store.users.find((u) => u.email === normalizedEmail)) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const newUser = {
      id: `usr-${uuidv4().slice(0, 8)}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      phone: phone || '',
      role: allowedRole,
      hospitalId,
      ambulanceId
    };
    store.users.push(newUser);
    persistStore();
    return res.status(201).json({ token: issueToken(newUser), user: sanitizeUser(newUser) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const normalizedEmail = email.trim().toLowerCase();

    const user = isMongoReady()
      ? await User.findOne({ email: normalizedEmail })
      : getStore().users.find((u) => u.email === normalizedEmail);

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    return res.json({ token: issueToken(user), user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

async function getProfile(req, res) {
  try {
    const user = isMongoReady()
      ? await User.findOne({ id: req.user.id })
      : getStore().users.find((u) => u.id === req.user.id);

    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

module.exports = {
  register,
  login,
  getProfile
};
