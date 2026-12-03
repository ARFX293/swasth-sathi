const { pool } = require('../config/db');
const { BOOKING_FEE_RUPEES } = require('../config/pricing');
const { SLOTS, clean, isValidDate, isValidDateOfBirth } = require('../utils/validators');
const { createPaymentLink, generateReferenceId, isDemo } = require('./paymentController');

function paymentResponse(appointmentId, payment, paymentType) {
  return {
    appointmentId,
    paymentId: payment.id,
    paymentType,
    orderId: payment.order_id,
    amount: payment.amount * 100,
    checkoutUrl: payment.payment_link_url,
    demo: isDemo(),
  };
}

async function createLinkedPaymentRecord(appointmentId, paymentType, amount) {
  const referenceId = generateReferenceId();
  const payment = (await pool.query(
    `INSERT INTO payments(appointment_id,payment_type,order_id,amount,reference_id,status)
     VALUES($1,$2,$3,$4,$5,'creating')
     RETURNING id,order_id,amount,reference_id,payment_type`,
    [appointmentId, paymentType, `pending_${referenceId}`, amount, referenceId])).rows[0];

  try {
    const link = await createPaymentLink(amount, referenceId, paymentType);
    return (await pool.query(
      `UPDATE payments
       SET order_id=$1,payment_link_url=$2,status='created'
       WHERE id=$3
       RETURNING id,order_id,amount,reference_id,payment_type,payment_link_url`,
      [link.id, link.short_url || null, payment.id])).rows[0];
  } catch (error) {
    await pool.query("UPDATE payments SET status='failed' WHERE id=$1 AND status='creating'", [payment.id]);
    throw error;
  }
}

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
  const payment = await createLinkedPaymentRecord(appointmentId, 'booking_fee', BOOKING_FEE_RUPEES);
  res.status(201).json(paymentResponse(appointmentId, payment, 'booking_fee'));
};

exports.createPayment = async (req, res) => {
  const appointmentId = Number(req.params.id);
  const paymentType = req.body.paymentType;
  if (!Number.isInteger(appointmentId) || appointmentId < 1) return res.status(400).json({ error: 'Sahi appointment chuno' });
  if (!['booking_fee', 'test_fee'].includes(paymentType)) return res.status(400).json({ error: 'Sahi payment type chuno' });

  const appointment = (await pool.query(
    'SELECT id, amount, status FROM appointments WHERE id=$1 AND user_id=$2',
    [appointmentId, req.user.id])).rows[0];
  if (!appointment) return res.status(404).json({ error: 'Appointment nahi mila' });

  let amount;
  if (paymentType === 'booking_fee') {
    if (appointment.status === 'confirmed') return res.status(409).json({ error: 'Booking fee pehle hi pay ho chuki hai' });
    const paid = await pool.query(
      `SELECT id FROM payments WHERE appointment_id=$1 AND payment_type='booking_fee' AND status='paid' LIMIT 1`,
      [appointmentId]);
    if (paid.rows.length) return res.status(409).json({ error: 'Booking fee pehle hi pay ho chuki hai' });
    amount = BOOKING_FEE_RUPEES;
  } else {
    if (appointment.status !== 'confirmed') return res.status(409).json({ error: 'Pehle ₹99 booking fee pay karein' });
    const paid = await pool.query(
      `SELECT id FROM payments WHERE appointment_id=$1 AND payment_type='test_fee' AND status='paid' LIMIT 1`,
      [appointmentId]);
    if (paid.rows.length) return res.status(409).json({ error: 'Test fee pehle hi pay ho chuki hai' });
    amount = appointment.amount;
  }

  // Reuse a pending link after a cancelled checkout instead of creating duplicate charges.
  const pending = (await pool.query(
    `SELECT id,order_id,amount,reference_id,payment_link_url FROM payments
     WHERE appointment_id=$1 AND payment_type=$2 AND status='created' AND payment_link_url IS NOT NULL
     ORDER BY id DESC LIMIT 1`, [appointmentId, paymentType])).rows[0];
  if (pending) return res.json(paymentResponse(appointmentId, pending, paymentType));

  const payment = await createLinkedPaymentRecord(appointmentId, paymentType, amount);
  res.status(201).json(paymentResponse(appointmentId, payment, paymentType));
};
