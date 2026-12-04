// Free Doctor Chat: button sirf login ke baad dikhega, click par seedha WhatsApp
(async () => {
  if (!getToken()) return;
  try {
    const { number } = await api('/whatsapp'); // number sirf login user ko milta hai
    if (!number) return;
    const btn = $('wa');
    btn.classList.remove('hide');
    btn.onclick = () => {
      const msg = encodeURIComponent('Namaste Swasth Sathi Collection Center, mujhe doctor se baat karni hai.');
      window.open(`https://wa.me/${number}?text=${msg}`, '_blank', 'noopener');
    };
  } catch { /* login nahi hai to button hidden hi rahega */ }
})();
