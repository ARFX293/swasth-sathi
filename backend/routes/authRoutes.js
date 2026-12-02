const router = require('express').Router();
const c = require('../controllers/authController');
const auth = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { asyncHandler: h } = require('../middleware/errorHandler');

router.post('/register', authLimiter, h(c.register));
router.post('/login', authLimiter, h(c.login));
router.post('/forgot-password', authLimiter, h(c.forgotPassword));
router.post('/reset-password', authLimiter, h(c.resetPassword));
router.get('/me', auth, h(c.me));

module.exports = router;
