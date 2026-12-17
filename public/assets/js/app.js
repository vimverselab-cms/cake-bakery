/* ==========================================================================
   BUTTER & BLOOM — shared UI
   Header, mobile menu, toasts, reveal, accordions, config injection,
   menu rendering, cake builder, carousel and small utilities.
   ========================================================================== */

const APP = (() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const money = (value) => CONFIG.currency + Math.round(Number(value) || 0).toLocaleString("en-IN");

  const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));

  const icons = () => {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  };

  const hourLabel = (hour) => {
    const h = Number(hour);
    if (Number.isNaN(h)) return "";
    const suffix = h >= 12 ? "PM" : "AM";
    const display = h % 12 === 0 ? 12 : h % 12;
    return `${display} ${suffix}`;
  };

  const formatDate = (date) =>
    date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  const formatTime = (date) =>
    date.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });

  /* ---- Overlay helpers -------------------------------------------------- */
  const lockScroll = (lock) => document.body.classList.toggle("no-scroll", lock);

  const focusable = (root) =>
    $$(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      root
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);

  const trapFocus = (root, event) => {
    if (event.key !== "Tab") return;
    const items = focusable(root);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  /* ---- Toasts ----------------------------------------------------------- */
  let toastStack = null;

  const toast = (message, type = "success") => {
    if (!toastStack) {
      toastStack = document.createElement("div");
      toastStack.className = "toast-stack";
      toastStack.setAttribute("aria-live", "polite");
      toastStack.setAttribute("aria-atomic", "false");
      document.body.appendChild(toastStack);
    }
    const icon = type === "error" ? "alert-circle" : type === "info" ? "info" : "check";
    const el = document.createElement("div");
    el.className = `toast toast--${type}`;
    el.innerHTML = `<i data-lucide="${icon}"></i><span>${escapeHTML(message)}</span>`;
    toastStack.appendChild(el);
    icons();
    requestAnimationFrame(() => el.classList.add("is-in"));
    window.setTimeout(() => {
      el.classList.remove("is-in");
      window.setTimeout(() => el.remove(), 400);
    }, 3200);
  };

  /* ---- Confetti --------------------------------------------------------- */
  const confetti = (x, y, amount = 16) => {
    if (reducedMotion) return;
    const colors = ["#FF6B8B", "#FFE29A", "#9ED8B5", "#FFD9E2", "#B92F52", "#FFF7F2"];
    const originX = typeof x === "number" ? x : window.innerWidth / 2;
    const originY = typeof y === "number" ? y : window.innerHeight / 2;

    for (let i = 0; i < amount; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      const size = 6 + Math.random() * 7;
      piece.style.width = `${size}px`;
      piece.style.height = `${size * (0.5 + Math.random())}px`;
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.left = `${originX}px`;
      piece.style.top = `${originY}px`;
      piece.style.borderRadius = Math.random() > 0.5 ? "50%" : "2px";
      document.body.appendChild(piece);

      const angle = (Math.PI * 2 * i) / amount + Math.random() * 0.6;
      const distance = 70 + Math.random() * 130;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance - 40;
      piece
        .animate(
          [
            { transform: "translate3d(0,0,0) rotate(0deg)", opacity: 1 },
            {
              transform: `translate3d(${dx}px, ${dy + 120}px, 0) rotate(${Math.random() * 540 - 270}deg)`,
              opacity: 0
            }
          ],
          {
            duration: 850 + Math.random() * 500,
            easing: "cubic-bezier(.22,1,.36,1)",
            fill: "forwards"
          }
        )
        .addEventListener("finish", () => piece.remove());
    }
  };

  /* ---- Config injection ------------------------------------------------- */
  const configValue = (path) =>
    path.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), CONFIG);

  const injectConfig = () => {
    $$("[data-config]").forEach((el) => {
      const value = configValue(el.dataset.config);
      if (value === undefined) return;
      if (el.hasAttribute("data-money")) {
        el.textContent = money(value);
      } else if (el.dataset.format === "time") {
        el.textContent = hourLabel(value);
      } else if (Array.isArray(value)) {
        el.textContent = value.join(" · ");
      } else {
        el.textContent = value;
      }
    });

    $$("[data-brand]").forEach((el) => {
      el.textContent = CONFIG.brandName;
    });

    $$("[data-tagline]").forEach((el) => {
      el.textContent = CONFIG.brandTagline;
    });

    $$("[data-wa-link]").forEach((link) => {
      const text = link.dataset.waText || "Hi, I would like to order a cake";
      link.href = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
      link.target = "_blank";
      link.rel = "noopener";
    });

    $$("[data-tel-link]").forEach((link) => {
      link.href = `tel:+${CONFIG.whatsappNumber}`;
    });

    $$("[data-email-link]").forEach((link) => {
      link.href = `mailto:${CONFIG.email}`;
    });

    $$("[data-social]").forEach((link) => {
      const url = CONFIG.social[link.dataset.social];
      if (url) {
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener";
      }
    });

    $$("[data-year]").forEach((el) => {
      el.textContent = String(new Date().getFullYear());
    });

    $$("[data-builder-from]").forEach((el) => {
      el.textContent = money(CONFIG.builder.basePerPound);
    });

    if (!document.title.includes(CONFIG.brandName)) {
      document.title = `${document.title} · ${CONFIG.brandName}`;
    }

    const ld = $("#ld-business");
    if (ld) {
      ld.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Bakery",
        name: CONFIG.brandName,
        legalName: CONFIG.legalName,
        description: "Celebration cakes, custom cakes, cupcakes and dessert boxes baked fresh in Dhaka and delivered to your door.",
        image: "https://images.pexels.com/photos/10891147/pexels-photo-10891147.jpeg?auto=compress&cs=tinysrgb&w=1200",
        telephone: `+${CONFIG.whatsappNumber}`,
        email: CONFIG.email,
        priceRange: "৳৳",
        servesCuisine: "Bakery, Desserts, Cakes",
        address: {
          "@type": "PostalAddress",
          streetAddress: CONFIG.address,
          addressLocality: CONFIG.city,
          addressCountry: "BD"
        },
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
            opens: "09:00",
            closes: "22:00"
          }
        ],
        sameAs: Object.values(CONFIG.social)
      });
    }
  };

  /* ---- Header + mobile menu --------------------------------------------- */
  const initHeader = () => {
    const header = $("#siteHeader");
    if (header) {
      const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    const menu = $("#mobileMenu");
    const openBtn = $("[data-menu-open]");
    const closeBtns = $$("[data-menu-close]");
    if (!menu || !openBtn) return;

    let lastFocus = null;
    let isOpen = false;

    const onKey = (event) => {
      if (event.key === "Escape") close();
      trapFocus(menu, event);
    };

    const open = () => {
      isOpen = true;
      lastFocus = document.activeElement;
      menu.classList.add("is-open");
      menu.setAttribute("aria-hidden", "false");
      openBtn.setAttribute("aria-expanded", "true");
      lockScroll(true);
      document.addEventListener("keydown", onKey);
      const first = focusable(menu)[0];
      if (first) window.setTimeout(() => first.focus(), 120);
    };

    const close = () => {
      if (!isOpen) return;
      isOpen = false;
      menu.classList.remove("is-open");
      menu.setAttribute("aria-hidden", "true");
      openBtn.setAttribute("aria-expanded", "false");
      lockScroll(false);
      document.removeEventListener("keydown", onKey);
      if (lastFocus) lastFocus.focus();
    };

    openBtn.addEventListener("click", open);
    closeBtns.forEach((btn) => btn.addEventListener("click", close));
    $$("a", menu).forEach((link) => link.addEventListener("click", close));
    menu.setAttribute("aria-hidden", "true");
  };

  /* ---- Back to top ------------------------------------------------------ */
  const initBackToTop = () => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "back-to-top";
    btn.setAttribute("aria-label", "Back to top");
    btn.innerHTML = '<i data-lucide="arrow-up"></i>';
    document.body.appendChild(btn);
    icons();

    const toggle = () => btn.classList.toggle("is-visible", window.scrollY > 700);
    toggle();
    window.addEventListener("scroll", toggle, { passive: true });
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    });
  };

  /* ---- Reveal + image fade --------------------------------------------- */
  const initReveal = () => {
    const items = $$(".reveal");
    if (!items.length) return;
    if (reducedMotion || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px" }
    );
    items.forEach((el) => observer.observe(el));
  };

  const initImageFade = () => {
    $$(".img-fade").forEach((img) => {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add("is-loaded");
      } else {
        img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
        img.addEventListener("error", () => img.classList.add("is-loaded"), { once: true });
      }
    });
  };

  /* ---- Accordions ------------------------------------------------------- */
  const initAccordions = () => {
    $$("[data-accordion]").forEach((accordion) => {
      const buttons = $$(".acc-btn", accordion);
      buttons.forEach((btn) => {
        const panel = document.getElementById(btn.getAttribute("aria-controls"));
        if (!panel) return;
        btn.addEventListener("click", () => {
          const isOpen = btn.getAttribute("aria-expanded") === "true";
          buttons.forEach((other) => {
            const otherPanel = document.getElementById(other.getAttribute("aria-controls"));
            other.setAttribute("aria-expanded", "false");
            if (otherPanel) otherPanel.classList.remove("is-open");
          });
          if (!isOpen) {
            btn.setAttribute("aria-expanded", "true");
            panel.classList.add("is-open");
          }
        });
      });
    });
  };

  /* ---- Product card ----------------------------------------------------- */
  const badgeClass = (badge = "") => {
    if (/seller|gift/i.test(badge)) return "badge--pink";
    if (/eggless/i.test(badge)) return "badge--green";
    if (/new|seasonal|fresh/i.test(badge)) return "badge--butter";
    return "";
  };

  const productCard = (item, options = {}) => {
    const isCake = item.pricing.type === "perPound";
    const unit = isCake ? "/ lb" : item.unitLabel ? `/ ${item.unitLabel}` : "/ piece";
    const minQty = item.pricing.minQty || 1;
    const tags = [];
    tags.push(`<span class="tag">${escapeHTML(item.flavour)}</span>`);
    if (item.eggless) tags.push('<span class="tag tag--green">Eggless option</span>');
    if (!isCake && minQty > 1) tags.push(`<span class="tag">Min ${minQty}</span>`);

    return `
      <article class="menu-card tilt reveal" data-card-id="${item.id}">
        <div class="card-media">
          <img class="img-fade" src="${item.images[0]}" alt="${escapeHTML(item.name)} — ${escapeHTML(item.flavour)} ${item.category.toLowerCase()}" width="640" height="480" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/img/fallback-cake.svg'">
          ${item.badge ? `<span class="badge ${badgeClass(item.badge)}">${escapeHTML(item.badge)}</span>` : ""}
          <button type="button" class="quick-add" data-quick-add="${item.id}" aria-label="Add ${escapeHTML(item.name)} to bag">
            <i data-lucide="plus"></i>
          </button>
          <span class="card-glare" aria-hidden="true"></span>
        </div>
        <div class="card-body">
          <div class="card-top">
            <span class="card-cat">${escapeHTML(item.category)}</span>
            <span class="rating"><i data-lucide="star"></i>${item.rating.toFixed(1)}</span>
          </div>
          <h3 class="card-title"><a href="/cake?id=${encodeURIComponent(item.id)}">${escapeHTML(item.name)}</a></h3>
          <p class="card-desc">${escapeHTML(item.description)}</p>
          <div class="tags">${tags.join("")}</div>
          <div class="card-foot">
            <div class="price">${money(item.pricing.base)} <span class="unit">${unit}</span></div>
            <button type="button" class="add-link" data-quick-add="${item.id}" aria-label="Add ${escapeHTML(item.name)} to bag">
              ${options.addLabel || "Add"} <i data-lucide="plus"></i>
            </button>
          </div>
        </div>
      </article>`;
  };

  const quickAdd = (item, event) => {
    if (!item || !window.Cart) return;
    const isCake = item.pricing.type === "perPound";
    const qty = isCake ? 1 : item.pricing.minQty || 1;
    const rect = event && event.currentTarget ? event.currentTarget.getBoundingClientRect() : null;
    window.Cart.add(
      {
        itemId: item.id,
        size: isCake ? 1 : null,
        eggless: false,
        message: "",
        qty
      },
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null
    );
  };

  const bindCardActions = (root, getItem) => {
    root.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-quick-add]");
      if (!trigger) return;
      event.preventDefault();
      const id = trigger.getAttribute("data-quick-add");
      quickAdd(getItem(id), event);
    });

    if (!finePointer || reducedMotion) return;

    root.addEventListener("mousemove", (event) => {
      const card = event.target.closest(".menu-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      card.style.setProperty("--ry", `${(px - 0.5) * 7}deg`);
      card.style.setProperty("--rx", `${(0.5 - py) * 7}deg`);
      card.style.setProperty("--mx", `${px * 100}%`);
      card.style.setProperty("--my", `${py * 100}%`);
      card.classList.add("is-tilting");
    });

    root.addEventListener("mouseleave", (event) => {
      const card = event.target.closest(".menu-card");
      if (!card) return;
      card.style.removeProperty("--ry");
      card.style.removeProperty("--rx");
      card.classList.remove("is-tilting");
    });
  };

  /* ---- Menu ------------------------------------------------------------- */
  const initMenu = () => {
    const grid = $("#menuGrid");
    if (!grid) return;

    const tabsWrap = $("#menuTabs");
    const chipsWrap = $("#flavourChips");
    const searchInput = $("#menuSearch");
    const sortSelect = $("#menuSort");
    const priceRange = $("#priceRange");
    const priceOut = $("#priceOut");
    const countOut = $("#resultCount");
    const emptyTemplate = $("#menuEmpty");

    const params = new URLSearchParams(window.location.search);
    const requestedTab = (params.get("tab") || "").toLowerCase();
    const match = MENU_CATEGORIES.find((cat) => cat.toLowerCase() === requestedTab);

    const fromPrice = (item) => item.pricing.base;
    const maxPrice = Math.ceil(Math.max(...MENU.map(fromPrice)) / 50) * 50;
    const flavours = Array.from(new Set(MENU.map((item) => item.flavour))).sort();

    const state = {
      category: match || MENU_CATEGORIES[0],
      flavour: "all",
      max: maxPrice,
      search: "",
      sort: "featured"
    };

    const categoryCount = (cat) => MENU.filter((item) => item.category === cat).length;
    const pluralCategory = (cat) =>
      ({ Cake: "Cakes", Cupcake: "Cupcakes", Pastry: "Pastries", Cookie: "Cookies", "Dessert box": "Dessert boxes" }[cat] || `${cat}s`);

    if (tabsWrap) {
      tabsWrap.innerHTML = MENU_CATEGORIES.map(
        (cat) => `
          <button type="button" class="tab" data-category="${cat}" aria-pressed="false">
            ${pluralCategory(cat)} <small>${categoryCount(cat)}</small>
          </button>`
      ).join("");
    }

    if (chipsWrap) {
      chipsWrap.innerHTML =
        `<button type="button" class="chip is-active" data-flavour="all">All flavours</button>` +
        flavours
          .map((flavour) => `<button type="button" class="chip" data-flavour="${flavour}">${flavour}</button>`)
          .join("");
    }

    if (priceRange) {
      priceRange.min = "50";
      priceRange.max = String(maxPrice);
      priceRange.value = String(maxPrice);
      priceRange.step = "50";
      priceRange.setAttribute("aria-label", "Maximum price");
    }

    const updatePriceLabel = () => {
      if (priceOut) priceOut.textContent = `Up to ${money(state.max)}`;
    };
    updatePriceLabel();

    const sortItems = (items) => {
      const sorted = items.slice();
      switch (state.sort) {
        case "priceLow":
          return sorted.sort((a, b) => fromPrice(a) - fromPrice(b));
        case "priceHigh":
          return sorted.sort((a, b) => fromPrice(b) - fromPrice(a));
        case "rating":
          return sorted.sort((a, b) => b.rating - a.rating);
        default:
          return sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating);
      }
    };

    const render = () => {
      const query = state.search.trim().toLowerCase();
      let items = MENU.filter((item) => {
        if (state.category !== "all" && item.category !== state.category) return false;
        if (state.flavour !== "all" && item.flavour !== state.flavour) return false;
        if (fromPrice(item) > state.max) return false;
        if (!query) return true;
        return [item.name, item.flavour, item.description, item.category, ...item.occasion]
          .join(" ")
          .toLowerCase()
          .includes(query);
      });

      items = sortItems(items);

      grid.innerHTML = items.length
        ? items.map((item) => productCard(item)).join("")
        : emptyTemplate
        ? emptyTemplate.innerHTML
        : '<p class="empty-state">Nothing matches those filters.</p>';

      if (countOut) {
        const singular = state.category === "all" ? "bake" : state.category.toLowerCase();
        const plural = state.category === "all" ? "bakes" : pluralCategory(state.category).toLowerCase();
        countOut.textContent = `${items.length} ${items.length === 1 ? singular : plural} ready to order`;
      }

      if (tabsWrap) {
        $$(".tab", tabsWrap).forEach((tab) => {
          const active = tab.dataset.category === state.category;
          tab.classList.toggle("is-active", active);
          tab.setAttribute("aria-pressed", String(active));
        });
      }

      if (chipsWrap) {
        $$(".chip", chipsWrap).forEach((chip) => {
          chip.classList.toggle("is-active", chip.dataset.flavour === state.flavour);
        });
      }

      icons();
      initImageFade();
      $$(".reveal", grid).forEach((el) => el.classList.add("is-visible"));
    };

    if (tabsWrap) {
      tabsWrap.addEventListener("click", (event) => {
        const tab = event.target.closest("[data-category]");
        if (!tab) return;
        state.category = tab.dataset.category;
        render();
      });
    }

    if (chipsWrap) {
      chipsWrap.addEventListener("click", (event) => {
        const chip = event.target.closest("[data-flavour]");
        if (!chip) return;
        state.flavour = chip.dataset.flavour;
        render();
      });
    }

    if (searchInput) {
      let timer;
      searchInput.addEventListener("input", () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          state.search = searchInput.value;
          render();
        }, 140);
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", () => {
        state.sort = sortSelect.value;
        render();
      });
    }

    if (priceRange) {
      priceRange.addEventListener("input", () => {
        state.max = Number(priceRange.value);
        updatePriceLabel();
        render();
      });
    }

    grid.addEventListener("click", (event) => {
      if (event.target.closest("[data-reset-filters]")) {
        state.category = MENU_CATEGORIES[0];
        state.flavour = "all";
        state.max = maxPrice;
        state.search = "";
        state.sort = "featured";
        if (searchInput) searchInput.value = "";
        if (sortSelect) sortSelect.value = "featured";
        if (priceRange) priceRange.value = String(maxPrice);
        updatePriceLabel();
        render();
      }
    });

    bindCardActions(grid, (id) => MENU_BY_ID[id]);
    render();
  };

  /* ---- Cake builder ----------------------------------------------------- */
  const builderState = {
    size: 2,
    flavour: "Chocolate",
    frosting: CONFIG.builder.frostings[0].name,
    topper: CONFIG.builder.toppers[0].name,
    message: "",
    eggless: false
  };

  const initBuilder = () => {
    const stack = $("#cakeStack");
    if (!stack) return;

    const sizesWrap = $("#builderSizes");
    const flavoursWrap = $("#builderFlavours");
    const frostingsWrap = $("#builderFrostings");
    const toppersWrap = $("#builderToppers");
    const messageInput = $("#builderMessage");
    const charOut = $("#builderChar");
    const egglessInput = $("#builderEggless");
    const totalOut = $("#builderTotal");
    const perPoundOut = $("#builderPerPound");
    const linesOut = $("#builderLines");
    const summaryOut = $("#builderSummary");
    const form = $("#builderForm");

    const widths = [340, 294, 250, 210];
    const heights = [96, 86, 76, 66];

    if (sizesWrap) {
      sizesWrap.innerHTML = CONFIG.builder.sizes
        .map(
          (size) => `
          <div class="pill-radio">
            <input type="radio" name="builderSize" id="size-${size}" value="${size}" ${size === builderState.size ? "checked" : ""}>
            <label for="size-${size}">${size} lb</label>
          </div>`
        )
        .join("");
    }

    if (flavoursWrap) {
      flavoursWrap.innerHTML = CONFIG.builder.flavours
        .map(
          (flavour) => `
          <div class="swatch">
            <input type="radio" name="builderFlavour" id="flavour-${flavour.name.replace(/\s/g, "-")}" value="${flavour.name}" ${flavour.name === builderState.flavour ? "checked" : ""}>
            <label for="flavour-${flavour.name.replace(/\s/g, "-")}"><i style="--swatch:${flavour.color}"></i>${flavour.name}</label>
          </div>`
        )
        .join("");
    }

    if (frostingsWrap) {
      frostingsWrap.innerHTML = CONFIG.builder.frostings
        .map(
          (frosting) => `
          <div class="chip-radio">
            <input type="radio" name="builderFrosting" id="frosting-${frosting.name.replace(/\s/g, "-")}" value="${frosting.name}" ${frosting.name === builderState.frosting ? "checked" : ""}>
            <label for="frosting-${frosting.name.replace(/\s/g, "-")}">${frosting.name}</label>
          </div>`
        )
        .join("");
    }

    if (toppersWrap) {
      toppersWrap.innerHTML = CONFIG.builder.toppers
        .map(
          (topper, index) => `
          <div class="chip-radio">
            <input type="radio" name="builderTopper" id="topper-${index}" value="${topper.name}" ${topper.name === builderState.topper ? "checked" : ""}>
            <label for="topper-${index}">${topper.name}</label>
          </div>`
        )
        .join("");
    }

    const topperMarkup = (name) => {
      if (name === "Happy Birthday topper") return '<div class="topper-flag">Happy Birthday</div>';
      if (name === "Gold star") return '<div class="topper-star"></div>';
      if (name === "Fresh flowers") return '<div class="topper-flowers"><i></i><i></i><i></i></div>';
      return "";
    };

    const renderCake = () => {
      const flavour = CONFIG.builder.flavours.find((f) => f.name === builderState.flavour) || CONFIG.builder.flavours[0];
      const frosting = CONFIG.builder.frostings.find((f) => f.name === builderState.frosting) || CONFIG.builder.frostings[0];
      const size = builderState.size;
      const rendered = [];

      for (let i = 0; i < size; i += 1) {
        const tier = document.createElement("div");
        tier.className = "tier";
        tier.style.setProperty("--tier-w", `${widths[i]}px`);
        tier.style.setProperty("--tier-h", `${heights[i]}px`);
        tier.style.setProperty("--tier-color", flavour.color);
        tier.style.setProperty("--frost-color", frosting.color);
        tier.style.animationDelay = `${(size - i) * 60}ms`;

        const message = builderState.message.trim();
        const isTop = i === size - 1;
        const isBottom = i === 0;

        tier.innerHTML = `
          ${isTop ? `<div class="cake-topper">${topperMarkup(builderState.topper)}</div>` : ""}
          <span class="tier__body"></span>
          <span class="tier__drip"></span>
          <span class="tier__top"></span>
          <span class="tier__pearls" aria-hidden="true"></span>
          <span class="tier__dots" aria-hidden="true"></span>
          ${isBottom && message ? `<div class="cake-plaque">${escapeHTML(message)}</div>` : ""}
        `;
        rendered.unshift(tier);
      }

      stack.innerHTML = "";
      rendered.forEach((tier) => stack.appendChild(tier));
    };

    const price = () => {
      const b = CONFIG.builder;
      const flavour = b.flavours.find((f) => f.name === builderState.flavour) || b.flavours[0];
      const frosting = b.frostings.find((f) => f.name === builderState.frosting) || b.frostings[0];
      const topper = b.toppers.find((t) => t.name === builderState.topper) || b.toppers[0];
      const size = builderState.size;
      const perPound = b.basePerPound + flavour.priceDelta + frosting.priceDelta + (builderState.eggless ? b.egglessPerPound : 0);
      return { perPound, flavour, frosting, topper, total: perPound * size + topper.price, size };
    };

    const updatePrice = () => {
      const { perPound, flavour, frosting, topper, total, size } = price();
      if (totalOut) totalOut.textContent = money(total);
      if (perPoundOut) perPoundOut.textContent = `${money(perPound)} / lb × ${size} lb`;
      if (linesOut) {
        const rows = [
          [`Base cake · ${size} lb`, money(CONFIG.builder.basePerPound * size)],
          [`${flavour.name} flavour`, flavour.priceDelta ? money(flavour.priceDelta * size) : "Included"],
          [`${frosting.name} frosting`, frosting.priceDelta ? money(frosting.priceDelta * size) : "Included"],
          ["Eggless recipe", builderState.eggless ? money(CONFIG.builder.egglessPerPound * size) : "Not added"],
          [topper.name, topper.price ? money(topper.price) : "—"]
        ];
        linesOut.innerHTML = rows
          .map(([label, value]) => `<div><span>${escapeHTML(label)}</span><span>${value}</span></div>`)
          .join("");
      }
      if (summaryOut) {
        summaryOut.textContent = `${size} lb · ${flavour.name} · ${frosting.name}${builderState.eggless ? " · Eggless" : ""}`;
      }
      renderCake();
      icons();
    };

    const readForm = () => {
      const size = $('input[name="builderSize"]:checked');
      const flavour = $('input[name="builderFlavour"]:checked');
      const frosting = $('input[name="builderFrosting"]:checked');
      const topper = $('input[name="builderTopper"]:checked');
      builderState.size = size ? Number(size.value) : builderState.size;
      builderState.flavour = flavour ? flavour.value : builderState.flavour;
      builderState.frosting = frosting ? frosting.value : builderState.frosting;
      builderState.topper = topper ? topper.value : builderState.topper;
      builderState.message = messageInput ? messageInput.value.slice(0, 30) : builderState.message;
      builderState.eggless = egglessInput ? egglessInput.checked : builderState.eggless;
      updatePrice();
    };

    if (form) form.addEventListener("change", readForm);

    if (messageInput) {
      messageInput.addEventListener("input", () => {
        if (messageInput.value.length > 30) messageInput.value = messageInput.value.slice(0, 30);
        builderState.message = messageInput.value;
        if (charOut) charOut.textContent = `${builderState.message.length}/30`;
        updatePrice();
      });
    }

    const addBtn = $("#builderAdd");
    if (addBtn) {
      addBtn.addEventListener("click", () => {
        if (!window.Cart) return;
        readForm();
        window.Cart.add(
          {
            custom: true,
            name: "Custom cake",
            size: builderState.size,
            flavour: builderState.flavour,
            frosting: builderState.frosting,
            topper: builderState.topper,
            eggless: builderState.eggless,
            message: builderState.message.trim(),
            qty: 1
          },
          { x: window.innerWidth - 110, y: window.innerHeight - 140 }
        );
      });
    }

    updatePrice();
  };

  /* ---- Carousel --------------------------------------------------------- */
  const initCarousel = () => {
    const rail = $("#carouselRail");
    if (!rail) return;
    const prev = $("[data-carousel-prev]");
    const next = $("[data-carousel-next]");
    const items = MENU.filter((item) => item.featured).slice(0, 8);

    rail.innerHTML = items
      .map(
        (item) => `
        <div class="carousel-item">
          <article class="carousel-card">
            <a class="carousel-card__media" href="/cake?id=${item.id}" aria-label="${escapeHTML(item.name)}">
              <img class="img-fade" src="${item.images[0]}" alt="${escapeHTML(item.name)} — ${escapeHTML(item.flavour)} ${item.category.toLowerCase()}" width="600" height="450" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/img/fallback-cake.svg'">
              ${item.badge ? `<span class="badge ${badgeClass(item.badge)}">${escapeHTML(item.badge)}</span>` : ""}
            </a>
            <div class="carousel-card__body">
              <h3><a href="/cake?id=${item.id}">${escapeHTML(item.name)}</a></h3>
              <p>${escapeHTML(item.flavour)} · ${item.pricing.type === "perPound" ? "per pound" : escapeHTML(item.unitLabel || "per piece")}</p>
              <div class="carousel-card__foot">
                <span class="price">${money(item.pricing.base)} <span class="unit">${item.pricing.type === "perPound" ? "/ lb" : ""}</span></span>
                <button type="button" class="add-link" data-quick-add="${item.id}" aria-label="Add ${escapeHTML(item.name)} to bag">Add <i data-lucide="plus"></i></button>
              </div>
            </div>
          </article>
        </div>`
      )
      .join("");

    icons();
    initImageFade();

    const step = () => {
      const first = rail.querySelector(".carousel-item");
      return first ? first.getBoundingClientRect().width + 20 : 320;
    };

    if (prev) prev.addEventListener("click", () => rail.scrollBy({ left: -step() * 2, behavior: reducedMotion ? "auto" : "smooth" }));
    if (next) next.addEventListener("click", () => rail.scrollBy({ left: step() * 2, behavior: reducedMotion ? "auto" : "smooth" }));

    const updateEdges = () => {
      if (prev) prev.disabled = rail.scrollLeft < 10;
      if (next) next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 10;
    };

    const updateTilt = () => {
      if (reducedMotion || !finePointer) return;
      const center = rail.getBoundingClientRect().left + rail.clientWidth / 2;
      $$(".carousel-item", rail).forEach((item) => {
        const rect = item.getBoundingClientRect();
        const distance = (rect.left + rect.width / 2 - center) / rail.clientWidth;
        const rotate = Math.max(-9, Math.min(9, distance * -22));
        item.style.transform = `rotateY(${rotate}deg) scale(${1 - Math.min(Math.abs(distance) * 0.14, 0.1)})`;
      });
    };

    let ticking = false;
    rail.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          updateEdges();
          updateTilt();
          ticking = false;
        });
      },
      { passive: true }
    );

    rail.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-quick-add]");
      if (!trigger) return;
      event.preventDefault();
      quickAdd(MENU_BY_ID[trigger.dataset.quickAdd], event);
    });

    updateEdges();
    updateTilt();
    window.addEventListener("resize", updateTilt);
  };

  /* ---- Hero tilt -------------------------------------------------------- */
  const initHeroTilt = () => {
    const stage = $("#heroStage");
    const scene = $("#heroScene");
    if (!stage || !scene || !finePointer || reducedMotion) return;

    let raf = null;
    let targetX = 0;
    let targetY = 0;

    const apply = () => {
      scene.style.transform = `rotateX(${targetY}deg) rotateY(${targetX}deg)`;
      raf = null;
    };

    stage.addEventListener("mousemove", (event) => {
      const rect = stage.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      targetX = px * 12;
      targetY = py * -9;
      if (!raf) raf = requestAnimationFrame(apply);
    });

    stage.addEventListener("mouseleave", () => {
      targetX = 0;
      targetY = 0;
      scene.style.transform = "";
    });
  };

  /* ---- Hash offset ------------------------------------------------------ */
  const fixHashScroll = () => {
    if (!window.location.hash) return;
    let id = window.location.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch (error) {
      /* keep the raw hash */
    }
    const target = document.getElementById(id);
    if (!target) return;
    const header = document.getElementById("siteHeader");
    const offset = (header ? header.offsetHeight : 76) + 18;
    const top = target.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  };

  /* ---- Policy scroll spy ------------------------------------------------ */
  const initPolicyNav = () => {
    const links = $$(".policy-link");
    if (!links.length) return;
    const sections = links
      .map((link) => document.querySelector(link.getAttribute("href")))
      .filter(Boolean);
    if (!sections.length) return;

    const setActive = (id) => {
      links.forEach((link) => {
        const active = link.getAttribute("href") === `#${id}`;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    };

    if (window.location.hash) {
      const id = window.location.hash.slice(1);
      if (sections.some((section) => section.id === id)) setActive(id);
    } else {
      setActive(sections[0].id);
    }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          if (visible[0]) setActive(visible[0].target.id);
        },
        { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.2, 0.5] }
      );
      sections.forEach((section) => observer.observe(section));
    }

    links.forEach((link) => {
      link.addEventListener("click", () => setActive(link.getAttribute("href").slice(1)));
    });
  };

  /* ---- WhatsApp nudge --------------------------------------------------- */
  const initWhatsAppTip = () => {
    const bubble = document.querySelector(".wa-bubble");
    if (!bubble) return;
    try {
      if (localStorage.getItem(CONFIG.storageKeys.whatsappTip)) return;
    } catch (error) {
      return;
    }
    window.setTimeout(() => {
      bubble.classList.add("is-tipped");
      window.setTimeout(() => bubble.classList.remove("is-tipped"), 4200);
      try {
        localStorage.setItem(CONFIG.storageKeys.whatsappTip, "1");
      } catch (error) {
        /* storage disabled */
      }
    }, 4000);
  };

  /* ---- Boot ------------------------------------------------------------- */
  const boot = () => {
    injectConfig();
    initHeader();
    initBackToTop();
    initReveal();
    initImageFade();
    initAccordions();
    initMenu();
    initBuilder();
    initCarousel();
    initHeroTilt();
    initPolicyNav();
    initWhatsAppTip();
    icons();

    const year = $("#footerYear");
    if (year) year.textContent = String(new Date().getFullYear());

    if (window.location.hash) {
      window.setTimeout(fixHashScroll, 80);
      window.addEventListener("load", () => window.setTimeout(fixHashScroll, 80), { once: true });
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  return {
    $,
    $$,
    money,
    escapeHTML,
    icons,
    toast,
    confetti,
    trapFocus,
    lockScroll,
    productCard,
    quickAdd,
    refreshConfig: injectConfig,
    formatDate,
    formatTime,
    hourLabel,
    reducedMotion
  };
})();

window.APP = APP;
