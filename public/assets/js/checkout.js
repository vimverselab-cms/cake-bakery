/* ==========================================================================
   BUTTER & BLOOM — checkout
   Delivery date/slot rules, address memory, live totals and the WhatsApp order.
   ========================================================================== */

(() => {
  const { $, $$, money, escapeHTML, icons, formatDate, formatTime, hourLabel } = APP;

  const head = $("#checkoutHead");
  const grid = $("#checkoutGrid");
  const emptyBag = $("#emptyBag");
  const successScreen = $("#successScreen");
  const form = $("#checkoutForm");
  const dateInput = $("#deliveryDate");
  const slotWrap = $("#slotPills");
  const dateHint = $("#dateHint");
  const saveToggle = $("#saveDetails");
  const clearSavedBtn = $("#clearSaved");
  const storageKey = CONFIG.storageKeys.address;

  let minDate = new Date();
  let earliest = new Date();
  let maxLead = 0;
  let submitted = false;

  const pad = (value) => String(value).padStart(2, "0");
  const isoDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const fromISO = (value) => {
    const [year, month, day] = String(value).split("-").map(Number);
    return new Date(year, month - 1, day);
  };
  const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const addDays = (date, days) => {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
  };

  const saved = loadSaved();

  function loadSaved() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "null");
      return data && typeof data === "object" ? data : null;
    } catch (error) {
      return null;
    }
  }

  function fillSaved() {
    if (!saved) return;
    ["fullName", "phone", "recipient", "address", "area", "district"].forEach((id) => {
      const input = document.getElementById(id);
      if (input && saved[id]) input.value = saved[id];
    });
    if (saved.zone) {
      const zone = document.querySelector(`input[name="zone"][value="${saved.zone}"]`);
      if (zone) zone.checked = true;
    }
  }

  function zoneKey() {
    const checked = document.querySelector('input[name="zone"]:checked');
    return checked ? checked.value : "insideDhaka";
  }

  const zoneLabel = () => (zoneKey() === "insideDhaka" ? "Inside Dhaka" : "Outside Dhaka");
  const zoneFee = () => CONFIG.delivery[zoneKey()] || 0;

  function leadHours() {
    const items = Cart.items();
    if (!items.length) return 0;
    return Math.max(
      ...items.map((line) => {
        if (line.custom) return CONFIG.builder.leadTimeHours;
        const item = MENU_BY_ID[line.itemId];
        return (item && item.leadTimeHours) || 24;
      })
    );
  }

  function computeBounds() {
    maxLead = leadHours();
    const now = new Date();
    earliest = new Date(now.getTime() + maxLead * 60 * 60 * 1000);
    const today = startOfDay(now);
    let min = startOfDay(earliest);
    if (min < today) min = today;

    if (min.getTime() === today.getTime() && now.getHours() >= CONFIG.sameDayCutoffHour) {
      min = addDays(today, 1);
    }

    let guard = 0;
    while (min < addDays(today, 120) && guard < 14 && !availableSlots(min).some((slot) => slot.open)) {
      min = addDays(min, 1);
      guard += 1;
    }

    minDate = min;
    dateInput.min = isoDate(minDate);
    dateInput.max = isoDate(addDays(today, 120));
  }

  function slotStartHour(text) {
    const match = String(text).match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
    if (!match) return 9;
    let hour = Number(match[1]);
    const suffix = match[3].toLowerCase();
    if (suffix === "pm" && hour !== 12) hour += 12;
    if (suffix === "am" && hour === 12) hour = 0;
    return hour;
  }

  function availableSlots(date) {
    const today = startOfDay(new Date());
    const isToday = date.getTime() === today.getTime();
    const now = new Date();
    const threshold = isToday
      ? Math.max(now.getTime() + 2 * 60 * 60 * 1000, earliest.getTime())
      : earliest.getTime();

    return CONFIG.timeSlots.map((text) => {
      const start = new Date(date);
      start.setHours(slotStartHour(text), 0, 0, 0);
      return { text, open: start.getTime() >= threshold };
    });
  }

  function renderSlots(date, preferred) {
    const current = preferred || (document.querySelector('input[name="slot"]:checked') || {}).value;
    const slots = availableSlots(date);
    const firstOpen = slots.find((slot) => slot.open);
    const selection = slots.some((slot) => slot.open && slot.text === current) ? current : firstOpen && firstOpen.text;

    slotWrap.innerHTML = slots
      .map(
        (slot) => `
        <div class="slot-pill">
          <input type="radio" name="slot" id="slot-${slotStartHour(slot.text)}" value="${escapeHTML(slot.text)}" ${slot.open ? "" : "disabled"} ${slot.text === selection ? "checked" : ""}>
          <label for="slot-${slotStartHour(slot.text)}"><i data-lucide="clock"></i>${escapeHTML(slot.text)}</label>
        </div>`
      )
      .join("");

    if (!slots.some((slot) => slot.open)) {
      slotWrap.innerHTML += '<p class="hint-msg">No slots are left for this date. Please pick another day.</p>';
    }

    icons();
  }

  function updateHint() {
    dateHint.innerHTML = `Earliest delivery is <strong>${formatDate(minDate)}</strong>. Your bag needs ${maxLead} hours' notice; same-day orders close at ${hourLabel(CONFIG.sameDayCutoffHour)}.`;
  }

  function optionsLabel(line) {
    if (line.custom) {
      const parts = [`${line.size} lb`, line.flavour, line.frosting];
      if (line.topper && line.topper !== "None") parts.push(line.topper);
      if (line.eggless) parts.push("eggless");
      return parts.join(" · ");
    }
    const item = MENU_BY_ID[line.itemId];
    const parts = [];
    if (line.size) parts.push(`${line.size} lb`);
    if (item && item.pricing.type === "perUnit") {
      parts.push(item.unitLabel ? capitalise(item.unitLabel) : "per piece");
    }
    if (line.eggless) parts.push("eggless");
    return parts.join(" · ");
  }

  function capitalise(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function summaryLine(line) {
    const thumb = line.custom || !line.image
      ? '<span class="summary-thumb" aria-hidden="true"><i data-lucide="cake"></i></span>'
      : `<span class="summary-thumb"><img src="${line.image}" alt="" width="54" height="62" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/img/fallback-cake.svg'"></span>`;
    return `
      <div class="summary-line">
        ${thumb}
        <div>
          <strong>${escapeHTML(line.name)}</strong>
          <small>${escapeHTML(optionsLabel(line))}${line.qty > 1 ? ` · × ${line.qty}` : ""}</small>
          ${line.message ? `<small>“${escapeHTML(line.message)}”</small>` : ""}
        </div>
        <span class="summary-line__price">${money(Cart.lineTotal(line))}</span>
      </div>`;
  }

  function totals() {
    const items = Cart.items();
    const subtotal = items.reduce((sum, line) => sum + Cart.lineTotal(line), 0);
    const fee = zoneFee();
    const total = subtotal + fee;
    const advance = Math.round((total * CONFIG.advancePercent) / 100);
    return { items, subtotal, fee, total, advance, count: items.reduce((sum, line) => sum + line.qty, 0) };
  }

  function renderSummary() {
    if (submitted) return;
    const data = totals();
    $("#summaryLines").innerHTML = data.items.map(summaryLine).join("");
    $("#summaryCount").textContent = `${data.count} ${data.count === 1 ? "item" : "items"}`;
    $("#summarySubtotal").textContent = money(data.subtotal);
    $("#summaryZone").textContent = zoneLabel();
    $("#summaryDelivery").textContent = money(data.fee);
    $("#summaryTotal").textContent = money(data.total);
    $("#summaryAdvance").textContent = money(data.advance);
    icons();
  }

  function setError(field, message) {
    const error = document.getElementById(`err-${field}`);
    const input = document.getElementById(field);
    if (error) {
      error.textContent = message;
      error.classList.add("is-visible");
    }
    if (input) input.setAttribute("aria-invalid", "true");
    return input;
  }

  function clearErrors() {
    $$(".error-msg").forEach((error) => {
      error.classList.remove("is-visible");
      error.textContent = "";
    });
    $$("[aria-invalid='true']").forEach((input) => input.removeAttribute("aria-invalid"));
  }

  function validate() {
    clearErrors();
    let firstInvalid = null;
    const flag = (field, message) => {
      const input = setError(field, message);
      if (!firstInvalid) firstInvalid = input;
    };

    const name = $("#fullName").value.trim();
    if (name.length < 2) flag("fullName", "Please enter your full name.");

    const digits = $("#phone").value.replace(/\D/g, "");
    if (!/^01[3-9]\d{8}$/.test(digits)) flag("phone", "Enter a valid mobile number, for example 01711223344.");

    if ($("#address").value.trim().length < 8) flag("address", "Please add a full address with a landmark.");
    if ($("#area").value.trim().length < 2) flag("area", "Which area should we come to?");
    if ($("#district").value.trim().length < 2) flag("district", "Please add the district.");

    const dateValue = dateInput.value;
    const chosenDate = dateValue ? fromISO(dateValue) : null;
    if (!chosenDate || chosenDate < minDate) {
      flag("deliveryDate", `Choose ${formatDate(minDate)} or later.`);
    }

    const selectedSlot = document.querySelector('input[name="slot"]:checked');
    if (!selectedSlot || selectedSlot.disabled) {
      const error = $("#err-slot");
      error.textContent = "Please choose a delivery window.";
      error.classList.add("is-visible");
      if (!firstInvalid) firstInvalid = document.querySelector('input[name="slot"]:not([disabled])') || dateInput;
    }

    if (firstInvalid) {
      firstInvalid.scrollIntoView({ behavior: APP.reducedMotion ? "auto" : "smooth", block: "center" });
      window.setTimeout(() => firstInvalid.focus({ preventScroll: true }), 250);
      return false;
    }
    return true;
  }

  function addressData() {
    return {
      fullName: $("#fullName").value.trim(),
      phone: $("#phone").value.replace(/\D/g, ""),
      recipient: $("#recipient").value.trim(),
      address: $("#address").value.trim(),
      area: $("#area").value.trim(),
      district: $("#district").value.trim(),
      zone: zoneKey()
    };
  }

  function persistAddress(data) {
    if (!saveToggle.checked) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch (error) {
      /* storage unavailable */
    }
  }

  function buildMessage(data, order) {
    const zone = `${zoneLabel()} (${money(zoneFee())})`;
    const lines = [
      "🎂 NEW CAKE ORDER",
      "",
      `👤 Name: ${data.fullName}`,
      `📞 Phone: ${data.phone}`
    ];
    if (data.recipient) lines.push(`🎁 Recipient: ${data.recipient}`);
    lines.push(
      `📍 Address: ${data.address}, ${data.area}, ${data.district}`,
      `📅 Delivery: ${formatDate(fromISO(dateInput.value))}, ${document.querySelector('input[name="slot"]:checked').value}`,
      `🚚 Zone: ${zone}`
    );
    const note = $("#orderNote").value.trim();
    if (note) lines.push(`📝 Note: ${note}`);
    lines.push("", "🍰 Items:");

    order.items.forEach((line, index) => {
      const item = line.custom ? null : MENU_BY_ID[line.itemId];
      const options = [];
      if (line.size) options.push(`${line.size} lb`);
      if (line.custom) {
        options.push(line.flavour, line.frosting);
        if (line.topper && line.topper !== "None") options.push(line.topper);
      } else if (item && item.pricing.type === "perUnit") {
        options.push(item.unitLabel ? capitalise(item.unitLabel) : "per piece");
      }
      if (line.eggless) options.push("eggless");
      const name = line.custom ? "Custom Cake" : line.name;
      const id = line.custom ? "custom-cake" : line.itemId;
      lines.push(`${index + 1}. ${name}${options.length ? ` (${options.join(", ")})` : ""} [ID: ${id}]`);
      if (line.message) lines.push(`   ✍️ Message: "${line.message}"`);
      lines.push(`   × ${line.qty} = ${money(Cart.lineTotal(line))}`);
    });

    lines.push(
      "",
      `Subtotal: ${money(order.subtotal)}`,
      `Delivery: ${money(order.fee)}`,
      `Total: ${money(order.total)}`,
      `Advance (${CONFIG.advancePercent}%): ${money(order.advance)}`,
      `Order time: ${formatTime(new Date())}`
    );

    return lines.join("\n");
  }

  function showSuccess(order, url) {
    submitted = true;
    head.classList.add("is-hidden");
    grid.classList.add("is-hidden");
    emptyBag.classList.add("is-hidden");
    successScreen.classList.add("is-active");
    $("#successItems").textContent = `${order.count} ${order.count === 1 ? "item" : "items"}`;
    $("#successDelivery").textContent = `${formatDate(fromISO(dateInput.value))}, ${document.querySelector('input[name="slot"]:checked').value}`;
    $("#successTotal").textContent = money(order.total);
    $("#successAdvance").textContent = money(order.advance);
    $("#successWhats").href = url;
    window.scrollTo({ top: 0, behavior: APP.reducedMotion ? "auto" : "smooth" });
    icons();
  }

  function placeOrder() {
    if (!validate()) {
      APP.toast("Please check the highlighted fields.", "error");
      return;
    }

    const order = totals();
    const data = addressData();
    const message = buildMessage(data, order);
    const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;

    persistAddress(data);

    const win = window.open(url, "_blank");
    if (win) win.opener = null;
    else window.location.href = url;

    showSuccess(order, url);
    Cart.clear({ silent: true });
  }

  function showEmpty() {
    head.classList.add("is-hidden");
    grid.classList.add("is-hidden");
    successScreen.classList.remove("is-active");
    emptyBag.classList.remove("is-hidden");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function syncDate() {
    const current = dateInput.value ? fromISO(dateInput.value) : null;
    const chosen = current && current >= minDate ? current : minDate;
    dateInput.value = isoDate(chosen);
    renderSlots(chosen);
    updateHint();
  }

  function onCartChange() {
    if (submitted) return;
    if (!Cart.items().length) {
      showEmpty();
      return;
    }
    computeBounds();
    syncDate();
    renderSummary();
  }

  function init() {
    computeBounds();
    fillSaved();
    dateInput.value = isoDate(minDate);
    renderSlots(minDate);
    updateHint();
    renderSummary();
    icons();

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      placeOrder();
    });

    dateInput.addEventListener("change", () => {
      if (!dateInput.value) {
        dateInput.value = isoDate(minDate);
      }
      const chosen = fromISO(dateInput.value);
      if (chosen < minDate) {
        setError("deliveryDate", `Choose ${formatDate(minDate)} or later.`);
        dateInput.value = isoDate(minDate);
      } else {
        const error = $("#err-deliveryDate");
        error.classList.remove("is-visible");
        dateInput.removeAttribute("aria-invalid");
      }
      renderSlots(fromISO(dateInput.value));
    });

    document.querySelectorAll('input[name="zone"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        renderSummary();
        icons();
      });
    });

    ["fullName", "phone", "recipient", "address", "area", "district"].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener("input", () => {
        const error = document.getElementById(`err-${id}`);
        if (error) {
          error.classList.remove("is-visible");
          error.textContent = "";
        }
        input.removeAttribute("aria-invalid");
      });
    });

    slotWrap.addEventListener("change", () => {
      const error = $("#err-slot");
      error.classList.remove("is-visible");
      error.textContent = "";
    });

    if (clearSavedBtn) {
      clearSavedBtn.addEventListener("click", () => {
        try {
          localStorage.removeItem(storageKey);
        } catch (error) {
          /* ignore */
        }
        ["fullName", "phone", "recipient", "address", "area", "district"].forEach((id) => {
          const input = document.getElementById(id);
          if (input) input.value = "";
        });
        document.querySelector('input[name="zone"][value="insideDhaka"]').checked = true;
        renderSummary();
        APP.toast("Saved details cleared.", "info");
        $("#fullName").focus();
      });
    }

    document.addEventListener("cart:change", onCartChange);
  }

  if (!Cart.items().length) {
    showEmpty();
    icons();
    return;
  }

  init();
})();
