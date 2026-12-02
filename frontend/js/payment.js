// Opens Razorpay checkout
let paymentCfg = null;
async function openPayment(order, onSuccess, onFail) {
  paymentCfg = paymentCfg || (await api('/config'));
  if (paymentCfg.demo) return onSuccess({}); // demo mode: testing only
  new Razorpay({
    key: paymentCfg.razorpayKey, amount: order.amount, currency: 'INR',
    order_id: order.orderId, name: 'SWASTH SATHI',
    description: order.paymentType === 'booking_fee' ? 'Blood Test Booking Fee' : 'Blood Test Fee',
    handler: onSuccess,
    modal: { ondismiss: () => onFail && onFail(new Error('Payment was cancelled')) },
  }).open();
}
