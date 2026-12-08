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

const IS_60 = /(^|\D)60\s*%|60 por cento/i;
const IS_MAG = /magn[eé]tic|hall\s*effect|\bhe\b|switch magn|rapid trigger/i;

async function html(url, extra = {}) {
  const res = await fetch(url, {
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

const items = [];
const seen = new Set();

function add(it) {
  if (!it.name || !it.price) return;
  if (!IS_60.test(it.name)) return;
  const key = `${it.store}|${norm(it.name)}|${it.price}`;
  if (seen.has(key)) return;
  seen.add(key);
  items.push({
    type: IS_MAG.test(it.name) ? "magnetico" : "mecanico",
    brand: clean(it.brand) || norm(it.name).split(" ")[0],
    rating: it.rating ?? null,
    reviews: it.reviews ?? 0,
    discount: 0,
    oldPrice: null,
    ...it,
  });
}

/* ------------------------------ KaBuM ------------------------------ */
async function kabum() {
  const searches = ["teclado magnetico 60", "teclado mecanico 60", "teclado mecanico 60 por cento"];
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

/* -------------------------- Guerra Digital -------------------------- */
async function guerra() {
  for (const term of ["teclado magnetico 60", "teclado mecanico 60"]) {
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
    "teclado magnetico 60",
    "teclado mecanico 60",
    "teclado hall effect 60",
    "teclado magnetico 60 por cento",
  ];
  for (const term of terms) {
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
        const store = clean(h.merchantName || h.bestOffer?.merchantName || "");
        const price = num(h.price ?? h.bestOffer?.price);
        if (!store || !price) continue;
        if (/kabum/i.test(store)) continue; // já temos o preço direto da loja
        add({
          key: `b${h.objectId || norm(h.name).replace(/\s/g, "").slice(0, 24)}`,
          name: clean(h.name),
          price,
          store,
          url: h.url?.startsWith("http") ? h.url : `https://www.buscape.com.br${h.url || ""}`,
          image: (h.image || "").replace(/^http:/, "https:"),
          offers: h.storeCount || 0,
        });
        added++;
      }
    }
    console.log(`  Buscapé "${term}": ${added} ofertas de outras lojas`);
  }
}

/* ----------------------------- download ----------------------------- */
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
      const r = await fetch(it.image, { headers: { "User-Agent": UA, Referer: "https://www.google.com/" } });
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
await guerra();
await buscape();

items.sort((a, b) => a.price - b.price);
await downloadImages();

const payload = { updatedAt: new Date().toISOString(), items };
writeFileSync(join(ROOT, "data.js"), `window.KEYBOARDS = ${JSON.stringify(payload, null, 1)};\n`);

const byStore = {};
for (const i of items) byStore[i.store] = (byStore[i.store] || 0) + 1;
const mag = items.filter((i) => i.type === "magnetico").length;
console.log(`\nOK: ${items.length} teclados 60% (${mag} magnéticos, ${items.length - mag} mecânicos)`);
console.log("por loja:", byStore);
