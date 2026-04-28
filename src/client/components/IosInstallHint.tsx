import { useEffect, useState } from "react";
import { Share, X } from "lucide-react";

const HIDE_KEY = "eurosummer.iosHintDismissed";

function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

export function IosInstallHint() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!isIosSafari()) return;
    if (isStandalone()) return;
    if (localStorage.getItem(HIDE_KEY)) return;
    const t = setTimeout(() => setShow(true), 1500);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <div className="fixed bottom-24 left-4 right-4 z-30 rounded-2xl border border-slate-700 bg-slate-900/95 p-4 shadow-2xl">
      <div className="flex items-start gap-3">
        <div className="flex-1 text-sm text-slate-200">
          <p className="font-medium">Install on home screen</p>
          <p className="mt-0.5 text-xs text-slate-400">
            Tap <Share size={12} className="inline align-text-top" /> Share, then
            “Add to Home Screen”.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(HIDE_KEY, "1");
            setShow(false);
          }}
          className="rounded-full p-1 text-slate-500 hover:text-slate-200"
          aria-label="Dismiss"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
