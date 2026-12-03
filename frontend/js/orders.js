function show() {
  if (!U.user) {
    $('main').innerHTML = '<div class="empty"><h2>Your history</h2><p>Log in to see your orders and appointments.</p><button class="btn" data-act="login">Log in</button></div>';
    window.onAuth = show;
    return;
  }
  window.onAuth = null;

  const orders = store.get('ss_orders_' + U.user.email, []);
  let html = '<h2>Orders</h2>';
  if (orders.length) {
    html += orders.slice().reverse().map(function (order) {
      const items = (order.items || []).map(function (item) {
        return esc(item.n) + ' × ' + esc(item.q);
      }).join(', ');
      return '<div class="panel"><div class="row"><b>#' + esc(order.id) + '</b><span class="tag">' +
        esc(order.status) + '</span></div><div class="mu">' + new Date(order.t).toLocaleString('en-IN') +
        '</div><p>' + items + '</p><div class="row"><span class="mu">' + esc(order.addr) +
        ' · Cash on delivery</span><b>' + money(order.total) + '</b></div></div>';
    }).join('');
  } else {
    html += '<div class="empty">No orders yet.<br><a class="btn sm" href="medicines.html">Shop now</a></div>';
  }

  html += '<h2>Blood test appointments</h2><div id="ap"><p class="mu">Loading…</p></div>' +
    '<div id="apErr" class="err" role="status" aria-live="polite"></div>';
  $('main').innerHTML = html;
  $('ap').addEventListener('click', handleAppointmentPayment);

  try {
    api('/appointments').then(function (rows) {
      if (!rows.length) {
        $('ap').innerHTML = '<div class="empty">No appointments yet.<br><a class="btn sm" href="appointment.html">Book a test</a></div>';
        return;
      }

      $('ap').innerHTML = rows.map(function (appointment) {
        const bookingStatus = appointment.booking_payment_status === 'paid' ? 'paid' : 'due';
        const booking = appointment.booking_fee > 0
          ? 'Booking fee ' + money(appointment.booking_fee) + ' ' + bookingStatus
          : '';
        const testStatus = appointment.test_payment_status === 'paid' ? 'paid' : 'due';
        const test = 'Test fee ' + money(appointment.amount) + ' ' + testStatus;

        let action = '';
        if (appointment.status !== 'confirmed' && appointment.booking_payment_status !== 'paid') {
          action = '<button class="btn sm" type="button" data-appointment-id="' + Number(appointment.id) +
            '" data-payment-type="booking_fee" data-payment-amount="' + Number(appointment.booking_fee || 99) +
            '">Show UPI QR for booking fee</button>';
        } else if (appointment.status === 'confirmed' && appointment.test_payment_status !== 'paid') {
          action = '<button class="btn sm" type="button" data-appointment-id="' + Number(appointment.id) +
            '" data-payment-type="test_fee" data-payment-amount="' + Number(appointment.amount) +
            '">Show UPI QR for test fee</button>';
        }

        const patient = appointment.date_of_birth
          ? '<div>Patient DOB: ' + esc(appointment.date_of_birth) + ' · ' +
            esc(String(appointment.gender || '').replace(/^./, function (c) { return c.toUpperCase(); })) + '</div>'
          : '';
        const statusLabel = appointment.status === 'confirmed' ? 'Confirmed' : 'Booking fee pending';
        return '<div class="appt"><b>' + esc(appointment.test_name) + '</b><span class="badge ' +
          esc(appointment.status) + '">' + statusLabel + '</span><div>' + esc(appointment.date) + ' | ' +
          esc(appointment.slot) + '</div>' + patient + '<div>' + esc(booking) + (booking ? ' · ' : '') +
          esc(test) + '</div>' + action + '</div>';
      }).join('');
    }).catch(function (error) {
      $('ap').innerHTML = '<p class="err">' + esc(error.message) + '</p>';
    });
  } catch (error) {
    $('ap').innerHTML = '<p class="err">' + esc(error.message) + '</p>';
  }
}

function handleAppointmentPayment(event) {
  const button = event.target.closest('[data-payment-type]');
  if (!button) return;

  showUpiPayment({
    amount: Number(button.dataset.paymentAmount),
    label: button.dataset.paymentType === 'booking_fee' ? 'Booking fee' : 'Test fee',
    appointmentId: Number(button.dataset.appointmentId),
  });
}

show();