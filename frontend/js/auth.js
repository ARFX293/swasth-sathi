// Login / Signup (index.html)
if (getToken()) location.href = 'dashboard.html'; // pehle se login hai

let isReg = false;
$('toggle').onclick = () => {
  isReg = !isReg;
  ['name', 'phone'].forEach((i) => $(i).classList.toggle('hide', !isReg));
  $('authTitle').textContent = $('authBtn').textContent = isReg ? 'Sign Up' : 'Login';
  $('toggle').textContent = isReg ? 'Pehle se account hai? Login karo' : 'Naya account banao';
  $('authErr').textContent = '';
};

$('authBtn').onclick = async () => {
  $('authErr').textContent = '';
  $('authBtn').disabled = true;
  try {
    const d = await api(isReg ? '/register' : '/login', 'POST', {
      name: $('name').value, phone: $('phone').value,
      email: $('email').value, password: $('password').value,
    });
    setToken(d.token);
    location.href = 'dashboard.html';
  } catch (e) { $('authErr').textContent = e.message; }
  $('authBtn').disabled = false;
};
