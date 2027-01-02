import { createElement as h, startTransition, useRef, type MouseEvent, type PointerEvent } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { Mascot } from "../home/Mascot";
import type { T } from "../i18n";
import { navigate } from "../router";
import { RULES_TEXT, workers } from "./ahead";
import { EASE, play, reduced } from "./motion";

const night = { background: "var(--color-bg)", color: "var(--color-text)" };
const paper = (shade: number) => ({
  background: shade ? `color-mix(in oklab, var(--color-bg) ${shade}%, var(--color-paper))` : "var(--color-paper)",
  color: "var(--color-bg)",
});

/** the bright pages of this site itself (styles/day.css); night stays night there, --color-bg doesn't */
const cream = { background: "color-mix(in oklab, var(--gel-amber) 8%, var(--color-paper))", color: "var(--night)" };

// Match each app's first frame. MoneyLens itself stays on its own origin.
export const colors = {
  when: cream, go: night, eat: paper(5), tuan: paper(0),
  split: night, finance: night, currency: cream, clock: cream, price: cream,
};

/**
 * Installed for the visible tab only. A failed warm-up can still be retried on tap. Chrome alone is asked: it waits
 * until a finger or a pointer is near. The newest Safari knows these rules too, but asks at once, and when Cloudflare
 * says no to a page ahead of its time (503) asks again, five times a second for as long as the tab is up (2026-12-24).
 */
export function warmTools(loadPages: () => Promise<unknown>) {
  const script = document.createElement("script");
  script.type = "speculationrules";
  script.textContent = RULES_TEXT;
  if ("userAgentData" in navigator) document.head.append(script);
  const warm = () => {
    // ToolPage is already in ToolsTab (also the router’s entry for it). 两清, each tool on that page and this are separate chunks.
    void Promise.allSettled([loadPages(), import("../tools/Finance")]);
  };
  const idle = typeof window.requestIdleCallback === "function";
  const id = idle ? window.requestIdleCallback(warm) : window.setTimeout(warm, 1500);
  return () => {
    script.remove();
    if (idle) window.cancelIdleCallback(id);
    else window.clearTimeout(id);
  };
}

let active = false;

/** Touch browsers may deliver click a frame or two after release. Start on a clean tap;
 * leave scrolling, long presses, multi-touch and the keyboard to the browser. */
export function useToolTaps() {
  const down = useRef<PointerEvent | null>(null);
  return {
    onPointerDown(e: PointerEvent) {
      down.current = e.pointerType === "touch" && e.isPrimary ? e : null;
    },
    onPointerCancel() {
      down.current = null;
    },
    onPointerUp(e: PointerEvent) {
      const start = down.current;
      down.current = null;
      if (!start || e.pointerId !== start.pointerId || e.defaultPrevented || e.timeStamp - start.timeStamp > 500) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 10) return;
      const card = (start.target as Element).closest<HTMLAnchorElement>("a.ui-tile");
      if (card?.contains(document.elementFromPoint(e.clientX, e.clientY))) card.click();
    },
  };
}

/**
 * Tile forwards its click (including keyboard activation). Leave new tabs and modified clicks native.
 * `way`: where it really leads, for a card whose app is at an address of its own and is asked something first (心里有数's,
 * tools/financeWay.ts). Its panel is that app's own bright first frame, and the browser leaves once the answer is there.
 */
export function launchTile(id: keyof typeof colors, name: T, icon: LucideIcon, handOff?: () => void, way?: () => Promise<string>) {
  return {
    name,
    // its picture has the tool's own name (lib/art.ts); the line icon is for the panel, which must need no download
    art: id,
    size: "wide" as const,
    onOpen(event?: MouseEvent<HTMLAnchorElement>) {
      if (!event || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const card = event.currentTarget;
      const path = card.pathname === "/go/" ? "/go" : card.pathname;
      if (card.origin !== location.origin && !way) return;
      event.preventDefault();
      if (active) return;
      active = true;
      handOff?.();
      const rect = card.getBoundingClientRect();
      // This root outlives the tab while Suspense waits for the new screen.
      const panel = document.createElement("div");
      panel.className = "tool-launch";
      panel.setAttribute("role", "status");
      Object.assign(panel.style, way ? paper(5) : colors[id]);
      document.body.append(panel);
      const root = createRoot(panel);
      flushSync(() => root.render(
        h("div", { className: "launch-center" },
          h(Mascot),
          h(icon, { "aria-hidden": true }),
          h("div", null, h("span", { lang: "zh-CN" }, `正在打开${name.zh}…`), " · ", h("span", { lang: "en" }, `Opening ${name.en}…`)),
          h("div", { className: "launch-bar" }),
          h("div", { className: "launch-slow" }, h("span", { lang: "zh-CN" }, "网有点慢，马上就好"), " · ", h("span", { lang: "en" }, "Slow connection, nearly there")),
        ),
      ));
      if (!reduced()) {
        const { width, height } = panel.getBoundingClientRect();
        const timing = { duration: 280, easing: EASE.settle };
        const inset = [rect.top, width - rect.right, height - rect.bottom, rect.left].map(n => n + "px").join(" ");
        play(panel, [{ clipPath: `inset(${inset} round var(--r-tile))` }, { clipPath: "inset(0 round 0)" }], timing);
        const x = rect.left + (rect.width - width) / 2;
        const y = rect.top + (rect.height - height) / 2;
        play(panel.firstElementChild, [{ transform: `translate(${x}px,${y}px) scale(.7)` }, { transform: "none" }], timing);
      }

      let observer: MutationObserver | undefined;
      const restore = (e: PageTransitionEvent) => { if (e.persisted) clear(); };
      function clear() {
        if (!panel.isConnected) return;
        observer?.disconnect();
        window.removeEventListener("pageshow", restore);
        window.removeEventListener("popstate", clear);
        window.clearTimeout(timeout);
        root.unmount();
        panel.remove();
        active = false;
      }
      // Also release a navigation cancelled by Stop, or a failed chunk.
      const timeout = window.setTimeout(clear, 30000);
      window.addEventListener("pageshow", restore);
      window.addEventListener("popstate", clear);
      if (way) {
        // (gone back to meanwhile, or given up: then nobody is taken anywhere)
        void way().then((to) => panel.isConnected && location.assign(to));
        return;
      }
      if (workers.includes(path)) {
        location.assign(card.href);
        return;
      }

      // A route change or an unmount may only mean the loading fallback. Wait for the real screen.
      const screen = id === "split" ? ".split.ui-category-tool" : ".tool-page.ui-category-tool";
      observer = new MutationObserver(() => {
        if (!document.querySelector(`${screen}, .app .notice-screen.broken`)) return;
        observer?.disconnect();
        panel.classList.add("launch-done");
        panel.addEventListener("animationend", e => { if (e.target === panel) clear(); });
        window.clearTimeout(timeout);
        window.setTimeout(clear, 500);
      });
      observer.observe(document.body, { childList: true, subtree: true });
      // Keep the old frame behind the expansion while React resolves a warmed lazy route.
      startTransition(() => navigate(card.pathname + card.search));
    },
  };
}
