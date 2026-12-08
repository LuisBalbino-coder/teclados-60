// Servidor estático simples para ver o site localmente.
// Uso: bun server.mjs  ->  http://127.0.0.1:4173
import { join, extname } from "node:path";

const PORT = 4173;
const ROOT = import.meta.dir;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    let path = decodeURIComponent(url.pathname);
    if (path === "/") path = "/index.html";
    const file = Bun.file(join(ROOT, path));
    if (!(await file.exists())) return new Response("404", { status: 404 });
    return new Response(file, {
      headers: { "Content-Type": MIME[extname(path).toLowerCase()] || "application/octet-stream" },
    });
  },
});

console.log(`Site em http://127.0.0.1:${PORT}`);
