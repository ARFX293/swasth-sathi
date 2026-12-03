// History: medicine orders (saved on this device) + blood test appointments (from backend)
async function show() {
  if (!U.user) {
    $('main').innerHTML = `<div class="empty"><h2>Your history</h2><p>Log in to see your orders and appointments.</p><button class="btn" data-act="login">Log in</button></div>`;
    window.onAuth = show;
    return;
  }
  window.onAuth = null;

  const orders = store.get('ss_orders_' + U.user.email, []);
  let h = `<h2>Orders</h2>` + (orders.length
    ? orders.slice().reverse().map((o) => `<div class="panel"><div class="row"><b>#${esc(o.id)}</b><span class="tag">${esc(o.status)}</span></div><div class="mu">${new Date(o.t).toLocaleString('en-IN')}</div><p>${o.items.map((i) => esc(i.n) + ' × ' + esc(i.q)).join(', ')}</p><div class="row"><span class="mu">${esc(o.addr)} · Cash on delivery</span><b>${money(o.total)}</b></div></div>`).join('')
    : '<div class="empty">No orders yet.<br><a class="btn sm" href="medicines.html">Shop now</a></div>');
  h += `<h2>Blood test appointments</h2><div id="ap"><p class="mu">Loading…</p></div><div id="apErr" class="err" role="status" aria-live="polite"></div>`;
  $('main').innerHTML = h;
  $('ap').addEventListener('click', handleAppointmentPayment);

  try {
    const rows = await api('/appointments');
    if (!rows.length) {
      $('ap').innerHTML = '<div class="empty">No appointments yet.<br><a class="btn sm" href="appointment.html">Book a test</a></div>';
      return;
    }

    $('ap').innerHTML = rows.map((a) => {
      const booking = a.booking_fee > 0
        ? `Booking fee ${money(a.booking_fee)} ${a.booking_payment_status === 'paid' ? 'paid' : 'due'}`
        : '';
      const test = `Test fee ${money(a.amount)} ${a.test_payment_status === 'paid' ? 'paid' : 'due'}`;
      const action = a.status !== 'confirmed' && a.booking_payment_status !== 'paid'
        ? `<button class="btn sm" type="button" data-appointment-id="${Number(a.id)}" data-payment-type="booking_fee">Pay booking fee ${money(a.booking_fee || 99)}</button>`
        : a.status === 'confirmed' && a.test_payment_status !== 'paid'
          ? `<button class="btn sm" type="button" data-appointment-id="${Number(a.id)}" data-payment-type="test_fee">Pay test fee ${money(a.amount)}</button>`
          : '';
      const patient = a.date_of_birth
        ? `<div>Patient DOB: ${esc(a.date_of_birth)} · ${esc(String(a.gender || '').replace(/^./, (c) => c.toUpperCase()))}</div>`
        : '';
      return `<div class="appt"><b>${esc(a.test_name)}</b><span class="badge ${esc(a.status)}">${a.status === 'confirmed' ? 'Confirmed' : 'Booking fee pending'}</span><div>${esc(a.date)} | ${esc(a.slot)}</div>${patient}<div>${esc(booking)}${booking ? ' · ' : ''}${esc(test)}</div>${action}</div>`;
    }).join('');
  } catch (e) {
    $('ap').innerHTML = `<p class="err">${esc(e.message)}</p>`;
  }
}

async function handleAppointmentPayment(e) {
  const button = e.target.closest('[data-payment-type]');
  if (!button) return;
  button.disabled = true;
  $('apErr').textContent = '';

  try {
    const order = await api(`/appointments/${button.dataset.appointmentId}/payment`, 'POST', {
      paymentType: button.dataset.paymentType,
    });
    await openPayment(order, async (result) => {
      try {
        await api('/payment/verify', 'POST', {
          appointmentId: order.appointmentId,
          paymentRecordId: order.paymentId,
          ...result,
        });
        toast(order.paymentType === 'booking_fee'
          ? '₹99 booking fee paid. Appointment confirmed. See History for details.'
          : 'Test fee paid. Thank you.');
        await show();
      } catch (error) {
        $('apErr').textContent = error.message;
        button.disabled = false;
      }
    });
  } catch (error) {
    $('apErr').textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

show();
