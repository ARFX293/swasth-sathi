function showUpiPayment(options) {
  const dialog = document.createElement('dialog');
  dialog.className = 'upi-payment-dialog';

  const panel = document.createElement('div');
  panel.className = 'upi-payment-panel';

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'upi-payment-close';
  closeButton.setAttribute('aria-label', 'Close payment QR');
  closeButton.textContent = '×';
  closeButton.addEventListener('click', function () { dialog.close(); });

  const heading = document.createElement('h2');
  heading.textContent = 'Pay with UPI QR';

  const amount = document.createElement('p');
  amount.className = 'upi-payment-amount';
  amount.textContent = (options.label || 'Payment') + ': ' + money(options.amount);

  const image = document.createElement('img');
  image.src = 'assets/upi.jpeg';
  image.alt = 'UPI payment QR code';
  image.className = 'upi-payment-image';

  const instructions = document.createElement('p');
  instructions.className = 'upi-payment-instructions';
  instructions.textContent = 'Scan this code with your UPI app and check that the amount is ' + money(options.amount) + ' before paying.';

  const appointment = document.createElement('p');
  appointment.className = 'upi-payment-reference';
  appointment.textContent = 'Appointment #' + options.appointmentId;

  const note = document.createElement('p');
  note.className = 'upi-payment-note';
  note.textContent = 'Payment is not confirmed automatically. The appointment stays pending until the clinic checks the payment. If you are under 18, ask a parent or guardian to help with payment.';

  panel.append(closeButton, heading, amount, image, instructions, appointment, note);
  dialog.append(panel);
  document.body.append(dialog);
  dialog.addEventListener('close', function () { dialog.remove(); });
  dialog.showModal();
}