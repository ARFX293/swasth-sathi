require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const { initDb } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const paymentController = require('./controllers/paymentController');

const isProd = process.env.NODE_ENV === 'production';

// ---- Zaroori settings check ----
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET .env mein set karo (kam se kam 32 character)'); process.exit(1);
}
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL set karo'); process.exit(1); }
if (isProd && !(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)) {
  console.error('Live mode mein Razorpay keys zaroori hain (warna bina payment ke booking confirm ho jayegi)');
  process.exit(1);
}
if (isProd && !process.env.RAZORPAY_WEBHOOK_SECRET) {
  console.error('Production Payment Links ke liye RAZORPAY_WEBHOOK_SECRET set karo.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1); // Render/Railway ke peeche sahi IP ke liye
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'script-src': ["'self'"],
      'frame-src': ["'self'"],
      'connect-src': ["'self'"],
      ...(isProd ? {} : { 'upgrade-insecure-requests': null }),
    },
  },
}));

// Razorpay signs the exact raw bytes, so this endpoint must be registered before express.json().
app.post('/api/payment/webhook', express.raw({ type: 'application/json', limit: '1mb' }), (req, res, next) => {
  Promise.resolve(paymentController.webhook(req, res)).catch(next);
});

// ---- CORS: sirf apne frontend ko allow karo ----
const allowed = (process.env.FRONTEND_URL || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => (!origin || allowed.includes(origin) ? cb(null, true) : cb(null, false)),
}));

app.use(express.json({ limit: '10kb' }));
app.use('/api', apiLimiter);

app.get('/health', (_, res) => res.json({ ok: true }));
app.use('/api', require('./routes/configRoutes'));
app.use('/api', require('./routes/authRoutes'));
app.use('/api', require('./routes/testRoutes'));
app.use('/api', require('./routes/appointmentRoutes'));
app.use('/api', require('./routes/paymentRoutes'));

// Serve the static site from the same Render web service as the API.
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use(notFound);
app.use(errorHandler);

initDb()
  .then(() => app.listen(process.env.PORT || 3000, '0.0.0.0', () =>
    console.log('Server chal raha hai, port ' + (process.env.PORT || 3000))))
  .catch((e) => { console.error('Database connect nahi hua:', e.message); process.exit(1); });
