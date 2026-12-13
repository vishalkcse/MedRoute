const express = require('express');
const {
  triageAssist,
  createEmergency,
  getEmergencies,
  updateEmergencyStatus,
  sendPreArrivalAlert,
  acknowledgePreArrivalAlert
} = require('../controllers/emergencyController');
const { optionalAuth, requireAuth, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/triage/assist', triageAssist);
router.get('/', getEmergencies);
router.post('/', optionalAuth, createEmergency);
router.patch('/:emergencyId/status', requireAuth, requireRole('driver', 'hospital_er', 'admin'), updateEmergencyStatus);
router.post('/:emergencyId/pre-arrival-alert', requireAuth, requireRole('driver', 'admin'), sendPreArrivalAlert);
router.post('/:emergencyId/acknowledge-alert', requireAuth, requireRole('hospital_er', 'admin'), acknowledgePreArrivalAlert);

module.exports = router;
