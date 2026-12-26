/**
 * Writes dist/sw.js from scripts/sw-template.js.
 *
 * Runs after `vite build` and after the SEO pages, so the worker knows the real
 * file names of this deploy. The cache version is a hash of the shell, the
 * manifest and every precached file: a deploy that changes anything gets a new
 * cache name, and the worker retires the old one when it activates.
 *
 * It reads dist and writes dist/sw.js. It never touches the catalogue.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DIST = "dist";
const TEMPLATE = "scripts/sw-template.js";

// The shell and the manifest. The icons are not here: nothing needs them
// offline, they are heavy, and the worker caches them the first time a browser
// asks for one. The generated product and category pages are deliberately
// absent: they carry prices, so they stay network-only.
const FIXED = ["/", "/manifest.webmanifest"];

// The chunks the first screen needs: the entry bundle, its vendor chunks and
// the CSS. Route chunks (Shop, ProductPage, Admin, Checkout ...) are left out
// on purpose — a customer who never opens the dashboard should not download it
// on install. They are cached the first time they are actually used.
const ENTRY_ASSET = /^(index|vendor)-[^/]*\.(js|css)$/;

const assetDir = path.join(DIST, "assets");
const allAssets = fs.existsSync(assetDir) ? fs.readdirSync(assetDir).filter((name) => /\.(js|css)$/.test(name)).sort() : [];
const assets = allAssets.filter((name) => ENTRY_ASSET.test(name)).map((name) => `/assets/${name}`);
const deferred = allAssets.length - assets.length;

const precache = [...FIXED, ...assets];

const missing = precache.filter((url) => {
  const file = path.join(DIST, url === "/" ? "index.html" : url.slice(1));
  return !fs.existsSync(file);
});
if (missing.length) {
  console.error(`sw.js: these files are not in dist, so the worker was not written:\n  ${missing.join("\n  ")}`);
  process.exit(1);
}

const hash = crypto.createHash("sha256");
for (const url of precache) {
  const file = path.join(DIST, url === "/" ? "index.html" : url.slice(1));
  hash.update(url);
  hash.update(fs.readFileSync(file));
}
const version = hash.digest("hex").slice(0, 12);

const template = fs.readFileSync(TEMPLATE, "utf8");
const output = template
  .replace("__VERSION__", version)
  .replace("__PRECACHE__", JSON.stringify(precache, null, 2));

fs.writeFileSync(path.join(DIST, "sw.js"), output);

const bytes = precache.reduce((total, url) => {
  const file = path.join(DIST, url === "/" ? "index.html" : url.slice(1));
  return total + fs.statSync(file).size;
}, 0);

console.log(
  `sw.js: version ${version}, ${precache.length} files precached (${Math.round(bytes / 1024)} KB), ` +
    `${deferred} route chunks cached on first use`,
);
