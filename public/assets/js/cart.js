/* ==========================================================================
   BUTTER & BLOOM — bag
   localStorage cart, right-hand drawer, quantities, WhatsApp bubble.
   Add-to-bag confetti and badge bumps are shared with app.js.
   ========================================================================== */

const Cart = (() => {
  const storageKey = CONFIG.storageKeys.cart;
  let items = load();
  let drawer = null;
  let overlay = null;
  let lastFocus = null;
  let openState = false;

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(raw) ? raw.filter((line) => line && line.qty > 0) : [];
    } catch (error) {
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch (error) {
      /* storage may be unavailable — the bag still works for this page */
    }
  }

  function itemFor(line) {
    return line.custom ? null : MENU_BY_ID[line.itemId] || null;
  }

  function minQty(line) {
    if (line.custom) return 1;
    const item = itemFor(line);
    return (item && item.pricing.minQty) || 1;
  }

  function unitPrice(line) {
    if (line.custom) {
      const b = CONFIG.builder;
      const flavour = b.flavours.find((f) => f.name === line.flavour) || b.flavours[0];
      const frosting = b.frostings.find((f) => f.name === line.frosting) || b.frostings[0];
      const topper = b.toppers.find((t) => t.name === line.topper) || b.toppers[0];
      const perPound =
        b.basePerPound + flavour.priceDelta + frosting.priceDelta + (line.eggless ? b.egglessPerPound : 0);
      return Math.round(perPound * line.size + topper.price);
    }

    const item = itemFor(line);
    if (!item) return 0;
    let price = item.pricing.type === "perPound" ? item.pricing.base * (line.size || 1) : item.pricing.base;
    if (line.eggless && item.category === "Cake") {
      price += CONFIG.builder.egglessPerPound * (line.size || 1);
    }
    return Math.round(price);
  }

  function lineTotal(line) {
    return unitPrice(line) * line.qty;
  }

  function signature(line) {
    if (line.custom) {
      return [
        "custom",
        line.size,
        line.flavour,
        line.frosting,
        line.topper,
        line.eggless ? "eggless" : "regular",
        line.message.trim().toLowerCase()
      ].join("|");
    }
    return [line.itemId, line.size || "-", line.eggless ? "eggless" : "regular", (line.message || "").trim().toLowerCase()].join("|");
  }

  function add(payload, origin) {
    const line = normalise(payload);
    if (!line) return null;

    const sig = signature(line);
    const existing = items.find((entry) => signature(entry) === sig);
    if (existing) {
      existing.qty += line.qty;
    } else {
      line.sig = sig;
      items.push(line);
    }

    save();
    render();
    bumpBadge();
    flyToBag(line, origin);
    if (window.APP) {
      window.APP.confetti(
        origin && origin.x ? origin.x : window.innerWidth / 2,
        origin && origin.y ? origin.y : window.innerHeight / 2,
        18
      );
      window.APP.toast(`${line.name} added to your bag`, "success");
      window.APP.icons();
    }
    document.dispatchEvent(new CustomEvent("cart:change"));
    return line;
  }

  function normalise(payload) {
    if (!payload) return null;

    if (payload.custom) {
      return {
        custom: true,
        itemId: "custom",
        name: "Custom Cake",
        image: "",
        category: "Cake",
        size: Number(payload.size) || 1,
        flavour: payload.flavour || CONFIG.builder.flavours[0].name,
        frosting: payload.frosting || CONFIG.builder.frostings[0].name,
        topper: payload.topper || CONFIG.builder.toppers[0].name,
        eggless: Boolean(payload.eggless),
        message: (payload.message || "").slice(0, 30),
        qty: Math.max(1, Number(payload.qty) || 1)
      };
    }

    const item = MENU_BY_ID[payload.itemId];
    if (!item) return null;
    const isCake = item.pricing.type === "perPound";
    const min = item.pricing.minQty || 1;
    const size = isCake ? Number(payload.size) || 1 : null;

    return {
      custom: false,
      itemId: item.id,
      name: item.name,
      image: item.images[0],
      category: item.category,
      size,
      eggless: isCake ? Boolean(payload.eggless) : false,
      message: (payload.message || "").slice(0, 30),
      unitLabel: item.unitLabel || "",
      qty: Math.max(min, Number(payload.qty) || min)
    };
  }

  function setQty(sig, qty) {
    const line = items.find((entry) => entry.sig === sig);
    if (!line) return;
    const min = minQty(line);
    line.qty = Math.max(min, Number(qty) || min);
    save();
    render();
    bumpBadge();
    document.dispatchEvent(new CustomEvent("cart:change"));
  }

  function remove(sig) {
    const line = items.find((entry) => entry.sig === sig);
    items = items.filter((entry) => entry.sig !== sig);
    save();
    render();
    bumpBadge();
    if (line && window.APP) window.APP.toast(`${line.name} removed from your bag`, "info");
    document.dispatchEvent(new CustomEvent("cart:change"));
  }

  function clear(options = {}) {
    items = [];
    save();
    render();
    bumpBadge();
    if (!options.silent) {
      window.APP && window.APP.toast("Your bag is empty", "info");
    }
    document.dispatchEvent(new CustomEvent("cart:change"));
  }

  function count() {
    return items.reduce((total, line) => total + line.qty, 0);
  }

  function subtotal() {
    return items.reduce((total, line) => total + lineTotal(line), 0);
  }

  function optionsLabel(line) {
    if (line.custom) {
      const parts = [`${line.size} lb`, line.flavour, line.frosting];
      if (line.topper && line.topper !== "None") parts.push(line.topper);
      if (line.eggless) parts.push("Eggless");
      return parts.join(" · ");
    }
    const item = itemFor(line);
    const parts = [];
    if (line.size) parts.push(`${line.size} lb`);
    if (item && item.pricing.type === "perUnit") {
      parts.push(item.unitLabel ? capitalise(item.unitLabel) : "Per piece");
    }
    if (line.eggless) parts.push("Eggless");
    return parts.join(" · ");
  }

  function capitalise(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function lineImage(line) {
    if (line.custom || !line.image) {
      return `<div class="line-img line-img--custom" aria-hidden="true"><i data-lucide="cake"></i></div>`;
    }
    return `<img class="line-img" src="${line.image}" alt="${window.APP.escapeHTML(line.name)}" width="76" height="88" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/img/fallback-cake.svg'">`;
  }

  function render() {
    if (!drawer) return;

    const body = drawer.querySelector("[data-cart-body]");
    const foot = drawer.querySelector("[data-cart-foot]");
    const countLabel = drawer.querySelector("[data-cart-count-label]");
    if (!body || !foot) return;

    if (countLabel) {
      const total = count();
      countLabel.textContent = `${total} ${total === 1 ? "item" : "items"}`;
    }

    if (!items.length) {
      foot.hidden = true;
      body.innerHTML = `
        <div class="cart-empty">
          <img src="/assets/img/fallback-cake.svg" alt="" width="140" height="140">
          <h3>No cake yet? Let's fix that.</h3>
          <p>Your bag is waiting for something sweet — cakes, cupcakes, cookies or a whole dessert box.</p>
          <a class="btn btn--primary btn--sm" href="/#menu">Browse the menu</a>
        </div>`;
      window.APP && window.APP.icons();
      return;
    }

    foot.hidden = false;
    body.innerHTML = items
      .map((line) => {
        const min = minQty(line);
        return `
          <article class="cart-line" data-line="${window.APP.escapeHTML(line.sig)}">
            ${lineImage(line)}
            <div class="line-info">
              <div class="line-top">
                <a class="line-name" href="${line.custom ? "/#builder" : `/cake?id=${line.itemId}`}">${window.APP.escapeHTML(line.name)}</a>
                <button type="button" class="line-remove" data-remove="${window.APP.escapeHTML(line.sig)}" aria-label="Remove ${window.APP.escapeHTML(line.name)} from bag">
                  <i data-lucide="trash-2"></i>
                </button>
              </div>
              <p class="line-opts">${window.APP.escapeHTML(optionsLabel(line))}</p>
              ${line.message ? `<span class="line-msg"><i data-lucide="pen-line"></i>“${window.APP.escapeHTML(line.message)}”</span>` : ""}
              <div class="line-bottom">
                <div class="stepper" role="group" aria-label="Quantity for ${window.APP.escapeHTML(line.name)}">
                  <button type="button" class="step-btn" data-minus="${window.APP.escapeHTML(line.sig)}" aria-label="Decrease quantity" ${line.qty <= min ? "disabled" : ""}><i data-lucide="minus"></i></button>
                  <span class="step-qty">${line.qty}</span>
                  <button type="button" class="step-btn" data-plus="${window.APP.escapeHTML(line.sig)}" aria-label="Increase quantity"><i data-lucide="plus"></i></button>
                </div>
                <span class="line-price">${window.APP.money(lineTotal(line))}</span>
              </div>
            </div>
          </article>`;
      })
      .join("");

    const subtotalEl = drawer.querySelector("[data-cart-subtotal]");
    if (subtotalEl) subtotalEl.textContent = window.APP.money(subtotal());
    const advanceEl = drawer.querySelector("[data-advance]");
    if (advanceEl) advanceEl.textContent = `${CONFIG.advancePercent}%`;
    window.APP && window.APP.icons();
  }

  function flyToBag(line, origin) {
    if (!window.APP || window.APP.reducedMotion) return;
    const bag = document.querySelector("[data-cart-open]");
    if (!bag) return;

    const startX = origin && typeof origin.x === "number" ? origin.x : window.innerWidth - 80;
    const startY = origin && typeof origin.y === "number" ? origin.y : 100;
    const target = bag.getBoundingClientRect();
    const endX = target.left + target.width / 2;
    const endY = target.top + target.height / 2;

    const img = document.createElement("img");
    img.className = "fly-cake";
    img.src = line.image || "/assets/img/fallback-cake.svg";
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.addEventListener("error", () => {
      img.src = "/assets/img/fallback-cake.svg";
    }, { once: true });
    img.style.left = `${startX - 29}px`;
    img.style.top = `${startY - 29}px`;
    document.body.appendChild(img);

    const dx = endX - startX;
    const dy = endY - startY;
    img
      .animate(
        [
          { transform: "translate3d(0,0,0) scale(1)", opacity: 1 },
          {
            transform: `translate3d(${dx * 0.7}px, ${dy * 0.28}px, 0) scale(0.72)`,
            opacity: 0.95,
            offset: 0.55
          },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.12)`, opacity: 0 }
        ],
        { duration: 760, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" }
      )
      .addEventListener("finish", () => {
        img.remove();
        const badge = bag.querySelector(".bag-count");
        if (badge) {
          badge.classList.remove("is-bump");
          void badge.offsetWidth;
          badge.classList.add("is-bump");
        }
      });
  }

  function bumpBadge(animate = true) {
    const total = count();
    document.querySelectorAll("[data-bag-count]").forEach((el) => {
      el.textContent = String(total);
      if (animate) {
        el.classList.remove("is-bump");
        void el.offsetWidth;
        el.classList.add("is-bump");
      }
    });
    document.querySelectorAll("[data-cart-open]").forEach((btn) => {
      btn.setAttribute("aria-label", `Open your bag, ${total} ${total === 1 ? "item" : "items"}`);
    });
  }

  function open() {
    if (!drawer || openState) return;
    openState = true;
    lastFocus = document.activeElement;
    overlay.classList.add("is-open");
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("cart-open");
    window.APP.lockScroll(true);
    document.addEventListener("keydown", onKeydown);
    const closeBtn = drawer.querySelector("[data-cart-close]");
    if (closeBtn) window.setTimeout(() => closeBtn.focus(), 120);
  }

  function close() {
    if (!drawer || !openState) return;
    openState = false;
    overlay.classList.remove("is-open");
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("cart-open");
    window.APP.lockScroll(false);
    document.removeEventListener("keydown", onKeydown);
    if (lastFocus) lastFocus.focus();
  }

  function onKeydown(event) {
    if (event.key === "Escape") {
      close();
      return;
    }
    window.APP.trapFocus(drawer, event);
  }

  function injectChrome() {
    overlay = document.createElement("div");
    overlay.className = "drawer-overlay";
    overlay.setAttribute("data-cart-close", "");
    document.body.appendChild(overlay);

    drawer = document.createElement("aside");
    drawer.className = "cart-drawer";
    drawer.id = "cartDrawer";
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-labelledby", "cartDrawerTitle");
    drawer.setAttribute("aria-hidden", "true");
    drawer.tabIndex = -1;
    drawer.innerHTML = `
      <div class="drawer-head">
        <h2 id="cartDrawerTitle">Your bag <span data-cart-count-label>0 items</span></h2>
        <button type="button" class="icon-btn" data-cart-close aria-label="Close bag"><i data-lucide="x"></i></button>
      </div>
      <div class="drawer-body" data-cart-body></div>
      <div class="drawer-foot" data-cart-foot hidden>
        <div class="subtotal-row"><span>Subtotal</span><strong data-cart-subtotal>${window.APP.money(0)}</strong></div>
        <p class="drawer-note">Delivery is added at checkout. We confirm every order and the <span data-advance>${CONFIG.advancePercent}%</span> advance on WhatsApp.</p>
        <a class="btn btn--primary btn--block" href="/checkout">Checkout <i data-lucide="arrow-right"></i></a>
        <button type="button" class="btn btn--ghost btn--block" data-cart-close>Keep browsing</button>
      </div>`;
    document.body.appendChild(drawer);

    const bubble = document.createElement("a");
    bubble.className = "wa-bubble";
    bubble.href = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent("Hi, I want to order a cake")}`;
    bubble.target = "_blank";
    bubble.rel = "noopener";
    bubble.setAttribute("aria-label", "Order a custom cake on WhatsApp");
    bubble.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
      <span class="wa-tooltip">Order a custom cake</span>`;
    document.body.appendChild(bubble);

    drawer.addEventListener("click", (event) => {
      if (event.target.closest("[data-cart-close]")) {
        close();
        return;
      }
      const minus = event.target.closest("[data-minus]");
      const plus = event.target.closest("[data-plus]");
      const removeBtn = event.target.closest("[data-remove]");
      if (minus) {
        const line = items.find((entry) => entry.sig === minus.dataset.minus);
        if (line) setQty(line.sig, line.qty - 1);
      } else if (plus) {
        const line = items.find((entry) => entry.sig === plus.dataset.plus);
        if (line) setQty(line.sig, line.qty + 1);
      } else if (removeBtn) {
        remove(removeBtn.dataset.remove);
      }
    });

    overlay.addEventListener("click", close);
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-cart-open]")) {
        event.preventDefault();
        open();
      }
    });

    render();
    bumpBadge(false);
    window.APP && window.APP.icons();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectChrome);
  } else {
    injectChrome();
  }

  return {
    add,
    remove,
    clear,
    open,
    close,
    setQty,
    count,
    subtotal,
    unitPrice,
    lineTotal,
    items: () => items.slice(),
    render
  };
})();

window.Cart = Cart;
