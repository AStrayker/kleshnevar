(() => {
  const $ = (s) => document.querySelector(s);
  const header = document.querySelector(".header");
  const onScroll = () => {
    if (header) header.classList.toggle("scrolled", window.scrollY > 40);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const secrets = (window.KLESHNEVAR_SECRETS && window.KLESHNEVAR_SECRETS.firebase) || {};
  if (!secrets.apiKey || !window.firebase) {
    $("#gate").textContent = "Немає конфігурації Firebase.";
    return;
  }
  if (!firebase.apps.length) firebase.initializeApp(secrets);
  const db = firebase.firestore();
  const auth = firebase.auth();
  const storage = firebase.storage();
  let user = null;
  let isAdmin = false;
  let sections = [];
  let photoTarget = "";
  let importPlan = null;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }
  function money(n) {
    return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 }).format(Number(n) || 0) + " грн";
  }
  function say(text) { $("#status").textContent = text; }
  function seed() {
    const shrimpFlavors = ["Том Ям", "Том Кха", "Класичні", "Вершкові", "Часниково-гострі", "Томатний"];
    const shrimpPhotos = {
      "Том Ям": "assets/shrimp-tomyum.jpg",
      "Том Кха": "assets/shrimp-tomkha.jpg",
      "Класичні": "assets/shrimp-classic.jpg",
      "Вершкові": "assets/shrimp-cream.jpg",
      "Часниково-гострі": "assets/shrimp-garlic.jpg",
      "Томатний": "assets/shrimp-tomato.jpg",
    };
    const broths = ["BBQ", "Вершкові", "Класика", "Томатний", "Пікантний / HOT", "Табаско"];
    const brothPhotos = {
      BBQ: "assets/cray-bbq.jpg?v=2",
      "Вершкові": "assets/cray-cream.jpg?v=2",
      "Класика": "assets/cray-classic.jpg?v=2",
      "Томатний": "assets/cray-tomato.jpg?v=2",
      "Пікантний / HOT": "assets/cray-hot.jpg?v=2",
      "Табаско": "assets/cray-tabasco.jpg?v=1",
    };
    const board = (window.KLESHNEVAR_CATALOG && window.KLESHNEVAR_CATALOG.board) || {};
    const sizes = board.crayfishSizes || [
      { id: "M", label: "M", price: 1300, pcs: "30–35 шт/кг" },
      { id: "L", label: "L", price: 1750, pcs: "23–25 шт/кг" },
      { id: "XL", label: "XL", price: 2300, pcs: "15–18 шт/кг" },
      { id: "XXL", label: "XXL", price: 2800, pcs: "10–14 шт/кг" },
    ];
    const shrimpPrice = board.shrimpPrice || 999;
    const catalog = JSON.parse(JSON.stringify((window.KLESHNEVAR_CATALOG && window.KLESHNEVAR_CATALOG.sections) || []));
    return [
      {
        id: "krevetky",
        title: "Креветки",
        items: shrimpFlavors.map((flavor) => ({
          id: "shrimp-" + flavor,
          kind: "shrimp",
          name: "Креветки",
          meta: flavor,
          price: shrimpPrice,
          unit: "кг",
          photo: shrimpPhotos[flavor] || "",
        })).concat([
          { id: "shrimp-sauce-cream", kind: "shrimp", name: "Креветки соус вершковий", meta: "1 кг", price: 1199, unit: "кг", photo: "assets/shrimp-cream.jpg" },
          { id: "shrimp-sauce-tomyum", kind: "shrimp", name: "Креветка соус Том Ям", meta: "1 кг", price: 1199, unit: "кг", photo: "assets/shrimp-tomyum.jpg" },
        ]),
      },
      {
        id: "raky",
        title: "Раки",
        items: broths.map((broth) => ({
          id: "craycard-" + String(broth).toLowerCase().replace(/\s+/g, "-"),
          kind: "cray",
          broth,
          name: "Раки",
          meta: broth,
          price: sizes[0].price,
          unit: "кг",
          photo: brothPhotos[broth] || "",
          sizes: sizes.map((size) => Object.assign({}, size)),
        })),
      },
    ].concat(catalog);
  }
  function dropRoeSection(sections) {
    if (!sections) return;
    for (let i = sections.length - 1; i >= 0; i--) {
      const section = sections[i];
      const title = String(section.title || "").trim();
      if (section.id === "ikra" || title === "Ікра") {
        sections.splice(i, 1);
        continue;
      }
      section.items = (section.items || []).filter((item) => String(item.group || "").trim() !== "Ікра");
    }
  }
  async function loadCatalog() {
    const snap = await db.collection("catalog").doc("live").get();
    const live = snap.exists ? (snap.data().sections || []) : [];
    if (live.length) sections = live;
    else {
      sections = seed();
      say("Показано меню сайту. Перша зміна запише його.");
    }
    dropRoeSection(sections);
    paintRows();
  }
  function formatStock(n) {
    return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 3 }).format(Number(n) || 0);
  }
  function stockNote(item) {
    if (typeof item.stock !== "number" || !Number.isFinite(item.stock)) return "";
    return `<div class="stock-note">залишок ${esc(formatStock(item.stock))}</div>`;
  }
  function priceCell(item) {
    if (item.sizes && item.sizes.length) {
      const lines = item.sizes.map((size, index) => `<div class="variant-price">
          <span class="variant-label">${esc(size.label || size.id || "Розмір")}</span>
          <span class="cell-edit" data-field="size-price" data-index="${index}">${money(size.price)}</span>
          <button type="button" data-drop-size="${esc(item.id)}" data-index="${index}" aria-label="Прибрати розмір">×</button>
        </div>`).join("");
      return `<div class="variant-prices">${lines}<button type="button" class="linkish" data-add-size="${esc(item.id)}">Додати розмір</button></div>${stockNote(item)}`;
    }
    const oldText = item.oldPrice ? "стара " + money(item.oldPrice) : "Стара ціна";
    return `<span class="cell-edit" data-field="price">${money(item.price)}</span><div class="old-price-edit cell-edit" data-field="oldPrice">${esc(oldText)}</div>${stockNote(item)}`;
  }
  function paintRows() {
    const sectionBox = $("#sections");
    if (sectionBox) {
      sectionBox.innerHTML = sections.map((section) =>
        `<div class="section-row${section.hidden ? " is-hidden" : ""}"><b>${esc(section.title || section.id)}</b><button type="button" data-hide-section="${esc(section.id)}">${section.hidden ? "Показати на сайті" : "Сховати з сайту"}</button></div>`
      ).join("");
    }
    const pick = $("#sectionPick");
    const chosen = pick.value;
    pick.innerHTML = sections.map((section) => `<option value="${esc(section.id)}">${esc(section.title || section.id)}</option>`).join("");
    if (chosen) pick.value = chosen;
    const rows = [];
    sections.forEach((section) => {
      (section.items || []).forEach((item) => {
        rows.push(`<tr data-id="${esc(item.id)}" class="${item.hidden ? "row-hidden" : ""}">
          <td><button type="button" class="photo-btn" data-photo="${esc(item.id)}" title="Замінити фото"><img src="${esc(item.photo || "")}" alt=""></button></td>
          <td class="cell-edit" data-field="name">${esc(item.name || "")}</td>
          <td>${priceCell(item)}</td>
          <td class="cell-edit" data-field="unit">${esc(item.unit || "")}</td>
          <td class="cell-edit" data-field="meta">${esc(item.meta || "")}</td>
          <td>${esc(section.title || section.id)}</td>
          <td class="row-actions">
            <button type="button" data-hide="${esc(item.id)}">${item.hidden ? "Показати" : "Сховати"}</button>
            <button type="button" data-del="${esc(item.id)}">Видалити</button>
          </td>
        </tr>`);
      });
    });
    $("#rows").innerHTML = rows.join("") || "<tr><td colspan='7'>Товарів ще немає.</td></tr>";
  }
  function findSectionOf(id) {
    return sections.find((section) => (section.items || []).some((entry) => entry.id === id)) || null;
  }
  async function uploadPhoto(item, file) {
    const ext = ((file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")) || "jpg";
    const ref = storage.ref().child("product-photos/" + item.id + "-" + Date.now() + "." + ext);
    await ref.put(file, { contentType: file.type || "image/jpeg" });
    item.photo = await ref.getDownloadURL();
  }
  function currentValue(item, field, index) {
    if (field === "size-price") {
      const size = item.sizes && item.sizes[index];
      return size ? size.price : "";
    }
    if (field === "oldPrice") return item.oldPrice != null && item.oldPrice !== "" ? item.oldPrice : "";
    return item[field] == null ? "" : item[field];
  }
  function applyPrice(item, field, index, next) {
    if (field === "size-price") {
      if (!item.sizes || !item.sizes[index]) return;
      item.sizes[index].price = next;
      if (index === 0) item.price = next;
      return;
    }
    item.price = next;
    if (item.sizes && item.sizes[0]) item.sizes[0].price = next;
  }
  function beginEdit(cell) {
    if (cell.querySelector("input, select")) return;
    const item = findItem(cell.closest("tr").dataset.id);
    if (!item) return;
    const field = cell.dataset.field;
    const index = Number(cell.dataset.index);
    const previous = String(currentValue(item, field, index));
    const priceField = field === "price" || field === "size-price";
    const oldField = field === "oldPrice";
    const editor = field === "unit" ? document.createElement("select") : document.createElement("input");
    editor.autocomplete = "off";
    if (field === "unit") {
      const units = ["шт", "кг", "г", "л"];
      if (previous && units.indexOf(previous) < 0) units.push(previous);
      units.forEach((unit) => {
        const option = document.createElement("option");
        option.value = unit;
        option.textContent = unit;
        option.selected = unit === previous;
        editor.appendChild(option);
      });
    } else if (priceField || oldField) {
      editor.type = "number";
      editor.min = "0";
      editor.step = "0.01";
      editor.placeholder = oldField ? "Порожнє прибирає знижку" : previous;
      editor.value = oldField ? previous : "";
    } else {
      editor.value = previous;
    }
    cell.replaceChildren(editor);
    editor.focus();
    if (!priceField && editor.select) editor.select();
    let done = false;
    const finish = async () => {
      if (done) return;
      done = true;
      if (oldField) {
        const raw = String(editor.value).trim().replace(",", ".");
        if (!raw) delete item.oldPrice;
        else {
          const next = Number(raw);
          if (!Number.isFinite(next) || next < 0) { paintRows(); return; }
          if (next <= Number(item.price)) {
            delete item.oldPrice;
            say("Стара ціна має бути вищою за нову.");
          } else item.oldPrice = next;
        }
      } else if (priceField) {
        const raw = String(editor.value).trim().replace(",", ".");
        if (!raw) { paintRows(); return; }
        const next = Number(raw);
        if (!Number.isFinite(next) || next < 0) { paintRows(); return; }
        applyPrice(item, field, index, next);
        if (item.oldPrice != null && Number(item.oldPrice) <= next) delete item.oldPrice;
      } else {
        item[field] = String(editor.value || "").trim();
      }
      paintRows();
      try { await save(); }
      catch (err) { console.warn(err); say("Не вдалося зберегти. Задеплойте правила Firestore."); }
    };
    editor.addEventListener("mousedown", (event) => event.stopPropagation());
    editor.addEventListener("blur", finish);
    editor.addEventListener("keydown", (event) => {
      if (event.key === "Enter") { event.preventDefault(); editor.blur(); }
      if (event.key === "Escape") { done = true; paintRows(); }
    });
    if (field === "unit") editor.addEventListener("change", () => editor.blur());
  }
  function findItem(id) {
    for (const section of sections) {
      const item = (section.items || []).find((entry) => entry.id === id);
      if (item) return item;
    }
    return null;
  }
  async function save() {
    await db.collection("catalog").doc("live").set({
      sections,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    say("Збережено");
  }
  let banner = { image: "", link: "", text: "", adminOnly: true };
  function bannerHref(raw) {
    const value = String(raw || "").trim();
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith("/") && !value.startsWith("//")) return value;
    if (value.startsWith("#")) return value;
    return "";
  }
  function paintBannerForm() {
    const form = $("#bannerForm");
    if (!form) return;
    form.link.value = banner.link || "";
    form.text.value = banner.text || "";
    form.adminOnly.checked = banner.adminOnly !== false;
    const preview = $("#bannerPreview");
    if (banner.image) {
      preview.src = banner.image;
      preview.hidden = false;
    } else {
      preview.removeAttribute("src");
      preview.hidden = true;
    }
  }
  async function loadBanner() {
    const snap = await db.collection("catalog").doc("banner").get();
    const data = snap.exists ? snap.data() : {};
    banner = {
      image: String(data.image || ""),
      link: String(data.link || ""),
      text: String(data.text || ""),
      adminOnly: data.adminOnly !== false,
    };
    paintBannerForm();
  }
  async function uploadBannerFile(file) {
    const ext = ((file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")) || "jpg";
    const ref = storage.ref().child("product-photos/home-banner-" + Date.now() + "." + ext);
    await ref.put(file, { contentType: file.type || "image/jpeg" });
    return ref.getDownloadURL();
  }
  async function writeBanner(next) {
    banner = {
      image: String(next.image || ""),
      link: bannerHref(next.link),
      text: String(next.text || "").trim(),
      adminOnly: next.adminOnly !== false,
    };
    await db.collection("catalog").doc("banner").set({
      image: banner.image,
      link: banner.link,
      text: banner.text,
      adminOnly: banner.adminOnly,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    paintBannerForm();
    say(banner.image || banner.text ? "Банер збережено" : "Банер прибрано");
  }
  function pageFile(raw) {
    let path = String(raw || "").trim();
    if (!path) return "";
    try {
      if (/^https?:\/\//i.test(path)) path = new URL(path).pathname;
    } catch (err) {}
    path = path.split("#")[0].split("?")[0];
    return path.split("/").filter(Boolean).pop() || "";
  }
  let statItems = [];
  let statHidden = [];
  function cleanTitle(value) {
    return String(value || "").trim().slice(0, 80);
  }
  function uniquePages(items) {
    const seen = new Set();
    return items.filter((item) => {
      if (!item.file || seen.has(item.file)) return false;
      seen.add(item.file);
      return true;
    });
  }
  async function saveStatPages(items, hidden) {
    statItems = uniquePages(items);
    const listed = new Set(statItems.map((item) => item.file));
    statHidden = Array.from(new Set(hidden.map(pageFile).filter((file) => file && !listed.has(file))));
    await db.collection("stats").doc("pages").set({
      items: statItems,
      hidden: statHidden,
      paths: statItems.map((item) => item.file),
    });
  }
  function paintStats(totals) {
    $("#stats").innerHTML = statItems.map((item) => `<div class="stat-card" data-file="${esc(item.file)}"><input class="stat-title" value="${esc(item.title)}" placeholder="Назва" /><input class="stat-file" value="${esc(item.file)}" placeholder="nova.html" /><a class="stat-open" href="https://kleshnevar.online/${esc(item.file)}" target="_blank" rel="noopener">kleshnevar.online/${esc(item.file)}</a><div class="stat-actions"><span>${totals[item.file] || 0} візитів</span><button type="button" class="btn btn-ghost" data-save-page>Зберегти</button><button type="button" class="btn btn-ghost" data-drop-page>Видалити</button></div></div>`).join("") || "<p class='meta'>Поки немає сторінок</p>";
  }
  async function loadStats() {
    const cfg = await db.collection("stats").doc("pages").get();
    const data = cfg.exists ? cfg.data() : {};
    const days = await db.collection("statsDays").get();
    const totals = {};
    days.forEach((doc) => {
      const counts = doc.data().counts || {};
      Object.keys(counts).forEach((path) => {
        const file = pageFile(path);
        if (!file) return;
        totals[file] = (totals[file] || 0) + Number(counts[path] || 0);
      });
    });
    let hidden = Array.isArray(data.hidden) ? data.hidden.map(pageFile).filter(Boolean) : [];
    let items = [];
    if (Array.isArray(data.items)) {
      items = data.items.map((item) => ({
        file: pageFile(item && item.file),
        title: cleanTitle(item && item.title),
      })).filter((item) => item.file);
    } else {
      const legacy = (Array.isArray(data.paths) ? data.paths : []).map(pageFile).filter(Boolean);
      items = Array.from(new Set(["index2.html", "link1.html"].concat(legacy))).map((file) => ({ file, title: "" }));
    }
    items = uniquePages(items);
    Object.keys(totals).forEach((file) => {
      if (hidden.includes(file) || items.some((item) => item.file === file)) return;
      items.push({ file, title: "" });
    });
    hidden = hidden.filter((file) => !items.some((item) => item.file === file));
    const nextPaths = items.map((item) => item.file);
    const stored = Array.isArray(data.items) ? data.items : [];
    const storedHidden = Array.isArray(data.hidden) ? data.hidden.map(pageFile).filter(Boolean) : [];
    const storedPaths = Array.isArray(data.paths) ? data.paths.map(pageFile) : [];
    const changed = !Array.isArray(data.items)
      || stored.length !== items.length
      || items.some((item, index) => pageFile(stored[index] && stored[index].file) !== item.file || cleanTitle(stored[index] && stored[index].title) !== item.title)
      || storedHidden.length !== hidden.length
      || hidden.some((file, index) => storedHidden[index] !== file)
      || storedPaths.length !== nextPaths.length
      || nextPaths.some((file, index) => storedPaths[index] !== file);
    if (changed) {
      try { await saveStatPages(items, hidden); }
      catch (err) { console.warn(err); statItems = items; statHidden = hidden; }
    } else {
      statItems = items;
      statHidden = hidden;
    }
    paintStats(totals);
  }
  async function loadAdmins() {
    const snap = await db.collection("admins").get();
    $("#admins").innerHTML = snap.docs.map((doc) => `<div class="admin-row">${esc((doc.data() && doc.data().email) || doc.id)}</div>`).join("") || "<p class='meta'>Поки немає</p>";
  }
  function showPanel(mode) {
    $("#loginBox").hidden = mode !== "login";
    $("#panel").hidden = mode !== "admin";
    $("#gate").hidden = mode === "admin";
    $("#leaveBtn").hidden = mode === "login" || mode === "admin";
  }
  auth.onAuthStateChanged(async (person) => {
    user = person;
    if (!person) {
      isAdmin = false;
      showPanel("login");
      $("#gate").textContent = "Увійдіть, щоб відкрити адмінку.";
      return;
    }
    showPanel("checking");
    $("#gate").hidden = false;
    $("#gate").textContent = "Перевіряємо права…";
    try {
      const adminDoc = await db.collection("admins").doc(person.uid).get();
      isAdmin = adminDoc.exists;
    } catch (err) {
      console.warn(err);
      isAdmin = false;
      showPanel("denied");
      $("#gate").textContent = "Вхід виконано, але права адміністратора прочитати не вдалося. Задеплойте правила Firestore.";
      return;
    }
    if (!isAdmin) {
      showPanel("denied");
      $("#gate").textContent = "Акаунт " + (person.email || "") + " не є адміністратором. Адміна додають у Firebase, у колекції admins.";
      return;
    }
    showPanel("admin");
    try {
      await loadCatalog();
      await loadBanner();
      await loadStats();
      await loadAdmins();
    } catch (err) {
      console.warn(err);
      say("Не вдалося завантажити меню.");
    }
  });
  $("#loginBox").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await auth.signInWithEmailAndPassword(String(fd.get("email")).trim(), String(fd.get("password")));
    } catch (err) {
      $("#authError").textContent = "Не вдалося увійти";
    }
  });
  $("#googleBtn").addEventListener("click", () => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(() => {
    $("#authError").textContent = "Google-вхід не вдався. Перевірте, що він увімкнений у Firebase.";
  }));
  $("#resetPass").addEventListener("click", async () => {
    const email = $("#loginBox [name=email]").value.trim();
    if (!email) { $("#authError").textContent = "Вкажіть email"; return; }
    try {
      await auth.sendPasswordResetEmail(email);
      $("#authError").textContent = "Лист для нового пароля надіслано";
    } catch (err) {
      $("#authError").textContent = "Не вдалося надіслати лист";
    }
  });
  $("#logoutBtn").addEventListener("click", () => auth.signOut());
  $("#leaveBtn").addEventListener("click", () => auth.signOut());
  $("#publishBtn").addEventListener("click", async () => {
    if (sections.length) {
      say("Меню вже опубліковане. Зміни робіть у таблиці або на index2.");
      return;
    }
    sections = seed();
    try {
      await save();
      paintRows();
    } catch (err) {
      console.warn(err);
      say("Не вдалося опублікувати. Задеплойте правила Firestore.");
    }
  });
  const sectionBox = $("#sections");
  if (sectionBox) sectionBox.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-hide-section]");
    if (!btn) return;
    const section = sections.find((entry) => entry.id === btn.dataset.hideSection);
    if (!section) return;
    section.hidden = !section.hidden;
    paintRows();
    try { await save(); } catch (err) { console.warn(err); say("Не вдалося зберегти."); }
  });
  $("#rows").addEventListener("click", async (e) => {
    const photoBtn = e.target.closest("[data-photo]");
    if (photoBtn) {
      photoTarget = photoBtn.dataset.photo;
      $("#photoFile").click();
      return;
    }
    const hideBtn = e.target.closest("[data-hide]");
    if (hideBtn) {
      const item = findItem(hideBtn.dataset.hide);
      if (!item) return;
      item.hidden = !item.hidden;
      paintRows();
      try { await save(); } catch (err) { console.warn(err); say("Не вдалося зберегти."); }
      return;
    }
    const delBtn = e.target.closest("[data-del]");
    if (delBtn) {
      const item = findItem(delBtn.dataset.del);
      const section = findSectionOf(delBtn.dataset.del);
      if (!item || !section || !confirm("Видалити «" + (item.name || "") + "»?")) return;
      section.items = section.items.filter((entry) => entry.id !== item.id);
      paintRows();
      try { await save(); } catch (err) { console.warn(err); say("Не вдалося зберегти."); }
      return;
    }
    const dropSize = e.target.closest("[data-drop-size]");
    if (dropSize) {
      const item = findItem(dropSize.dataset.dropSize);
      const index = Number(dropSize.dataset.index);
      if (!item || !item.sizes || !item.sizes[index]) return;
      const label = item.sizes[index].label || "розмір";
      if (!confirm("Прибрати розмір «" + label + "»?")) return;
      item.sizes.splice(index, 1);
      if (item.sizes[0]) item.price = item.sizes[0].price;
      paintRows();
      try { await save(); } catch (err) { console.warn(err); say("Не вдалося зберегти."); }
      return;
    }
    const addSize = e.target.closest("[data-add-size]");
    if (addSize) {
      const item = findItem(addSize.dataset.addSize);
      if (!item) return;
      item.sizes = item.sizes || [];
      item.sizes.push({ id: "s" + Date.now(), label: "Новий", pcs: "", price: Number(item.price) || 0 });
      paintRows();
      try { await save(); } catch (err) { console.warn(err); say("Не вдалося зберегти."); }
      return;
    }
    const cell = e.target.closest("[data-field]");
    if (cell) beginEdit(cell);
  });
  $("#photoFile").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    const item = findItem(photoTarget);
    e.target.value = "";
    if (!file || !item) return;
    try {
      await uploadPhoto(item, file);
      paintRows();
      await save();
    } catch (err) {
      console.warn(err);
      say("Не вдалося замінити фото.");
    }
  });
  $("#addForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const section = sections.find((entry) => entry.id === fd.get("section")) || sections[0];
    if (!section) { say("Немає розділу для товару"); return; }
    const price = Number(fd.get("price"));
    const oldRaw = String(fd.get("oldPrice") || "").trim().replace(",", ".");
    const item = {
      id: "item-" + Date.now(),
      name: String(fd.get("name") || "").trim(),
      price,
      unit: String(fd.get("unit") || "шт"),
      meta: String(fd.get("meta") || "").trim(),
      photo: "",
    };
    if (oldRaw) {
      const oldPrice = Number(oldRaw);
      if (!Number.isFinite(oldPrice) || oldPrice <= price) {
        say("Стара ціна має бути вищою за нову.");
        return;
      }
      item.oldPrice = oldPrice;
    }
    section.items = section.items || [];
    section.items.push(item);
    const file = e.target.file.files && e.target.file.files[0];
    try {
      if (file) await uploadPhoto(item, file);
      await save();
      e.target.reset();
      paintRows();
    } catch (err) {
      console.warn(err);
      say("Товар додано локально, але зберегти не вдалося.");
      paintRows();
    }
  });
  $("#bannerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const link = String(fd.get("link") || "").trim();
    if (link && !bannerHref(link)) {
      say("Посилання має починатися з https:// або з /");
      return;
    }
    const next = { image: banner.image, link, text: String(fd.get("text") || ""), adminOnly: e.target.adminOnly.checked };
    const file = e.target.file.files && e.target.file.files[0];
    try {
      if (file) next.image = await uploadBannerFile(file);
      if (!next.image && !String(next.text || "").trim()) {
        say("Додайте картинку або текст.");
        return;
      }
      await writeBanner(next);
      e.target.file.value = "";
    } catch (err) {
      console.warn(err);
      say("Не вдалося зберегти банер. Картинка має бути до 5 МБ.");
    }
  });
  $("#bannerClear").addEventListener("click", async () => {
    try {
      await writeBanner({ image: "", link: "", text: "", adminOnly: true });
      $("#bannerForm").reset();
    } catch (err) {
      console.warn(err);
      say("Не вдалося прибрати банер.");
    }
  });
  $("#pageForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const path = pageFile(form.get("path"));
    if (!path) {
      say("Вкажіть файл сторінки, наприклад nova.html.");
      return;
    }
    const items = statItems.filter((item) => item.file !== path).concat({ file: path, title: cleanTitle(form.get("title")) });
    const hidden = statHidden.filter((file) => file !== path);
    await saveStatPages(items, hidden);
    e.target.reset();
    await loadStats();
    say("Сторінку додано. Скопіюйте код нижче у файл " + path + ".");
  });
  $("#stats").addEventListener("click", async (e) => {
    const card = e.target.closest(".stat-card");
    if (!card) return;
    const oldFile = card.dataset.file || "";
    const title = cleanTitle(card.querySelector(".stat-title").value);
    if (e.target.closest("[data-drop-page]")) {
      const label = title || oldFile;
      if (!confirm("Прибрати «" + label + "» зі списку?")) return;
      try {
        await saveStatPages(statItems.filter((item) => item.file !== oldFile), statHidden.concat(oldFile));
        await loadStats();
        say("Сторінку прибрано зі списку. Старі візити лишаються в базі.");
      } catch (err) {
        console.warn(err);
        say("Не вдалося прибрати сторінку.");
      }
      return;
    }
    if (!e.target.closest("[data-save-page]")) return;
    const file = pageFile(card.querySelector(".stat-file").value);
    if (!file) {
      say("Вкажіть файл сторінки, наприклад nova.html.");
      return;
    }
    const items = [];
    statItems.forEach((item) => {
      if (item.file === file && item.file !== oldFile) return;
      if (item.file === oldFile) items.push({ file, title });
      else items.push(item);
    });
    const hidden = statHidden.filter((name) => name !== file);
    if (file !== oldFile) hidden.push(oldFile);
    try {
      await saveStatPages(items, hidden);
      await loadStats();
      say("Сторінку оновлено.");
    } catch (err) {
      console.warn(err);
      say("Не вдалося зберегти сторінку.");
    }
  });
  $("#copyTrack").addEventListener("click", async () => {
    const text = $("#trackCode").value;
    try {
      await navigator.clipboard.writeText(text);
      say("Код скопійовано.");
    } catch (err) {
      $("#trackCode").focus();
      $("#trackCode").select();
      say("Виділіть код і скопіюйте його.");
    }
  });
  function normName(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[’`´]/g, "'")
      .replace(/[«»]/g, '"')
      .replace(/\s+/g, " ")
      .trim();
  }
  function decodeXml(value) {
    return String(value || "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
      .replace(/&amp;/g, "&");
  }
  async function inflateRaw(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function readZip(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const files = {};
    let offset = 0;
    while (offset + 30 <= bytes.length) {
      if (view.getUint32(offset, true) !== 0x04034b50) break;
      const method = view.getUint16(offset + 8, true);
      const size = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const nameAt = offset + 30;
      const name = new TextDecoder().decode(bytes.subarray(nameAt, nameAt + nameLen));
      const dataAt = nameAt + nameLen + extraLen;
      if (!size || dataAt + size > bytes.length) throw new Error("zip");
      const slice = bytes.subarray(dataAt, dataAt + size);
      let raw = slice;
      if (method === 8) raw = await inflateRaw(slice);
      else if (method !== 0) throw new Error("zip");
      files[name] = new TextDecoder("utf-8").decode(raw);
      offset = dataAt + size;
    }
    return files;
  }
  function sharedStrings(xml) {
    const out = [];
    String(xml || "").split(/<si\b/).slice(1).forEach((chunk) => {
      const texts = [];
      const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
      let match;
      while ((match = re.exec(chunk))) texts.push(decodeXml(match[1]));
      out.push(texts.join(""));
    });
    return out;
  }
  function sheetRows(xml, strings) {
    const rows = [];
    const re = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let match;
    while ((match = re.exec(xml || ""))) {
      const cells = {};
      const cellRe = /<c\b([^>]*?)\/>|<c\b([^>]*)>([\s\S]*?)<\/c>/g;
      let cell;
      while ((cell = cellRe.exec(match[1]))) {
        const attrs = cell[1] || cell[2] || "";
        const body = cell[3] || "";
        const ref = (attrs.match(/\br="([A-Z]+)/) || [])[1] || "";
        if (!ref) continue;
        const kind = (attrs.match(/\bt="([^"]+)"/) || [])[1] || "";
        let value = "";
        if (kind === "inlineStr") {
          const texts = [];
          const textRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
          let text;
          while ((text = textRe.exec(body))) texts.push(decodeXml(text[1]));
          value = texts.join("");
        } else {
          const raw = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1] || "";
          value = kind === "s" ? (strings[Number(raw)] || "") : raw;
        }
        cells[ref] = value;
      }
      rows.push(cells);
    }
    return rows;
  }
  function workbookTable(files) {
    const strings = sharedStrings(files["xl/sharedStrings.xml"] || "");
    const sheetName = Object.keys(files).find((name) => /xl\/worksheets\/sheet\d+\.xml$/.test(name));
    if (!sheetName) throw new Error("sheet");
    const rows = sheetRows(files[sheetName], strings);
    const headerIndex = rows.findIndex((row) => Object.keys(row).some((key) => normName(row[key]) === "назва"));
    if (headerIndex < 0) throw new Error("header");
    return { header: rows[headerIndex], body: rows.slice(headerIndex + 1) };
  }
  function columnNamed(header, label) {
    const want = normName(label);
    return Object.keys(header).find((key) => normName(header[key]) === want) || "";
  }
  function stockColumn(header) {
    const exact = ["залишок", "залишки", "остаток", "остатки", "кількість", "количество", "к-сть", "к-ть", "stock", "qty"];
    const keys = Object.keys(header);
    const hit = keys.find((key) => exact.indexOf(normName(header[key])) >= 0);
    if (hit) return hit;
    return keys.find((key) => {
      const name = normName(header[key]);
      return name.indexOf("залишок") >= 0 || name.indexOf("остаток") >= 0;
    }) || "";
  }
  function productsFromFiles(files) {
    const table = workbookTable(files);
    const nameCol = columnNamed(table.header, "Назва");
    const priceCol = columnNamed(table.header, "Ціна");
    const categoryCol = columnNamed(table.header, "Категорія");
    const typeCol = columnNamed(table.header, "Тип");
    if (!nameCol || !priceCol) throw new Error("header");
    const products = [];
    table.body.forEach((row) => {
      const name = String(row[nameCol] || "").trim();
      if (!name) return;
      const type = typeCol ? String(row[typeCol] || "").trim() : "";
      if (type && normName(type) !== "товар") return;
      const price = Number(String(row[priceCol] || "").replace(",", "."));
      if (!Number.isFinite(price)) return;
      products.push({
        name,
        category: categoryCol ? String(row[categoryCol] || "").trim() : "",
        price,
      });
    });
    return products;
  }
  function stocksFromFiles(files) {
    const table = workbookTable(files);
    const nameCol = columnNamed(table.header, "Назва");
    const stockCol = stockColumn(table.header);
    const typeCol = columnNamed(table.header, "Тип");
    if (!nameCol) throw new Error("header");
    if (!stockCol) return null;
    const rows = [];
    table.body.forEach((row) => {
      const name = String(row[nameCol] || "").trim();
      if (!name) return;
      const type = typeCol ? String(row[typeCol] || "").trim() : "";
      if (type && normName(type) !== "товар") return;
      const raw = String(row[stockCol] == null ? "" : row[stockCol]).trim();
      if (!raw) return;
      const stock = Number(raw.replace(/\s/g, "").replace(",", "."));
      if (!Number.isFinite(stock)) return;
      rows.push({ name, stock });
    });
    return rows;
  }
  function excludedProduct(name, category) {
    const cat = normName(category);
    const title = normName(name);
    if (cat === "тара") return true;
    if (/(^|[^a-zа-яіїєґ])пакет/.test(title)) return true;
    if (/наклей|стікер|стикер|етикетк/.test(title)) return true;
    if (/(^|[^a-zа-яіїєґ])тара([^a-zа-яіїєґ]|$)/.test(title)) return true;
    return false;
  }
  function shopGroup(category) {
    const cat = normName(category);
    if (cat === "газовані напої" || cat === "холодні напої" || cat === "пиво") return "Напої";
    if (cat === "попкорн та солодка вата") return "Снек";
    return category || "Інше";
  }
  function packMeta(name) {
    const match = String(name).match(/(\d+(?:[.,]\d+)?)\s*(кг|г|мл|л)(?![а-яіїєґa-z])/i);
    if (!match) return "";
    return match[1].replace(".", ",") + " " + match[2].toLowerCase();
  }
  function fieldsForNew(row) {
    const pack = packMeta(row.name);
    if (pack) return { unit: "шт", meta: pack };
    const weighed = ["риба", "рибка", "морепродукти", "ікра", "м'ясні слайси", "сир", "арахіс"];
    if (weighed.indexOf(normName(row.category)) >= 0) return { unit: "100 г", meta: "100-150 гр" };
    return { unit: "шт", meta: "" };
  }
  function foldName(value) {
    return normName(value)
      .replace(/прінглс/g, "pringles")
      .replace(/кока-кола|кока кола/g, "coca-cola")
      .replace(/кофе/g, "кава")
      .replace(/коктель/g, "коктейль")
      .replace(/міні/g, "mini")
      .replace(/["']/g, " ")
      .replace(/[^a-zа-яіїєґ0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function nameTokens(value) {
    return foldName(value).split(" ").filter((part) => part.length > 1 && !/^\d+$/.test(part));
  }
  function similarItem(name) {
    const left = nameTokens(name);
    if (!left.length) return "";
    let best = "";
    let bestScore = 0;
    sections.forEach((section) => {
      (section.items || []).forEach((item) => {
        const right = nameTokens(item.name);
        if (!right.length) return;
        const set = new Set(right);
        const shared = left.filter((part) => set.has(part)).length;
        const union = new Set(left.concat(right)).size;
        const score = union ? shared / union : 0;
        if (score > bestScore) {
          bestScore = score;
          best = item.name || "";
        }
      });
    });
    return bestScore >= 0.6 ? best : "";
  }
  function itemsByName() {
    const byName = new Map();
    sections.forEach((section) => {
      (section.items || []).forEach((item) => {
        const key = normName(item.name);
        const list = byName.get(key) || [];
        list.push(item);
        byName.set(key, list);
      });
    });
    return byName;
  }
  function isShowcase(section) {
    return section.id === "vitryna" || normName(section.title) === "вітрина";
  }
  function missingShowcase(used) {
    const missing = [];
    sections.forEach((section) => {
      if (!isShowcase(section)) return;
      (section.items || []).forEach((item) => {
        if (used.has(item)) return;
        missing.push({ key: "m" + missing.length, item });
      });
    });
    return missing;
  }
  function weighedCategory(category) {
    return ["риба", "рибка", "морепродукти", "ікра", "м'ясні слайси", "сир", "арахіс"].indexOf(normName(category)) >= 0;
  }
  function weighedUnit(unit) {
    const value = normName(unit);
    return value === "100 г" || value === "г" || value === "кг" || value === "1 кг" || value === "1000 г";
  }
  function showBasis(name, category, item) {
    if (packMeta(name)) return false;
    if (item) return weighedUnit(item.unit);
    return weighedCategory(category);
  }
  function basisDefault(item) {
    const value = normName(item && item.unit);
    if (value === "кг" || value === "1 кг" || value === "1000 г") return "1000";
    return "100";
  }
  function basisSelect(key, selected) {
    return '<select class="import-basis" data-basis="' + esc(key) + '" aria-label="За яку вагу ціна">'
      + '<option value="100"' + (selected === "1000" ? "" : " selected") + ">за 100 г</option>"
      + '<option value="1000"' + (selected === "1000" ? " selected" : "") + ">за 1000 г</option>"
      + "</select>";
  }
  function basisChoice(key) {
    const node = document.querySelector("#importBody select[data-basis='" + key + "']");
    if (!node) return "";
    return node.value === "1000" ? "1000" : "100";
  }
  function applyBasis(item, basis, isNew) {
    if (basis === "1000") {
      item.unit = "кг";
      if (isNew || normName(item.meta) === "100-150 гр") item.meta = "";
      return;
    }
    if (basis === "100") {
      item.unit = "100 г";
      if (isNew) item.meta = "100-150 гр";
    }
  }
  function importRow(key, checked, titleHtml, priceHtml, basisHtml) {
    return '<div class="import-row"><label><input type="checkbox" value="' + esc(key) + '"' + (checked ? " checked" : "") + " /><span>" + titleHtml + "</span></label>"
      + (basisHtml || "<span></span>")
      + '<span class="import-price">' + priceHtml + "</span></div>";
  }
  function planImport(products) {
    const byName = itemsByName();
    const used = new Set();
    const changes = [];
    const fresh = [];
    const steady = [];
    let skipped = 0;
    let same = 0;
    products.forEach((product) => {
      if (excludedProduct(product.name, product.category)) {
        skipped += 1;
        return;
      }
      const hits = (byName.get(normName(product.name)) || []).filter((item) => !used.has(item));
      if (!hits.length) {
        fresh.push(Object.assign({ key: "n" + fresh.length }, product));
        return;
      }
      hits.forEach((item) => {
        used.add(item);
        const old = Number(item.price);
        const blocked = !!(item.sizes && item.sizes.length);
        if (!blocked && Number.isFinite(old) && Math.abs(old - product.price) <= 0.009) {
          if (showBasis(product.name, product.category, item)) {
            steady.push({ key: "w" + steady.length, item, name: product.name, price: product.price, old });
          } else {
            same += 1;
          }
          return;
        }
        changes.push({
          key: "c" + changes.length,
          item,
          name: product.name,
          price: product.price,
          old,
          blocked,
        });
      });
    });
    return { mode: "prices", changes, fresh, steady, missing: missingShowcase(used), skipped, same };
  }
  function planStock(rows) {
    const byName = itemsByName();
    const used = new Set();
    const matched = [];
    const unknown = [];
    let skipped = 0;
    rows.forEach((row) => {
      if (excludedProduct(row.name, "")) {
        skipped += 1;
        return;
      }
      const hits = (byName.get(normName(row.name)) || []).filter((item) => !used.has(item));
      if (!hits.length) {
        unknown.push(row);
        return;
      }
      hits.forEach((item) => {
        used.add(item);
        matched.push({ key: "s" + matched.length, item, name: row.name, stock: row.stock });
      });
    });
    return { mode: "stock", matched, unknown, missing: missingShowcase(used), skipped };
  }
  function ensureVitryna() {
    let section = sections.find((entry) => entry.id === "vitryna")
      || sections.find((entry) => normName(entry.title) === "вітрина");
    if (section) return section;
    section = { id: "vitryna", title: "Вітрина", items: [] };
    sections.push(section);
    return section;
  }
  function closeImport() {
    importPlan = null;
    $("#importModal").hidden = true;
    $("#importBody").innerHTML = "";
    document.body.style.overflow = "";
  }
  function setChecks(prefix, on) {
    document.querySelectorAll("#importBody input[type=checkbox]").forEach((input) => {
      if (input.value.indexOf(prefix) === 0) input.checked = on;
    });
  }
  function setImportChrome(mode) {
    const stock = mode === "stock";
    $("#importTitle").textContent = stock ? "Залишки з Poster" : "Позиції і ціни";
    $("#importPriceLinks").hidden = stock;
    $("#importStockLinks").hidden = !stock;
    $("#importPriceActions").hidden = stock;
    $("#importStockActions").hidden = !stock;
  }
  function noteImport(text) {
    $("#importSummary").textContent = text;
    say(text);
  }
  async function finishSaved() {
    try {
      await save();
      const done = importPlan.done;
      closeImport();
      say(done);
    } catch (err) {
      console.warn(err);
      noteImport("Зміни на екрані є, але зберегти не вдалося. Натисніть ще раз.");
    }
  }
  function openImport(plan) {
    importPlan = plan;
    setImportChrome("prices");
    const prices = plan.changes.filter((row) => !row.blocked);
    const blocked = plan.changes.filter((row) => row.blocked);
    const parts = [];
    parts.push('<div class="import-block"><h3>Зміна ціни (' + prices.length + ")</h3>");
    if (!prices.length) parts.push('<p class="meta">Немає.</p>');
    prices.forEach((row) => {
      const basisOn = showBasis(row.item.name || row.name, "", row.item);
      const hint = basisOn ? '<span class="import-hint">Сума з файлу. Оберіть, за 100 г чи за 1000 г.</span>' : "";
      parts.push(importRow(row.key, true, esc(row.item.name || row.name) + hint, money(row.old) + " → " + money(row.price), basisOn ? basisSelect(row.key, basisDefault(row.item)) : ""));
    });
    parts.push("</div>");
    if (blocked.length) {
      parts.push('<div class="import-block"><h3>Кілька розмірів (' + blocked.length + ")</h3>");
      blocked.forEach((row) => {
        parts.push('<p class="meta">' + esc(row.item.name || "") + ": файл не змінює ціни розмірів.</p>");
      });
      parts.push("</div>");
    }
    parts.push('<div class="import-block"><h3>Нові позиції (' + plan.fresh.length + ")</h3>");
    if (!plan.fresh.length) parts.push('<p class="meta">Немає.</p>');
    plan.fresh.forEach((row) => {
      const basisOn = showBasis(row.name, row.category, null);
      const fields = fieldsForNew(row);
      const like = similarItem(row.name);
      const hint = like ? '<span class="import-hint">Схоже на «' + esc(like) + "». Не ставте галочку, якщо це той самий товар.</span>" : "";
      const where = esc(shopGroup(row.category)) + (basisOn ? "" : " · " + esc(fields.unit) + (fields.meta ? " · " + esc(fields.meta) : ""));
      parts.push(importRow(row.key, false, esc(row.name) + hint + '<span class="import-hint">' + where + "</span>", money(row.price), basisOn ? basisSelect(row.key, "100") : ""));
    });
    parts.push("</div>");
    if (plan.steady.length) {
      parts.push('<div class="import-block"><h3>Ціна та сама (' + plan.steady.length + ")</h3>");
      parts.push('<p class="meta">Сума збігається. Галочка змінює вагу ціни: за 100 г або за 1000 г. «Оновити всі ціни» ці рядки не чіпає.</p>');
      plan.steady.forEach((row) => {
        parts.push(importRow(row.key, false, esc(row.item.name || row.name), money(row.price), basisSelect(row.key, basisDefault(row.item))));
      });
      parts.push("</div>");
    }
    const absent = plan.source === "poster" ? "Немає в Poster" : "Немає у файлі";
    parts.push('<div class="import-block"><h3>' + absent + " (" + plan.missing.length + ")</h3>");
    parts.push('<p class="meta">Ці позиції вітрини є в меню і відсутні в новому списку. Галочка сховає їх кнопкою «Оновити обрані».</p>');
    if (!plan.missing.length) parts.push('<p class="meta">Немає.</p>');
    plan.missing.forEach((row) => {
      const hidden = row.item.hidden ? '<span class="import-hint">Уже сховано</span>' : "";
      const unit = row.item.unit ? " / " + esc(row.item.unit) : "";
      parts.push(importRow(row.key, false, esc(row.item.name || "") + hidden, money(row.item.price) + unit, ""));
    });
    parts.push("</div>");
    $("#importSummary").textContent = "Тару, наклейки і пакети пропущено: " + plan.skipped + ". Без змін: " + plan.same + ". Ціна та сама, можна змінити вагу: " + plan.steady.length + ". " + absent + ": " + plan.missing.length + ".";
    $("#importBody").innerHTML = parts.join("");
    $("#importAll").disabled = !prices.length;
    document.body.style.overflow = "hidden";
    $("#importModal").hidden = false;
  }
  function openStock(plan) {
    importPlan = plan;
    setImportChrome("stock");
    const parts = [];
    parts.push('<div class="import-block"><h3>Залишок (' + plan.matched.length + ")</h3>");
    if (!plan.matched.length) parts.push('<p class="meta">Немає збігів з меню.</p>');
    plan.matched.forEach((row) => {
      let label = formatStock(row.stock);
      if (typeof row.item.stock === "number" && Number.isFinite(row.item.stock) && Math.abs(row.item.stock - row.stock) > 0.0001) {
        label = formatStock(row.item.stock) + " → " + label;
      }
      parts.push(importRow(row.key, true, esc(row.item.name || row.name), esc(label), ""));
    });
    parts.push("</div>");
    parts.push('<div class="import-block"><h3>Немає в меню (' + plan.unknown.length + ")</h3>");
    if (!plan.unknown.length) parts.push('<p class="meta">Немає.</p>');
    plan.unknown.forEach((row) => {
      parts.push('<p class="meta">' + esc(row.name) + " · " + esc(formatStock(row.stock)) + "</p>");
    });
    parts.push("</div>");
    parts.push('<div class="import-block"><h3>Немає у файлі (' + plan.missing.length + ")</h3>");
    parts.push('<p class="meta">Ці позиції вітрини є в меню і відсутні в файлі залишків. Тут вони лише для перегляду.</p>');
    if (!plan.missing.length) parts.push('<p class="meta">Немає.</p>');
    plan.missing.forEach((row) => {
      const unit = row.item.unit ? " / " + esc(row.item.unit) : "";
      parts.push('<p class="meta">' + esc(row.item.name || "") + " · " + money(row.item.price) + unit + "</p>");
    });
    parts.push("</div>");
    $("#importSummary").textContent = "Збіглося: " + plan.matched.length + ". Немає в меню: " + plan.unknown.length + ". Немає у файлі: " + plan.missing.length + ". Тару, наклейки і пакети пропущено: " + plan.skipped + ".";
    $("#importBody").innerHTML = parts.join("");
    $("#stockApply").disabled = !plan.matched.length;
    document.body.style.overflow = "hidden";
    $("#importModal").hidden = false;
  }
  async function applyImport(mode) {
    if (!importPlan || importPlan.mode === "stock") return;
    if (importPlan.applied) {
      await finishSaved();
      return;
    }
    const chosen = new Set(Array.from(document.querySelectorAll("#importBody input:checked")).map((input) => input.value));
    const priceRows = importPlan.changes.filter((row) => !row.blocked && (mode === "all" || chosen.has(row.key)));
    const newRows = mode === "all" ? [] : importPlan.fresh.filter((row) => chosen.has(row.key));
    const weightRows = mode === "all" ? [] : (importPlan.steady || []).filter((row) => chosen.has(row.key));
    const hideRows = mode === "all" ? [] : importPlan.missing.filter((row) => chosen.has(row.key));
    if (!priceRows.length && !newRows.length && !weightRows.length && !hideRows.length) {
      noteImport("Нічого не обрано.");
      return;
    }
    let question = mode === "all"
      ? "Оновити ціни у " + priceRows.length + " позицій?"
      : ["Ціни: " + priceRows.length, "Нові: " + newRows.length, "Вага: " + weightRows.length, "Сховати відсутні: " + hideRows.length].join(". ") + ". Продовжити?";
    if (priceRows.concat(newRows, weightRows).some((row) => basisChoice(row.key))) question += " Сума з файлу запишеться як є, за 100 г або за 1000 г.";
    if (!confirm(question)) return;
    priceRows.concat(weightRows).forEach((row) => {
      row.item.price = row.price;
      applyBasis(row.item, basisChoice(row.key), false);
    });
    if (newRows.length) {
      const section = ensureVitryna();
      section.items = section.items || [];
      newRows.forEach((row, index) => {
        const fields = fieldsForNew(row);
        const item = {
          id: "item-" + Date.now().toString(36) + "-" + index,
          name: row.name,
          price: row.price,
          unit: fields.unit,
          meta: fields.meta,
          group: shopGroup(row.category),
          photo: "",
        };
        applyBasis(item, basisChoice(row.key), true);
        section.items.push(item);
      });
    }
    hideRows.forEach((row) => { row.item.hidden = true; });
    importPlan.applied = true;
    importPlan.done = "Оновлено цін: " + priceRows.length + ". Додано: " + newRows.length + ". Вагу змінено: " + weightRows.length + ". Сховано: " + hideRows.length + ".";
    paintRows();
    await finishSaved();
  }
  async function applyStock() {
    if (!importPlan || importPlan.mode !== "stock") return;
    if (importPlan.applied) {
      await finishSaved();
      return;
    }
    const chosen = new Set(Array.from(document.querySelectorAll("#importBody input:checked")).map((input) => input.value));
    const rows = importPlan.matched.filter((row) => chosen.has(row.key));
    if (!rows.length) {
      noteImport("Нічого не обрано.");
      return;
    }
    if (!confirm("Записати залишок у " + rows.length + " позицій?")) return;
    rows.forEach((row) => { row.item.stock = row.stock; });
    importPlan.applied = true;
    importPlan.done = "Залишок записано: " + rows.length + ".";
    paintRows();
    await finishSaved();
  }
  $("#posterBtn").addEventListener("click", () => {
    const menu = $("#posterMenu");
    menu.hidden = !menu.hidden;
    $("#posterBtn").setAttribute("aria-expanded", menu.hidden ? "false" : "true");
  });
  async function pullPoster() {
    if (!user) {
      say("Увійдіть ще раз.");
      return;
    }
    const button = $("#importBtn");
    button.disabled = true;
    say("Завантажую позиції з Poster…");
    try {
      const token = await user.getIdToken();
      const res = await fetch("https://kleshnevartelegrambot-production.up.railway.app/poster/menu", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok || !Array.isArray(data.products)) {
        const reason = data && data.reason;
        if (reason === "token") say("На сервері ще немає токена Poster. У Railway додайте змінну POSTER_TOKEN.");
        else if (reason === "denied") say("Poster не прийняв токен. Перевірте змінну POSTER_TOKEN у Railway.");
        else if (reason === "firebase") say("Бот не підключений до Firebase.");
        else if (res.status === 401 || res.status === 403) say("Вхід не підтверджено. Вийдіть і увійдіть знову.");
        else say("Poster не відповів. Спробуйте ще раз.");
        return;
      }
      if (!data.products.length) {
        say("Poster повернув порожній список товарів.");
        return;
      }
      const plan = planImport(data.products);
      plan.source = "poster";
      openImport(plan);
      say("Список з Poster відкрито. У каталог нічого не записано.");
    } catch (err) {
      console.warn(err);
      say("Не вдалося завантажити позиції з Poster.");
    } finally {
      button.disabled = false;
    }
  }
  $("#importBtn").addEventListener("click", () => pullPoster());
  $("#importFileBtn").addEventListener("click", () => $("#importFile").click());
  $("#stockBtn").addEventListener("click", () => $("#stockFile").click());
  $("#importFile").addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const products = productsFromFiles(await readZip(bytes));
      if (!products.length) {
        say("У файлі немає товарів.");
        return;
      }
      openImport(planImport(products));
    } catch (err) {
      console.warn(err);
      say("Не вдалося прочитати файл. Потрібен xlsx з Poster: колонки Назва і Ціна.");
    }
  });
  $("#stockFile").addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const rows = stocksFromFiles(await readZip(bytes));
      if (!rows) {
        say("У файлі немає колонки залишку. Потрібні колонки Назва і Залишок.");
        return;
      }
      if (!rows.length) {
        say("У файлі немає залишків.");
        return;
      }
      openStock(planStock(rows));
    } catch (err) {
      console.warn(err);
      say("Не вдалося прочитати файл. Потрібен xlsx з Poster: колонки Назва і Залишок.");
    }
  });
  $("#importAll").addEventListener("click", () => applyImport("all"));
  $("#importChosen").addEventListener("click", () => applyImport("chosen"));
  $("#importCancel").addEventListener("click", closeImport);
  $("#stockApply").addEventListener("click", () => applyStock());
  $("#stockCancel").addEventListener("click", closeImport);
  $("#importPriceAll").addEventListener("click", () => setChecks("c", true));
  $("#importPriceNone").addEventListener("click", () => setChecks("c", false));
  $("#importNewAll").addEventListener("click", () => setChecks("n", true));
  $("#importNewNone").addEventListener("click", () => setChecks("n", false));
  $("#importWeightAll").addEventListener("click", () => setChecks("w", true));
  $("#importWeightNone").addEventListener("click", () => setChecks("w", false));
  $("#importMissingAll").addEventListener("click", () => setChecks("m", true));
  $("#importMissingNone").addEventListener("click", () => setChecks("m", false));
  $("#stockAll").addEventListener("click", () => setChecks("s", true));
  $("#stockNone").addEventListener("click", () => setChecks("s", false));
  $("#importModal").addEventListener("click", (event) => {
    if (event.target === $("#importModal")) closeImport();
  });
})();
