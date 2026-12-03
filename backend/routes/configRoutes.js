const router = require('express').Router();
const auth = require('../middleware/auth');
const { BOOKING_FEE_RUPEES } = require('../config/pricing');

// Public booking settings.
router.get('/config', (_, res) =>
  res.json({ bookingFee: BOOKING_FEE_RUPEES }));

// Sirf login ke baad: WhatsApp number
router.get('/whatsapp', auth, (_, res) => res.json({ number: process.env.WHATSAPP_NUMBER || '' }));

module.exports = router;
