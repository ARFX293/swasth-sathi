const { pool } = require('../config/db');
const { BOOKING_FEE_RUPEES } = require('../config/pricing');

exports.listAppointments = async (req, res) => {
  const sql = [
    "SELECT a.id, a.test_name, to_char(a.date_of_birth,'YYYY-MM-DD') AS date_of_birth,",
    "       a.gender, a.address, to_char(a.date,'YYYY-MM-DD') AS date, a.slot,",
    "       a.amount, COALESCE(NULLIF(a.booking_fee,0),99) AS booking_fee, a.status,",
    '       a.created_at, a.confirmed_at, a.approved_by,',
    '       u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,',
    '       approver.name AS approved_by_name,',
    "       (SELECT p.status FROM payments p WHERE p.appointment_id=a.id AND p.payment_type='booking_fee' ORDER BY p.id DESC LIMIT 1) AS booking_payment_status,",
    "       (SELECT p.transaction_reference FROM payments p WHERE p.appointment_id=a.id AND p.payment_type='booking_fee' AND p.status='paid' ORDER BY p.id DESC LIMIT 1) AS booking_transaction_reference,",
    "       (SELECT p.transaction_reference FROM payments p WHERE p.appointment_id=a.id AND p.payment_type='test_fee' AND p.status='paid' ORDER BY p.id DESC LIMIT 1) AS test_transaction_reference,",
    "       (SELECT p.status FROM payments p WHERE p.appointment_id=a.id AND p.payment_type='test_fee' AND p.status='paid' ORDER BY p.id DESC LIMIT 1) AS test_payment_status",
    'FROM appointments a',
    'JOIN users u ON u.id=a.user_id',
    'LEFT JOIN users approver ON approver.id=a.approved_by',
    "ORDER BY CASE WHEN a.status='pending_payment' THEN 0 ELSE 1 END, a.created_at DESC",
  ].join('\n');

  res.set('Cache-Control', 'no-store');
  const { rows } = await pool.query(sql);
  res.json(rows);
};

exports.approveAppointment = async (req, res) => {
  const appointmentId = Number(req.params.id);
  const paymentType = String(req.body?.paymentType || '');
  const transactionReference = String(req.body?.transactionReference || '').trim();
  if (!Number.isInteger(appointmentId) || appointmentId < 1) {
    return res.status(400).json({ error: 'Choose a valid appointment.' });
  }
  if (!['booking_fee', 'test_fee'].includes(paymentType)) {
    return res.status(400).json({ error: 'Choose a valid payment type.' });
  }
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(transactionReference)) {
    return res.status(400).json({ error: 'Enter the UPI transaction reference (4–80 letters or numbers).' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT id, booking_fee, amount, status FROM appointments WHERE id=$1 FOR UPDATE',
      [appointmentId]
    );
    const appointment = rows[0];
    if (!appointment) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Appointment not found.' });
    }
    if (appointment.status === 'confirmed') {
      if (paymentType === 'booking_fee') {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'This appointment is already approved.' });
      }
    } else if (paymentType === 'test_fee') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Approve the booking fee before recording the test fee.' });
    }

    const existingPaid = await client.query(
      'SELECT id FROM payments WHERE appointment_id=$1 AND payment_type=$2 AND status=$3 LIMIT 1',
      [appointmentId, paymentType, 'paid']
    );
    if (!existingPaid.rows.length) {
      const amount = paymentType === 'booking_fee'
        ? Number(appointment.booking_fee) || BOOKING_FEE_RUPEES
        : Number(appointment.amount);
      const insertSql = [
        'INSERT INTO payments(appointment_id,payment_type,order_id,amount,status,payment_method,',
        'transaction_reference,verified_by,verified_at)',
        "VALUES($1,$2,$3,$4,'paid','manual_upi_qr',$5,$6,NOW())",
      ].join(' ');
      await client.query(insertSql, [
        appointmentId,
        paymentType,
        'manual_upi_' + paymentType + '_' + appointmentId + '_' + Date.now(),
        amount,
        transactionReference,
        req.staff.id,
      ]);
    }

    if (paymentType === 'booking_fee') {
      await client.query(
        "UPDATE appointments SET status='confirmed', approved_by=$1, confirmed_at=NOW() WHERE id=$2",
        [req.staff.id, appointmentId]
      );
    }
    await client.query('COMMIT');
    res.json({
      ok: true,
      appointmentId,
      paymentType,
      status: paymentType === 'booking_fee' ? 'confirmed' : 'paid',
    });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      return res.status(409).json({ error: 'That UPI transaction reference is already recorded.' });
    }
    throw error;
  } finally {
    client.release();
  }
};
