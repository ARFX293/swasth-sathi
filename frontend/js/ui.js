// Shared shell: header, nav, mobile tabs, footer, login modal, cart drawer.
const PAGE = document.body.dataset.page;
const U = { user: getToken() ? store.get('ss_user', null) : null };
const EYE_OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
const EYE_CLOSED = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 5.2A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4-.8"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>';
const NV = [['index', 'Home', '🏠', 'index.html'], ['medicines', 'OTC items', '🗂️', 'medicines.html'], ['appointment', 'Blood Test', '🩸', 'appointment.html'], ['orders', 'History', '🧾', 'orders.html']];
const cart = {
  get() {
    const saved = store.get('ss_cart', {}) || {}, available = {};
    Object.entries(saved).forEach(([id, quantity]) => {
      const product = P[Number(id)];
      if (product && !product.hidden && !OTC_COMING_SOON && !product.comingSoon && Number(quantity) > 0) available[id] = Number(quantity);
    });
    if (JSON.stringify(saved) !== JSON.stringify(available)) store.set('ss_cart', available);
    return available;
  },
  set: (c) => store.set('ss_cart', c),
};
const cartCount = () => Object.values(cart.get()).reduce((a, b) => a + b, 0);
const cartTotal = () => Object.entries(cart.get()).reduce((t, [id, q]) => t + P[id].p * q, 0);

document.body.insertAdjacentHTML('afterbegin', `<header><div class="bar"><a class="brand" href="index.html"><img alt="" src="assets/logo.jpg">SWASTH SATHI COLLECTION CENTER</a><nav id="nav">${NV.map((n) => `<a href="${n[3]}" class="${PAGE === n[0] ? 'on' : ''}">${n[1]}</a>`).join('')}</nav><span id="auth"></span></div></header>`);
document.body.insertAdjacentHTML('beforeend', `<footer class="foot"><b>SWASTH SATHI COLLECTION CENTER</b><span>Health · Care · Trust</span><span class="links"><a href="privacy.html">Privacy Policy</a><a href="terms.html">Terms</a><a href="refund.html">Refund Policy</a></span><span>Not a substitute for professional medical advice.</span></footer><nav id="tabs">${NV.map((n) => `<a href="${n[3]}" class="${PAGE === n[0] ? 'on' : ''}"><span>${n[2]}</span>${n[1]}</a>`).join('')}</nav><div id="layer"></div><div id="fabbox"></div>`);

function renderShell() {
  $('auth').innerHTML = U.user ? `<button class="btn alt sm" data-act="logout">Hi, ${esc(U.user.name.split(' ')[0])} · Log out</button>` : `<button class="btn sm" data-act="login">Log in</button>`;
  $('fabbox').innerHTML = cartCount() ? `<button class="btn fab" data-act="cart">Cart · ${cartCount()} items · ${money(cartTotal())}</button>` : '';
}
function layer(h) { $('layer').innerHTML = h ? `<div class="back" data-act="close">${h}</div>` : ''; }
function requireLogin(after) { if (U.user) return after(); authModal('in', after); }

function authModal(mode = 'in', after) {
  const forgot = mode === 'forgot';
  const heading = forgot ? 'Forgot password?' : mode === 'in' ? 'Log in' : 'Create account';
  const passwordField = `<div class="password-wrap"><input id="auth-pw" name="pw" type="password" placeholder="Password (min 6 characters)" minlength="6" required autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}"><button type="button" class="password-toggle" data-toggle-password aria-label="Show password" aria-controls="auth-pw">${EYE_OPEN}</button></div>`;
  const fields = forgot
    ? '<p class="auth-help">Enter your account email. If it matches, we will send a password reset link.</p><input name="email" type="email" placeholder="Email" required autocomplete="email">'
    : `${mode === 'up' ? '<input name="name" placeholder="Full name" required autocomplete="name"><input name="phone" type="tel" placeholder="Mobile number" required autocomplete="tel">' : ''}<input name="email" type="email" placeholder="Email" required autocomplete="email">${passwordField}`;
  const actions = forgot
    ? '<button class="btn" id="afb">Send reset link</button><button type="button" class="btn alt" data-auth="in">Back to login</button>'
    : `${mode === 'in' ? '<button type="button" class="text-button" data-auth="forgot">Forgot password?</button>' : ''}<button class="btn" id="afb">${mode === 'in' ? 'Log in' : 'Sign up'}</button><button type="button" class="btn alt" data-auth="${mode === 'in' ? 'up' : 'in'}">${mode === 'in' ? 'New here? Create account' : 'Have an account? Log in'}</button>`;
  layer(`<form class="modal" id="af"><h2 style="margin:0">${heading}</h2>${fields}<div class="err" id="er" role="status" aria-live="polite"></div>${actions}</form>`);
  $('af').dataset.mode = mode;
  $('af').querySelectorAll('[data-toggle-password]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.getAttribute('aria-controls'));
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      button.innerHTML = show ? EYE_CLOSED : EYE_OPEN;
    });
  });
  window._after = after;
  $('af').onsubmit = async (e) => {
    e.preventDefault(); $('afb').disabled = true; $('er').textContent = '';
    const f = new FormData(e.target), email = f.get('email').trim().toLowerCase();
    try {
      if (forgot) {
        const result = await api('/forgot-password', 'POST', { email });
        $('er').className = 'message success'; $('er').textContent = result.message;
        $('afb').disabled = false;
        return;
      }
      const d = await api(mode === 'up' ? '/register' : '/login', 'POST', { name: f.get('name') || '', phone: f.get('phone') || '', email, password: f.get('pw') });
      setToken(d.token);
      const me = await api('/me');
      U.user = { name: me.name || email, email: me.email || email };
      store.set('ss_user', U.user);
      layer(''); renderShell(); toast('Welcome, ' + U.user.name.split(' ')[0]);
      const a = window._after; window._after = null; if (a) a(); else if (window.onAuth) window.onAuth();
    } catch (err) { $('er').className = 'err'; $('er').textContent = err.message; }
    if ($('afb')) $('afb').disabled = false;
  };
}

function cartView() {
  const c = cart.get(), ids = Object.keys(c);
  layer(`<div class="drawer"><div class="row"><h2 style="margin:0">Your cart</h2><button class="btn alt sm" data-act="close">Close</button></div>${ids.length ? ids.map((id) => `<div class="row"><span>${esc(P[id].n)}</span><span class="qty"><button data-dec="${id}" data-re>−</button>${c[id]}<button data-add="${id}" data-re>+</button></span><b>${money(P[id].p * c[id])}</b></div>`).join('') + `<hr><div class="row"><b>Total</b><b>${money(cartTotal())}</b></div><input id="ad" placeholder="Delivery address" aria-label="Delivery address"><p class="mu">Cash on delivery. Prescription medicines need a valid prescription at delivery.</p><button class="btn" data-act="place">Place order</button>` : '<p class="empty">OTC items are coming soon and cannot be ordered yet.</p>'}</div>`);
}
function placeOrder() {
  if (!Object.keys(cart.get()).length) return toast(OTC_COMING_SOON ? 'OTC ordering is coming soon.' : 'Your cart is empty.');
  const a = $('ad').value.trim(); if (!a) return toast('Enter a delivery address');
  requireLogin(() => {
    const c = cart.get(), key = 'ss_orders_' + U.user.email, list = store.get(key, []);
    list.push({ id: 'SS' + Date.now().toString().slice(-7), t: Date.now(), status: 'Out for delivery', addr: a, total: cartTotal(), items: Object.entries(c).map(([i, q]) => ({ n: P[i].n, q })) });
    store.set(key, list); cart.set({}); layer('');
    toast('Order placed · arriving in about 10 minutes'); setTimeout(() => (location.href = 'orders.html'), 900);
  });
}
// Medicine cards (shared by home + medicines pages)
function productCard(p) {
  const q = cart.get()[p.id] || 0;
  const comingSoon = OTC_COMING_SOON || p.comingSoon;
  const visual = p.img
    ? `<img class="ph" src="${esc(p.img)}" alt="${esc(p.n)}" loading="lazy">`
    : `<div class="ic" style="--c:${CC[p.c]}">${IC[p.c]}</div>`;
  const badge = p.rx
    ? '<span class="tag rx">Prescription needed</span>'
    : p.o > p.p
      ? `<span class="tag">${Math.round((1 - p.p / p.o) * 100)}% off</span>`
      : '';
  const price = p.o > p.p ? `${money(p.p)}<s>${money(p.o)}</s>` : money(p.p);
  if (comingSoon) {
    return `<div class="card">${visual}<b>${esc(p.n)}</b><span class="mu">${esc(p.d)}</span><div class="pr"><span class="tag">Coming soon</span></div></div>`;
  }
  const action = q
      ? `<span class="qty"><button data-dec="${p.id}" aria-label="Remove one">−</button>${q}<button data-add="${p.id}" aria-label="Add one">+</button></span>`
      : `<button class="btn sm" data-add="${p.id}">Add</button>`;
  return `<div class="card">${visual}<b>${esc(p.n)}</b><span class="mu">${esc(p.d)}</span>${badge}<div class="row pr"><span>${price}</span>${action}</div></div>`;
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-add],[data-dec],[data-act],[data-auth]'); if (!t) return;
  const D = t.dataset;
  if (D.add !== undefined || D.dec !== undefined) {
    const c = cart.get(), id = D.add ?? D.dec;
    const product = P[Number(id)];
    if (!product || product.hidden || OTC_COMING_SOON || product.comingSoon) { toast('This OTC item is coming soon and cannot be ordered yet.'); return; }
    c[id] = (c[id] || 0) + (D.add !== undefined ? 1 : -1); if (c[id] <= 0) delete c[id];
    cart.set(c); renderShell(); if (D.re !== undefined) cartView(); if (window.onCart) window.onCart(); return;
  }
  if (D.auth) return authModal(D.auth, window._after);
  const a = D.act;
  if (a === 'login') authModal('in');
  else if (a === 'logout') { clearToken(); U.user = null; renderShell(); toast('Logged out'); if (['orders', 'appointment', 'staff'].includes(PAGE)) setTimeout(() => location.reload(), 400); }
  else if (a === 'cart') cartView();
  else if (a === 'place') placeOrder();
  else if (a === 'close' && (e.target === t || t.tagName === 'BUTTON')) layer('');
});
renderShell();
