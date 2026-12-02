// OTC products are visible for browsing, but ordering is not available yet.
const FULL = PAGE === "medicines";

function drawGrid() {
  const items = FULL ? P.filter((p) => p && p.home) : HOME_ITEMS;
  $("g").innerHTML = items.map(productCard).join("") ||
    '<p class="empty">No OTC items are available to display.</p>';
}

window.onCart = drawGrid;
const availabilityNote = OTC_COMING_SOON
  ? '<p class="availability-note">Coming soon. These items cannot be added to cart or ordered yet.</p>'
  : '';
if (FULL) {
  $("shop").innerHTML =
    `<h2>OTC Items</h2>${availabilityNote}<div class="grid" id="g"></div>`;
} else {
  $("shop").innerHTML =
    `<h2>Featured OTC Items</h2>${OTC_COMING_SOON ? availabilityNote : ''}<div class="grid" id="g"></div><p style="text-align:center"><a class="btn alt" href="medicines.html">View all OTC items</a></p>`;
}

drawGrid();
