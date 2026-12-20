/** A flick projects the last few pixels of travel. A single gesture can advance only one card. */
export function walletIndex(start: number, position: number, count: number): number {
  return Math.max(0, start - 1, Math.min(count - 1, start + 1, Math.round(position)));
}

/** Catch a snap at its displayed position. The deck still owns account selection. */
export function snap(node: HTMLElement, frame: { current: number }, to: number, duration: number) {
  const from = node.scrollLeft, start = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, Math.max(0, now - start) / duration);
    node.scrollLeft = to + (from - to) * (1 - t) ** 3;
    frame.current = t < 1 ? requestAnimationFrame(tick) : 0;
  };
  frame.current = requestAnimationFrame(tick);
}

/** Return the card to settle on, or undefined while the pointer is still moving. */
export function swipe(node: HTMLElement, down: PointerEvent, width: number, count: number) {
  const left = node.scrollLeft, start = Math.round(left / width);
  let last = down, speed = 0, horizontal = false;
  return (event: PointerEvent) => {
    const dt = event.timeStamp - last.timeStamp;
    if (event.type !== "pointermove") {
      if (!horizontal || event.type !== "pointerup") return start;
      const target = (node.scrollLeft + (dt < 90 ? speed * 130 : 0)) / width;
      return walletIndex(start, target, count);
    }
    const dx = down.clientX - event.clientX;
    // A pull may cancel native scrolling without cancelling the pointer. Give one axis the whole gesture.
    if (!horizontal) {
      const dy = Math.abs(event.clientY - down.clientY);
      if (Math.max(Math.abs(dx), dy) < 4) return;
      if (dy >= Math.abs(dx)) return start;
      horizontal = true;
    }
    if (dt > 0) speed = (last.clientX - event.clientX) / dt;
    last = event;
    node.scrollLeft = Math.max((start - 1) * width, Math.min((start + 1) * width, left + dx));
  };
}

// An amount is still a whole number of minor units, even between frames.
export function countAt(from: number | null, to: number, progress: number, reduced = false): number {
  if (from === null || reduced || progress >= 1 || Math.abs(to - from) * 100 < Math.abs(from)) return to;
  if (progress <= 0) return from;
  return Math.round(to + (from - to) * (1 - progress) ** 3);
}

// Only for painting. Preserve amountText's en-CA grouping, sign and precision,
// including when the amount is embedded in a translated budget sentence.
function figureParts(text: string) {
  const match = /^(-?)(\D*(?:\p{Sc}|[A-Z]{3})\s*)(\d+(?:,\d{3})*)(?:\.(\d+))?(.*)$/u.exec(text);
  if (!match) return;
  const digits = match[4] ?? "";
  const minor = Number(match[1]! + match[3]!.replaceAll(",", "") + digits);
  if (Number.isSafeInteger(minor)) return { minor, digits: digits.length, prefix: match[2]!, suffix: match[5]! };
}

// Observe only changes to existing text nodes. First paint, remounting a
// screen and adding a currency never count from zero. The real text remains
// the final value throughout, including for a reader focused on a budget.
export function observeAmounts(root: HTMLElement): () => void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const running = new Map<HTMLElement, () => number>();
  const observer = new MutationObserver((changes) => {
    for (const { target, oldValue } of changes) {
      const label = target.parentElement;
      if (!label?.matches(".dashboard-amount, .overview-hero-amount, .worth-amount, .budget-summary-words .hint, .budget-row-words, .budget-words") || !root.contains(label)) continue;
      const wallet = label.classList.contains("dashboard-amount");
      const host = wallet ? label.parentElement! : label;
      const caught = running.get(host)?.();
      // Scrubbing the wallet's chart must track the finger without lag.
      if (reduced.matches || host.closest(".is-running")) continue;
      const before = figureParts(oldValue ?? ""), next = figureParts(target.nodeValue ?? "");
      if (!before || !next || before.prefix !== next.prefix || before.digits !== next.digits) continue;
      const from = caught ?? before.minor;
      if (countAt(from, next.minor, 0) === next.minor) continue;
      const duration = parseFloat(getComputedStyle(host).getPropertyValue("--dur-emphasis"));
      if (!(duration > 0)) continue;
      const format = new Intl.NumberFormat("en-CA", { minimumFractionDigits: next.digits, maximumFractionDigits: next.digits });
      const copy = document.createElement("span");
      copy.className = "count-frame";
      copy.setAttribute("aria-hidden", "true");
      const { position, webkitTextFillColor } = host.style;
      Object.assign(host.style, { position: "relative", webkitTextFillColor: "transparent" });
      Object.assign(copy.style, { position: "absolute", inset: "0", pointerEvents: "none", webkitTextFillColor: "currentColor" });
      host.append(copy);
      const start = performance.now();
      let frame = 0, shown = from;
      const stop = () => {
        cancelAnimationFrame(frame);
        running.delete(host);
        Object.assign(host.style, { position, webkitTextFillColor });
        copy.remove();
        return shown;
      };
      const draw = (now: number) => {
        if (!copy.isConnected || reduced.matches || now - start >= duration) return void stop();
        shown = countAt(from, next.minor, (now - start) / duration);
        const number = format.format(Math.abs(shown) / 10 ** next.digits);
        const whole = (shown < 0 ? "-" : "") + next.prefix + number + next.suffix;
        const point = wallet ? whole.lastIndexOf(".") : -1;
        copy.dataset.whole = point < 0 ? whole : whole.slice(0, point);
        if (point >= 0) copy.dataset.minor = whole.slice(point);
        frame = requestAnimationFrame(draw);
      };
      running.set(host, stop);
      draw(start);
    }
  });
  observer.observe(root, { subtree: true, characterData: true, characterDataOldValue: true });
  return () => {
    observer.disconnect();
    for (const stop of running.values()) stop();
  };
}
