(() => {
  const C = window.KLESHNEVAR || {};
  const sections = (window.KLESHNEVAR_CATALOG && window.KLESHNEVAR_CATALOG.sections) || [];

  const SHRIMP = [
    ["Том Ям", "assets/shrimp-tomyum.jpg"],
    ["Том Кха", "assets/shrimp-tomkha.jpg"],
    ["Класичні", "assets/shrimp-classic.jpg"],
    ["Вершкові", "assets/shrimp-cream.jpg"],
    ["Часниково-гострі", "assets/shrimp-garlic.jpg"],
    ["Томатний", "assets/shrimp-tomato.jpg"],
  ];
  const BROTHS = [
    ["BBQ", "assets/cray-bbq.jpg?v=2"],
    ["Вершкові", "assets/cray-cream.jpg?v=2"],
    ["Класика", "assets/cray-classic.jpg?v=2"],
    ["Томатний", "assets/cray-tomato.jpg?v=2"],
    ["Пікантний / HOT", "assets/cray-hot.jpg?v=2"],
    ["Табаско", "assets/cray-tabasco.jpg?v=1"],
  ];
  const SIZES = [
    { id: "M", label: "M", price: 1300, pcs: "30–35 шт/кг" },
    { id: "L", label: "L", price: 1750, pcs: "23–25 шт/кг" },
    { id: "XL", label: "XL", price: 2300, pcs: "15–18 шт/кг" },
    { id: "XXL", label: "XXL", price: 2800, pcs: "10–14 шт/кг" },
  ];
  const SHRIMP_PRICE = 899;
  const SAUCES = [
    {
      id: "shrimp-cream-sauce",
      name: "Креветка соус Вершковий",
      price: 1199,
      unit: "порц.",
      meta: "порція 1 кг",
      photo: "assets/menu/shrimp-cream.jpg",
    },
    {
      id: "shrimp-sauce-tomyum",
      name: "Креветка в соусі Том Ям",
      price: 1199,
      unit: "порц.",
      meta: "порція 1 кг",
      photo: "assets/shrimp-tomyum.jpg",
    },
  ];

  let cart = loadCart();

  function loadCart() {
    try {
      const data = JSON.parse(localStorage.getItem("kv-cart") || "[]");
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }
  function money(n) {
    const v = Math.round(Number(n) * 100) / 100;
    return new Intl.NumberFormat("uk-UA", {
      minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(v) + " грн";
  }
  function taraCost(liters) {
    const halves = Math.max(1, Math.round(Number(liters) * 2));
    const full = Math.floor(halves / 4);
    const rem = halves % 4;
    return full * 9 + (rem ? 5 + rem : 0);
  }
  function payable(item) {
    const qty = item.qty != null ? item.qty : item.kg;
    return qty * item.price + (item.tara ? taraCost(qty) : 0);
  }
  function litersText(n) {
    const v = Math.round(Number(n) * 10) / 10;
    return new Intl.NumberFormat("uk-UA", {
      minimumFractionDigits: Number.isInteger(v) ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(v);
  }
  function parseQty(text) {
    const n = Number(String(text).replace(",", ".").replace(/[^\d.]/g, ""));
    return Number.isFinite(n) ? n : 1;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }
  function itemsOf(id) {
    const section = sections.find((entry) => entry.id === id);
    return section ? section.items : [];
  }
  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("show"), 2200);
  }
  function paintBasket() {
    const el = document.getElementById("basket");
    if (!cart.length) {
      el.textContent = "Кошик порожній";
      return;
    }
    const sum = cart.reduce((total, item) => total + payable(item), 0);
    el.textContent = "У кошику: " + cart.length + " · " + money(sum);
  }
  function saveCart() {
    localStorage.setItem("kv-cart", JSON.stringify(cart));
    paintBasket();
  }
  function addItem(item) {
    const found = cart.find((entry) => entry.id === item.id);
    if (found) {
      found.kg = Math.round((Number(found.kg) + Number(item.kg)) * 10) / 10;
      if (item.tara) found.tara = true;
    } else cart.push(item);
    saveCart();
    toast("Додано в кошик");
  }

  function qtyBox(drink, unit) {
    if (drink) {
      return `<div class="qty qty-drink">
        <button type="button" data-step="-0.5" aria-label="Менше">−</button>
        <span class="qty-val">0,5</span>
        <button type="button" data-step="0.5" aria-label="Більше">+</button>
        <span class="unit">л</span>
        <span class="tara-note">6 грн/тара</span>
      </div>`;
    }
    return `<div class="qty">
      <button type="button" data-step="-1" aria-label="Менше">−</button>
      <span class="qty-val">1</span>
      <button type="button" data-step="1" aria-label="Більше">+</button>
      <span class="unit">${esc(unit)}</span>
    </div>`;
  }
  function row(photo, body) {
    return `<article class="item">
      <div class="photo" style="background-image:url('${esc(photo)}')"></div>
      <div>${body}</div>
    </article>`;
  }
  function block(id, title, note, rows) {
    return `<section class="block" id="${id}">
      <h2>${title}</h2>
      <p class="note">${note}</p>
      <div class="list">${rows}</div>
    </section>`;
  }

  function crayfish() {
    const options = SIZES.map(
      (size) => `<option value="${size.id}">${size.label} · ${size.pcs} · ${money(size.price)}/кг</option>`
    ).join("");
    const rows = BROTHS.map(([name, photo]) => row(photo, `
      <h3>Раки</h3>
      <p class="meta">${esc(name)}</p>
      <p class="price" data-price>${money(SIZES[0].price)} / кг</p>
      <select class="size">${options}</select>
      ${qtyBox(false, "кг")}
      <button class="add" type="button">У кошик</button>
    `).replace("<article", `<article data-kind="cray" data-broth="${esc(name)}"`)).join("");
    return block("raky", "Раки", "Ціна за 1 кг. Оберіть розмір і бульйон.", rows);
  }
  function shrimp() {
    const rows = SHRIMP.map(([name, photo]) => row(photo, `
      <h3>Креветки</h3>
      <p class="meta">${esc(name)}</p>
      <p class="price">${money(SHRIMP_PRICE)} / кг</p>
      ${qtyBox(false, "кг")}
      <button class="add" type="button">У кошик</button>
    `).replace("<article", `<article data-kind="shrimp" data-flavor="${esc(name)}"`)).join("");
    return block("krevetky", "Креветки", "Ціна за 1 кг.", rows);
  }
  function catalogRows(list, kind) {
    return list.map((item) => {
      const drink = item.unit === "л";
      const half = drink ? `<p class="price-half">${money(item.price / 2)} / 0,5 л</p>` : "";
      return row(item.photo, `
        <h3>${esc(item.name)}</h3>
        <p class="meta">${esc(item.meta)}</p>
        ${half}
        <p class="price">${money(item.price)} / ${esc(item.unit)}</p>
        ${qtyBox(drink, item.unit)}
        <button class="add" type="button">У кошик</button>
      `).replace("<article", `<article data-kind="${kind}" data-id="${esc(item.id)}"`);
    }).join("");
  }
  function mixes() {
    const list = itemsOf("kuhnia").filter((item) => item.id !== "shrimp-cream-sauce");
    return block("miksy", "Мікси та панко", "Порції готові до замовлення.", catalogRows(list, "catalog"));
  }
  function sauces() {
    return block("sousy", "Соуси", "Порція 1 кг.", catalogRows(SAUCES, "catalog"));
  }
  function drinks() {
    return block("napoi", "Напої", "Ціна за 1 л. Тара рахується в рядку.", catalogRows(itemsOf("napoi"), "catalog"));
  }

  document.getElementById("menu").innerHTML = [crayfish(), shrimp(), mixes(), sauces(), drinks()].join("");
  paintBasket();

  const mapQuery = encodeURIComponent(C.mapsQuery || "просп. Шевченка, 31/32, Каменское");
  document.getElementById("igLink").href = C.instagram || document.getElementById("igLink").href;
  document.getElementById("ttLink").href = C.tiktok || document.getElementById("ttLink").href;
  document.getElementById("tgLink").href = C.telegram || document.getElementById("tgLink").href;
  document.getElementById("phoneLink").href = C.phoneHref || document.getElementById("phoneLink").href;
  document.getElementById("mapLink").href = "https://www.google.com/maps/search/?api=1&query=" + mapQuery;

  document.getElementById("menu").addEventListener("click", (e) => {
    const stepBtn = e.target.closest("[data-step]");
    if (stepBtn) {
      const box = stepBtn.closest(".qty");
      const valEl = box.querySelector(".qty-val");
      const drink = box.classList.contains("qty-drink");
      const current = parseQty(valEl.textContent);
      const rawStep = +stepBtn.dataset.step;
      const step = drink ? rawStep : Math.sign(rawStep) || 1;
      const min = drink ? 0.5 : 1;
      let next = Math.round((current + step) * 10) / 10;
      if (next < min) next = min;
      if (!drink) next = Math.round(next);
      valEl.textContent = drink ? litersText(next) : String(next);
      if (drink) box.querySelector(".tara-note").textContent = money(taraCost(next)) + "/тара";
      return;
    }
    const add = e.target.closest(".add");
    if (!add) return;
    const card = add.closest(".item");
    const drink = card.querySelector(".qty-drink");
    const raw = parseQty(card.querySelector(".qty-val").textContent);
    const qty = drink ? Math.max(0.5, Math.round(raw * 2) / 2) : Math.max(1, Math.round(raw));
    if (card.dataset.kind === "cray") {
      const size = SIZES.find((entry) => entry.id === card.querySelector(".size").value) || SIZES[0];
      addItem({
        id: "cray-" + size.id + "-" + card.dataset.broth,
        title: "Раки " + size.label,
        extra: card.dataset.broth,
        kg: qty,
        price: size.price,
        unit: "кг",
      });
      return;
    }
    if (card.dataset.kind === "shrimp") {
      addItem({
        id: "shrimp-" + card.dataset.flavor,
        title: "Креветки",
        extra: card.dataset.flavor,
        kg: qty,
        price: SHRIMP_PRICE,
        unit: "кг",
      });
      return;
    }
    const item = findItem(card.dataset.id);
    if (!item) return;
    addItem({
      id: item.id,
      title: item.name,
      extra: item.meta,
      kg: qty,
      unit: item.unit,
      price: item.price,
      tara: drink ? true : undefined,
    });
  });

  document.getElementById("menu").addEventListener("change", (e) => {
    const sel = e.target.closest(".size");
    if (!sel) return;
    const size = SIZES.find((entry) => entry.id === sel.value) || SIZES[0];
    sel.closest(".item").querySelector("[data-price]").textContent = money(size.price) + " / кг";
  });

  function findItem(id) {
    const sauce = SAUCES.find((item) => item.id === id);
    if (sauce) return sauce;
    for (const section of sections) {
      const found = section.items.find((item) => item.id === id);
      if (found) return found;
    }
    return null;
  }

  const full = document.getElementById("fullMenu");
  full.addEventListener("click", () => {
    if (full.disabled) return;
    full.disabled = true;
    document.getElementById("toast").classList.remove("show");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      location.href = "index.html";
      return;
    }
    const sheet = document.getElementById("sheet");
    const rect = sheet.getBoundingClientRect();
    const top = Math.max(rect.top, 8);
    const height = Math.min(rect.bottom, window.innerHeight - 8) - top;
    sheet.style.position = "fixed";
    sheet.style.top = top + "px";
    sheet.style.left = rect.left + "px";
    sheet.style.width = rect.width + "px";
    sheet.style.height = Math.max(height, 120) + "px";
    sheet.style.margin = "0";
    sheet.style.overflow = "hidden";
    sheet.style.zIndex = "5";
    const disp = document.getElementById("disp");
    const started = performance.now();
    document.body.classList.add("leaving");
    function tick(now) {
      const t = Math.min(1, (now - started) / 1050);
      const scale = t < 0.12 ? (t / 0.12) * 12 : 12 + Math.pow(t, 1.35) * 130;
      disp.setAttribute("scale", scale.toFixed(1));
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    setTimeout(() => { location.href = "index.html"; }, 1020);
  });
})();
