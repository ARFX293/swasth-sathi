const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createHash, randomBytes } = require('crypto');
const { pool } = require('../config/db');
const { clean, isEmail, isPhone } = require('../utils/validators');

const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const hashResetToken = (token) => createHash('sha256').update(token).digest('hex');
const resetEmailMessage = 'If an account matches that email, a password reset link will be sent shortly.';

exports.register = async (req, res) => {
  const name = clean(req.body.name, 80);
  const email = clean(req.body.email, 120).toLowerCase();
  const phone = clean(req.body.phone, 15);
  const password = String(req.body.password ?? '');

  if (!name) return res.status(400).json({ error: 'Naam daalo' });
  if (!isEmail(email)) return res.status(400).json({ error: 'Sahi email daalo' });
  if (!isPhone(phone)) return res.status(400).json({ error: 'Sahi 10 digit mobile number daalo' });
  if (password.length < 6 || password.length > 72)
    return res.status(400).json({ error: 'Password 6 se 72 character ka hona chahiye' });

  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      'INSERT INTO users(name,email,phone,password) VALUES($1,$2,$3,$4) RETURNING id',
      [name, email, phone, hash]);
    res.status(201).json({ token: sign(rows[0].id), name });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Ye email pehle se registered hai' });
    throw e;
  }
};

exports.login = async (req, res) => {
  const email = clean(req.body.email, 120).toLowerCase();
  const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
  const u = rows[0];
  const ok = u && (await bcrypt.compare(String(req.body.password ?? ''), u.password));
  if (!ok) return res.status(401).json({ error: 'Email ya password galat hai' });
  res.json({ token: sign(u.id), name: u.name });
};

exports.forgotPassword = async (req, res) => {
  const email = clean(req.body.email, 120).toLowerCase();
  if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });

  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.PASSWORD_RESET_FROM;
  let frontendUrl;
  try {
    const configuredUrl = new URL(process.env.PASSWORD_RESET_URL || '');
    if (!['https:', 'http:'].includes(configuredUrl.protocol) || (process.env.NODE_ENV === 'production' && configuredUrl.protocol !== 'https:')) throw new Error('HTTPS required');
    frontendUrl = configuredUrl.origin;
  } catch {
    frontendUrl = '';
  }
  if (!apiKey || !sender || !frontendUrl) {
    return res.status(503).json({ error: 'Password reset email is not configured on the server yet.' });
  }

  const { rows } = await pool.query('SELECT id FROM users WHERE email=$1', [email]);
  if (!rows[0]) return res.json({ message: resetEmailMessage });

  const token = randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(token);
  await pool.query('DELETE FROM password_reset_tokens WHERE expires_at <= NOW()');
  await pool.query('DELETE FROM password_reset_tokens WHERE user_id=$1', [rows[0].id]);
  await pool.query(
    'INSERT INTO password_reset_tokens(user_id, token_hash, expires_at) VALUES($1,$2,NOW() + INTERVAL \'30 minutes\')',
    [rows[0].id, tokenHash]);

  const resetUrl = new URL('/reset-password.html', frontendUrl);
  resetUrl.searchParams.set('token', token);
  try {
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: sender,
        to: [email],
        subject: 'Reset your Swasth Sathi Collection Center password',
        html: `<p>We received a request to reset your Swasth Sathi Collection Center password.</p><p><a href="${resetUrl.href}">Choose a new password</a></p><p>This link expires in 30 minutes and can only be used once. If you did not request it, you can ignore this email.</p>`,
      }),
    });
    if (!emailResponse.ok) throw new Error(`Email provider returned HTTP ${emailResponse.status}`);
  } catch (error) {
    await pool.query('DELETE FROM password_reset_tokens WHERE token_hash=$1', [tokenHash]);
    console.error('Password reset email could not be sent:', error.message);
    // Keep the response the same as an unknown email to avoid account discovery.
  }
  res.json({ message: resetEmailMessage });
};

exports.resetPassword = async (req, res) => {
  const token = String(req.body.token ?? '');
  const password = String(req.body.password ?? '');
  if (!/^[a-f0-9]{64}$/i.test(token)) return res.status(400).json({ error: 'This reset link is invalid or expired. Request a new one.' });
  if (password.length < 6 || password.length > 72)
    return res.status(400).json({ error: 'Password must be between 6 and 72 characters.' });

  const passwordHash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    `WITH consumed AS (
       DELETE FROM password_reset_tokens
       WHERE token_hash=$1 AND expires_at > NOW()
       RETURNING user_id
     )
     UPDATE users SET password=$2
     FROM consumed WHERE users.id=consumed.user_id
     RETURNING users.id`,
    [hashResetToken(token), passwordHash]);
  if (!rows[0]) return res.status(400).json({ error: 'This reset link is invalid or expired. Request a new one.' });
  res.json({ message: 'Password updated. You can now log in.' });
};

exports.me = async (req, res) => {
  const { rows } = await pool.query('SELECT id,name,email,phone FROM users WHERE id=$1', [req.user.id]);
  if (!rows[0]) return res.status(401).json({ error: 'Pehle login karo' });
  res.json(rows[0]);
};
