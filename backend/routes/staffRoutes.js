const router = require('express').Router();
const controller = require('../controllers/staffController');
const auth = require('../middleware/auth');
const staffAuth = require('../middleware/staffAuth');
const { asyncHandler } = require('../middleware/errorHandler');

router.get('/staff/appointments', auth, staffAuth, asyncHandler(controller.listAppointments));
router.post('/staff/appointments/:id/approve', auth, staffAuth, asyncHandler(controller.approveAppointment));

module.exports = router;
