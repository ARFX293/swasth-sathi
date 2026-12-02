const rateLimit = require('express-rate-limit');

const msg = (error) => ({ error });

// Poore API par
exports.apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false,
  message: msg('Bahut zyada requests, thodi der baad try karo'),
});

// Login / signup par (password guess karne se rokta hai)
exports.authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false,
  message: msg('Bahut baar try kiya, 15 minute baad dobara try karo'),
});
