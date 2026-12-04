async function startChat() {
  // 1. Open the tab immediately while the click event is still active
  const whatsappWindow = window.open('', '_blank');

  try {
    const { number } = await api('/whatsapp');
    
    if (!number) {
      if (whatsappWindow) whatsappWindow.close(); // Close the blank tab if unavailable
      return toast('Chat is not available right now');
    }

    const msg = encodeURIComponent('Namaste, I would like to talk to a doctor at Swasth Sathi Collection Center.');
    
    // 2. Redirect the already-opened tab to WhatsApp
    if (whatsappWindow) {
      whatsappWindow.opener = null; // Equivalent to 'noopener'
      whatsappWindow.location.href = `https://wa.me/${number}?text=${msg}`;
    } else {
      // Fallback if popups are strictly disabled
      window.location.href = `https://wa.me/${number}?text=${msg}`;
    }
  } catch (e) {
    if (whatsappWindow) whatsappWindow.close();
    toast(e.message);
  }
}
