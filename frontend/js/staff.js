let staffAppointments = [];

function staffMessage(text, kind) {
  const box = $('staffMessage');
  box.textContent = text;
  box.className = 'staff-message' + (kind ? ' ' + kind : '');
}

function staffAppointmentCard(appointment) {
  const confirmed = appointment.status === 'confirmed';
  const badge = confirmed
    ? '<span class="staff-status confirmed">Confirmed</span>'
    : '<span class="staff-status pending">Needs payment review</span>';
  const paymentReference = [
    appointment.booking_transaction_reference
      ? '<div><b>Booking UPI reference:</b> ' + esc(appointment.booking_transaction_reference) + '</div>'
      : '',
    appointment.test_transaction_reference
      ? '<div><b>Test UPI reference:</b> ' + esc(appointment.test_transaction_reference) + '</div>'
      : '',
  ].join('');
  const approval = appointment.approved_by_name
    ? '<div><b>Approved by:</b> ' + esc(appointment.approved_by_name) + '</div>'
    : '';
  let button = '';
  if (!confirmed && appointment.booking_payment_status !== 'paid') {
    button = '<button class="btn staff-approve-button" type="button" data-approve-id="' +
      Number(appointment.id) + '" data-payment-type="booking_fee" data-approve-fee="' +
      Number(appointment.booking_fee) + '" data-approve-test="' + esc(appointment.test_name) +
      '">Review booking payment &amp; approve</button>';
  } else if (confirmed && appointment.test_payment_status !== 'paid') {
    button = '<button class="btn staff-approve-button" type="button" data-approve-id="' +
      Number(appointment.id) + '" data-payment-type="test_fee" data-approve-fee="' +
      Number(appointment.amount) + '" data-approve-test="' + esc(appointment.test_name) +
      '">Review test payment</button>';
  }

  return '<article class="staff-card">' +
    '<div class="staff-card-top"><div><span class="staff-id">Appointment #' +
    Number(appointment.id) + '</span><h2>' + esc(appointment.test_name) + '</h2></div>' + badge + '</div>' +
    '<div class="staff-card-grid">' +
    '<div><span class="staff-field-label">Patient / account holder</span><b>' + esc(appointment.customer_name) +
    '</b><span>' + esc(appointment.customer_email) + '</span><span>' + esc(appointment.customer_phone || 'No phone saved') + '</span></div>' +
    '<div><span class="staff-field-label">Collection</span><b>' + esc(appointment.date) + ' · ' +
    esc(appointment.slot) + '</b><span>DOB: ' + esc(appointment.date_of_birth || 'Not provided') +
    ' · ' + esc(appointment.gender || 'Gender not provided') + '</span><span>' + esc(appointment.address) + '</span></div>' +
    '<div><span class="staff-field-label">Fees</span><b>Booking fee: ' + money(appointment.booking_fee) +
    ' · ' + (appointment.booking_payment_status === 'paid' ? 'paid' : 'pending') + '</b><span>Test fee: ' +
    money(appointment.amount) + ' · ' + (appointment.test_payment_status === 'paid' ? 'paid' : 'due') +
    '</span>' + paymentReference + '</div>' +
    '<div><span class="staff-field-label">Submitted</span><span>' +
    new Date(appointment.created_at).toLocaleString('en-IN') + '</span>' + approval + '</div>' +
    '</div>' + button + '</article>';
}

function renderStaffAppointments() {
  const filter = $('staffFilter').value;
  const rows = staffAppointments.filter(function (appointment) {
    if (filter === 'pending') return appointment.status !== 'confirmed';
    if (filter === 'confirmed') return appointment.status === 'confirmed';
    return true;
  });

  $('staffAppointments').innerHTML = rows.length
    ? rows.map(staffAppointmentCard).join('')
    : '<div class="empty">No appointments in this view.</div>';
}

async function refreshStaffAppointments() {
  $('refreshStaff').disabled = true;
  try {
    staffAppointments = await api('/staff/appointments');
    renderStaffAppointments();
    staffMessage('Loaded ' + staffAppointments.length + ' appointment' +
      (staffAppointments.length === 1 ? '' : 's') + '.', 'success');
  } catch (error) {
    staffAppointments = [];
    $('staffDashboard').hidden = true;
    $('staffAppointments').replaceChildren();
    staffMessage(error.message, 'error');
  } finally {
    $('refreshStaff').disabled = false;
  }
}

async function loadStaffDashboard() {
  if (!getToken()) {
    $('staffDashboard').hidden = true;
    staffMessage('Sign in with an approved staff account to continue.');
    window.onAuth = loadStaffDashboard;
    return;
  }

  window.onAuth = null;
  staffMessage('Checking staff access…');
  try {
    const user = await api('/me');
    U.user = { name: user.name, email: user.email };
    store.set('ss_user', U.user);
    $('staffIdentity').textContent = user.name + ' · ' + user.email;
    await api('/staff/appointments');
    $('staffDashboard').hidden = false;
    await refreshStaffAppointments();
  } catch (error) {
    $('staffDashboard').hidden = true;
    staffMessage(error.message, 'error');
  }
}

$('staffFilter').addEventListener('change', renderStaffAppointments);
$('refreshStaff').addEventListener('click', refreshStaffAppointments);
$('cancelStaffApproval').addEventListener('click', function () {
  $('staffApproveDialog').close();
});

$('staffAppointments').addEventListener('click', function (event) {
  const button = event.target.closest('[data-approve-id]');
  if (!button) return;
  $('staffApproveForm').dataset.appointmentId = button.dataset.approveId;
  $('staffApproveForm').dataset.paymentType = button.dataset.paymentType;
  const paymentLabel = button.dataset.paymentType === 'booking_fee' ? 'booking fee' : 'test fee';
  $('staffApproveDialog').querySelector('h2').textContent =
    button.dataset.paymentType === 'booking_fee' ? 'Confirm booking fee' : 'Confirm test fee';
  $('staffApproveSummary').textContent = 'Approve appointment #' + button.dataset.approveId +
    ' for ' + button.dataset.approveTest + ' after verifying the ' + paymentLabel + ' of ' +
    money(button.dataset.approveFee) + ' was received.';
  $('staffPaymentCheckText').textContent = 'I checked our UPI account and confirmed the ' +
    paymentLabel + ' was received.';
  $('confirmStaffApproval').textContent =
    button.dataset.paymentType === 'booking_fee' ? 'Confirm payment & approve' : 'Confirm test payment';
  $('upiTransactionReference').value = '';
  $('staffPaymentChecked').checked = false;
  $('staffApproveError').textContent = '';
  $('staffApproveDialog').showModal();
});

$('staffApproveForm').addEventListener('submit', async function (event) {
  event.preventDefault();
  const button = $('confirmStaffApproval');
  button.disabled = true;
  $('staffApproveError').textContent = '';
  const appointmentId = $('staffApproveForm').dataset.appointmentId;

  try {
    const result = await api('/staff/appointments/' + encodeURIComponent(appointmentId) + '/approve', 'POST', {
      paymentType: $('staffApproveForm').dataset.paymentType,
      transactionReference: $('upiTransactionReference').value.trim(),
    });
    $('staffApproveDialog').close();
    await refreshStaffAppointments();
    staffMessage(result.paymentType === 'booking_fee'
      ? 'Booking fee recorded and appointment #' + appointmentId + ' approved.'
      : 'Test fee recorded for appointment #' + appointmentId + '.', 'success');
  } catch (error) {
    $('staffApproveError').textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

loadStaffDashboard();
