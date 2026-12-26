/**
 * Registers the service worker that makes the store installable.
 *
 * Only in a production build: the dev server has no sw.js, and a worker caching
 * a half-built dev tree is a debugging trap.
 *
 * Registration waits for the load event so it never competes with the first
 * screen for bandwidth. There is no update prompt on purpose: the worker takes
 * over on the next launch, and the pages it serves carry no prices, so a new
 * build arriving late can never show a customer an old price.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD) return;
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // An install that fails (an old browser, a blocked worker) leaves the
      // store exactly as it was: a normal website.
    });
  });
}
