const crypto = require('crypto');
const Razorpay = require('razorpay');
const { pool } = require('../config/db');

const hasKeys = !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const razorpay = hasKeys
  ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
  : null;

// Bina Razorpay keys ke "demo mode" sirf development mein allowed hai
const isDemo = () => !razorpay;

async function createOrder(amountRupees) {
  if (isDemo()) return { id: 'demo_' + Date.now() };
  return razorpay.orders.create({ amount: amountRupees * 100, currency: 'INR', receipt: 'ss_' + Date.now() });
}

exports.createOrder = createOrder;
exports.isDemo = isDemo;

exports.verify = async (req, res) => {
  const { appointmentId, paymentRecordId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const appointmentNumber = Number(appointmentId), paymentRecordNumber = Number(paymentRecordId);
  if (!Number.isInteger(appointmentNumber) || appointmentNumber < 1 ||
      !Number.isInteger(paymentRecordNumber) || paymentRecordNumber < 1) {
    return res.status(400).json({ error: 'Sahi payment details bhejo' });
  }

  const { rows } = await pool.query(
    `SELECT a.id, a.status, p.id AS payment_record_id, p.order_id,
            p.payment_type, p.status AS payment_status
     FROM appointments a
     JOIN payments p ON p.appointment_id = a.id
     WHERE a.id=$1 AND a.user_id=$2 AND p.id=$3`,
    [appointmentNumber, req.user.id, paymentRecordNumber]);
  const a = rows[0];
  if (!a) return res.status(404).json({ error: 'Appointment nahi mila' });
  if (a.payment_status === 'paid') return res.json({ ok: true, paymentType: a.payment_type });
  if (a.payment_type === 'test_fee' && a.status !== 'confirmed') {
    return res.status(409).json({ error: 'Pehle ₹99 booking fee pay karein' });
  }

  if (!isDemo()) {
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(a.order_id + '|' + String(razorpay_payment_id)).digest('hex');
    const given = Buffer.from(String(razorpay_signature || ''));
    const exp = Buffer.from(expected);
    const valid = a.order_id === razorpay_order_id && given.length === exp.length && crypto.timingSafeEqual(given, exp);
    if (!valid) return res.status(400).json({ error: 'Payment verify nahi hua' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("UPDATE payments SET status='paid', payment_id=$1 WHERE id=$2 AND appointment_id=$3",
      [razorpay_payment_id || 'demo', a.payment_record_id, a.id]);
    if (a.payment_type === 'booking_fee') {
      await client.query("UPDATE appointments SET status='confirmed' WHERE id=$1", [a.id]);
    }
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }

  res.json({ ok: true, paymentType: a.payment_type });
};
