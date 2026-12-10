import fs from "node:fs";
import path from "node:path";

/**
 * Builds public/sitemap.xml from the live Supabase catalog.
 *
 * Usage:
 *   SITE_URL=https://mobilemagic.example \
 *   SUPABASE_URL=https://xxxx.supabase.co \
 *   SUPABASE_ANON_KEY=eyJ... \
 *   npm run sitemap
 *
 * VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are accepted as fallbacks.
 */

const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || "").replace(/\/+$/, "");
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(
  /\/+$/,
  "",
);
const supabaseKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  "";

if (!siteUrl) {
  console.error("Please provide SITE_URL (e.g. SITE_URL=https://yourdomain.com npm run sitemap)");
  process.exit(1);
}

if (!supabaseUrl || !supabaseKey) {
  console.error(
    "Please provide SUPABASE_URL and SUPABASE_ANON_KEY so the sitemap can read the live catalog.",
  );
  process.exit(1);
}

const PAGE_SIZE = 1000;

async function fetchAll(table, select, filters = "") {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = `${supabaseUrl}/rest/v1/${table}?select=${select}${filters}&limit=${PAGE_SIZE}&offset=${offset}`;
    const response = await fetch(url, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
    });
    if (!response.ok) {
      throw new Error(`Supabase responded ${response.status} for ${table}: ${await response.text()}`);
    }
    const page = await response.json();
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

const categories = await fetchAll("categories", "slug", "&order=sort_order.asc");
const products = await fetchAll("products", "sku", "&is_active=not.is.false&order=sku.asc");

const entries = [
  { loc: `${siteUrl}/`, freq: "daily", prio: "1.0" },
  { loc: `${siteUrl}/shop`, freq: "daily", prio: "0.9" },
  { loc: `${siteUrl}/shop?deals=true`, freq: "daily", prio: "0.9" },
  ...categories.map((row) => ({
    loc: `${siteUrl}/shop?category=${encodeURIComponent(row.slug)}`,
    freq: "weekly",
    prio: "0.8",
  })),
  ...products.map((row) => ({
    loc: `${siteUrl}/product/${encodeURIComponent(row.sku)}`,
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
console.log(
  `Generated public/sitemap.xml with ${entries.length} URLs (${products.length} products, ${categories.length} categories) for ${siteUrl}`,
);
