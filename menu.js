(() => {
  const C = window.KLESHNEVAR || {};
  const sections = (window.KLESHNEVAR_CATALOG && window.KLESHNEVAR_CATALOG.sections) || [];

  const SHRIMP = ["Том Ям", "Том Кха", "Класичні", "Вершкові", "Часниково-гострі", "Томатний"];
  const BROTHS = ["BBQ", "Вершкові", "Класика", "Томатний", "Пікантний / HOT", "Табаско"];
  const SIZES = [
    { id: "M", label: "M", price: 1300, pcs: "30–35 шт/кг" },
    { id: "L", label: "L", price: 1750, pcs: "23–25 шт/кг" },
    { id: "XL", label: "XL", price: 2300, pcs: "15–18 шт/кг" },
    { id: "XXL", label: "XXL", price: 2800, pcs: "10–14 шт/кг" },
  ];
  const SHRIMP_PRICE = 899;
  const SAUCES = [
    { id: "shrimp-cream-sauce", name: "Креветка соус Вершковий", price: 1199, unit: "порц.", meta: "порція 1 кг" },
    { id: "shrimp-sauce-tomyum", name: "Креветка в соусі Том Ям", price: 1199, unit: "порц.", meta: "порція 1 кг" },
  ];
  const CART_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M3 4h2l2.2 11h11.3l1.8-7H7"/></svg>`;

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
  function priceText(n) {
    const v = Math.round(Number(n) * 100) / 100;
    return new Intl.NumberFormat("uk-UA", {
      minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
      maximumFractionDigits: 2,
      useGrouping: false,
    }).format(v);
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
  function weightOf(meta) {
    const text = String(meta || "");
    const kg = text.match(/(\d+(?:[,.]\d+)?)\s*кг/i);
    if (kg) return kg[1].replace(".", ",") + " кг";
    const grams = text.match(/(\d+)\s*г/i);
    if (grams) return grams[1] + " г";
    return "1 порц.";
  }
  function brothName(name) {
    if (name === "BBQ") return "Раки BBQ";
    if (name === "Пікантний / HOT") return "Раки пікантні";
    return "Раки " + name.toLowerCase();
  }
  function lineTotal(qty, unitPrice, drink) {
    const total = qty * unitPrice + (drink ? taraCost(qty) : 0);
    return Math.round(total * 100) / 100;
  }
  function paintLine(line) {
    const qty = Number(line.dataset.qty);
    const drink = line.dataset.drink === "1";
    line.querySelector(".qty-val").textContent = drink ? litersText(qty) : String(qty);
    line.querySelector(".cost").textContent = priceText(lineTotal(qty, Number(line.dataset.price), drink));
    if (drink) line.querySelector(".w").textContent = litersText(qty) + " л";
  }
  function stepper(qtyText, step) {
    return `<span class="step">
      <button type="button" data-step="-${step}" aria-label="Менше">−</button>
      <span class="qty-val">${qtyText}</span>
      <button type="button" data-step="${step}" aria-label="Більше">+</button>
    </span>`;
  }
  function costCell(amount) {
    return `<span class="cost-wrap"><span class="cost">${priceText(amount)}</span><button class="add" type="button" aria-label="У кошик">${CART_ICON}</button></span>`;
  }
  function dots() {
    return `<div class="dots"></div>`;
  }
  function sizeList(current) {
    const buttons = SIZES.map((size) => {
      const selected = size.id === current ? ` aria-selected="true"` : "";
      return `<button type="button" data-size="${size.id}"${selected}>${size.label}<span>${priceText(size.price)} · ${esc(size.pcs)}</span></button>`;
    }).join("");
    return `<div class="size-wrap"><button class="size" type="button" aria-haspopup="listbox" aria-expanded="false">${current}</button><div class="pop" hidden>${buttons}</div></div>`;
  }
  function head(sized, nameLabel) {
    const size = sized ? `<span>Роз.</span>` : "";
    return `<div class="cols head${sized ? " sized" : ""}"><span>Вага</span>${size}<span>${nameLabel}</span><span>Кількість</span><span>Вартість</span></div>`;
  }
  function row(opts) {
    const drink = !!opts.drink;
    const qty = drink ? 0.5 : 1;
    const sized = opts.sized ? " sized" : "";
    const sizeCell = opts.sized ? sizeList("M") : "";
    const attrs = [
      `data-kind="${esc(opts.kind)}"`,
      `data-qty="${qty}"`,
      `data-price="${opts.price}"`,
      drink ? `data-drink="1"` : "",
      opts.broth ? `data-broth="${esc(opts.broth)}"` : "",
      opts.flavor ? `data-flavor="${esc(opts.flavor)}"` : "",
      opts.id ? `data-id="${esc(opts.id)}"` : "",
      opts.sized ? `data-size-id="M"` : "",
    ].filter(Boolean).join(" ");
    return `<div class="line" ${attrs}>
      <div class="cols${sized}">
        <span class="w">${esc(opts.weight)}</span>
        ${sizeCell}
        <span class="name">${esc(opts.name)}</span>
        ${stepper(drink ? litersText(qty) : "1", drink ? "0.5" : "1")}
        ${costCell(lineTotal(qty, opts.price, drink))}
      </div>
      ${dots()}
    </div>`;
  }
  function block(id, title, headHtml, rows) {
    return `<section class="block" id="${id}"><h2>${title}</h2>${headHtml}${rows}</section>`;
  }

  function crayfish() {
    const rows = BROTHS.map((name) => row({
      kind: "cray",
      sized: true,
      weight: "1 кг",
      name: brothName(name),
      broth: name,
      price: SIZES[0].price,
    })).join("");
    return block("raky", "Раки", head(true, "Бульйон."), rows);
  }
  function shrimp() {
    const rows = SHRIMP.map((name) => row({
      kind: "shrimp",
      weight: "1 кг",
      name: "Креветки " + name.toLowerCase(),
      flavor: name,
      price: SHRIMP_PRICE,
    })).join("");
    return block("krevetky", "Креветки", head(false, "Смак."), rows);
  }
  function catalogBlock(id, title, label, list) {
    const rows = list.map((item) => row({
      kind: "catalog",
      id: item.id,
      weight: item.unit === "л" ? "0,5 л" : weightOf(item.meta),
      name: item.name,
      price: item.price,
      drink: item.unit === "л",
    })).join("");
    return block(id, title, head(false, label), rows);
  }

  const mixes = itemsOf("kuhnia").filter((item) => item.id !== "shrimp-cream-sauce");
  document.getElementById("menu").innerHTML = [
    crayfish(),
    shrimp(),
    catalogBlock("miksy", "Мікси та панко", "Страва.", mixes),
    catalogBlock("sousy", "Соуси", "Страва.", SAUCES),
    catalogBlock("napoi", "Напої", "Напій.", itemsOf("napoi")),
  ].join("");
  paintBasket();

  const mapQuery = encodeURIComponent(C.mapsQuery || "просп. Шевченка, 31/32, Каменское");
  document.getElementById("igLink").href = C.instagram || document.getElementById("igLink").href;
  document.getElementById("ttLink").href = C.tiktok || document.getElementById("ttLink").href;
  document.getElementById("tgLink").href = C.telegram || document.getElementById("tgLink").href;
  document.getElementById("phoneLink").href = C.phoneHref || document.getElementById("phoneLink").href;
  document.getElementById("mapLink").href = "https://www.google.com/maps/search/?api=1&query=" + mapQuery;

  function closePops(except) {
    document.querySelectorAll(".pop").forEach((pop) => {
      if (pop === except) return;
      pop.hidden = true;
      const opener = pop.parentElement.querySelector(".size");
      if (opener) opener.setAttribute("aria-expanded", "false");
    });
  }

  document.getElementById("menu").addEventListener("click", (e) => {
    const sizePick = e.target.closest(".pop [data-size]");
    if (sizePick) {
      const line = sizePick.closest(".line");
      const size = SIZES.find((entry) => entry.id === sizePick.dataset.size) || SIZES[0];
      line.dataset.sizeId = size.id;
      line.dataset.price = String(size.price);
      const opener = line.querySelector(".size");
      opener.textContent = size.label;
      line.querySelectorAll("[data-size]").forEach((button) => {
        if (button === sizePick) button.setAttribute("aria-selected", "true");
        else button.removeAttribute("aria-selected");
      });
      paintLine(line);
      closePops();
      return;
    }

    const sizeBtn = e.target.closest(".size");
    if (sizeBtn) {
      const pop = sizeBtn.parentElement.querySelector(".pop");
      const open = pop.hidden;
      closePops(open ? pop : null);
      pop.hidden = !open;
      sizeBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        const rect = sizeBtn.getBoundingClientRect();
        pop.classList.toggle("up", rect.bottom + 220 > window.innerHeight);
      }
      return;
    }

    const stepBtn = e.target.closest("[data-step]");
    if (stepBtn) {
      const line = stepBtn.closest(".line");
      const drink = line.dataset.drink === "1";
      const current = Number(line.dataset.qty);
      const step = drink ? Number(stepBtn.dataset.step) : Math.sign(Number(stepBtn.dataset.step)) || 1;
      const min = drink ? 0.5 : 1;
      let next = Math.round((current + step) * 10) / 10;
      if (next < min) next = min;
      if (!drink) next = Math.round(next);
      line.dataset.qty = String(next);
      paintLine(line);
      return;
    }

    const add = e.target.closest(".add");
    if (!add) return;
    const line = add.closest(".line");
    const qty = Number(line.dataset.qty);
    if (line.dataset.kind === "cray") {
      const size = SIZES.find((entry) => entry.id === line.dataset.sizeId) || SIZES[0];
      addItem({
        id: "cray-" + size.id + "-" + line.dataset.broth,
        title: "Раки " + size.label,
        extra: line.dataset.broth,
        kg: qty,
        price: size.price,
        unit: "кг",
      });
      return;
    }
    if (line.dataset.kind === "shrimp") {
      addItem({
        id: "shrimp-" + line.dataset.flavor,
        title: "Креветки",
        extra: line.dataset.flavor,
        kg: qty,
        price: SHRIMP_PRICE,
        unit: "кг",
      });
      return;
    }
    const item = findItem(line.dataset.id);
    if (!item) return;
    addItem({
      id: item.id,
      title: item.name,
      extra: item.meta,
      kg: qty,
      unit: item.unit,
      price: item.price,
      tara: line.dataset.drink === "1" ? true : undefined,
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".size-wrap")) closePops();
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
    const insetX = Math.min(28, Math.max(16, rect.width * 0.06));
    const top = Math.max(rect.top, 0);
    const left = rect.left + insetX;
    const width = Math.max(160, rect.width - insetX * 2);
    const bottom = Math.min(rect.bottom, window.innerHeight);
    const height = Math.max(180, bottom - top);
    const scale = width / rect.width;
    const world = document.createElement("div");
    world.className = "roll-world";
    const stage = document.createElement("div");
    stage.className = "roll-stage";
    stage.style.top = top + "px";
    stage.style.left = left + "px";
    stage.style.width = width + "px";
    stage.style.height = height + "px";
    const flat = document.createElement("div");
    flat.className = "roll-flat";
    const content = document.createElement("div");
    while (sheet.firstChild) content.appendChild(sheet.firstChild);
    content.style.width = rect.width + "px";
    content.style.transformOrigin = "0 0";
    const shown = top - rect.top;
    content.style.transform = "translateY(" + (-shown * scale).toFixed(2) + "px) scale(" + scale.toFixed(4) + ")";
    flat.appendChild(content);
    const lip = document.createElement("div");
    lip.className = "roll-lip";
    lip.setAttribute("aria-hidden", "true");
    const tube = document.createElement("div");
    tube.className = "roll-tube";
    tube.setAttribute("aria-hidden", "true");
    const spiral = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#f7f7f7"/><path d="M20 21c2-1 4-1 5 1 2 3 0 6-3 7-5 1-8-2-8-6 0-6 6-9 11-7 6 3 7 12 2 17-7 6-18 2-20-6-2-9 8-16 16-14 9 2 13 14 8 22" fill="none" stroke="#bdbdbd" stroke-width="2.2" stroke-linecap="round"/></svg>';
    const leftEnd = document.createElement("div");
    const rightEnd = document.createElement("div");
    leftEnd.className = "roll-end";
    rightEnd.className = "roll-end";
    leftEnd.innerHTML = spiral;
    rightEnd.innerHTML = spiral;
    tube.append(leftEnd, rightEnd);
    stage.append(flat, lip, tube);
    world.appendChild(stage);
    document.body.appendChild(world);
    sheet.setAttribute("hidden", "");
    document.body.classList.add("leaving");
    const started = performance.now();
    const duration = 1800;
    function frame(now) {
      const t = Math.min(1, (now - started) / duration);
      const curl = Math.min(1, t / 0.16);
      const travel = t <= 0.14 ? 0 : t >= 0.86 ? 1 : (t - 0.14) / 0.72;
      const exit = t <= 0.86 ? 0 : (t - 0.86) / 0.14;
      const visible = height * (1 - travel);
      flat.style.clipPath = "inset(0px 0px " + (height - visible).toFixed(1) + "px 0px)";
      const tubeH = (46 + travel * 14) * (1 - exit * 0.25);
      const cap = Math.max(8, tubeH * 0.42);
      lip.style.left = cap.toFixed(1) + "px";
      lip.style.right = cap.toFixed(1) + "px";
      lip.style.height = (16 * curl * (1 - exit)).toFixed(1) + "px";
      lip.style.top = (visible - 4 - exit * 60).toFixed(1) + "px";
      lip.style.opacity = String(curl * (1 - exit));
      tube.style.left = "0px";
      tube.style.width = width.toFixed(1) + "px";
      tube.style.height = Math.max(1, tubeH).toFixed(1) + "px";
      tube.style.top = (visible - tubeH * 0.72 - exit * 80).toFixed(1) + "px";
      tube.style.opacity = String(Math.min(1, curl * 1.4) * (1 - exit));
      const spin = travel * 700 + curl * 30;
      [leftEnd, rightEnd].forEach((end, index) => {
        end.style.width = tubeH.toFixed(1) + "px";
        end.style.height = tubeH.toFixed(1) + "px";
        end.style.left = index === 0 ? (-tubeH * 0.28).toFixed(1) + "px" : "auto";
        end.style.right = index === 1 ? (-tubeH * 0.28).toFixed(1) + "px" : "auto";
        end.style.transform = "rotate(" + spin.toFixed(1) + "deg)";
      });
      if (t < 1) requestAnimationFrame(frame);
      else location.href = "index.html";
    }
    requestAnimationFrame(frame);
  });
})();
