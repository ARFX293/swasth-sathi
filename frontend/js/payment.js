// Redirects to a unique Razorpay Payment Link. Demo payments stay local-only.
let paymentCfg = null;
async function openPayment(payment, onDemo) {
  paymentCfg = paymentCfg || (await api('/config'));
  if (paymentCfg.demo) {
    if (onDemo) await onDemo({});
    return;
  }
  if (!payment.checkoutUrl) throw new Error('Razorpay payment link nahi mila. History se dobara try karein.');
  window.location.assign(payment.checkoutUrl);
}
