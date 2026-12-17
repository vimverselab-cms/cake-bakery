/* ==========================================================================
   BUTTER & BLOOM — item detail page
   Reads ?id=..., renders gallery, options, price, WhatsApp order and related.
   ========================================================================== */

(() => {
  const { $, $$, money, escapeHTML, icons, refreshConfig } = APP;

  const params = new URLSearchParams(window.location.search);
  const item = MENU_BY_ID[params.get("id") || ""];

  const detailPage = $("#detailPage");
  const notFound = $("#notFound");

  if (!item) {
    detailPage.classList.add("is-hidden");
    notFound.classList.remove("is-hidden");
    $("#crumbName").textContent = "Not found";
    document.title = `Cake not found · ${CONFIG.brandName}`;
    if (window.Cart) window.Cart.render();
    icons();
    return;
  }

  const isCake = item.pricing.type === "perPound";
  const minQty = item.pricing.minQty || 1;
  const state = {
    size: isCake ? item.sizes[0] : null,
    eggless: false,
    message: "",
    qty: isCake ? 1 : minQty
  };

  const galleryMain = $("#galleryMain");
  const galleryThumbs = $("#galleryThumbs");
  const lightbox = $("#lightbox");
  const lightboxImg = $("#lightboxImg");
  const lightboxCount = $("#lbCount");
  let galleryIndex = 0;
  let lastFocus = null;

  const unitLabel = isCake ? "lb" : item.unitLabel || "piece";

  function unitPrice() {
    let price = isCake ? item.pricing.base * state.size : item.pricing.base;
    if (isCake && state.eggless) price += CONFIG.builder.egglessPerPound * state.size;
    return Math.round(price);
  }

  const totalPrice = () => unitPrice() * state.qty;

  /* ---- Head + breadcrumb ------------------------------------------------ */
  document.title = `${item.name} — ${item.category} · ${CONFIG.brandName}`;
  const description = `${item.description} Order ${item.name} from ${CONFIG.brandName}, Dhaka. Eggless options and WhatsApp ordering.`;
  const setMeta = (selector, value) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute("content", value);
  };
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', `${item.name} — ${CONFIG.brandName}`);
  setMeta('meta[property="og:description"]', item.description);
  setMeta('meta[property="og:image"]', item.images[0]);
  setMeta('meta[property="og:type"]', "product");

  $("#crumbName").textContent = item.name;
  $("#detailCat").textContent = `${item.category}${isCake ? " · made to order" : ""}`;
  $("#detailName").textContent = item.name;
  $("#detailDesc").textContent = item.description;
  $("#detailNote").textContent = isCake ? `Serves ${state.size * 4}–${state.size * 6}` : "";

  const stars = `<span class="stars" aria-label="5 out of 5 stars">${"<i data-lucide=\"star\"></i>".repeat(5)}</span>`;
  $("#detailMeta").innerHTML = `
    <span class="detail-rating">${stars} ${item.rating.toFixed(1)} rating</span>
    <span class="tag">${escapeHTML(item.flavour)}</span>
    ${item.eggless ? '<span class="tag tag--green">Eggless option</span>' : ""}
    <span class="tag">${item.leadTimeHours}h notice</span>`;

  /* ---- Gallery ---------------------------------------------------------- */
  function setImage(index, announce = false) {
    galleryIndex = (index + item.images.length) % item.images.length;
    const src = item.images[galleryIndex];
    galleryMain.src = src;
    galleryMain.alt = `${item.name} — photo ${galleryIndex + 1}`;
    lightboxImg.src = src;
    lightboxImg.alt = galleryMain.alt;
    lightboxCount.textContent = `${galleryIndex + 1} / ${item.images.length}`;
    $$(".gallery-thumb", galleryThumbs).forEach((thumb, i) => {
      thumb.classList.toggle("is-active", i === galleryIndex);
      thumb.setAttribute("aria-pressed", String(i === galleryIndex));
    });
    if (announce) icons();
  }

  galleryThumbs.innerHTML = item.images
    .map(
      (src, index) => `
      <button type="button" class="gallery-thumb ${index === 0 ? "is-active" : ""}" data-index="${index}" aria-label="Show photo ${index + 1} of ${item.images.length}" aria-pressed="${index === 0}">
        <img src="${src}" alt="" width="84" height="84" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/img/fallback-cake.svg'">
      </button>`
    )
    .join("");

  galleryMain.addEventListener("error", () => {
    galleryMain.src = "/assets/img/fallback-cake.svg";
  });

  galleryThumbs.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-index]");
    if (!btn) return;
    setImage(Number(btn.dataset.index));
  });

  galleryMain.setAttribute("role", "button");
  galleryMain.setAttribute("tabindex", "0");
  galleryMain.setAttribute("aria-label", "Open a larger photo");
  galleryMain.addEventListener("click", openLightbox);
  galleryMain.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openLightbox();
    }
  });

  function onLightboxKey(event) {
    if (event.key === "Escape") {
      closeLightbox();
      return;
    }
    if (event.key === "ArrowRight") setImage(galleryIndex + 1, true);
    if (event.key === "ArrowLeft") setImage(galleryIndex - 1, true);
    APP.trapFocus(lightbox, event);
  }

  function openLightbox() {
    lastFocus = document.activeElement;
    setImage(galleryIndex);
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    APP.lockScroll(true);
    document.addEventListener("keydown", onLightboxKey);
    const closeBtn = $("[data-lb-close]", lightbox);
    if (closeBtn) window.setTimeout(() => closeBtn.focus(), 80);
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    APP.lockScroll(false);
    document.removeEventListener("keydown", onLightboxKey);
    if (lastFocus) lastFocus.focus();
  }

  $$("[data-lb-close]").forEach((btn) => btn.addEventListener("click", closeLightbox));
  $("[data-lb-prev]").addEventListener("click", () => setImage(galleryIndex - 1, true));
  $("[data-lb-next]").addEventListener("click", () => setImage(galleryIndex + 1, true));
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  lightboxImg.addEventListener("error", () => {
    lightboxImg.src = "/assets/img/fallback-cake.svg";
  });

  setImage(0);
  icons();

  /* ---- Options ---------------------------------------------------------- */
  if (isCake) {
    $("#sizeBlock").hidden = false;
    $("#sizeOptions").innerHTML = item.sizes
      .map(
        (size) => `
        <div class="size-option">
          <input type="radio" name="cakeSize" id="size-${size}" value="${size}" ${size === state.size ? "checked" : ""}>
          <label for="size-${size}">${size} lb <small>${money(item.pricing.base * size)}</small></label>
        </div>`
      )
      .join("");

    $("#sizeOptions").addEventListener("change", (event) => {
      if (event.target.name !== "cakeSize") return;
      state.size = Number(event.target.value);
      updatePrice();
    });
  }

  if (isCake && item.eggless) {
    $("#egglessBlock").hidden = false;
    $("#egglessToggle").addEventListener("change", (event) => {
      state.eggless = event.target.checked;
      updatePrice();
    });
  }

  if (isCake) {
    $("#messageBlock").hidden = false;
    const messageInput = $("#cakeMessage");
    const plaque = $("#plaquePreview");
    messageInput.addEventListener("input", () => {
      if (messageInput.value.length > 30) messageInput.value = messageInput.value.slice(0, 30);
      state.message = messageInput.value;
      $("#messageCount").textContent = `${state.message.length}/30`;
      plaque.textContent = state.message || "Your message here";
      plaque.classList.toggle("is-empty", !state.message);
    });
  }

  if (!isCake) {
    $("#qtyBlock").hidden = false;
    $("#qtyHint").textContent = item.unitLabel ? `(${item.unitLabel})` : minQty > 1 ? `Min ${minQty}` : "";
    const qtyValue = $("#qtyValue");
    const syncQty = () => {
      qtyValue.textContent = String(state.qty);
      $("#qtyMinus").disabled = state.qty <= minQty;
      updatePrice();
    };
    $("#qtyMinus").addEventListener("click", () => {
      state.qty = Math.max(minQty, state.qty - 1);
      syncQty();
    });
    $("#qtyPlus").addEventListener("click", () => {
      state.qty += 1;
      syncQty();
    });
    syncQty();
  }

  function updatePrice() {
    const unit = unitPrice();
    $("#detailPrice").textContent = money(unit);
    $("#detailUnit").textContent = isCake ? "/ lb" : `/ ${unitLabel}`;
    $("#totalPrice").textContent = money(totalPrice());
    $("#stickyPrice").textContent = money(totalPrice());
    if (isCake) $("#detailNote").textContent = `Serves ${state.size * 4}–${state.size * 6}`;
  }

  /* ---- Detail copy ------------------------------------------------------ */
  const flavourNotes = {
    Chocolate: "Belgian dark chocolate and cocoa",
    Vanilla: "Madagascar vanilla bean",
    "Red Velvet": "cocoa, buttermilk and cream cheese",
    Fruit: "fresh seasonal fruit",
    Pistachio: "roasted pistachios and rose water",
    Coffee: "freshly pulled espresso",
    Lemon: "lemon zest and lemon curd",
    Caramel: "cinnamon and soft caramel",
    Assorted: "a mixed selection of our flavours"
  };

  const categoryNotes = {
    Cake: "flour, sugar, butter, milk and eggs (or our eggless substitute)",
    Cupcake: "flour, sugar, butter, milk and eggs",
    Pastry: "laminated dough, butter, milk and eggs",
    Cookie: "flour, brown butter, sugar and eggs",
    "Dessert box": "cream, milk, sugar and a sponge base"
  };

  $("#accDescriptionBody").innerHTML = `
    <p>${escapeHTML(item.description)}</p>
    <p>${isCake
      ? `Choose ${item.sizes.join(", ")} lb. Every cake is baked to order in our Dhanmondi kitchen, then finished by hand the morning it is collected or delivered.`
      : `Made in small batches and packed in a ribboned box. Minimum order is ${minQty} ${minQty === 1 ? "piece" : "pieces"}.`}</p>`;

  $("#accIngredientsBody").innerHTML = `
    <p><strong>What is inside:</strong> ${categoryNotes[item.category]}; ${flavourNotes[item.flavour] || "seasonal ingredients"}.</p>
    <p><strong>Allergens:</strong> gluten, dairy${item.category === "Cake" ? ", eggs" : ""} and nuts. Our kitchen also handles soy and sesame, so we cannot guarantee zero cross-contact.</p>
    <p>${item.eggless
      ? "An eggless version can be made for this bake — choose the eggless option above or ask us on WhatsApp."
      : "This recipe contains egg. Ask us about eggless alternatives in the same flavour."}</p>`;

  const storage = {
    Cake: "Keep the cake in the fridge in its box for up to 3 days. Bring it out 20 minutes before serving so the buttercream softens. Keep it away from direct sun and strong smells.",
    Cupcake: "Keep the box in a cool spot and eat within 2 days. If the kitchen is warm, refrigerate and bring back to room temperature before serving.",
    Pastry: "Best eaten the same day, warmed for 4 minutes at 150°C. Keep in a paper bag at room temperature, not the fridge.",
    Cookie: "Store airtight for up to 5 days. Warm for 2 minutes at 150°C to bring the butter back.",
    "Dessert box": "Keep chilled and eat within 2 days. Jars and cups travel best upright; keep them flat in the fridge."
  };
  $("#accStorageBody").innerHTML = `<p>${storage[item.category]}</p><p>Do not freeze a decorated cake — the frosting will split when it thaws.</p>`;

  /* ---- Sticky bar + order actions --------------------------------------- */
  $("#stickyBuy").classList.remove("is-hidden");
  document.body.classList.add("has-buy-bar");

  const leadTime = $("#leadTime");
  if (leadTime) {
    leadTime.textContent = `Made to order — allow ${item.leadTimeHours} hours. The earliest delivery date is shown at checkout.`;
  }

  function orderMessage() {
    const options = [];
    if (isCake) options.push(`${state.size} lb`);
    if (isCake && state.eggless) options.push("eggless");
    if (!isCake) options.push(`quantity ${state.qty}`);
    const lines = [
      "🎂 CAKE ORDER",
      "",
      `🍰 ${item.name}${options.length ? ` (${options.join(", ")})` : ""} [ID: ${item.id}]`,
      state.message ? `✍️ Message: "${state.message}"` : "",
      `Total: ${money(totalPrice())}`,
      "",
      "I would like to share delivery details and confirm this order on WhatsApp."
    ].filter(Boolean);
    return lines.join("\n");
  }

  function goWhatsApp() {
    const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(orderMessage())}`;
    const win = window.open(url, "_blank", "noopener");
    if (!win) window.location.href = url;
  }

  function addToBag(event) {
    if (!window.Cart) return;
    const rect = event && event.currentTarget ? event.currentTarget.getBoundingClientRect() : null;
    window.Cart.add(
      {
        itemId: item.id,
        size: state.size,
        eggless: state.eggless,
        message: state.message.trim(),
        qty: state.qty
      },
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null
    );
  }

  $("#addToBag").addEventListener("click", addToBag);
  $("#stickyAdd").addEventListener("click", addToBag);
  $("#orderWhatsApp").addEventListener("click", goWhatsApp);
  $("#stickyWhats").addEventListener("click", goWhatsApp);

  /* ---- Related ---------------------------------------------------------- */
  const related = MENU.filter(
    (entry) =>
      entry.id !== item.id &&
      (entry.category === item.category || entry.occasion.some((occ) => item.occasion.includes(occ)))
  )
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);

  const fallback = MENU.filter((entry) => entry.id !== item.id && entry.featured && !related.includes(entry));
  while (related.length < 4 && fallback.length) related.push(fallback.shift());

  const relatedGrid = $("#relatedGrid");
  relatedGrid.innerHTML = related.map((entry) => APP.productCard(entry)).join("");
  relatedGrid.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-quick-add]");
    if (!trigger) return;
    event.preventDefault();
    APP.quickAdd(MENU_BY_ID[trigger.dataset.quickAdd], event);
  });

  /* ---- Structured data -------------------------------------------------- */
  const ld = $("#ld-product");
  if (ld) {
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Product",
      name: item.name,
      image: item.images,
      description: item.description,
      category: item.category,
      brand: { "@type": "Brand", name: CONFIG.brandName },
      offers: {
        "@type": "Offer",
        priceCurrency: "BDT",
        price: item.pricing.base,
        availability: "https://schema.org/InStock",
        url: window.location.href,
        seller: { "@type": "Bakery", name: CONFIG.brandName }
      }
    });
  }

  /* ---- Boot ------------------------------------------------------------- */
  detailPage.classList.remove("is-hidden");
  updatePrice();
  refreshConfig();
  icons();

  $$(".reveal", relatedGrid).forEach((el) => el.classList.add("is-visible"));
  $$(".img-fade", detailPage).forEach((img) => {
    if (img.complete && img.naturalWidth > 0) img.classList.add("is-loaded");
    else {
      img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
      img.addEventListener("error", () => img.classList.add("is-loaded"), { once: true });
    }
  });
})();
