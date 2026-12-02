// Blood test booking + appointments list

// Fallback package contents (used only if the database `details` column is empty).
// Keys must match the test ids in schema.sql.
const PACKAGE_DETAILS = {
  pkg_799: ['CBC', 'LFT', 'KFT'],
  pkg_1199: ['CBC', 'LFT', 'KFT', 'Lipid Profile', 'Blood Sugar Fasting'],
  silver: ['CBC', 'FBS', 'Lipid Profile', 'Liver Profile', 'Kidney Profile', 'Thyroid Profile', 'Urine Routine Examination', 'Iron Profile'],
  gold: ['CBC', 'FBS', 'Lipid Profile', 'Liver Profile', 'Kidney Profile', 'Thyroid Profile', 'Urine Routine Examination', 'ESR', 'HbA1c', 'Iron Profile'],
  pkg_iron: ['CBC Profile', 'Iron', 'TIBC', 'Ferritin'],
  diamond: ['CBC', 'FBS', 'Lipid Profile', 'Liver Profile', 'Kidney Profile', 'Thyroid Profile', 'Urine Routine Examination', 'ESR', 'HbA1c', 'Iron Profile', 'Vitamin B12', 'Vitamin D'],
  platinum: ['CBC', 'FBS', 'Lipid Profile', 'Liver Profile', 'Kidney Profile', 'Thyroid Profile', 'Urine Routine Examination', 'ESR', 'HbA1c', 'Iron Profile', 'Vitamin B12', 'Vitamin D', 'CRP (C-reactive Protein)', 'Rheumatoid Factor (RF)'],
};

let TESTS = [];

function indiaDateToday() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date()).reduce((result, part) => {
    if (part.type !== 'literal') result[part.type] = part.value;
    return result;
  }, {});
  const date = new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00Z`);
  return date.toISOString().slice(0, 10);
}

function indiaDateAfter(days = 0) {
  const date = new Date(`${indiaDateToday()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function indiaDateYearsAgo(years) {
  const date = new Date(`${indiaDateToday()}T00:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString().slice(0, 10);
}

function fillAppointmentDates() {
  const select = $('date');
  for (let daysAhead = 3; daysAhead <= 60; daysAhead++) {
    const value = indiaDateAfter(daysAhead);
    const label = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    }).format(new Date(`${value}T00:00:00Z`));
    select.add(new Option(label, value));
  }
}

function gate() {
  if (U.user) return false;
  $('main').innerHTML = `<div class="empty"><h2>Book a blood test</h2><p>Log in to book a home sample collection.</p><button class="btn" data-act="login">Log in</button></div>`;
  window.onAuth = () => location.reload();
  return true;
}

// Returns the list of included tests for a package
function detailsOf(t) {
  if (t.details) return String(t.details).split(',').map((s) => s.trim()).filter(Boolean);
  return PACKAGE_DETAILS[t.id] || [];
}

// Shows what the selected package includes (created automatically under the dropdown)
function showInfo() {
  let box = $('testInfo');
  if (!box) {
    box = document.createElement('div');
    box.id = 'testInfo';
    box.className = 'mu';
    box.style.marginTop = '8px';
    $('test').after(box);
  }
  box.replaceChildren();
  const t = TESTS.find((x) => String(x.id) === $('test').value);
  const items = t ? detailsOf(t) : [];
  if (!items.length) return;
  const title = document.createElement('b');
  title.textContent = 'Includes:';
  const ul = document.createElement('ul');
  ul.style.margin = '4px 0 0';
  ul.style.paddingLeft = '18px';
  items.forEach((i) => {
    const li = document.createElement('li');
    li.textContent = i;
    ul.append(li);
  });
  box.append(title, ul);
}

async function init() {
  fillAppointmentDates();
  $('dateOfBirth').min = indiaDateYearsAgo(120);
  $('dateOfBirth').max = indiaDateAfter(0);
  const config = await api('/config');
  $('bookingFee').textContent = config.bookingFee;
  $('payBtn').textContent = `Book and pay ₹${config.bookingFee}`;
  if (config.demo) {
    const notice = $('paymentModeNotice');
    notice.textContent = 'Demo mode: payments are simulated here. Real charges require live Razorpay keys.';
    notice.hidden = false;
  }
  TESTS = await api('/tests');
  $('test').replaceChildren(...TESTS.map((t) => new Option(`${t.name} – ₹${t.price}`, t.id)));
  $('test').onchange = showInfo;
  showInfo();
  loadList();
}

async function loadList() {
  const rows = await api('/appointments'), box = $('list');
  box.replaceChildren();
  if (!rows.length) { box.innerHTML = '<p class="empty">No appointments yet.</p>'; return; }
  rows.forEach((a) => {
    const d = document.createElement('div'); d.className = 'appt';
    const b = document.createElement('b'); b.textContent = a.test_name;
    const s = document.createElement('span'); s.className = 'badge ' + a.status;
    s.textContent = a.status === 'confirmed' ? 'Confirmed' : 'Booking fee pending';
    const p = document.createElement('div'); p.textContent = `${a.date} | ${a.slot} | Test fee: ₹${a.amount}`;
    d.append(b, ' ', s, p);
    if (a.date_of_birth) {
      const patient = document.createElement('div');
      const gender = String(a.gender || '');
      patient.textContent = `Patient DOB: ${a.date_of_birth}${gender ? ` · ${gender.charAt(0).toUpperCase()}${gender.slice(1)}` : ''}`;
      d.append(patient);
    }
    if (a.booking_fee > 0) {
      const bookingStatus = document.createElement('div');
      bookingStatus.textContent = `Booking fee: ₹${a.booking_fee} ${a.booking_payment_status === 'paid' ? 'paid' : 'due'}`;
      d.append(bookingStatus);
    }
    if (a.status !== 'confirmed' && a.booking_payment_status !== 'paid') {
      d.append(paymentButton(a.id, 'booking_fee', `Pay ₹${a.booking_fee || 99} booking fee`));
    } else if (a.test_payment_status === 'paid') {
      const paid = document.createElement('div'); paid.textContent = `Test fee: ₹${a.amount} paid`; d.append(paid);
    } else if (a.status === 'confirmed') {
      d.append(paymentButton(a.id, 'test_fee', `Pay test fee ₹${a.amount}`));
    }
    box.append(d);
  });
}

function paymentButton(appointmentId, paymentType, label) {
  const button = document.createElement('button');
  button.className = 'btn sm'; button.type = 'button'; button.textContent = label;
  button.dataset.appointmentId = appointmentId; button.dataset.paymentType = paymentType;
  return button;
}

if (!gate()) {
  $('payBtn').onclick = async () => {
    $('bookErr').textContent = ''; $('payBtn').disabled = true;
    const dateOfBirth = $('dateOfBirth').value;
    const today = indiaDateAfter(0);
    if (!dateOfBirth || dateOfBirth > today || dateOfBirth < indiaDateYearsAgo(120)) {
      $('bookErr').textContent = 'Enter a valid patient date of birth within the last 120 years.';
      $('payBtn').disabled = false;
      return;
    }
    const appointmentDate = $('date').value;
    if (!appointmentDate || appointmentDate < indiaDateAfter(3) || appointmentDate > indiaDateAfter(60)) {
      $('bookErr').textContent = 'Choose an appointment date at least 3 days from today and within the next 60 days.';
      $('payBtn').disabled = false;
      return;
    }
    if (!$('gender').value) {
      $('bookErr').textContent = 'Select the patient’s gender.';
      $('payBtn').disabled = false;
      return;
    }
    try {
      const order = await api('/appointments', 'POST', {
        testId: $('test').value,
        dateOfBirth,
        gender: $('gender').value,
        address: $('address').value,
        date: appointmentDate,
        slot: $('slot').value,
      });
      await payForAppointment(order, $('payBtn'));
    } catch (e) { $('bookErr').textContent = e.message; $('payBtn').disabled = false; loadList().catch(() => {}); }
  };

  document.addEventListener('click', async (e) => {
    const button = e.target.closest('[data-payment-type]');
    if (!button) return;
    button.disabled = true; $('bookErr').textContent = '';
    try {
      const order = await api(`/appointments/${button.dataset.appointmentId}/payment`, 'POST', { paymentType: button.dataset.paymentType });
      await payForAppointment(order, button);
    } catch (err) { $('bookErr').textContent = err.message; button.disabled = false; }
  });

  init().catch((e) => ($('bookErr').textContent = e.message));
}

async function payForAppointment(order, button) {
  await openPayment(order, async (r) => {
    try {
      await api('/payment/verify', 'POST', {
        appointmentId: order.appointmentId,
        paymentRecordId: order.paymentId,
        ...r,
      });
      toast(order.paymentType === 'booking_fee'
        ? '₹99 booking fee paid. Appointment confirmed.'
        : 'Test fee paid. Thank you.');
      if (order.paymentType === 'booking_fee') $('address').value = '';
      await loadList();
    } catch (e) { $('bookErr').textContent = e.message; loadList().catch(() => {}); }
    button.disabled = false;
  }, (e) => {
    $('bookErr').textContent = e.message;
    button.disabled = false;
    loadList().catch(() => {});
  });
}
