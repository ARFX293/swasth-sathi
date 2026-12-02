// Common helpers + backend calls
const getToken = () => localStorage.getItem('ss_token');
const setToken = (t) => localStorage.setItem('ss_token', t);
const clearToken = () => { localStorage.removeItem('ss_token'); localStorage.removeItem('ss_user'); };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => '₹' + Number(n).toLocaleString('en-IN');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
function toast(t) {
  const e = document.createElement('div'); e.className = 'toast'; e.textContent = t;
  document.body.append(e); setTimeout(() => e.remove(), 2400);
}

async function api(path, method = 'GET', body) {
  const token = getToken();
  let res;
  try {
    res = await fetch(window.APP_CONFIG.API_URL + '/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Could not reach the server. Please check your internet or server.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { clearToken(); location.reload(); }
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
