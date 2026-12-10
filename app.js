(() => {
  const data = window.KEYBOARDS || { items: [], updatedAt: null };
  const items = data.items.map((it, idx) => ({ ...it, _idx: idx }));

  const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

  // ---------- tema ----------
  const themeKey = "radar60_theme";
  const favKey = "radar60_favs";
  const cmpKey = "radar60_cmp";

  function loadSet(key) {
    try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); } catch { return new Set(); }
  }
  function saveSet(key, set) {
    try { localStorage.setItem(key, JSON.stringify([...set])); } catch {}
  }

  let favs = loadSet(favKey);
  let cmp = loadSet(cmpKey);

  const savedTheme = localStorage.getItem(themeKey) || "dark";
  document.documentElement.dataset.theme = savedTheme;

  const state = {
    type: "magnetico",
    q: "",
    sort: "price",
    onlyDiscount: false,
    onlyFavs: false,
    store: "all",
    brand: "all",
    minPrice: null,
    maxPrice: null,
  };

  const el = {
    tabs: document.getElementById("tabs"),
    grid: document.getElementById("grid"),
    empty: document.getElementById("empty"),
    resultline: document.getElementById("resultline"),
    stats: document.getElementById("stats"),
    updated: document.getElementById("updated"),
    updateStatus: document.getElementById("updateStatus"),
    refreshPrices: document.getElementById("refreshPrices"),
    q: document.getElementById("q"),
    sort: document.getElementById("sort"),
    onlyDiscount: document.getElementById("onlyDiscount"),
    onlyFavs: document.getElementById("onlyFavs"),
    store: document.getElementById("store"),
    brand: document.getElementById("brand"),
    minPrice: document.getElementById("minPrice"),
    maxPrice: document.getElementById("maxPrice"),
    clearFilters: document.getElementById("clearFilters"),
    shareFilters: document.getElementById("shareFilters"),
    bestdealsGrid: document.getElementById("bestdealsGrid"),
    sourcenote: document.getElementById("sourcenote"),
    themeToggle: document.getElementById("themeToggle"),
    compare: document.getElementById("compare"),
    compareGrid: document.getElementById("compareGrid"),
    clearCompare: document.getElementById("clearCompare"),
  };

  // ---------- extrai switch do nome ----------
  function extractSwitch(name) {
    const m = name.match(/switch\s+([a-zà-ú0-9]+(?:\s+[a-zà-ú0-9]+)?)/i);
    return m ? m[1].trim() : null;
  }

  // ---------- lojas e marcas ----------
  const storeCount = items.reduce((acc, i) => ((acc[i.store] = (acc[i.store] || 0) + 1), acc), {});
  Object.keys(storeCount)
    .sort((a, b) => storeCount[b] - storeCount[a])
    .forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = `${s} (${storeCount[s]})`;
      el.store.appendChild(opt);
    });

  const genericBrands = new Set(["KaBuM", "teclado", "60", "switch", "gamer", "rgb", "magnetico", "mecanico", "para", "com", "de", "usb", "preto", "branco", "cinza", "fio", "led", "jogos", "semi", "compacto", "fizz", "gaming", "congratulations", "inalambrico", "rick", "ziggy", "kalkan", "outemu", "mouse", "controle", "xbox", "playstation", "ps5", "ps4", "series", "dualsense", "dualshock", "sem", "wireless", "bluetooth", "gaming"]);
  const brandCount = items.reduce((acc, i) => {
    const b = i.brand || i.store;
    if (genericBrands.has(b)) return acc;
    if (b.length < 3) return acc;
    acc[b] = (acc[b] || 0) + 1;
    return acc;
  }, {});
  // só marcas com pelo menos 2 produtos
  Object.keys(brandCount)
    .filter((b) => brandCount[b] >= 2)
    .sort((a, b) => brandCount[b] - brandCount[a])
    .forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b;
      opt.textContent = `${b} (${brandCount[b]})`;
      el.brand.appendChild(opt);
    });

  const TYPES = [
    { id: "magnetico", label: "Teclados Magnéticos" },
    { id: "mecanico", label: "Teclados Mecânicos" },
    { id: "mouse", label: "Mouse Gamer" },
    { id: "controle-xbox", label: "Controle Xbox" },
    { id: "controle-ps", label: "Controle PlayStation" },
  ];

  function kindLabel(type) {
    if (type === "magnetico") return "magnético";
    if (type === "mecanico") return "mecânico";
    if (type === "mouse") return "mouse";
    if (type === "controle-xbox") return "xbox";
    if (type === "controle-ps") return "playstation";
    return type || "";
  }

  /* ---------- ler URL params (antes de renderizar abas) ---------- */
  const _params = new URLSearchParams(location.search);
  if (_params.get("type")) state.type = _params.get("type");

  /* ---------- abas ---------- */
  el.tabs.innerHTML = TYPES.map((t) => {
    const n = items.filter((i) => i.type === t.id).length;
    return `<button class="tab" id="tab-${t.id}" role="tab" data-type="${t.id}"
      aria-selected="${state.type === t.id}">${t.label}<span class="count">${n}</span></button>`;
  }).join("");

  el.tabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".tab");
    if (!btn) return;
    state.type = btn.dataset.type;
    el.tabs.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
    // persiste a aba na URL para não perder ao recarregar (atualização automática)
    try {
      const u = new URL(location.href);
      u.searchParams.set("type", state.type);
      history.replaceState(null, "", u);
    } catch {}
    render();
  });

  el.q.addEventListener("input", (e) => { state.q = e.target.value.toLowerCase().trim(); render(); });
  el.sort.addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  el.onlyDiscount.addEventListener("change", (e) => { state.onlyDiscount = e.target.checked; render(); });
  el.onlyFavs.addEventListener("change", (e) => { state.onlyFavs = e.target.checked; render(); });
  el.store.addEventListener("change", (e) => { state.store = e.target.value; render(); });
  el.brand.addEventListener("change", (e) => { state.brand = e.target.value; render(); });
  el.minPrice.addEventListener("input", (e) => { state.minPrice = e.target.value ? Number(e.target.value) : null; render(); });
  el.maxPrice.addEventListener("input", (e) => { state.maxPrice = e.target.value ? Number(e.target.value) : null; render(); });
  el.clearFilters.addEventListener("click", () => {
    state.q = ""; state.store = "all"; state.brand = "all"; state.onlyDiscount = false; state.onlyFavs = false;
    state.minPrice = null; state.maxPrice = null; state.sort = "price";
    el.q.value = ""; el.store.value = "all"; el.brand.value = "all"; el.onlyDiscount.checked = false;
    el.onlyFavs.checked = false; el.minPrice.value = ""; el.maxPrice.value = ""; el.sort.value = "price";
    render();
  });

  el.shareFilters?.addEventListener("click", async () => {
    const params = new URLSearchParams();
    if (state.type) params.set("type", state.type);
    if (state.q) params.set("q", state.q);
    if (state.store !== "all") params.set("store", state.store);
    if (state.brand !== "all") params.set("brand", state.brand);
    if (state.sort !== "price") params.set("sort", state.sort);
    if (state.onlyDiscount) params.set("discount", "1");
    if (state.onlyFavs) params.set("favs", "1");
    if (state.minPrice !== null) params.set("min", state.minPrice);
    if (state.maxPrice !== null) params.set("max", state.maxPrice);
    const url = `${location.origin}${location.pathname}?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      el.shareFilters.textContent = "Copiado!";
      setTimeout(() => { el.shareFilters.textContent = "Compartilhar"; }, 1500);
    } catch {
      prompt("Copie o link:", url);
    }
  });

  // ---------- tema ----------
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    localStorage.setItem(themeKey, t);
    if (el.themeToggle) el.themeToggle.textContent = t === "dark" ? "🌙" : "☀️";
  }
  applyTheme(savedTheme);
  el.themeToggle?.addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme || "dark";
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  /* ---------- favoritos ---------- */
  function toggleFav(idx) {
    if (favs.has(idx)) favs.delete(idx); else favs.add(idx);
    saveSet(favKey, favs);
    render();
  }

  /* ---------- comparação ---------- */
  function toggleCmp(idx) {
    if (cmp.has(idx)) cmp.delete(idx);
    else {
      if (cmp.size >= 2) {
        // remove o mais antigo
        const first = cmp.values().next().value;
        cmp.delete(first);
      }
      cmp.add(idx);
    }
    saveSet(cmpKey, cmp);
    renderCompare();
    render();
  }

  function renderCompare() {
    if (!el.compare || !el.compareGrid) return;
    if (cmp.size === 0) { el.compare.hidden = true; return; }
    el.compare.hidden = false;
    const selected = [...cmp].map((i) => items[i]).filter(Boolean);
    el.compareGrid.innerHTML = selected.map((it) => `
      <div class="compare-card">
        <img src="${it.localImage || it.image || ""}" alt="${esc(it.name)}" />
        <h4>${esc(it.name)}</h4>
        <p><b>Loja:</b> ${esc(it.store)}</p>
        <p><b>Preço:</b> ${BRL.format(it.price)}</p>
        <p><b>Tipo:</b> ${kindLabel(it.type)}</p>
        <p><b>Marca:</b> ${esc(it.brand || it.store)}</p>
        <p><b>Avaliação:</b> ${it.rating ? "★ " + it.rating.toFixed(1) : "sem nota"}</p>
        ${it.discount ? `<p><b>Desconto:</b> -${it.discount}%</p>` : ""}
      </div>
    `).join("");
  }

  el.clearCompare?.addEventListener("click", () => { cmp.clear(); saveSet(cmpKey, cmp); renderCompare(); render(); });

  /* ---------- cards ---------- */
  function card(it) {
    const img = it.localImage || it.image || "";
    const rating = it.rating
      ? `<span class="rating">★ ${it.rating.toFixed(1)}${it.reviews ? ` <span style="color:#7b8aa6">(${it.reviews})</span>` : ""}</span>`
      : `<span class="rating" style="color:#7b8aa6">sem nota</span>`;
    const sw = extractSwitch(it.name);
    const isFav = favs.has(it._idx);
    const isCmp = cmp.has(it._idx);
    return `
      <article class="card ${isFav ? "fav" : ""}">
        <div class="thumb">
          ${it.discount ? `<span class="badge">-${it.discount}%</span>` : ""}
          <span class="kind ${it.type}">${kindLabel(it.type)}</span>
          <button class="fav-btn ${isFav ? "active" : ""}" data-fav="${it._idx}" title="Favoritar">★</button>
          <button class="cmp-btn ${isCmp ? "active" : ""}" data-cmp="${it._idx}" title="Comparar">⇄</button>
          <img src="${img}" alt="${esc(it.name)}" loading="lazy" />
        </div>
        <div class="body">
          <div class="meta">
            <span class="brand">${esc(it.brand || it.store)}</span>
            ${rating}
          </div>
          <span class="shop">${esc(it.store)}</span>
          <h3 class="name">${esc(it.name)}</h3>
          ${sw ? `<span class="switch-tag">switch: ${esc(sw)}</span>` : ""}
          <div class="prices">
            <span class="price">${BRL.format(it.price)}</span>
            ${it.oldPrice ? `<span class="old">${BRL.format(it.oldPrice)}</span>` : ""}
          </div>
          <a class="cta" href="${it.url}" target="_blank" rel="noopener">
            Ver oferta <span>${esc(it.store)} →</span>
          </a>
        </div>
      </article>`;
  }

  function esc(s) {
    return String(s).replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- render ---------- */
  function render() {
    let list = items.filter((i) => i.type === state.type);
    if (state.store !== "all") list = list.filter((i) => i.store === state.store);
    if (state.brand !== "all") list = list.filter((i) => (i.brand || i.store) === state.brand);
    if (state.onlyDiscount) list = list.filter((i) => i.discount > 0);
    if (state.onlyFavs) list = list.filter((i) => favs.has(i._idx));
    if (state.minPrice !== null) list = list.filter((i) => i.price >= state.minPrice);
    if (state.maxPrice !== null) list = list.filter((i) => i.price <= state.maxPrice);
    if (state.q) {
      list = list.filter((i) => (i.name + " " + (i.brand || "")).toLowerCase().includes(state.q));
    }

    const sorters = {
      price: (a, b) => a.price - b.price,
      discount: (a, b) => b.discount - a.discount || a.price - b.price,
      rating: (a, b) => (b.rating || 0) - (a.rating || 0) || a.price - b.price,
      name: (a, b) => a.name.localeCompare(b.name, "pt-BR"),
      value: (a, b) => {
        // menor preço por ponto de avaliação (ou só preço se sem nota)
        const va = a.rating ? a.price / a.rating : a.price;
        const vb = b.rating ? b.price / b.rating : b.price;
        return va - vb;
      },
    };
    list.sort(sorters[state.sort]);

    el.grid.innerHTML = list.map(card).join("");
    el.empty.hidden = list.length > 0;

    // eventos dos botões nos cards
    el.grid.querySelectorAll("[data-fav]").forEach((btn) => {
      btn.addEventListener("click", (e) => { e.preventDefault(); toggleFav(Number(btn.dataset.fav)); });
    });
    el.grid.querySelectorAll("[data-cmp]").forEach((btn) => {
      btn.addEventListener("click", (e) => { e.preventDefault(); toggleCmp(Number(btn.dataset.cmp)); });
    });

    const all = items.filter((i) => i.type === state.type && (state.store === "all" || i.store === state.store) && (state.brand === "all" || (i.brand || i.store) === state.brand));
    const prices = all.map((i) => i.price).sort((a, b) => a - b);
    const min = prices.length ? prices[0] : 0;
    const max = prices.length ? prices[prices.length - 1] : 0;
    const avg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    const med = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
    const best = all.reduce((acc, i) => (i.discount > (acc?.discount || 0) ? i : acc), null);

    el.resultline.textContent = `${list.length} ${list.length === 1 ? "modelo" : "modelos"} — ordenado por ${el.sort.options[el.sort.selectedIndex].text.toLowerCase()}`;

    el.stats.innerHTML = `
      <div class="stat"><span>Modelos</span><b>${all.length}</b></div>
      <div class="stat"><span>Lojas</span><b>${Object.keys(storeCount).length}</b></div>
      <div class="stat"><span>Menor preço</span><b>${BRL.format(min)}</b></div>
      <div class="stat"><span>Média</span><b>${BRL.format(avg)}</b></div>
      <div class="stat"><span>Mediana</span><b>${BRL.format(med)}</b></div>
      <div class="stat"><span>Maior desconto</span><b>${best && best.discount ? `-${best.discount}%` : "—"}</b></div>
      <div class="stat"><span>Favoritos</span><b>${favs.size}</b></div>`;
  }

  const mag = items.filter((i) => i.type === "magnetico").length;
  const mec = items.filter((i) => i.type === "mecanico").length;
  const mou = items.filter((i) => i.type === "mouse").length;
  const xb = items.filter((i) => i.type === "controle-xbox").length;
  const ps = items.filter((i) => i.type === "controle-ps").length;
  if (data.updatedAt) {
    el.updated.textContent = `Preços coletados em ${dateFmt.format(new Date(data.updatedAt))} · ${items.length} produtos (${mag} magnéticos, ${mec} mecânicos, ${mou} mouse, ${xb} controles Xbox, ${ps} controles PS) em ${Object.keys(storeCount).length} lojas.`;
  }
  if (el.sourcenote) {
    el.sourcenote.textContent =
      "KaBuM (teclados, mouse e controles), Guerra Digital, Magazine Luiza e Amazon (via Buscapé), Shopinfo e Preech. O botão abre o anúncio na loja.";
  }

  /* ---------- melhores ofertas por loja ---------- */
  function renderBestDeals() {
    if (!el.bestdealsGrid) return;
    const byStore = {};
    for (const it of items) {
      if (!byStore[it.store] || it.price < byStore[it.store].price) byStore[it.store] = it;
    }
    el.bestdealsGrid.innerHTML = Object.values(byStore).map((it) => `
      <a class="bestdeal" href="${it.url}" target="_blank" rel="noopener">
        <img src="${it.localImage || it.image || ""}" alt="${esc(it.name)}" />
        <div>
          <span class="shop">${esc(it.store)}</span>
          <span class="price">${BRL.format(it.price)}</span>
          <span class="name">${esc(it.name).slice(0, 60)}…</span>
        </div>
      </a>
    `).join("");
  }

  /* ---------- ler URL params ---------- */
  const params = new URLSearchParams(location.search);
  if (params.get("type")) state.type = params.get("type");
  if (params.get("q")) { state.q = params.get("q"); el.q.value = state.q; }
  if (params.get("store")) { state.store = params.get("store"); el.store.value = state.store; }
  if (params.get("brand")) { state.brand = params.get("brand"); el.brand.value = state.brand; }
  if (params.get("sort")) { state.sort = params.get("sort"); el.sort.value = state.sort; }
  if (params.get("discount")) { state.onlyDiscount = true; el.onlyDiscount.checked = true; }
  if (params.get("favs")) { state.onlyFavs = true; el.onlyFavs.checked = true; }
  if (params.get("min")) { state.minPrice = Number(params.get("min")); el.minPrice.value = state.minPrice; }
  if (params.get("max")) { state.maxPrice = Number(params.get("max")); el.maxPrice.value = state.maxPrice; }

  render();
  renderCompare();
  renderBestDeals();

  /* ---------- atualização automática de preços ---------- */
  const currentUpdated = data.updatedAt || null;
  async function checkForUpdates(silent = true) {
    if (el.updateStatus && !silent) el.updateStatus.textContent = "Verificando atualização…";
    try {
      const res = await fetch(`version.json?_=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const v = await res.json();
      if (v.updatedAt && v.updatedAt !== currentUpdated) {
        if (el.updateStatus) el.updateStatus.textContent = "Nova versão disponível! Recarregando…";
        // reload to pick up new data.js
        location.reload();
        return true;
      }
      const when = v.updatedAt ? dateFmt.format(new Date(v.updatedAt)) : "—";
      if (el.updateStatus) el.updateStatus.textContent = `Preços em dia. Última atualização: ${when} (${v.count ?? items.length} modelos).`;
      return false;
    } catch (e) {
      if (el.updateStatus) el.updateStatus.textContent = "Não foi possível verificar atualização (offline?).";
      return false;
    }
  }

  el.refreshPrices?.addEventListener("click", () => checkForUpdates(false));
  // primeira verificação após 5s, depois a cada 30 min
  setTimeout(() => checkForUpdates(true), 5000);
  setInterval(() => checkForUpdates(true), 30 * 60 * 1000);
})();
