const router = require('express').Router();
const c = require('../controllers/paymentController');
const auth = require('../middleware/auth');
const { asyncHandler: h } = require('../middleware/errorHandler');

router.post('/payment/verify', auth, h(c.verify));
router.post('/payment/verify-link', auth, h(c.verifyLink));

module.exports = router;
