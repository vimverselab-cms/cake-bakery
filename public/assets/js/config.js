/* ==========================================================================
   BUTTER & BLOOM — THEME CONFIG
   This is the only file an owner needs to edit for brand, contact, charges,
   delivery and custom-cake options. Everything on the site reads from here.
   ========================================================================== */

const CONFIG = {
  /* ---- Brand ------------------------------------------------------------ */
  brandName: "Butter & Bloom",
  brandTagline: "Pastel Candy Patisserie",
  legalName: "Butter & Bloom Patisserie",
  city: "Dhaka",

  /* ---- Orders & contact (WhatsApp in international format, no + or spaces) */
  whatsappNumber: "8801817807594",
  whatsappDisplay: "+880 1817 807594",
  phoneDisplay: "+880 1817 807594",
  email: "hello@butterandbloom.bd",
  address: "House 12, Road 7, Dhanmondi, Dhaka 1205",
  openingHours: "9:00 AM – 10:00 PM, every day",
  instagramHandle: "@butterandbloom.bd",
  social: {
    facebook: "https://facebook.com/",
    instagram: "https://instagram.com/",
    youtube: "https://youtube.com/",
    tiktok: "https://tiktok.com/"
  },

  /* ---- Money ------------------------------------------------------------ */
  currency: "৳",
  delivery: {
    insideDhaka: 70,
    outsideDhaka: 150
  },
  advancePercent: 50,

  /* ---- Delivery schedule ------------------------------------------------ */
  timeSlots: ["10am-1pm", "1pm-4pm", "4pm-7pm", "7pm-10pm"],
  sameDayCutoffHour: 14, // 2 PM — orders placed after this cannot be same-day

  /* ---- "Build your own cake" options ------------------------------------ */
  builder: {
    sizes: [1, 2, 3, 4],          // pounds
    basePerPound: 1100,
    leadTimeHours: 48,
    flavours: [
      { name: "Vanilla", color: "#F6E7C1", priceDelta: 0 },
      { name: "Chocolate", color: "#5B3A29", priceDelta: 100 },
      { name: "Red Velvet", color: "#C64B5C", priceDelta: 120 },
      { name: "Pistachio", color: "#B9DDBB", priceDelta: 180 },
      { name: "Mango", color: "#F7C873", priceDelta: 150 },
      { name: "Coffee", color: "#B08968", priceDelta: 100 }
    ],
    frostings: [
      { name: "Buttercream", color: "#FFF1E3", priceDelta: 0 },
      { name: "Cream cheese", color: "#FFF8EE", priceDelta: 120 },
      { name: "Fondant", color: "#FFD9E2", priceDelta: 250 }
    ],
    toppers: [
      { name: "None", price: 0 },
      { name: "Happy Birthday topper", price: 150 },
      { name: "Gold star", price: 120 },
      { name: "Fresh flowers", price: 280 }
    ],
    egglessPerPound: 100
  },

  /* ---- Browser storage -------------------------------------------------- */
  storageKeys: {
    cart: "cb_cart",
    address: "cb_address",
    whatsappTip: "cb_whatsapp_tip"
  }
};

// The owner's values are read through this object on every page.
window.CONFIG = CONFIG;
