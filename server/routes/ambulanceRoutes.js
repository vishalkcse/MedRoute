const express = require('express');
const { getAmbulances, createAmbulance } = require('../controllers/ambulanceController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getAmbulances);
router.post('/', requireAuth, requireRole('admin'), createAmbulance);

module.exports = router;
