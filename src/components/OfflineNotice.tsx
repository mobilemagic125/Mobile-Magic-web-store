import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/**
 * A thin bar that appears only when the phone has no connection.
 *
 * The app shell is cached, so with no network the shop still opens — but the
 * products come from the database and cannot load, and a customer looking at
 * loading placeholders with no explanation thinks the shop is broken. This says
 * what is happening and goes away by itself when the connection comes back.
 */
const OfflineNotice = () => {
  const [offline, setOffline] = useState(() =>
    typeof navigator === "undefined" ? false : navigator.onLine === false,
  );

  useEffect(() => {
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="bg-warning/15 text-warning border-b border-warning/25 text-sm font-bold px-4 py-2 flex items-center justify-center gap-2"
    >
      <WifiOff size={15} aria-hidden="true" />
      <span>مفيش اتصال بالإنترنت — المنتجات هتظهر أول ما الشبكة ترجع.</span>
    </div>
  );
};

export default OfflineNotice;
