// Avisa a Bing, Yandex y otros buscadores (IndexNow) de que la web ha cambiado.
// Usar SOLO después de publicar: node scripts/indexnow.mjs
// La clave es pública a propósito: está en casaiglesias.es/2c5ece2fd6b29c104378df3e079dff0d.txt
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const KEY = "2c5ece2fd6b29c104378df3e079dff0d";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const urls = [...readFileSync(join(root, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: "casaiglesias.es", key: KEY, keyLocation: `https://casaiglesias.es/${KEY}.txt`, urlList: urls }),
});
console.log(`IndexNow: ${res.status} ${res.statusText} (${urls.length} direcciones)`);
