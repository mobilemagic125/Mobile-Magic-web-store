import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

/**
 * The install row in the footer.
 *
 * Rules it follows, because a shop that nags loses customers:
 *   - it exists only after the browser has fired beforeinstallprompt, which is
 *     the browser's own statement that the app can be installed right now. No
 *     guessed button, no banner on a browser that would not install it.
 *   - it is not shown inside the installed app itself.
 *   - dismissing it is final: the choice is kept, and the row never comes back.
 *   - on iPhone there is no install event to wait for (Safari installs from the
 *     Share menu), so the row is a quiet one-line hint instead of a fake button.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "mm-install-dismissed";

function isStandalone() {
  if (typeof window === "undefined") return false;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

function isIosSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const webkit = /WebKit/.test(ua);
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return ios && webkit && !otherBrowser;
}

const InstallAppRow = () => {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;

    let stored = false;
    try {
      stored = window.localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      stored = false;
    }
    if (stored) {
      setDismissed(true);
      return;
    }

    if (isIosSafari()) setIosHint(true);
    setReady(true);

    const onPrompt = (event: Event) => {
      // Keep the event so our own button can call it, and stop the browser from
      // showing a second, competing prompt.
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    setInstallEvent(null);
    setIosHint(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Private mode with storage blocked: the row stays gone for this visit.
    }
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") {
      setInstallEvent(null);
      return;
    }
    // They said not now: keep the row but stop asking twice in one visit.
    setInstallEvent(null);
  };

  if (dismissed || !ready) return null;
  if (!installEvent && !iosHint) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
        <Download size={18} className="text-secondary flex-shrink-0" aria-hidden="true" />
        <p className="text-sm text-white/70 flex-1 leading-relaxed">
          {installEvent ? (
            <>
              <span className="font-bold text-white">ثبّت المتجر على شاشتك</span> — يفتح على طول
              من غير متصفح.
            </>
          ) : (
            <>
              <span className="font-bold text-white">ثبّت المتجر على شاشتك</span> — على الآيفون: زر
              المشاركة، ثم «إضافة إلى الشاشة الرئيسية».
            </>
          )}
        </p>
        {installEvent && (
          <button
            type="button"
            onClick={install}
            className="flex-shrink-0 rounded-lg bg-secondary hover:bg-secondary/90 px-4 py-2 text-sm font-bold text-secondary-foreground transition"
          >
            تثبيت
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="إغلاق"
          className="flex-shrink-0 rounded-lg p-1.5 text-white/50 hover:text-white hover:bg-white/10 transition"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};

export default InstallAppRow;
