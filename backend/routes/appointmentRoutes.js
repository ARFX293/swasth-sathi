const router = require('express').Router();
const c = require('../controllers/appointmentController');
const auth = require('../middleware/auth');
const { asyncHandler: h } = require('../middleware/errorHandler');

router.get('/appointments', auth, h(c.list));
router.post('/appointments', auth, h(c.create));
router.post('/appointments/:id/payment', auth, h(c.createPayment));

module.exports = router;
