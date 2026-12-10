import fs from "node:fs";
import path from "node:path";

const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || "").replace(/\/+$/, "");

if (!siteUrl) {
  console.error("Please provide SITE_URL (e.g. SITE_URL=https://yourdomain.com npm run sitemap)");
  process.exit(1);
}

const productsFile = fs.readFileSync(path.resolve("src/data/products.ts"), "utf-8");
const categoryBlock = productsFile.split("export const categories")[1].split("export const products")[0];
const productBlock = productsFile.split("export const products")[1];

const categories = [...categoryBlock.matchAll(/id:\s*"([^"]+)"/g)].map((m) => m[1]);
const products = [...productBlock.matchAll(/id:\s*"([^"]+)"/g)].map((m) => m[1]);

const entries = [
  { loc: `${siteUrl}/`, freq: "daily", prio: "1.0" },
  { loc: `${siteUrl}/shop`, freq: "daily", prio: "0.9" },
  { loc: `${siteUrl}/shop?deals=true`, freq: "daily", prio: "0.9" },
  ...categories.map((id) => ({
    loc: `${siteUrl}/shop?category=${encodeURIComponent(id)}`,
    freq: "weekly",
    prio: "0.8",
  })),
  ...products.map((id) => ({
    loc: `${siteUrl}/product/${encodeURIComponent(id)}`,
    freq: "weekly",
    prio: "0.7",
  })),
];

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map(
    (e) =>
      `  <url>\n    <loc>${e.loc}</loc>\n    <changefreq>${e.freq}</changefreq>\n    <priority>${e.prio}</priority>\n  </url>`,
  ),
  "</urlset>",
  "",
].join("\n");

fs.writeFileSync(path.resolve("public/sitemap.xml"), xml, "utf-8");
console.log(`Generated public/sitemap.xml with ${entries.length} URLs for ${siteUrl}`);
