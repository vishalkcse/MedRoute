const express = require('express');
const {
  getHospitals,
  searchNearbyHospitals,
  updateHospitalBeds,
  createHospital
} = require('../controllers/hospitalController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getHospitals);
router.get('/nearby', searchNearbyHospitals);
router.patch('/:id/beds', requireAuth, requireRole('hospital_er', 'admin'), updateHospitalBeds);
router.post('/', requireAuth, requireRole('admin'), createHospital);

module.exports = router;
