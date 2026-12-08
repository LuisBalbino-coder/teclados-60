(() => {
  const data = window.KEYBOARDS || { items: [], updatedAt: null };
  const items = data.items;

  const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

  const state = { type: "magnetico", q: "", sort: "price", onlyDiscount: false, store: "all" };

  const el = {
    tabs: document.getElementById("tabs"),
    grid: document.getElementById("grid"),
    empty: document.getElementById("empty"),
    resultline: document.getElementById("resultline"),
    stats: document.getElementById("stats"),
    updated: document.getElementById("updated"),
    q: document.getElementById("q"),
    sort: document.getElementById("sort"),
    onlyDiscount: document.getElementById("onlyDiscount"),
    store: document.getElementById("store"),
    sourcenote: document.getElementById("sourcenote"),
  };

  // lojas disponíveis, da mais para a menos ofertas
  const storeCount = items.reduce((acc, i) => ((acc[i.store] = (acc[i.store] || 0) + 1), acc), {});
  Object.keys(storeCount)
    .sort((a, b) => storeCount[b] - storeCount[a])
    .forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = `${s} (${storeCount[s]})`;
      el.store.appendChild(opt);
    });

  const TYPES = [
    { id: "magnetico", label: "Magnéticos (Hall Effect)" },
    { id: "mecanico", label: "Mecânicos" },
  ];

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
    render();
  });

  el.q.addEventListener("input", (e) => { state.q = e.target.value.toLowerCase().trim(); render(); });
  el.sort.addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  el.onlyDiscount.addEventListener("change", (e) => { state.onlyDiscount = e.target.checked; render(); });
  el.store.addEventListener("change", (e) => { state.store = e.target.value; render(); });

  /* ---------- cards ---------- */
  function card(it) {
    const img = it.localImage || it.image || "";
    const rating = it.rating
      ? `<span class="rating">★ ${it.rating.toFixed(1)}${it.reviews ? ` <span style="color:#7b8aa6">(${it.reviews})</span>` : ""}</span>`
      : `<span class="rating" style="color:#7b8aa6">sem nota</span>`;
    return `
      <article class="card">
        <div class="thumb">
          ${it.discount ? `<span class="badge">-${it.discount}%</span>` : ""}
          <span class="kind ${it.type}">${it.type === "magnetico" ? "magnético" : "mecânico"}</span>
          <img src="${img}" alt="${esc(it.name)}" loading="lazy" />
        </div>
        <div class="body">
          <div class="meta">
            <span class="brand">${esc(it.brand || it.store)}</span>
            ${rating}
          </div>
          <span class="shop">${esc(it.store)}</span>
          <h3 class="name">${esc(it.name)}</h3>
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
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- render ---------- */
  function render() {
    let list = items.filter((i) => i.type === state.type);
    if (state.store !== "all") list = list.filter((i) => i.store === state.store);
    if (state.onlyDiscount) list = list.filter((i) => i.discount > 0);
    if (state.q) {
      list = list.filter((i) => (i.name + " " + (i.brand || "")).toLowerCase().includes(state.q));
    }

    const sorters = {
      price: (a, b) => a.price - b.price,
      discount: (a, b) => b.discount - a.discount || a.price - b.price,
      rating: (a, b) => (b.rating || 0) - (a.rating || 0) || a.price - b.price,
      name: (a, b) => a.name.localeCompare(b.name, "pt-BR"),
    };
    list.sort(sorters[state.sort]);

    el.grid.innerHTML = list.map(card).join("");
    el.empty.hidden = list.length > 0;

    const all = items.filter((i) => i.type === state.type && (state.store === "all" || i.store === state.store));
    const prices = all.map((i) => i.price);
    const min = prices.length ? Math.min(...prices) : 0;
    const max = prices.length ? Math.max(...prices) : 0;
    const avg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    const best = all.reduce((acc, i) => (i.discount > (acc?.discount || 0) ? i : acc), null);

    el.resultline.textContent = `${list.length} ${list.length === 1 ? "modelo" : "modelos"} — ordenado por ${
      el.sort.options[el.sort.selectedIndex].text.toLowerCase()
    }`;

    el.stats.innerHTML = `
      <div class="stat"><span>Modelos 60%</span><b>${all.length}</b></div>
      <div class="stat"><span>Lojas</span><b>${Object.keys(storeCount).length}</b></div>
      <div class="stat"><span>Menor preço</span><b>${BRL.format(min)}</b></div>
      <div class="stat"><span>Média</span><b>${BRL.format(avg)}</b></div>
      <div class="stat"><span>Maior desconto</span><b>${best && best.discount ? `-${best.discount}%` : "—"}</b></div>`;
  }

  const mag = items.filter((i) => i.type === "magnetico").length;
  if (data.updatedAt) {
    el.updated.textContent = `Preços coletados em ${dateFmt.format(new Date(data.updatedAt))} · ${items.length} teclados 60% (${mag} magnéticos) em ${Object.keys(storeCount).length} lojas.`;
  }
  if (el.sourcenote) {
    el.sourcenote.textContent =
      "KaBuM e Guerra Digital são lidos direto na loja. Magazine Luiza e Amazon entram pelas ofertas do Buscapé, e o botão abre o anúncio na loja.";
  }
  render();
})();
