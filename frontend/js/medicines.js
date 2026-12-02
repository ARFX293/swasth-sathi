// Sample catalog – replace with your own products/prices (or load from your backend).
var PRODUCTS = [
  { id: 1, name: 'Paracetamol 500mg', info: 'Strip of 10 tablets', price: 25 },
  { id: 2, name: 'ORS Powder', info: 'Pack of 5 sachets', price: 40 },
  { id: 3, name: 'Vitamin C 500mg', info: 'Strip of 15 tablets', price: 60 },
  { id: 4, name: 'Antacid Syrup', info: '200 ml bottle', price: 95 },
  { id: 5, name: 'Digital Thermometer', info: '1 unit', price: 150 },
  { id: 6, name: 'Hand Sanitizer', info: '100 ml bottle', price: 55 }
];
var cart = {};
var $ = function (id) { return document.getElementById(id); };

function renderProducts() {
  var q = $('search').value.toLowerCase();
  $('products').innerHTML = PRODUCTS.filter(function (p) {
    return p.name.toLowerCase().indexOf(q) > -1;
  }).map(function (p) {
    return '<div class="item"><h3>' + p.name + '</h3><small>' + p.info + '</small><b>₹' + p.price +
      '</b><div class="qty"><button onclick="addItem(' + p.id + ')">Add to cart</button></div></div>';
  }).join('') || '<p class="sub">No products found.</p>';
}

function renderCart() {
  var ids = Object.keys(cart), total = 0;
  if (!ids.length) { $('cart').innerHTML = '<p class="sub">Your cart is empty.</p>'; return; }
  $('cart').innerHTML = ids.map(function (id) {
    var p = PRODUCTS.filter(function (x) { return x.id == id; })[0], n = cart[id];
    total += p.price * n;
    return '<div class="row"><span>' + p.name + '</span><span class="qty"><button onclick="chg(' + id + ',-1)">−</button>' +
      n + '<button onclick="chg(' + id + ',1)">+</button></span><b>₹' + p.price * n + '</b></div>';
  }).join('') + '<div class="row"><b>Total</b><b>₹' + total + '</b></div>';
}

function addItem(id) { cart[id] = (cart[id] || 0) + 1; renderCart(); }
function chg(id, d) { cart[id] += d; if (cart[id] <= 0) delete cart[id]; renderCart(); }

$('search').oninput = renderProducts;
$('checkout').onclick = function () {
  var err = $('medErr'); err.textContent = '';
  if (!Object.keys(cart).length) { err.textContent = 'Please add at least one item.'; return; }
  if (!$('maddress').value.trim()) { err.textContent = 'Please enter your delivery address.'; return; }
  // TODO: connect to your payment/order flow (same Razorpay logic as payment.js, with an order API for medicines).
  alert('Order flow not connected yet. Hook this up to your backend and Razorpay.');
};
renderProducts(); renderCart();
