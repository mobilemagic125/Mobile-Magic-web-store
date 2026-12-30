/**
 * Gives every product and every category its own HTML file, and writes the
 * sitemaps.
 *
 * The shop is a single-page app, so until now every URL served the same shell:
 * one title, one description, no product data. Google read one page for 2,300
 * products, and a shared link showed the shop's generic card instead of the
 * thing being shared. This runs after `vite build` and writes, for each page, a
 * copy of the built shell with that page's own title, description, canonical,
 * share tags and structured data already in the HTML — before any JavaScript.
 *
 * It reads the catalogue and writes files. It never writes to the catalogue.
 */
import fs from "node:fs";
import path from "node:path";

const DIST = "dist";

// Vite reads .env by itself; a plain node script does not. Locally that left
// the catalogue unreachable, so the file is read here when the environment has
// nothing — CI passes the same names as real environment variables.
if (!process.env.VITE_SUPABASE_URL && fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || "https://mobile-magic-store.pages.dev").replace(/\/+$/, "");
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
const PAGE_SIZE = 1000;
const START = "<!--seo:start-->";
const END = "<!--seo:end-->";
const OG_FALLBACK = `${siteUrl}/og-image.jpg`;

// The shop's own published details. The address is the one on the contact
// page and the phone is the one in the footer; nothing here is invented.
const STORE = {
  name: "Mobile Magic",
  tagline: "كل اللي موبايلك محتاجه",
  phone: "+201001266115",
  street: "حدائق حلوان - ميدان الجامع",
  locality: "حلوان",
  region: "القاهرة",
  country: "EG",
  social: [
    "https://www.facebook.com/mobilemagic74",
    "https://www.instagram.com/mobile_magic00",
    "https://www.tiktok.com/@mobilemagic6",
  ],
};

const currency = "ج.م";
const formatPrice = (amount) => `${Number(amount).toLocaleString("en-US")} ${currency}`;
const esc = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
/** JSON inside a <script> tag must not be able to close the tag. */
const jsonLd = (data) => JSON.stringify(data, null, 2).replace(/</g, "\\u003c");
const day = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

/** A meta description long enough to say something, short enough not to be cut. */
function clip(text, limit = 155) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 80 ? cut.slice(0, space) : cut).trim()}…`;
}

async function fetchAll(table, select, filters = "") {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = `${supabaseUrl}/rest/v1/${table}?select=${select}${filters}&limit=${PAGE_SIZE}&offset=${offset}`;
    const response = await fetch(url, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
    });
    if (!response.ok) throw new Error(`${table}: ${response.status} ${await response.text()}`);
    const page = await response.json();
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

const shell = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
if (!shell.includes(START) || !shell.includes(END)) {
  console.error("index.html has no <!--seo:start--> / <!--seo:end--> markers; nothing to replace.");
  process.exit(1);
}

function head({
  title,
  description,
  canonical,
  image = OG_FALLBACK,
  type = "website",
  noindex = false,
  price,
  structured = [],
}) {
  const lines = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    noindex ? `<meta name="robots" content="noindex,follow" />` : "",
    `<meta property="og:site_name" content="Mobile Magic" />`,
    `<meta property="og:locale" content="ar_EG" />`,
    `<meta property="og:type" content="${esc(type)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    price ? `<meta property="product:price:amount" content="${esc(price)}" />` : "",
    price ? `<meta property="product:price:currency" content="EGP" />` : "",
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    ...structured.map((block) => `<script type="application/ld+json">\n${jsonLd(block)}\n    </script>`),
  ].filter(Boolean);
  return `${START}\n    ${lines.join("\n    ")}\n    ${END}`;
}

function decodeRoute(routePath) {
  try {
    const decoded = decodeURIComponent(routePath);
    return decoded.split("/").length === routePath.split("/").length ? decoded : routePath;
  } catch {
    return routePath;
  }
}

function writePage(routePath, headHtml) {
  // A flat file per route, not a directory with an index.html: Pages answers
  // /shop from shop.html directly, where a directory would 308 to /shop/ and
  // put the address out of step with its own canonical.
  //
  // Pages decodes the address before it looks for the file, so a sku carrying
  // a space is requested as /product/OFF%201 and looked up as "OFF 1.html". The
  // file on disk therefore has to carry the decoded name; writing the encoded
  // one left that product's page answering 404 while the sitemap still pointed
  // at it. A name that would decode into an extra path segment stays as it is.
  const filePath = decodeRoute(routePath);
  const target =
    routePath === "/"
      ? path.join(DIST, "index.html")
      : path.join(DIST, `${filePath.replace(/^\//, "")}.html`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, shell.replace(new RegExp(`${START}[\\s\\S]*?${END}`), headHtml), "utf8");
}

const organizationNode = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${siteUrl}/#organization`,
  name: STORE.name,
  url: siteUrl,
  logo: OG_FALLBACK,
  sameAs: STORE.social,
  contactPoint: {
    "@type": "ContactPoint",
    telephone: STORE.phone,
    contactType: "customer service",
    areaServed: "EG",
    availableLanguage: ["ar"],
  },
});

const storeNode = () => ({
  "@context": "https://schema.org",
  "@type": "Store",
  "@id": `${siteUrl}/#store`,
  name: STORE.name,
  url: siteUrl,
  image: OG_FALLBACK,
  logo: OG_FALLBACK,
  telephone: STORE.phone,
  currenciesAccepted: "EGP",
  paymentAccepted: "Cash on delivery",
  address: {
    "@type": "PostalAddress",
    streetAddress: STORE.street,
    addressLocality: STORE.locality,
    addressRegion: STORE.region,
    addressCountry: STORE.country,
  },
  parentOrganization: { "@id": `${siteUrl}/#organization` },
});

const websiteNode = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${siteUrl}/#website`,
  name: `${STORE.name} | ${STORE.tagline}`,
  url: siteUrl,
  publisher: { "@id": `${siteUrl}/#organization` },
  potentialAction: {
    "@type": "SearchAction",
    target: `${siteUrl}/shop?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
});

/** The breadcrumb the product page actually shows: home / store / category / name. */
const productBreadcrumb = (product, categoryName, canonical) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${siteUrl}/` },
    { "@type": "ListItem", position: 2, name: "المتجر", item: `${siteUrl}/shop` },
    ...(categoryName
      ? [
          {
            "@type": "ListItem",
            position: 3,
            name: categoryName,
            item: `${siteUrl}/category/${encodeURIComponent(product.category_slug)}`,
          },
        ]
      : []),
    { "@type": "ListItem", position: categoryName ? 4 : 3, name: product.name_ar || product.sku, item: canonical },
  ],
});

const main = async () => {
  const categories = await fetchAll("categories", "slug,name_ar,sort_order,is_hidden", "&order=sort_order.asc");
  const products = await fetchAll(
    "products",
    "id,sku,name_ar,brand,price_egp,stock,image_url,description_ar,category_slug,updated_at,created_at",
    "&is_active=not.is.false&order=sku.asc",
  );
  const images = await fetchAll("product_images", "product_id,url,sort_order", "&order=sort_order.asc");
  const gallery = new Map();
  for (const row of images) {
    if (!row.url) continue;
    const list = gallery.get(row.product_id) ?? [];
    list.push(row.url);
    gallery.set(row.product_id, list);
  }
  const categoryNames = new Map(categories.map((row) => [row.slug, row.name_ar]));
  const productsByCategory = new Map();
  const latestByCategory = new Map();
  for (const product of products) {
    const slug = product.category_slug ?? "";
    productsByCategory.set(slug, (productsByCategory.get(slug) ?? 0) + 1);
    const stamp = product.updated_at ?? product.created_at;
    if (stamp && (!latestByCategory.has(slug) || stamp > latestByCategory.get(slug))) {
      latestByCategory.set(slug, stamp);
    }
  }

  // ---- homepage
  writePage(
    "/",
    head({
      title: "Mobile Magic | كل اللي موبايلك محتاجه - إكسسوارات موبايلات أصلية في مصر",
      description:
        "متجر Mobile Magic في مصر لإكسسوارات الموبايل الأصلية: جرابات MagSafe، باور بانك، شواحن سريعة GaN، سماعات، كابلات واسكرينات 9H مع شحن سريع والدفع عند الاستلام.",
      canonical: `${siteUrl}/`,
      structured: [organizationNode(), websiteNode(), storeNode()],
    }),
  );

  // ---- one page per category
  for (const category of categories) {
    const count = productsByCategory.get(category.slug) ?? 0;
    const canonical = `${siteUrl}/category/${encodeURIComponent(category.slug)}`;
    writePage(
      `/category/${encodeURIComponent(category.slug)}`,
      head({
        title: `${category.name_ar} | Mobile Magic`,
        description: clip(
          `${category.name_ar}: ${count} منتج في متجر Mobile Magic مصر، بأسعار مناسبة مع شحن لكل المحافظات والدفع عند الاستلام، وضمان استبدال واسترجاع.`,
        ),
        canonical,
        structured: [
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${siteUrl}/` },
              { "@type": "ListItem", position: 2, name: "المتجر", item: `${siteUrl}/shop` },
              { "@type": "ListItem", position: 3, name: category.name_ar, item: canonical },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: category.name_ar,
            url: canonical,
            description: `${count} منتج من ${category.name_ar}`,
            isPartOf: { "@id": `${siteUrl}/#website` },
          },
        ],
      }),
    );
  }

  // ---- one page per product
  for (const product of products) {
    const name = product.name_ar || product.sku;
    const price = Number(product.price_egp ?? 0);
    const inStock = Number(product.stock ?? 0) > 0;
    const canonical = `${siteUrl}/product/${encodeURIComponent(product.sku)}`;
    const cover = product.image_url && /^https?:\/\//.test(product.image_url) ? product.image_url : null;
    const extra = (gallery.get(product.id) ?? []).filter((url) => url !== cover);
    // The same photo can be listed twice in the gallery; Google wants each once.
    const allImages = [...new Set([...(cover ? [cover] : []), ...extra])];
    const image = cover ?? OG_FALLBACK;
    const categoryName = categoryNames.get(product.category_slug) ?? "";
    const ownText = (product.description_ar ?? "").replace(/\s+/g, " ").trim();
    const description = ownText
      ? clip(`${name} — ${ownText}`)
      : clip(`${name} بسعر ${formatPrice(price)} مع ضمان استبدال واسترجاع والدفع عند الاستلام في مصر.`);
    // The brand column sometimes holds the phone a part fits rather than its
    // maker; where the name already names a different maker, it is left out.
    const brand =
      product.brand && !String(name).toLowerCase().includes(String(product.brand).toLowerCase())
        ? product.brand
        : null;

    writePage(
      `/product/${encodeURIComponent(product.sku)}`,
      head({
        // The name is never cut: a shortened product name is a wrong title. The
        // shop's name is what gives way when the line is too long.
        title: `${name} | Mobile Magic`.length <= 75 ? `${name} | Mobile Magic` : name,
        description,
        canonical,
        image,
        type: "product",
        price,
        structured: [
          {
            "@context": "https://schema.org",
            "@type": "Product",
            name,
            ...(ownText ? { description: ownText.slice(0, 900) } : {}),
            ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
            sku: product.sku,
            mpn: product.sku,
            ...(allImages.length ? { image: allImages } : {}),
            offers: {
              "@type": "Offer",
              url: canonical,
              priceCurrency: "EGP",
              price: price.toFixed(2),
              availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
              itemCondition: "https://schema.org/NewCondition",
              seller: { "@id": `${siteUrl}/#organization` },
              // The returns page: 14 days for any reason at no cost, 30 days
              // for a defect. Schema.org carries one number of days, so the
              // markup states the unconditional window and links the page that
              // states the longer one.
              hasMerchantReturnPolicy: {
                "@type": "MerchantReturnPolicy",
                applicableCountry: "EG",
                returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
                merchantReturnDays: 14,
                returnFees: "https://schema.org/FreeReturn",
                customerRemorseReturnFees: "https://schema.org/FreeReturn",
                itemDefectReturnFees: "https://schema.org/FreeReturn",
                merchantReturnLink: `${siteUrl}/returns`,
              },
            },
          },
          productBreadcrumb(product, categoryName, canonical),
        ],
      }),
    );
  }

  // ---- the plain pages, so a real 404 page can exist without breaking them
  const plain = [
    { route: "/shop", site: true, title: "كل المنتجات | Mobile Magic", description: "تصفح كل منتجات إكسسوارات الموبايل الأصلية في Mobile Magic مصر بأفضل الأسعار مع شحن سريع والدفع عند الاستلام." },
    { route: "/about", site: true, title: "من نحن | Mobile Magic", description: "تعرف على Mobile Magic، متجر إكسسوارات الموبايل الأصلية في مصر، وضمان الاستبدال والاسترجاع والدفع عند الاستلام." },
    { route: "/returns", site: true, title: "الاستبدال والاسترجاع | Mobile Magic", description: "سياسة الاستبدال والاسترجاع في Mobile Magic مصر: الشروط والمدة وطريقة الطلب." },
    { route: "/contact", site: true, title: "تواصل معنا | Mobile Magic", description: `تواصل مع Mobile Magic على واتساب أو الهاتف ${STORE.phone}، أو زورنا في ${STORE.street}.` },
    { route: "/checkout", title: "إتمام الطلب | Mobile Magic", description: "إتمام الطلب في Mobile Magic مع الدفع عند الاستلام.", noindex: true },
    { route: "/cart", title: "سلة المشتريات | Mobile Magic", description: "سلة المشتريات في Mobile Magic.", noindex: true },
    { route: "/admin", title: "لوحة المتجر | Mobile Magic", description: "لوحة إدارة متجر Mobile Magic.", noindex: true },
  ];
  for (const page of plain) {
    writePage(
      page.route,
      head({
        title: page.title,
        description: clip(page.description),
        canonical: `${siteUrl}${page.route}`,
        noindex: Boolean(page.noindex),
        // Every indexable page names the shop and its search, so the nodes do
        // not have to be guessed from whichever page a crawler lands on.
        structured: page.site ? [organizationNode(), websiteNode()] : [],
      }),
    );
  }

  // ---- a real 404: an unknown address answers 404 instead of a 200 copy of the shop
  fs.writeFileSync(
    path.join(DIST, "404.html"),
    shell.replace(
      new RegExp(`${START}[\\s\\S]*?${END}`),
      head({
        title: "الصفحة غير موجودة | Mobile Magic",
        description: "الصفحة اللي بتدور عليها مش موجودة في Mobile Magic. تصفح المتجر أو ارجع للرئيسية.",
        canonical: `${siteUrl}/404`,
        noindex: true,
      }),
    ),
    "utf8",
  );

  // ---- sitemaps: an index, then one file per kind, so a crawler can fetch only
  // what changed instead of a 2,300 line document.
  const urlset = (entries) =>
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries.map(
        (e) =>
          `  <url>\n    <loc>${esc(e.loc)}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ""}\n    <changefreq>${e.freq}</changefreq>\n    <priority>${e.prio}</priority>\n  </url>`,
      ),
      "</urlset>",
      "",
    ].join("\n");

  const productEntries = products.map((p) => ({
    loc: `${siteUrl}/product/${encodeURIComponent(p.sku)}`,
    lastmod: day(p.updated_at ?? p.created_at),
    freq: "weekly",
    prio: "0.7",
  }));
  const categoryEntries = categories.map((c) => ({
    loc: `${siteUrl}/category/${encodeURIComponent(c.slug)}`,
    lastmod: day(latestByCategory.get(c.slug)),
    freq: "weekly",
    prio: "0.8",
  }));
  const pageEntries = [
    { loc: `${siteUrl}/`, lastmod: day(new Date()), freq: "daily", prio: "1.0" },
    { loc: `${siteUrl}/shop`, lastmod: day(new Date()), freq: "daily", prio: "0.9" },
    { loc: `${siteUrl}/about`, freq: "monthly", prio: "0.4" },
    { loc: `${siteUrl}/returns`, freq: "monthly", prio: "0.4" },
    { loc: `${siteUrl}/contact`, freq: "monthly", prio: "0.4" },
  ];

  fs.writeFileSync(path.join(DIST, "sitemap-products.xml"), urlset(productEntries), "utf8");
  fs.writeFileSync(path.join(DIST, "sitemap-categories.xml"), urlset(categoryEntries), "utf8");
  fs.writeFileSync(path.join(DIST, "sitemap-pages.xml"), urlset(pageEntries), "utf8");
  const children = [
    { file: "sitemap-products.xml", lastmod: day(new Date()) },
    { file: "sitemap-categories.xml", lastmod: day(new Date()) },
    { file: "sitemap-pages.xml", lastmod: day(new Date()) },
  ];
  fs.writeFileSync(
    path.join(DIST, "sitemap.xml"),
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...children.map((c) => `  <sitemap>\n    <loc>${siteUrl}/${c.file}</loc>\n    <lastmod>${c.lastmod}</lastmod>\n  </sitemap>`),
      "</sitemapindex>",
      "",
    ].join("\n"),
    "utf8",
  );

  console.log(
    `seo pages: ${products.length} products, ${categories.length} categories, ${plain.length} pages, 404.html; sitemap index + products(${productEntries.length}) + categories(${categoryEntries.length}) + pages(${pageEntries.length})`,
  );
};

main().catch((error) => {
  // A catalogue hiccup must not block a deploy: the app itself is still fine,
  // and the pages that were already written stay in place.
  console.error("seo pages failed, deploying without them:", error.message);
});
