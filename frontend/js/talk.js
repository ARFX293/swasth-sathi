// "Talk to us" button: WhatsApp chat kholta hai (login ke baad)
async function startChat() {
  // Click ke turant baad tab kholo taaki popup blocker na roke
  const whatsappWindow = window.open('', '_blank');

  try {
    const { number } = await api('/whatsapp');

    if (!number) {
      if (whatsappWindow) whatsappWindow.close();
      return toast('Chat is not available right now');
    }

    const msg = encodeURIComponent('HELLO SWASTH SATHI COLLECTION CENTER');
    const url = `https://wa.me/${number}?text=${msg}`;

    if (whatsappWindow) {
      whatsappWindow.opener = null;
      whatsappWindow.location.href = url;
    } else {
      window.location.href = url; // popup blocked ho to isi tab mein
    }
  } catch (e) {
    if (whatsappWindow) whatsappWindow.close();
    toast(e.message);
  }
}

document.getElementById('talk-doctor-btn').addEventListener('click', (e) => {
  e.preventDefault();
  requireLogin(startChat); // login nahi hai to pehle login modal aayega
});