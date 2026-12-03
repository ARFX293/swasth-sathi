const { pool } = require('../config/db');
const { BOOKING_FEE_RUPEES } = require('../config/pricing');
const { SLOTS, clean, isValidDate, isValidDateOfBirth } = require('../utils/validators');
exports.list = async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.id, a.test_name, to_char(a.date_of_birth,'YYYY-MM-DD') AS date_of_birth,
            a.gender, a.address, to_char(a.date,'YYYY-MM-DD') AS date,
            a.slot, a.amount, a.booking_fee, a.status,
            (SELECT p.status FROM payments p
             WHERE p.appointment_id=a.id AND p.payment_type='booking_fee'
             ORDER BY p.id DESC LIMIT 1) AS booking_payment_status,
            (SELECT p.status FROM payments p
             WHERE p.appointment_id=a.id AND p.payment_type='test_fee' AND p.status='paid'
             ORDER BY p.id DESC LIMIT 1) AS test_payment_status
     FROM appointments a WHERE a.user_id=$1 ORDER BY a.id DESC`, [req.user.id]);
  res.json(rows);
};

exports.create = async (req, res) => {
  const address = clean(req.body.address, 300);
  const dateOfBirth = clean(req.body.dateOfBirth, 10);
  const gender = clean(req.body.gender, 32).toLowerCase();
  const { testId, date, slot } = req.body;

  if (!isValidDateOfBirth(dateOfBirth))
    return res.status(400).json({ error: 'Enter a valid patient date of birth within the last 120 years.' });
  if (!['female', 'male', 'other', 'prefer not to say'].includes(gender))
    return res.status(400).json({ error: 'Select a valid gender option.' });
  if (address.length < 10) return res.status(400).json({ error: 'Poora address daalo' });
  if (!isValidDate(date)) return res.status(400).json({ error: 'Choose a valid appointment date at least 3 days ahead and within 60 days.' });
  if (!SLOTS.includes(slot)) return res.status(400).json({ error: 'Sahi time slot chuno' });

  // The test price is always read from the database; only the fixed booking fee is charged now.
  const t = (await pool.query('SELECT * FROM tests WHERE id=$1 AND active=TRUE', [String(testId)])).rows[0];
  if (!t) return res.status(400).json({ error: 'Ye test available nahi hai' });

  const client = await pool.connect();
  let appointmentId;
  try {
    await client.query('BEGIN');
    const a = await client.query(
      `INSERT INTO appointments(user_id,test_id,test_name,date_of_birth,gender,address,date,slot,amount,booking_fee)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [req.user.id, t.id, t.name, dateOfBirth, gender, address, date, slot, t.price, BOOKING_FEE_RUPEES]);
    appointmentId = a.rows[0].id;
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  res.status(201).json({ appointmentId, bookingFee: BOOKING_FEE_RUPEES, status: 'pending_payment' });
};

