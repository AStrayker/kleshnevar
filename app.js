(() => {
  const C = window.KLESHNEVAR || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const SHRIMP_FLAVORS = [
    "Том Ям",
    "Том Кха",
    "Класичні",
    "Вершкові",
    "Часниково-гострі",
    "Томатний",
  ];
  const SHRIMP_PHOTOS = {
    "Том Ям": "assets/shrimp-tomyum.jpg",
    "Том Кха": "assets/shrimp-tomkha.jpg",
    "Класичні": "assets/shrimp-classic.jpg",
    "Вершкові": "assets/shrimp-cream.jpg",
    "Часниково-гострі": "assets/shrimp-garlic.jpg",
    "Томатний": "assets/shrimp-tomato.jpg",
  };
  const BROTHS = ["BBQ", "Вершкові", "Класика", "Томатний", "Пікантний / HOT", "Табаско"];
  const BROTH_PHOTOS = {
    BBQ: "assets/cray-bbq.jpg?v=2",
    "Вершкові": "assets/cray-cream.jpg?v=2",
    "Класика": "assets/cray-classic.jpg?v=2",
    "Томатний": "assets/cray-tomato.jpg?v=2",
    "Пікантний / HOT": "assets/cray-hot.jpg?v=2",
    "Табаско": "assets/cray-tabasco.jpg?v=1",
  };
  const board = (window.KLESHNEVAR_CATALOG && window.KLESHNEVAR_CATALOG.board) || {};
  const SIZES = board.crayfishSizes || [
    { id: "M", label: "M", price: 1300, pcs: "30–35 шт/кг" },
    { id: "L", label: "L", price: 1750, pcs: "23–25 шт/кг" },
    { id: "XL", label: "XL", price: 2300, pcs: "15–18 шт/кг" },
    { id: "XXL", label: "XXL", price: 2800, pcs: "10–14 шт/кг" },
  ];
  const SHRIMP_PRICE = board.shrimpPrice || 999;
  const SHRIMP_SAUCES = board.shrimpSauces || [
    { id: "sauce-cream", title: "Креветки соус вершковий", price: 1199, photo: "assets/shrimp-cream.jpg" },
    { id: "sauce-tomyum", title: "Креветка соус Том Ям", price: 1199, photo: "assets/shrimp-tomyum.jpg" },
  ];

  let cart = JSON.parse(localStorage.getItem("kv-cart") || "[]");
  let db = null;

  function money(n) {
    const v = Math.round(Number(n) * 100) / 100;
    return new Intl.NumberFormat("uk-UA", {
      minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(v) + " грн";
  }
  function lineSum(item) {
    const qty = item.qty != null ? item.qty : item.kg;
    return qty * item.price;
  }
  function taraCost(liters) {
    const halves = Math.max(1, Math.round(Number(liters) * 2));
    const full = Math.floor(halves / 4);
    const rem = halves % 4;
    return full * 9 + (rem ? 5 + rem : 0);
  }
  function payable(item) {
    const qty = item.qty != null ? item.qty : item.kg;
    return lineSum(item) + (item.tara ? taraCost(qty) : 0);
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
  function saveCart() {
    localStorage.setItem("kv-cart", JSON.stringify(cart));
    renderCart();
  }
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 2400);
  }

  /* ----- Firebase (опційно) ----- */
  function initFirebase() {
    const f = (window.KLESHNEVAR_SECRETS && window.KLESHNEVAR_SECRETS.firebase) || C.firebase || {};
    if (!f.apiKey || !f.projectId) return;
    try {
      firebase.initializeApp(f);
      db = firebase.firestore();
    } catch (e) {
      console.warn("Firebase:", e);
    }
  }

  /* ----- Header shrink + move left ----- */
  const header = $("#header");
  const onScroll = () => {
    header.classList.toggle("scrolled", window.scrollY > 40);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ----- Smooth scroll ----- */
  function go(id) {
    closeAll();
    if (id === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-scroll]");
    if (!a) return;
    e.preventDefault();
    go(a.dataset.scroll);
  });

  /* ----- Drawers ----- */
  const menu = $("#menu");
  const cartPanel = $("#cartPanel");
  const overlay = $("#overlay");
  const burger = $("#burger");

  function openMenu() {
    menu.classList.add("open");
    burger.classList.add("open");
    overlay.classList.add("show");
    cartPanel.classList.remove("open");
  }
  function closeMenu() {
    menu.classList.remove("open");
    burger.classList.remove("open");
  }
  function openCart() {
    cartPanel.classList.add("open");
    overlay.classList.add("show");
    closeMenu();
    renderCart();
  }
  function closeCart() {
    cartPanel.classList.remove("open");
  }
  function closeAll() {
    closeMenu();
    closeCart();
    overlay.classList.remove("show");
  }

  $("#burger").addEventListener("click", () =>
    menu.classList.contains("open") ? closeAll() : openMenu()
  );
  $("#closeMenu").addEventListener("click", closeAll);
  $("#cartBtn").addEventListener("click", () =>
    cartPanel.classList.contains("open") ? closeAll() : openCart()
  );
  $("#closeCart").addEventListener("click", closeAll);
  overlay.addEventListener("click", closeAll);

  /* swipe from right edge */
  let startX = null;
  let tracking = false;
  const edge = $("#swipeEdge");
  const start = (x, fromEdge) => {
    startX = x;
    tracking = fromEdge || menu.classList.contains("open");
  };
  const move = (x) => {
    if (!tracking || startX == null) return;
    const dx = x - startX;
    if (!menu.classList.contains("open") && dx < -40) openMenu();
    if (menu.classList.contains("open") && dx > 40) closeAll();
  };
  edge.addEventListener("touchstart", (e) => start(e.touches[0].clientX, true), { passive: true });
  menu.addEventListener("touchstart", (e) => start(e.touches[0].clientX, false), { passive: true });
  window.addEventListener("touchmove", (e) => move(e.touches[0].clientX), { passive: true });
  window.addEventListener("touchend", () => { startX = null; tracking = false; });

  /* mouse drag from edge (для ПК) */
  edge.addEventListener("mousedown", (e) => start(e.clientX, true));
  window.addEventListener("mousemove", (e) => {
    if (e.buttons === 1) move(e.clientX);
  });

  /* ----- Maps ----- */
  function mapsSearch() {
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(C.mapsQuery || C.address);
  }
  function mapsDir() {
    return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(C.mapsQuery || C.address);
  }
  function openMap() {
    window.open(mapsSearch(), "_blank", "noopener");
  }
  $("#showMapBtn").addEventListener("click", openMap);
  $("#mapBtn2").addEventListener("click", openMap);
  $("#routeBtn").href = mapsDir();

  /* ----- Config into UI ----- */
  $("#igLink").href = C.instagram;
  $("#ttLink").href = C.tiktok;
  $("#tgLink").href = C.telegram;
  $("#phoneLink").href = C.phoneHref;
  $("#phoneLink").textContent = C.phonePretty;
  $("#callBtn").href = C.phoneHref;
  $("#addressText").textContent = C.address;
  $("#deliveryText").textContent = C.deliveryNote;
  $("#hoursText").textContent = C.workHours;
  $("#hoursText2").textContent = C.workHours;
  $("#year").textContent = new Date().getFullYear();
  $("#minHint").textContent = "Мінімальне замовлення на доставку — " + C.minOrder + " грн.";

  document.querySelector('meta[property="og:url"]').setAttribute("content", location.href.split("#")[0]);

  /* ----- Catalog ----- */
  function flavorOptions(list) {
    return list.map((f) => `<option value="${f}">${f}</option>`).join("");
  }

  $("#shrimpGrid").innerHTML = SHRIMP_FLAVORS.map(
    (f) => `
    <article class="card" data-shrimp="${f}">
      <div class="card-photo" style="background-image:url('${SHRIMP_PHOTOS[f]}')"></div>
      <div class="card-body">
        <div class="row-between">
          <h3>Креветки</h3>
          <div class="price">${money(SHRIMP_PRICE)}/кг</div>
        </div>
        <p class="meta">${f}</p>
        <div class="qty">
          <button type="button" data-step="-1">−</button>
          <span class="qty-val">1</span>
          <button type="button" data-step="1">+</button>
          <span class="meta">кг</span>
        </div>
        <button class="add-btn add-shrimp">Додати в кошик</button>
      </div>
    </article>`
  ).join("") + SHRIMP_SAUCES.map(
    (item) => `
    <article class="card" data-sauce="${item.id}" data-title="${item.title}" data-price="${item.price}">
      <div class="card-photo" style="background-image:url('${item.photo}')"></div>
      <div class="card-body">
        <div class="row-between">
          <h3>${item.title}</h3>
          <div class="price">${money(item.price)}/кг</div>
        </div>
        <p class="meta">1 кг</p>
        <div class="qty">
          <button type="button" data-step="-1">−</button>
          <span class="qty-val">1</span>
          <button type="button" data-step="1">+</button>
          <span class="meta">кг</span>
        </div>
        <button class="add-btn add-shrimp">Додати в кошик</button>
      </div>
    </article>`
  ).join("");

  function sizeOptions() {
    return SIZES.map(
      (s) => `<option value="${s.id}">${s.label} · ${s.pcs} · ${money(s.price)}/кг</option>`
    ).join("");
  }

  $("#crayGrid").innerHTML = BROTHS.map(
    (b) => `
    <article class="card" data-broth="${b}">
      <div class="card-photo" style="background-image:url('${BROTH_PHOTOS[b]}')"></div>
      <div class="card-body">
        <div class="row-between">
          <h3>Раки</h3>
          <div class="price">${money(SIZES[0].price)}/кг</div>
        </div>
        <p class="meta">${b}</p>
        <select class="select size">${sizeOptions()}</select>
        <div class="qty">
          <button type="button" data-step="-1">−</button>
          <span class="qty-val">1</span>
          <button type="button" data-step="1">+</button>
          <span class="meta">кг</span>
        </div>
        <button class="add-btn add-cray">Додати в кошик</button>
      </div>
    </article>`
  ).join("");


  document.addEventListener("click", (e) => {
    const stepBtn = e.target.closest(".qty [data-step]");
    if (!stepBtn) return;
    const qtyBox = stepBtn.closest(".qty");
    const valEl = qtyBox.querySelector(".qty-val");
    const drink = qtyBox.classList.contains("qty-drink");
    const current = parseQty(valEl.textContent);
    const rawStep = +stepBtn.dataset.step;
    const step = drink ? rawStep : Math.sign(rawStep) || 1;
    const min = drink ? 0.5 : 1;
    let next = Math.round((current + step) * 10) / 10;
    if (next < min) next = min;
    if (!drink) next = Math.round(next);
    valEl.textContent = drink ? litersText(next) : String(next);
    if (drink) qtyBox.querySelector(".tara-note").textContent = money(taraCost(next)) + "/тара";
  });

  $$(".add-shrimp").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".card");
      const kg = Math.max(1, Math.round(+card.querySelector(".qty-val").textContent || 1));
      if (card.dataset.sauce) {
        addItem({
          id: "shrimp-" + card.dataset.sauce,
          title: card.dataset.title,
          extra: "1 кг",
          kg,
          price: Number(card.dataset.price),
          unit: "кг",
        });
        return;
      }
      const flavor = card.dataset.shrimp;
      addItem({
        id: "shrimp-" + flavor,
        title: "Креветки",
        extra: flavor,
        kg,
        price: SHRIMP_PRICE,
        unit: "кг",
      });
    });
  });

  $$("#crayGrid .size").forEach((sel) => {
    sel.addEventListener("change", () => {
      const size = SIZES.find((s) => s.id === sel.value) || SIZES[0];
      sel.closest(".card").querySelector(".price").textContent = money(size.price) + "/кг";
    });
  });

  $$(".add-cray").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".card");
      const broth = card.dataset.broth;
      const size = SIZES.find((s) => s.id === card.querySelector(".size").value) || SIZES[0];
      const kg = Math.max(1, Math.round(+card.querySelector(".qty-val").textContent || 1));
      addItem({
        id: "cray-" + size.id + "-" + broth,
        title: "Раки " + size.label,
        extra: broth,
        kg,
        price: size.price,
        unit: "кг",
      });
    });
  });

  function addItem(item) {
    const found = cart.find((x) => x.id === item.id);
    if (found) {
      found.kg = Math.round((Number(found.kg) + Number(item.kg)) * 10) / 10;
      if (item.tara) found.tara = true;
    } else cart.push(item);
    saveCart();
    toast("Додано в кошик");
  }

  function renderCart() {
    const list = $("#cartList");
    const count = $("#cartCount");
    const head = $("#cartHeadSum");
    const sum = cart.reduce((s, i) => s + payable(i), 0);
    if (cart.length) {
      count.hidden = false;
      count.textContent = String(cart.length);
      head.hidden = false;
      head.textContent = money(sum);
      $("#header").classList.add("has-sum");
    } else {
      count.hidden = true;
      head.hidden = true;
      head.textContent = "";
      $("#header").classList.remove("has-sum");
    }
    $("#cartSum").textContent = money(sum);

    if (!cart.length) {
      list.innerHTML = '<p class="empty">Кошик порожній</p>';
      return;
    }
    list.innerHTML = cart
      .map(
        (i, idx) => `
      <div class="cart-item">
        <div>
          <b>${i.title}</b>
          <small>${i.extra} · ${i.unit === "л" ? litersText(i.qty != null ? i.qty : i.kg) : (i.qty != null ? i.qty : i.kg)} ${i.unit || "кг"} × ${money(i.price)}${i.tara ? " · тара " + money(taraCost(i.qty != null ? i.qty : i.kg)) : ""}</small>
        </div>
        <div style="text-align:right">
          <b>${money(payable(i))}</b>
          <div><button data-del="${idx}" style="color:#ff8a8a;font-size:12px;margin-top:6px">прибрати</button></div>
        </div>
      </div>`
      )
      .join("");
    list.querySelectorAll("[data-del]").forEach((b) =>
      b.addEventListener("click", () => {
        cart.splice(+b.dataset.del, 1);
        saveCart();
      })
    );
  }

  $("#orderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!cart.length) return toast("Кошик порожній");
    const fd = new FormData(e.target);
    const type = fd.get("type");
    const sum = Math.round(cart.reduce((s, i) => s + payable(i), 0) * 100) / 100;
    if (type === "delivery" && sum < C.minOrder) {
      return toast("Мінімальне замовлення на доставку — " + C.minOrder + " грн");
    }
    const order = {
      createdAt: new Date().toISOString(),
      name: fd.get("name").trim(),
      phone: fd.get("phone").trim(),
      type,
      address: fd.get("address").trim(),
      comment: fd.get("comment").trim(),
      items: cart.map((i) => {
        if (!i.tara) return i;
        const tara = taraCost(i.qty != null ? i.qty : i.kg);
        return Object.assign({}, i, { extra: i.extra + " · тара " + tara + " грн" });
      }),
      sum,
      status: "new",
    };

    const btn = $("#submitBtn");
    btn.disabled = true;
    btn.textContent = "Надсилаємо…";
    try {
      if (C.orderBotUrl) {
        const res = await fetch(String(C.orderBotUrl).replace(/\/$/, "") + "/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(order),
        });
        if (!res.ok) throw new Error("bot " + res.status);
      } else if (db) {
        await db.collection("orders").add(order);
      } else {
        const all = JSON.parse(localStorage.getItem("kv-orders") || "[]");
        all.push(order);
        localStorage.setItem("kv-orders", JSON.stringify(all));
        console.log("ORDER (локально):", order);
      }
      cart = [];
      saveCart();
      e.target.reset();
      closeAll();
      toast(C.orderBotUrl || db ? "Замовлення прийнято" : "Замовлення збережено локально");
    } catch (err) {
      console.error(err);
      toast("Не вдалося надіслати. Зателефонуйте нам.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Оформити замовлення";
    }
  });
    const orderType = $("#orderForm [name=type]");
  const addressInput = $("#orderForm [name=address]");
  function syncAddress() {
    const pickup = orderType.value === "pickup";
    addressInput.hidden = pickup;
    addressInput.required = !pickup;
    if (pickup) addressInput.value = "";
  }
  orderType.addEventListener("change", syncAddress);
  syncAddress();

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function findCatalogItem(id) {
    const sections = (window.KLESHNEVAR_CATALOG && window.KLESHNEVAR_CATALOG.sections) || [];
    for (const section of sections) {
      const found = section.items.find((item) => item.id === id);
      if (found) return found;
    }
    return null;
  }

  function catalogCard(item) {
    const drink = item.unit === "л";
    const qty = drink
      ? `<div class="qty qty-drink">
            <button type="button" data-step="-0.5">−</button>
            <span class="qty-val">0,5</span>
            <button type="button" data-step="0.5">+</button>
            <span class="meta">л</span>
            <span class="tara-note">6 грн/тара</span>
          </div>`
      : `<div class="qty">
            <button type="button" data-step="-1">−</button>
            <span class="qty-val">1</span>
            <button type="button" data-step="1">+</button>
            <span class="meta">${esc(item.unit)}</span>
          </div>`;
    const half = drink
      ? `<div class="price price-half">${money(item.price / 2)} / 0,5 л</div>`
      : "";
    return `
      <article class="card" data-id="${esc(item.id)}">
        <div class="card-photo" style="background-image:url('${esc(item.photo)}')"></div>
        <div class="card-body">
          <h3>${esc(item.name)}</h3>
          <p class="meta">${esc(item.meta)}</p>
          ${half}
          <div class="price">${money(item.price)} / ${esc(item.unit)}</div>
          ${qty}
          <button class="add-btn add-extra" type="button">Додати в кошик</button>
        </div>
      </article>`;
  }

  function renderCatalog() {
    const sections = (window.KLESHNEVAR_CATALOG && window.KLESHNEVAR_CATALOG.sections) || [];
    sections.forEach((section) => {
      if (section.grouped) {
        const root = document.getElementById(section.id + "Root");
        if (!root) return;
        const order = [];
        const groups = {};
        section.items.forEach((item) => {
          const key = item.group || "Інше";
          if (!groups[key]) {
            groups[key] = [];
            order.push(key);
          }
          groups[key].push(item);
        });
        root.innerHTML = order
          .map(
            (key) => `
            <div class="shop-block">
              <h3>${esc(key)}</h3>
              <div class="grid">${groups[key].map(catalogCard).join("")}</div>
            </div>`
          )
          .join("");
        return;
      }
      const grid = document.getElementById(section.id + "Grid");
      if (grid) grid.innerHTML = section.items.map(catalogCard).join("");
    });
  }

  document.addEventListener("click", (e) => {
    const add = e.target.closest(".add-extra");
    if (!add) return;
    const card = add.closest(".card");
    const item = findCatalogItem(card.dataset.id);
    if (!item) return;
    const drink = card.querySelector(".qty-drink");
    const raw = parseQty(card.querySelector(".qty-val").textContent);
    const qty = drink ? Math.max(0.5, Math.round(raw * 2) / 2) : Math.max(1, Math.round(raw));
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

  renderCatalog();
  initFirebase();
  renderCart();
})();
