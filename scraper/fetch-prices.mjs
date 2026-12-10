// Coleta teclados 60% (magnéticos e mecânicos) em lojas confiáveis e gera data.js + baixa imagens.
// Fontes: KaBuM (direto), Guerra Digital (direto), Buscapé (agregador: Magalu, Amazon, Pichau, Terabyte…)
// Uso: bun scraper/fetch-prices.mjs
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const IMG_DIR = join(ROOT, "img");
mkdirSync(IMG_DIR, { recursive: true });

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const IS_60 = /\b60\s*%|\b60\s*por\s*cento|\b60\s*p\b/i;
const IS_MAG = /magn[eé]tic|hall\s*effect|\bhe\b|switch magn|rapid trigger/i;

async function fetchWithRetry(url, init = {}, tries = 3) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 30000);
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      clearTimeout(t);
      if (res.ok) return res;
      if (res.status >= 500 || res.status === 429) {
        lastErr = new Error(`HTTP ${res.status}`);
        await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
        continue;
      }
      return res; // 4xx etc. - don't retry
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw lastErr || new Error("fetch failed");
}

async function html(url, extra = {}) {
  try {
    const res = await fetchWithRetry(url, {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "pt-BR,pt;q=0.9",
        ...extra,
      },
    });
    if (!res.ok) {
      console.warn(`  ! ${url} -> HTTP ${res.status}`);
      return "";
    }
    return res.text();
  } catch (e) {
    console.warn(`  ! ${url} -> ${e.message}`);
    return "";
  }
}

const num = (v) => {
  const n = typeof v === "string" ? Number(v.replace(/[^\d.]/g, "")) : Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

const clean = (s) =>
  String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const norm = (s) =>
  clean(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const KNOWN_BRANDS = [
  "Redragon", "Monsgeek", "Akko", "Pcyes", "Aula", "Attack Shark", "Epomaker",
  "Camiysn", "Hykekit", "Hyekit", "Kalkan", "Rick", "Ziggy", "Outemu", "Ussixchare",
  "Skyloong", "Neologic", "Force One", "Dareu", "Logitech", "Razer", "Veekos",
  "Mechlands", "Iqunix", "Bright", "Wolf", "Vinik", "Elg", "Hyekit", "Ducky",
  "Keychron", "Royal Kludge", "RK", "Glorious", "HyperX", "Corsair", "SteelSeries",
  "Wooting", "Lofree", "NuPhy", "Varmilo", "Leopold", "Filco", "HHKB", "Cooler Master",
  "Asus", "Roccat", "Trust", "Genesis", "Havit", "Kotion", "Evoluent",
  "Microsoft", "Sony", "PowerA", "8BitDo", "PDP", "Thrustmaster", "Hori", "Nacon",
  "Turtle Beach", "Scuf", "Victrix", "Gulikit", "GameSir", "Flydigi", "Mojo", "Razer",
];

function extractBrand(name) {
  const lower = name.toLowerCase();
  for (const b of KNOWN_BRANDS) {
    if (lower.includes(b.toLowerCase())) return b;
  }
  const words = norm(name).split(" ").filter(Boolean);
  const generic = new Set(["teclado", "teclados", "magnetico", "mecanico", "mecanicos", "gamer", "rgb", "60", "switch", "para", "com", "de", "usb", "preto", "branco", "cinza", "magnetic", "mecanico", "hall", "effect", "rapid", "trigger", "compacto", "led", "jogos"]);
  for (const w of words) {
    if (/\d/.test(w)) continue;
    if (w.length < 3) continue;
    if (generic.has(w)) continue;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }
  return "";
}

const items = [];
const seen = new Set();

function add(it) {
  if (!it.name || !it.price) return;
  const explicitType = it.type;
  const isKeyboard = !explicitType || explicitType === "magnetico" || explicitType === "mecanico";
  // teclados precisam ser 60%; outros produtos não
  if (isKeyboard && !IS_60.test(it.name)) return;
  const key = `${it.store}|${norm(it.name)}|${it.price}`;
  if (seen.has(key)) return;
  seen.add(key);
  const computed = {
    type: explicitType || (IS_MAG.test(it.name) ? "magnetico" : "mecanico"),
    brand: clean(it.brand) || extractBrand(it.name),
    rating: it.rating ?? null,
    reviews: it.reviews ?? 0,
    discount: it.discount ?? 0,
    oldPrice: it.oldPrice ?? null,
  };
  items.push({ ...it, ...computed });
}

/* ------------------------------ KaBuM ------------------------------ */
async function kabum() {
  const searches = [
    "teclado magnetico 60",
    "teclado mecanico 60",
    "teclado mecanico 60 por cento",
    "teclado 60",
    "teclado hall effect 60",
    "teclado rapid trigger 60",
  ];
  for (const term of searches) {
    const url = `https://www.kabum.com.br/busca/${term.replace(/\s+/g, "-")}`;
    const page = await html(url);
    const m = page.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    if (!m) continue;
    let list = [];
    try {
      list = JSON.parse(m[1])?.props?.pageProps?.data?.catalogServer?.data ?? [];
    } catch {
      continue;
    }
    for (const p of list) {
      const price = num(p.priceWithDiscount ?? p.price);
      const oldPrice = num(p.oldPrice);
      if (!price) continue;
      const it = {
        key: `k${p.code}`,
        name: clean(p.name),
        price,
        store: "KaBuM",
        url: p.externalUrl || `https://www.kabum.com.br/produto/${p.code}`,
        image: (p.image || p.images?.[0] || "").replace(/^\/\//, "https://").replace(/^http:/, "https:"),
        brand: typeof p.manufacturer === "string" ? p.manufacturer : "",
        rating: p.averageRating ? Math.round(p.averageRating * 10) / 10 : null,
        reviews: p.rating ?? 0,
      };
      if (oldPrice && oldPrice > price) {
        it.oldPrice = oldPrice;
        it.discount = Math.round((1 - price / oldPrice) * 100);
      }
      add(it);
    }
    console.log(`  KaBuM "${term}": ${list.length} produtos`);
  }
}

/* ---------------------- KaBuM categorias (mouse, controles) ---------------------- */
function isXboxOneSeries(name) {
  const n = (name || "").toLowerCase();
  if (!n.includes("xbox")) return false;
  if (!/\b(series|one)\b/i.test(n)) return false;
  return true;
}

function isPs4OrPs5(name) {
  const n = (name || "").toLowerCase();
  if (/ps3|ps2|ps1|\bpsp\b|ps\s*vita/i.test(n)) return false;
  if (/ps4|ps5|dualsense|dualshock\s*4/i.test(n)) return true;
  if (/playstation\s*4|playstation\s*5/i.test(n)) return true;
  return false;
}

const XBOX_LICENSED = [
  "microsoft", "powera", "pdp", "8bitdo", "gamesir", "thrustmaster", "hori",
  "nacon", "scuf", "victrix", "gulikit", "flydigi", "razer", "turtle beach",
  "turtlebeach", "logitech", "pxn", "moza",
];
const PS_LICENSED = [
  "sony", "8bitdo", "gamesir", "thrustmaster", "hori", "nacon", "scuf", "victrix",
  "razer", "logitech", "pxn", "moza", "powera", "pdp", "turtle beach", "turtlebeach",
  "gulikit", "flydigi",
];

function isXboxLicensed(name, brand) {
  if (!isXboxOneSeries(name)) return false;
  const text = ((name || "") + " " + (brand || "")).toLowerCase();
  if (/licenciad|licensed|oficial/i.test(text)) return true;
  return XBOX_LICENSED.some((b) => text.includes(b));
}

function isPsLicensed(name, brand) {
  if (!isPs4OrPs5(name)) return false;
  const text = ((name || "") + " " + (brand || "")).toLowerCase();
  if (/licenciad|licensed|oficial/i.test(text)) return true;
  return PS_LICENSED.some((b) => text.includes(b));
}

async function kabumCategory(path, type, maxPages = 2) {
  for (let page = 1; page <= maxPages; page++) {
    const url = `https://www.kabum.com.br/${path}?search-term=${encodeURIComponent(path.split("/").pop().replace(/^-/, ""))}&page_number=${page}`;
    const pageHtml = await html(url);
    if (!pageHtml) break;
    const m = pageHtml.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    if (!m) break;
    let data;
    try {
      const d = JSON.parse(m[1]);
      const pp = d.props.pageProps;
      data = typeof pp.data === "string" ? JSON.parse(pp.data) : pp.data;
    } catch {
      break;
    }
    const list = data?.catalogServer?.data ?? [];
    if (!list.length) break;
    const totalPages = data.catalogServer?.pagination?.total ?? page;
    let added = 0;
    for (const p of list) {
      const price = num(p.priceWithDiscount ?? p.price);
      if (!price) continue;
      if (type === "controle-xbox" && !isXboxLicensed(p.name, p.manufacturer)) continue;
      if (type === "controle-ps" && !isPsLicensed(p.name, p.manufacturer)) continue;
      const oldPrice = num(p.oldPrice);
      const it = {
        key: `k${p.code}`,
        name: clean(p.name),
        price,
        store: "KaBuM",
        url: p.externalUrl || `https://www.kabum.com.br/produto/${p.code}`,
        image: (p.image || "").replace(/^\/\//, "https://").replace(/^http:/, "https:"),
        brand: typeof p.manufacturer === "string" ? p.manufacturer : "",
        rating: p.averageRating ? Math.round(p.averageRating * 10) / 10 : null,
        reviews: p.rating ?? 0,
        type,
      };
      if (oldPrice && oldPrice > price) {
        it.oldPrice = oldPrice;
        it.discount = Math.round((1 - price / oldPrice) * 100);
      }
      add(it);
      added++;
    }
    console.log(`  KaBuM ${path} p${page}: ${list.length} produtos (${added} adicionados)`);
    if (page >= totalPages) break;
  }
}

/* -------------------------- Guerra Digital -------------------------- */
async function guerra() {
  for (const term of ["teclado magnetico 60", "teclado mecanico 60", "teclado 60", "teclado hall effect 60"]) {
    const page = await html(`https://www.guerradigital.com.br/search/?q=${encodeURIComponent(term)}`);
    if (!page) continue;

    // preços/nomes vêm num JSON de analytics da página
    const offers = [];
    for (const m of page.matchAll(/\{"info":\{[^{}]*"item_name":"((?:[^"\\]|\\.)*)"[^{}]*"price":([\d.]+)/g)) {
      let name = m[1];
      try {
        name = JSON.parse(`"${name}"`);
      } catch {}
      offers.push({ name: clean(name), price: num(m[2]) });
    }

    // links e imagens dos cards
    const cards = [];
    for (const m of page.matchAll(
      /<a href="(https:\/\/www\.guerradigital\.com\.br\/produtos\/[^"]+)" title="([^"]*)"/g
    )) {
      cards.push({ url: m[1], name: clean(m[2]), img: "" });
    }
    for (const c of cards) {
      const i = page.indexOf(c.url);
      const slice = page.slice(i, i + 4000);
      const img = slice.match(/data-srcset="(\/\/[^" ]+)[^"]*"/);
      if (img) c.img = `https:${img[1]}`;
    }

    let added = 0;
    for (const o of offers) {
      const card = cards.find((c) => norm(c.name) === norm(o.name)) || cards.find((c) => norm(c.name).includes(norm(o.name).slice(0, 40)));
      if (!card) continue;
      add({
        key: `g${norm(o.name).replace(/\s/g, "").slice(-40)}`,
        name: o.name,
        price: o.price,
        store: "Guerra Digital",
        url: card.url,
        image: card.img,
      });
      added++;
    }
    console.log(`  Guerra Digital "${term}": ${added} teclados 60%`);
  }
}

/* ------------------------------ Buscapé ----------------------------- */
async function buscape() {
  const terms = [
    { term: "teclado magnetico 60", type: null },
    { term: "teclado mecanico 60", type: null },
    { term: "teclado hall effect 60", type: null },
    { term: "teclado magnetico 60 por cento", type: null },
    { term: "teclado 60", type: null },
    { term: "teclado rapid trigger 60", type: null },
    { term: "controle xbox series", type: "controle-xbox" },
    { term: "controle xbox one", type: "controle-xbox" },
    { term: "controle playstation 5", type: "controle-ps" },
    { term: "controle playstation 4", type: "controle-ps" },
    { term: "controle powera xbox", type: "controle-xbox" },
    { term: "controle pdp xbox", type: "controle-xbox" },
    { term: "controle hori xbox", type: "controle-xbox" },
    { term: "controle razer xbox", type: "controle-xbox" },
    { term: "controle nacon xbox", type: "controle-xbox" },
    { term: "controle scuf xbox", type: "controle-xbox" },
    { term: "controle victrix xbox", type: "controle-xbox" },
    { term: "controle gulikit xbox", type: "controle-xbox" },
    { term: "controle flydigi xbox", type: "controle-xbox" },
    { term: "controle turtle beach xbox", type: "controle-xbox" },
    { term: "controle 8bitdo xbox", type: "controle-xbox" },
    { term: "controle gamesir xbox", type: "controle-xbox" },
    { term: "controle 8bitdo playstation", type: "controle-ps" },
    { term: "controle gamesir playstation", type: "controle-ps" },
    { term: "controle hori playstation", type: "controle-ps" },
    { term: "controle nacon playstation", type: "controle-ps" },
    { term: "controle scuf playstation", type: "controle-ps" },
    { term: "controle victrix playstation", type: "controle-ps" },
    { term: "controle razer playstation", type: "controle-ps" },
    { term: "controle powera playstation", type: "controle-ps" },
    { term: "controle pdp playstation", type: "controle-ps" },
    { term: "mouse gamer", type: "mouse" },
  ];
  for (const { term, type } of terms) {
    let added = 0;
    for (const pageNo of [1, 2, 3]) {
      const page = await html(`https://www.buscape.com.br/search?q=${encodeURIComponent(term)}&page=${pageNo}`);
      const m = page.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
      if (!m) break;
      let hits = [];
      try {
        hits = JSON.parse(m[1])?.props?.initialReduxState?.hits?.hits ?? [];
      } catch {
        break;
      }
      if (!hits.length) break;
      for (const h of hits) {
        const name = clean(h.name);
        const store = clean(h.merchantName || h.bestOffer?.merchantName || "");
        const price = num(h.price ?? h.bestOffer?.price);
        if (!store || !price) continue;
        if (/kabum/i.test(store)) continue; // já temos o preço direto da loja
        if (type === "controle-xbox" && !isXboxLicensed(name, "")) continue;
        if (type === "controle-ps" && !isPsLicensed(name, "")) continue;
        add({
          key: `b${h.objectId || norm(name).replace(/\s/g, "").slice(0, 24)}`,
          name,
          price,
          store,
          url: h.url?.startsWith("http") ? h.url : `https://www.buscape.com.br${h.url || ""}`,
          image: (h.image || "").replace(/^http:/, "https:"),
          offers: h.storeCount || 0,
          type: type || undefined,
        });
        added++;
      }
    }
    console.log(`  Buscapé "${term}": ${added} ofertas de outras lojas`);
  }
}

/* ------------------------------ Shopinfo ---------------------------- */
async function shopinfo() {
  let page = 1;
  let total = 0;
  while (page <= 20) {
    const url = `https://shopinfo.com.br/collections/teclados-gamer/products.json?limit=250&page=${page}`;
    const txt = await html(url);
    if (!txt) break;
    let data;
    try {
      data = JSON.parse(txt);
    } catch {
      break;
    }
    const products = data.products || [];
    if (!products.length) break;
    for (const p of products) {
      const v = p.variants?.[0];
      const price = num(v?.price);
      if (!price) continue;
      const img = (p.images?.[0]?.src || "").replace(/^http:/, "https:");
      add({
        key: `s${p.id}`,
        name: clean(p.title),
        price,
        store: "Shopinfo",
        url: `https://shopinfo.com.br/products/${p.handle}`,
        image: img,
        brand: clean(p.vendor || ""),
        offers: 0,
      });
      total++;
    }
    page++;
    if (products.length < 250) break;
  }
  console.log(`  Shopinfo: ${total} produtos (filtrados 60% depois)`);
}

/* ------------------------------ Preech ------------------------------ */
async function preech() {
  let page = 1;
  let total = 0;
  const seenFirst = new Set();
  while (page <= 50) {
    const txt = await html(`https://www.preech.com.br/teclados?page=${page}`);
    if (!txt) break;
    const m = txt.match(/"listProducts":(\[[\s\S]*?\])/);
    if (!m) break;
    let list = [];
    try {
      list = JSON.parse(m[1]);
    } catch {
      break;
    }
    if (!list.length) break;
    const firstId = list[0]?.idProduct;
    if (firstId && seenFirst.has(firstId)) break;
    if (firstId) seenFirst.add(firstId);
    for (const p of list) {
      const price = num(p.sellPrice || p.price);
      if (!price) continue;
      const img = (p.urlImage || "").replace(/^http:/, "https:");
      add({
        key: `p${p.idProduct}`,
        name: clean(p.nameProduct),
        price,
        store: "Preech",
        url: p.urlProduct,
        image: img,
        brand: clean(p.brand || ""),
        offers: 0,
      });
      total++;
    }
    page++;
  }
  console.log(`  Preech: ${total} produtos (filtrados 60% depois)`);
}


async function downloadImages() {
  let ok = 0;
  for (const it of items) {
    if (!it.image) continue;
    const file = join(IMG_DIR, `${it.key}.jpg`);
    it.localImage = `img/${it.key}.jpg`;
    if (existsSync(file)) {
      ok++;
      continue;
    }
    try {
      const r = await fetchWithRetry(it.image, { headers: { "User-Agent": UA, Referer: "https://www.google.com/" } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      ok++;
    } catch (e) {
      console.warn(`  ! imagem ${it.key}: ${e.message}`);
      it.localImage = null;
    }
  }
  console.log(`  imagens: ${ok}/${items.length}`);
}

/* ------------------------------- run -------------------------------- */
console.log("coletando…");
await kabum();
await kabumCategory("perifericos/-mouse-gamer", "mouse", 2);
await kabumCategory("gamer/xbox/controles-xbox", "controle-xbox", 1);
await kabumCategory("gamer/playstation/controles-playstation", "controle-ps", 1);
await guerra();
await buscape();
await shopinfo();
await preech();

items.sort((a, b) => a.price - b.price);
await downloadImages();

const payload = { updatedAt: new Date().toISOString(), items };
writeFileSync(join(ROOT, "data.js"), `window.KEYBOARDS = ${JSON.stringify(payload, null, 1)};\n`);
writeFileSync(join(ROOT, "version.json"), JSON.stringify({ updatedAt: payload.updatedAt, count: items.length }, null, 1));

const byStore = {};
for (const i of items) byStore[i.store] = (byStore[i.store] || 0) + 1;
const mag = items.filter((i) => i.type === "magnetico").length;
const mec = items.filter((i) => i.type === "mecanico").length;
const mou = items.filter((i) => i.type === "mouse").length;
const xb = items.filter((i) => i.type === "controle-xbox").length;
const ps = items.filter((i) => i.type === "controle-ps").length;
console.log(`\nOK: ${items.length} produtos (${mag} magnéticos, ${mec} mecânicos, ${mou} mouse, ${xb} controles Xbox, ${ps} controles PlayStation)`);
console.log("por loja:", byStore);
