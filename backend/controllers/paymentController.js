const crypto = require('crypto');
const Razorpay = require('razorpay');
const { pool } = require('../config/db');

const hasKeys = !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const razorpay = hasKeys
  ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
  : null;

const isDemo = () => !razorpay;

function generateReferenceId() {
  return `SS${crypto.randomUUID().replace(/-/g, '').toUpperCase()}`;
}

function getCallbackUrl() {
  const frontends = (process.env.FRONTEND_URL || '').split(',').map((value) => value.trim()).filter(Boolean);
  const base = frontends.find((value) => /^https:\/\//i.test(value)) || frontends[0];
  if (!base) throw new Error('FRONTEND_URL set karo taaki Razorpay payment ke baad site par wapas aa sake.');

  const callback = new URL('/appointment.html', base);
  callback.searchParams.set('payment', 'return');
  return callback.toString();
}

async function createPaymentLink(amountRupees, referenceId, paymentType) {
  if (isDemo()) return { id: `demo_${referenceId}`, short_url: null };

  return razorpay.paymentLink.create({
    amount: amountRupees * 100,
    currency: 'INR',
    accept_partial: false,
    reference_id: referenceId,
    expire_by: Math.floor(Date.now() / 1000) + 180 * 24 * 60 * 60,
    description: paymentType === 'booking_fee' ? 'Blood test appointment booking fee' : 'Blood test fee',
    notify: { sms: false, email: false },
    reminder_enable: false,
    callback_url: getCallbackUrl(),
    callback_method: 'get',
    notes: { app: 'swasth-sathi', payment_type: paymentType },
  });
}

function signatureMatches(expected, actual) {
  if (typeof actual !== 'string' || !/^[a-f0-9]{64}$/i.test(actual)) return false;
  const expectedBuffer = Buffer.from(expected, 'hex');
  const actualBuffer = Buffer.from(actual, 'hex');
  return expectedBuffer.length === actualBuffer.length && crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

async function markPaymentLinkPaid({ linkId, referenceId, paymentId, amountPaise, currency }) {
  if (!linkId || !referenceId || !paymentId || !Number.isSafeInteger(Number(amountPaise))) {
    return { ok: false, reason: 'invalid_payment' };
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT p.id, p.appointment_id, p.order_id, p.reference_id, p.payment_type,
              p.amount, p.status, p.payment_id
       FROM payments p
       JOIN appointments a ON a.id=p.appointment_id
       WHERE p.reference_id=$1
       FOR UPDATE OF p`, [referenceId]);
    const payment = rows[0];
    if (!payment) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'payment_not_found' };
    }
    if (payment.order_id !== linkId || Number(payment.amount) * 100 !== Number(amountPaise) || String(currency).toUpperCase() !== 'INR') {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'payment_mismatch' };
    }
    if (payment.status === 'paid') {
      await client.query('COMMIT');
      return payment.payment_id === paymentId
        ? { ok: true, paymentType: payment.payment_type, appointmentId: payment.appointment_id }
        : { ok: false, reason: 'payment_already_claimed' };
    }
    if (payment.status !== 'created' && payment.status !== 'creating') {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'payment_not_pending' };
    }

    const duplicate = await client.query(
      `SELECT id FROM payments WHERE payment_id=$1 AND status='paid' AND id<>$2 LIMIT 1`,
      [paymentId, payment.id]);
    if (duplicate.rows.length) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'payment_already_claimed' };
    }

    await client.query(
      "UPDATE payments SET status='paid', payment_id=$1 WHERE id=$2",
      [paymentId, payment.id]);
    if (payment.payment_type === 'booking_fee') {
      await client.query("UPDATE appointments SET status='confirmed' WHERE id=$1", [payment.appointment_id]);
    }
    await client.query('COMMIT');
    return { ok: true, paymentType: payment.payment_type, appointmentId: payment.appointment_id };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

exports.generateReferenceId = generateReferenceId;
exports.createPaymentLink = createPaymentLink;
exports.isDemo = isDemo;

// Keeps the previous Razorpay Checkout verification path for already-created orders.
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
  const payment = rows[0];
  if (!payment) return res.status(404).json({ error: 'Appointment nahi mila' });
  if (payment.payment_status === 'paid') return res.json({ ok: true, paymentType: payment.payment_type });
  if (payment.payment_type === 'test_fee' && payment.status !== 'confirmed') {
    return res.status(409).json({ error: 'Pehle ₹99 booking fee pay karein' });
  }

  if (!isDemo()) {
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(payment.order_id + '|' + String(razorpay_payment_id)).digest('hex');
    const given = Buffer.from(String(razorpay_signature || ''));
    const exp = Buffer.from(expected);
    const valid = payment.order_id === razorpay_order_id && given.length === exp.length && crypto.timingSafeEqual(given, exp);
    if (!valid) return res.status(400).json({ error: 'Payment verify nahi hua' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("UPDATE payments SET status='paid', payment_id=$1 WHERE id=$2 AND appointment_id=$3",
      [razorpay_payment_id || 'demo', payment.payment_record_id, appointmentNumber]);
    if (payment.payment_type === 'booking_fee') {
      await client.query("UPDATE appointments SET status='confirmed' WHERE id=$1", [appointmentNumber]);
    }
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }

  res.json({ ok: true, paymentType: payment.payment_type });
};

exports.verifyLink = async (req, res) => {
  if (isDemo()) return res.status(503).json({ error: 'Razorpay production credentials configured nahi hain.' });
  const {
    razorpay_payment_id: paymentId,
    razorpay_payment_link_id: linkId,
    razorpay_payment_link_reference_id: referenceId,
    razorpay_payment_link_status: linkStatus,
    razorpay_signature: signature,
  } = req.body || {};
  if (!paymentId || !linkId || !referenceId || !signature || linkStatus !== 'paid') {
    return res.status(400).json({ error: 'Razorpay payment confirmation details adhure hain.' });
  }

  const payload = `${linkId}|${referenceId}|${linkStatus}|${paymentId}`;
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(payload).digest('hex');
  if (!signatureMatches(expected, signature)) return res.status(400).json({ error: 'Razorpay signature verify nahi hua.' });

  const { rows } = await pool.query(
    `SELECT p.id, p.appointment_id, p.order_id, p.reference_id, p.payment_type, p.amount, p.status, p.payment_id
     FROM payments p JOIN appointments a ON a.id=p.appointment_id
     WHERE p.reference_id=$1 AND p.order_id=$2 AND a.user_id=$3`,
    [referenceId, linkId, req.user.id]);
  const paymentRecord = rows[0];
  if (!paymentRecord) return res.status(404).json({ error: 'Is account ke liye matching appointment payment nahi mila.' });
  if (paymentRecord.status === 'paid' && paymentRecord.payment_id === paymentId) {
    return res.json({ ok: true, paymentType: paymentRecord.payment_type });
  }

  const link = await razorpay.paymentLink.fetch(linkId);
  const payment = await razorpay.payments.fetch(paymentId);
  const expectedAmount = Number(paymentRecord.amount) * 100;
  const linkContainsPayment = !Array.isArray(link.payments) || !link.payments.length ||
    link.payments.some((entry) => entry.payment_id === paymentId);
  if (link.id !== linkId || link.reference_id !== referenceId || link.status !== 'paid' ||
      Number(link.amount) !== expectedAmount || Number(link.amount_paid) !== expectedAmount ||
      String(link.currency).toUpperCase() !== 'INR' || !linkContainsPayment ||
      payment.status !== 'captured' || Number(payment.amount) !== expectedAmount ||
      String(payment.currency).toUpperCase() !== 'INR' ||
      (payment.payment_link_id && payment.payment_link_id !== linkId)) {
    return res.status(400).json({ error: 'Razorpay payment amount ya status appointment se match nahi hua.' });
  }

  const result = await markPaymentLinkPaid({
    linkId, referenceId, paymentId, amountPaise: Number(payment.amount), currency: payment.currency,
  });
  if (!result.ok) return res.status(409).json({ error: 'Payment pehle se use hua hai ya appointment match nahi hui.' });
  res.json({ ok: true, paymentType: result.paymentType });
};

exports.webhook = async (req, res) => {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    return res.status(503).json({ error: 'Razorpay webhook secret configured nahi hai.' });
  }
  if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: 'Webhook raw body required.' });

  const signature = req.get('X-Razorpay-Signature');
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(req.body).digest('hex');
  if (!signatureMatches(expected, signature)) return res.status(400).json({ error: 'Webhook signature verify nahi hua.' });

  let event;
  try { event = JSON.parse(req.body.toString('utf8')); }
  catch { return res.status(400).json({ error: 'Webhook JSON invalid hai.' }); }
  if (event.event !== 'payment_link.paid') return res.status(200).json({ received: true });

  const link = event.payload?.payment_link?.entity;
  const gatewayPayment = event.payload?.payment?.entity;
  const linkPayment = Array.isArray(link?.payments) ? link.payments.find((item) => item.status === 'captured') || link.payments[0] : null;
  const paymentId = gatewayPayment?.id || linkPayment?.payment_id;
  const amountPaise = Number(gatewayPayment?.amount ?? linkPayment?.amount ?? link?.amount_paid);
  const currency = gatewayPayment?.currency || link?.currency;
  if (!link || link.status !== 'paid' || Number(link.amount_paid) !== Number(link.amount) ||
      !paymentId || !Number.isSafeInteger(amountPaise)) {
    return res.status(400).json({ error: 'Payment Link event complete payment details nahi laaya.' });
  }
  if (gatewayPayment && (gatewayPayment.status !== 'captured' ||
      (gatewayPayment.payment_link_id && gatewayPayment.payment_link_id !== link.id))) {
    return res.status(400).json({ error: 'Webhook payment detail link se match nahi hua.' });
  }

  const result = await markPaymentLinkPaid({
    linkId: link.id,
    referenceId: link.reference_id,
    paymentId,
    amountPaise,
    currency,
  });
  if (!result.ok && result.reason === 'payment_not_found') {
    return res.status(200).json({ received: true, ignored: true });
  }
  if (!result.ok && result.reason === 'payment_already_claimed') {
    return res.status(200).json({ received: true, ignored: true });
  }
  if (!result.ok) return res.status(400).json({ error: 'Webhook payment appointment se match nahi hua.' });
  res.status(200).json({ received: true });
};
