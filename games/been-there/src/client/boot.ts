// The page's first picture (src/client/boot.html), put away once there's a screen to show instead of it.
let up = true;

/** The stylesheet is in: a colour every screen uses is there (each browser tells a lost one its own way). */
const styled = () => getComputedStyle(document.documentElement).getPropertyValue("--gel").trim() !== "";

/**
 * A connection that drops for a moment can lose the stylesheet and not the code, and the game must never
 * come up without it: it's asked for again, a few times, while the picture stays up.
 */
async function styles(): Promise<boolean> {
  const link = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]');
  if (!link || styled()) return true;
  for (const wait of [0, 1000, 3000]) {
    await new Promise((go) => setTimeout(go, wait));
    const again = document.createElement("link");
    again.rel = "stylesheet";
    again.href = `${link.href}${link.href.includes("?") ? "&" : "?"}again=${Date.now()}`;
    await new Promise((go) => {
      again.onload = again.onerror = go;
      link.insertAdjacentElement("afterend", again);
    });
    if (styled()) return true;
    again.remove();
  }
  return false;
}

export function bootDone() {
  if (!up || typeof document === "undefined") return;
  up = false;
  (window as unknown as { __tripUp?: boolean }).__tripUp = true;
  const boot = document.getElementById("boot");
  if (!boot) return;
  void styles().then((ok) => {
    // (no use without it: the picture says so, and a tap tries the page again)
    if (!ok) return void (boot.className = "slow");
    // (two frames: the screen under it has been drawn)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        boot.className = "gone";
        setTimeout(() => boot.remove(), 450);
      }),
    );
  });
}
