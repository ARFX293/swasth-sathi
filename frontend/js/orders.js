// History: medicine orders (saved on this device) + blood test appointments (from backend)
async function show() {
  if (!U.user) { $('main').innerHTML = `<div class="empty"><h2>Your history</h2><p>Log in to see your orders and appointments.</p><button class="btn" data-act="login">Log in</button></div>`; window.onAuth = show; return; }
  window.onAuth = null;
  const orders = store.get('ss_orders_' + U.user.email, []);
  let h = `<h2>Orders</h2>` + (orders.length ? orders.slice().reverse().map((o) => `<div class="panel"><div class="row"><b>#${o.id}</b><span class="tag">${esc(o.status)}</span></div><div class="mu">${new Date(o.t).toLocaleString('en-IN')}</div><p>${o.items.map((i) => esc(i.n) + ' × ' + i.q).join(', ')}</p><div class="row"><span class="mu">${esc(o.addr)} · Cash on delivery</span><b>${money(o.total)}</b></div></div>`).join('') : '<div class="empty">No orders yet.<br><a class="btn sm" href="medicines.html">Shop now</a></div>');
  h += `<h2>Blood test appointments</h2><div id="ap"><p class="mu">Loading…</p></div>`;
  $('main').innerHTML = h;
  try {
    const rows = await api('/appointments');
    $('ap').innerHTML = rows.length ? rows.map((a) => {
      const booking = a.booking_fee > 0
        ? `Booking fee ${money(a.booking_fee)} ${a.booking_payment_status === 'paid' ? 'paid' : 'due'}`
        : '';
      const test = `Test fee ${money(a.amount)} ${a.test_payment_status === 'paid' ? 'paid' : 'due'}`;
      const payLink = a.status !== 'confirmed' && a.booking_payment_status !== 'paid'
        ? '<a class="btn sm" href="appointment.html#list">Pay booking fee</a>'
        : a.status === 'confirmed' && a.test_payment_status !== 'paid'
          ? '<a class="btn sm" href="appointment.html#list">Pay test fee</a>'
          : '';
      const patient = a.date_of_birth
        ? `Patient DOB: ${a.date_of_birth} · ${String(a.gender || '').replace(/^./, (c) => c.toUpperCase())}`
        : '';
      return `<div class="appt"><b>${esc(a.test_name)}</b><span class="badge ${esc(a.status)}">${a.status === 'confirmed' ? 'Confirmed' : 'Booking fee pending'}</span><div>${esc(a.date)} | ${esc(a.slot)}</div>${patient ? `<div>${esc(patient)}</div>` : ''}<div>${esc(booking)}${booking ? ' · ' : ''}${esc(test)}</div>${payLink}</div>`;
    }).join('') : '<div class="empty">No appointments yet.<br><a class="btn sm" href="appointment.html">Book a test</a></div>';
  } catch (e) { $('ap').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
show();
