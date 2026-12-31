// The one moment of joy in this tool: the order went in. A short burst of paper from the tick, in
// the tool's and the site's own colors, falling away in under two seconds. Only where motion is
// welcome; nothing waits on it, and nothing can be tapped through it.
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLORS = ["--type-tool", "--gel-mint", "--gel-coral", "--gel-blue", "--gel-lemon", "--gel-orchid"];
const LIFE = 1700;

export function confetti(from: Element | null): void {
  if (reduced()) return;
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext?.("2d");
  if (!pen) return;
  canvas.className = "confetti";
  canvas.setAttribute("aria-hidden", "true");
  const width = innerWidth;
  const height = innerHeight;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  pen.scale(scale, scale);
  document.body.append(canvas);
  const page = getComputedStyle(document.documentElement);
  const colors = COLORS.map((name) => page.getPropertyValue(name).trim()).filter(Boolean);
  const at = from?.getBoundingClientRect();
  const x0 = at ? at.left + at.width / 2 : width / 2;
  const y0 = at ? at.top + at.height / 2 : height / 3;
  const bits = Array.from({ length: 64 }, (_, n) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const speed = 7 + Math.random() * 7;
    return { x: x0, y: y0, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, turn: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 0.35, flip: Math.random() * Math.PI, w: 6 + Math.random() * 4, h: 9 + Math.random() * 5, color: colors[n % colors.length] };
  });
  // (by the frames' own clock, which can stand before now)
  let start: number | undefined;
  let last = 0;
  const frame = (now: number) => {
    if (start === undefined) start = last = now;
    // (steps measured in 60ths of a second: the same fall on a 120 Hz screen)
    const step = Math.min((now - last) / 16.7, 3);
    last = now;
    const age = now - start;
    pen.clearRect(0, 0, width, height);
    pen.globalAlpha = Math.max(0, 1 - Math.max(0, age - LIFE * 0.55) / (LIFE * 0.45));
    for (const bit of bits) {
      bit.vy += 0.38 * step;
      bit.vx *= 0.985 ** step;
      bit.x += bit.vx * step;
      bit.y += bit.vy * step;
      bit.turn += bit.spin * step;
      pen.save();
      pen.translate(bit.x, bit.y);
      pen.rotate(bit.turn);
      pen.fillStyle = bit.color;
      // (a flat bit of paper turning over: it narrows and widens as it falls)
      const face = Math.cos(age / 110 + bit.flip);
      pen.fillRect(-bit.w / 2, (-bit.h / 2) * face, bit.w, bit.h * face);
      pen.restore();
    }
    if (age < LIFE) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
