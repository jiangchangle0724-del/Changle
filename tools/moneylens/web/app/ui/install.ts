// Home Screen windows on older iPhones expose only navigator.standalone.
export const standalone = (): boolean =>
  matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const onIPhone = (): boolean => /\biPhone\b/.test(navigator.userAgent);

function platform(): "safari" | "chrome" | null {
  if (standalone()) return null;
  const ua = navigator.userAgent;
  if (onIPhone() && /Version\/.* Mobile\/.* Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) return "safari";
  if (/Android.* Chrome\//.test(ua) && !/; wv\)|EdgA|SamsungBrowser|OPR\//.test(ua)) return "chrome";
  return null;
}

// The event can come before the vault opens and can only be used once, from a user gesture.
type InstallEvent = Event & { prompt(): Promise<unknown> };
let deferred: InstallEvent | undefined;
export function listenForInstall(): void {
  if (platform() !== "chrome") return;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as InstallEvent;
  });
  window.addEventListener("appinstalled", dismissInstall);
}

export function dismissInstall(): void {
  deferred = undefined;
  try { localStorage.setItem("moneylens.install", "closed"); } catch { /* storage was disabled */ }
}

export function install(): void {
  const prompt = deferred;
  dismissInstall();
  void prompt?.prompt().catch(() => undefined);
}

// Count only visits to the open home on eligible phones. Keep at most two local dates,
// discarding them on the third day. No account id, amounts or server-side tracking.
export function installHint(today: string): "safari" | "chrome" | null {
  const phone = platform();
  if (!phone) return null;
  try {
    const saved = localStorage.getItem("moneylens.install");
    if (saved === "closed") return null;
    if (saved !== "ready") {
      const days = new Set((saved ?? "").split(",").filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)));
      days.add(today);
      localStorage.setItem("moneylens.install", days.size >= 3 ? "ready" : [...days].join(","));
      if (days.size < 3) return null;
    }
    return phone === "safari" || deferred ? phone : null;
  } catch {
    return null;
  }
}
