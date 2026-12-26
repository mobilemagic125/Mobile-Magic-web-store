/**
 * The store's service worker.
 *
 * This file is a template: scripts/generate-sw.mjs fills in the version and the
 * file list from dist after every build, so the worker can never list a file
 * that is not in the deploy, and any change to a built file changes the cache
 * name and retires the old one.
 *
 * What it keeps:
 *   - the app shell (the built index.html) and the built JS/CSS it needs, so a
 *     repeat visit opens from the phone instead of the network, and a visit with
 *     no connection still opens the shop and shows its own "could not load
 *     products" panel with a retry button instead of the browser's error page;
 *   - the Google Fonts files the design uses.
 *
 * What it never touches:
 *   - anything that carries catalogue data. Every product, price and stock
 *     number is read live from Supabase on every page, exactly as before. A
 *     cached price would be a customer paying the wrong number, so no response
 *     from Supabase (REST, auth, storage) or from the Turnstile challenge is
 *     ever stored, and requests to them are not intercepted at all;
 *   - product and category pages. Those are real HTML files with a price in
 *     them, so they are always fetched from the network; when there is no
 *     connection the shell is served instead and the page loads its data live;
 *   - any request that is not a GET, which covers placing an order, signing in
 *     to the dashboard and the chat.
 */

const VERSION = "__VERSION__";
const SHELL_CACHE = `mm-shell-${VERSION}`;
const FONT_CACHE = `mm-fonts-${VERSION}`;
const SHELL_URL = "/";

// Written by scripts/generate-sw.mjs: the shell, the manifest, the icons and
// the built JS/CSS for this exact deploy.
const PRECACHE = __PRECACHE__;

const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // Plain requests on purpose: the built files are hashed and already
      // immutable in the HTTP cache, so this fills from there instead of
      // downloading the app a second time right after the first visit.
      // If any file fails the whole install fails and the previous worker keeps
      // serving; a half-filled cache would break the app instead.
      await cache.addAll(PRECACHE.map((url) => new Request(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.map((name) =>
          name.startsWith("mm-") && name !== SHELL_CACHE && name !== FONT_CACHE
            ? caches.delete(name)
            : Promise.resolve(false),
        ),
      );
      await self.clients.claim();
    })(),
  );
});

/** Hashed build files and icons: same name means same bytes, so cache first. */
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}

async function handleNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  const isShell = new URL(request.url).pathname === SHELL_URL;

  if (isShell) {
    const cached = await cache.match(SHELL_URL);
    if (cached) return cached;
  }

  try {
    const response = await fetch(request);
    if (response && response.ok && isShell) cache.put(SHELL_URL, response.clone());
    return response;
  } catch (error) {
    // Offline, or the request never left the phone. Any page opens the shell;
    // the page then reads its data live and shows the shop's own error panel.
    const shell = await cache.match(SHELL_URL);
    if (shell) return shell;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    // Fonts only. Supabase, Turnstile and the image host are left alone: they
    // carry data and prices, and the browser must always ask for them live.
    if (FONT_HOSTS.includes(url.hostname)) {
      event.respondWith(cacheFirst(request, FONT_CACHE));
    }
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/favicon.ico"
  ) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  }
  // Everything else same-origin (sitemap, robots.txt, manifest) goes straight
  // to the network.
});
