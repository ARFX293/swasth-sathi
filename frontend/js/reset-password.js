const resetForm = document.getElementById('resetForm');
const resetMessage = document.getElementById('resetMessage');
const resetButton = document.getElementById('resetButton');
const resetToken = new URLSearchParams(location.search).get('token') || '';
if (resetToken) history.replaceState(null, '', location.pathname);
const EYE_OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
const EYE_CLOSED = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 5.2A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4-.8"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>';

document.querySelectorAll('[data-toggle-password]').forEach((button) => {
  button.innerHTML = EYE_OPEN;
  button.addEventListener('click', () => {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    button.innerHTML = show ? EYE_CLOSED : EYE_OPEN;
  });
});

if (!/^[a-f0-9]{64}$/i.test(resetToken)) {
  resetMessage.textContent = 'This reset link is missing or invalid. Request a new password reset link.';
  resetButton.disabled = true;
}

resetForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  resetMessage.className = 'err';
  resetMessage.textContent = '';
  const password = document.getElementById('newPassword').value;
  const confirmation = document.getElementById('confirmPassword').value;
  if (password !== confirmation) {
    resetMessage.textContent = 'The passwords do not match.';
    return;
  }

  resetButton.disabled = true;
  try {
    const result = await api('/reset-password', 'POST', { token: resetToken, password });
    resetForm.hidden = true;
    resetMessage.className = 'message success';
    resetMessage.textContent = result.message;
    document.getElementById('returnLink').hidden = false;
  } catch (error) {
    resetMessage.textContent = error.message;
    resetButton.disabled = false;
  }
});
