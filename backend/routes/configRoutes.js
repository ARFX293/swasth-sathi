const router = require('express').Router();
const auth = require('../middleware/auth');
const { isDemo } = require('../controllers/paymentController');
const { BOOKING_FEE_RUPEES } = require('../config/pricing');

// Public: payment ki public key (secret nahi)
router.get('/config', (_, res) =>
  res.json({ razorpayKey: process.env.RAZORPAY_KEY_ID || null, demo: isDemo(), bookingFee: BOOKING_FEE_RUPEES }));

// Sirf login ke baad: WhatsApp number
router.get('/whatsapp', auth, (_, res) => res.json({ number: process.env.WHATSAPP_NUMBER || '' }));

module.exports = router;
