// The page's first picture (src/client/boot.html), put away once there's a screen to show instead of it.
let up = true;

export function bootDone() {
  if (!up || typeof document === "undefined") return;
  up = false;
  (window as unknown as { __tripUp?: boolean }).__tripUp = true;
  const boot = document.getElementById("boot");
  if (!boot) return;
  // (two frames: the screen under it has been drawn)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      boot.className = "gone";
      setTimeout(() => boot.remove(), 450);
    }),
  );
}
