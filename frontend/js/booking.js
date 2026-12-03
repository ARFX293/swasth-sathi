// Blood test booking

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
    } catch (e) { $('bookErr').textContent = e.message; $('payBtn').disabled = false; }
  };

  init().catch((e) => ($('bookErr').textContent = e.message));
  handlePaymentReturn();
}

async function payForAppointment(order, button) {
  try {
    await openPayment(order, async (r) => {
      await api('/payment/verify', 'POST', {
        appointmentId: order.appointmentId,
        paymentRecordId: order.paymentId,
        ...r,
      });
      toast(order.paymentType === 'booking_fee'
        ? '₹99 booking fee paid. Appointment confirmed. See History for details.'
        : 'Test fee paid. Thank you.');
      if (order.paymentType === 'booking_fee') $('address').value = '';
    });
  } catch (e) {
    $('bookErr').textContent = e.message;
  } finally {
    button.disabled = false;
  }
}

async function handlePaymentReturn() {
  const params = new URLSearchParams(location.search);
  if (params.get('payment') !== 'return') return;

  const paymentDetails = {
    razorpay_payment_id: params.get('razorpay_payment_id'),
    razorpay_payment_link_id: params.get('razorpay_payment_link_id'),
    razorpay_payment_link_reference_id: params.get('razorpay_payment_link_reference_id'),
    razorpay_payment_link_status: params.get('razorpay_payment_link_status'),
    razorpay_signature: params.get('razorpay_signature'),
  };
  history.replaceState(null, '', location.pathname);

  if (Object.values(paymentDetails).some((value) => !value)) {
    $('bookErr').textContent = 'Razorpay ne payment confirmation details nahi bheje. History mein status check karein.';
    return;
  }

  try {
    const result = await api('/payment/verify-link', 'POST', paymentDetails);
    toast(result.paymentType === 'booking_fee'
      ? '₹99 booking fee paid. Appointment confirmed.'
      : 'Test fee paid. Thank you.');
  } catch (e) {
    $('bookErr').textContent = e.message;
  }
}
