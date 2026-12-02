// Products shared by the home page, OTC catalog, and shopping cart.
// Prices are editable reference values; confirm them against your stock before selling.
const CATS = ["Medicines", "Health & Nutrition", "Personal Care", "Baby Care", "Adult Care", "Health Devices"];
// Switch this to false when OTC ordering is ready to launch.
const OTC_COMING_SOON = true;
const CC = {
  "Medicines": "#F59E0B",
  "Health & Nutrition": "#22A06B",
  "Personal Care": "#E879A9",
  "Baby Care": "#8B7AE8",
  "Adult Care": "#4A80C2",
  "Health Devices": "#2E94B0",
};
const IC = {
  "Medicines": "💊",
  "Health & Nutrition": "🌿",
  "Personal Care": "🧴",
  "Baby Care": "🍼",
  "Adult Care": "🩲",
  "Health Devices": "🌡️",
};

// Keep old sample IDs hidden so their saved-cart entries can be removed safely.
const P = [
  null,
  { id: 1, n: "Paracetamol 500 mg", c: "Medicines", d: "Strip of 10 tablets", p: 25, o: 25, hidden: true },
  { id: 2, n: "ORS Powder", c: "Medicines", d: "Pack of 5 sachets", p: 40, o: 40, hidden: true },
  { id: 3, n: "Vitamin C 500 mg", c: "Medicines", d: "Strip of 15 tablets", p: 60, o: 60, hidden: true },
  { id: 4, n: "Antacid Syrup", c: "Medicines", d: "200 ml bottle", p: 95, o: 95, hidden: true },
  { id: 5, n: "Digital Thermometer", c: "Health Devices", d: "1 unit", p: 150, o: 150, hidden: true },
  { id: 6, n: "Hand Sanitizer", c: "Personal Care", d: "100 ml bottle", p: 55, o: 55, hidden: true },

  { id: 7, n: "Pintola High Protein Oats – Chocolate", c: "Health & Nutrition", d: "1 kg pack", img: "assets/products/pintola-oats.jpg", home: true },
  { id: 8, n: "Baidyanath Chyawanprash", c: "Health & Nutrition", d: "1 kg bottle", img: "assets/products/baidyanath-chyawanprash.jpg", home: true },
  { id: 9, n: "ASYBO Aloe Vera Gel 99%", c: "Personal Care", d: "300 g tub", img: "assets/products/asybo-aloe-gel.jpg", home: true },
  { id: 10, n: "Huggies Dry Tape Diapers – Medium", c: "Baby Care", d: "60 diapers · 7–12 kg", img: "assets/products/huggies-dry-tape.jpg", home: true },
  { id: 11, n: "Soak Shield Adult Diapers – Pant M", c: "Adult Care", d: "Pack of 10", img: "assets/products/soak-shield-adult-diapers.jpg", home: true },
  { id: 12, n: "Dot & Key Cica Calming Gel Face Wash", c: "Personal Care", d: "100 ml tube", img: "assets/products/dotkey-cica-facewash.jpg", home: true },
  { id: 13, n: "Dot & Key Watermelon Super Glow Face Wash", c: "Personal Care", d: "100 ml tube", img: "assets/products/dotkey-watermelon-facewash.jpg", home: true },
  { id: 14, n: "Asta Berry Hair Removal Cream", c: "Personal Care", d: "30 g tube · Sensitive skin", img: "assets/products/astaberry-hair-removal.jpg", home: true },
  { id: 15, n: "Electral ORS Powder", c: "Medicines", d: "30 sachets · 4.4 g each", img: "assets/products/electral-ors.jpg", home: true },
  { id: 16, n: "Himalaya Soft & Gentle Baby Wipes", c: "Baby Care", d: "72 wipes", img: "assets/products/himalaya-baby-wipes.jpg", home: true },
  { id: 17, n: "Hindratan Amla Juice", c: "Health & Nutrition", d: "500 ml bottle", img: "assets/products/hindratan-amla-juice.jpg", home: true },
  { id: 18, n: "Hindratan Jamun Neem Karela Juice", c: "Health & Nutrition", d: "500 ml bottle", img: "assets/products/hindratan-jamun-karela-juice.jpg", home: true },
];

const HOME_ITEMS = P.filter((p) => p && p.home);
