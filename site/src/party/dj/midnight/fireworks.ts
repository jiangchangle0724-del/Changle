/**
 * Fireworks on a canvas (Dec 21, for midnight): rockets climb, burst into a ball, a ring or a golden
 * willow, and fall away, each spark a short streak of light. Drawn in one loop that ends by itself.
 */
type Spark = { x: number; y: number; px: number; py: number; vx: number; vy: number; life: number; age: number; color: string; size: number; drag: number; fall: number };
type Rocket = { x: number; y: number; vy: number; vx: number; top: number; color: string; kind: number };

/** `ms`: how long rockets go up for; `light`: a weaker machine, fewer sparks. Returns its stop. */
export function fireworks(canvas: HTMLCanvasElement | null, { ms, light = false, colors }: { ms: number; light?: boolean; colors: string[] }): () => void {
  const c = canvas?.getContext("2d");
  if (!canvas || !c) return () => {};
  const w = canvas.width;
  const h = canvas.height;
  const k = h / 900;
  const sparks: Spark[] = [];
  const rockets: Rocket[] = [];
  const n = light ? 34 : 78;
  const start = performance.now();
  let next = 0;
  let last = start;
  let raf = 0;
  const pick = () => colors[(Math.random() * colors.length) | 0];
  const burst = (r: Rocket) => {
    const speed = (330 + Math.random() * 190) * k;
    const other = pick();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.12;
      const v = r.kind === 1 ? speed * (0.92 + Math.random() * 0.08) : speed * Math.sqrt(Math.random()) * (r.kind === 2 ? 0.82 : 1);
      sparks.push({
        x: r.x, y: r.y, px: r.x, py: r.y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: (r.kind === 2 ? 2.3 : 1.35) * (0.75 + Math.random() * 0.5), age: 0,
        color: r.kind === 2 ? "#ffd36b" : i % 3 ? r.color : other,
        size: (r.kind === 2 ? 2.4 : 3.4) * k, drag: r.kind === 2 ? 1.7 : 1.35, fall: (r.kind === 2 ? 210 : 130) * k,
      });
    }
  };
  const frame = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (t - start < ms && t >= next) {
      // (two at once now and then; the first ones straight away)
      for (let i = Math.random() < 0.4 ? 2 : 1; i > 0; i--) {
        const top = h * (0.12 + Math.random() * 0.34);
        rockets.push({ x: w * (0.1 + Math.random() * 0.8), y: h, vx: (Math.random() - 0.5) * 90 * k, vy: -Math.sqrt(2 * 900 * k * (h - top)), top, color: pick(), kind: Math.random() < 0.24 ? 2 : Math.random() < 0.35 ? 1 : 0 });
      }
      next = t + 170 + Math.random() * 260;
    }
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vy += 900 * k * dt;
      const y0 = r.y;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      c.globalAlpha = 0.9;
      c.strokeStyle = "#fff1c9";
      c.lineWidth = 3 * k;
      c.beginPath();
      c.moveTo(r.x, r.y);
      c.lineTo(r.x - r.vx * 0.05, y0 + 34 * k);
      c.stroke();
      if (r.vy > -60 * k || r.y <= r.top) {
        burst(r);
        rockets.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += dt;
      if (s.age >= s.life) {
        sparks[i] = sparks[sparks.length - 1];
        sparks.pop();
        continue;
      }
      const slow = Math.exp(-s.drag * dt);
      s.vx *= slow;
      s.vy = s.vy * slow + s.fall * dt;
      s.px = s.x - s.vx * 0.045;
      s.py = s.y - s.vy * 0.045;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const left = 1 - s.age / s.life;
      c.globalAlpha = Math.min(1, left * 1.8) * (left < 0.35 && Math.random() < 0.35 ? 0.35 : 1);
      c.strokeStyle = s.color;
      c.lineWidth = s.size * (0.4 + 0.6 * left);
      c.beginPath();
      c.moveTo(s.px, s.py);
      c.lineTo(s.x, s.y);
      c.stroke();
    }
    c.globalAlpha = 1;
    if (t - start < ms || sparks.length || rockets.length) raf = requestAnimationFrame(frame);
    else c.clearRect(0, 0, w, h);
  };
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    c.clearRect(0, 0, w, h);
  };
}
