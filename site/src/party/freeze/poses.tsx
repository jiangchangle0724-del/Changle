/**
 * The freeze poses (定格造型): the shape everyone snaps into when the music cuts. Borrowed from
 * freeze dance's "dance move roulette" (the caller names a pose before the round, everyone freezes
 * in it). Every one is holdable with a phone in one hand. Drawn as stick pictograms from joint
 * angles, so they share one hand and one stroke.
 */

/** A limb: the upper bone's direction, then the lower one's. 0 is straight down, 90 points to the
 *  viewer's right, 180 straight up, -90 to the left. */
type Limb = [number, number];
export type Shape = { la: Limb; ra: Limb; ll: Limb; rl: Limb; /** hips lower (a squat) */ drop?: number; /** body leans right (+) or left */ lean?: number; /** a phone in the right hand */ phone?: boolean; /** arms this much longer than usual, to meet over a head */ reach?: number };

export type PoseDef = { id: string; zh: string; en: string; shape: Shape };

export const POSES: PoseDef[] = [
  { id: "flamingo", zh: "金鸡独立", en: "Flamingo", shape: { la: [-100, -105], ra: [100, 105], ll: [-3, 0], rl: [62, -58] } },
  { id: "superman", zh: "超人起飞", en: "Superman", shape: { la: [-48, 62], ra: [158, 158], ll: [-18, -4], rl: [24, 8] } },
  { id: "handsup", zh: "举手投降", en: "Hands up", shape: { la: [-98, -178], ra: [98, 178], ll: [-6, -4], rl: [6, 4] } },
  { id: "disco", zh: "迪斯科指天", en: "Disco point", shape: { la: [-38, -36], ra: [146, 146], ll: [-8, -6], rl: [34, 4], lean: -6 } },
  { id: "scarecrow", zh: "稻草人", en: "Scarecrow", shape: { la: [-92, -22], ra: [92, 22], ll: [-3, -2], rl: [3, 2] } },
  { id: "selfie", zh: "自拍", en: "Selfie", shape: { la: [-30, 168], ra: [128, 142], ll: [-6, -4], rl: [12, -10], phone: true } },
  { id: "strongman", zh: "大力士", en: "Strongman", shape: { la: [-96, 156], ra: [96, -156], ll: [-30, -8], rl: [30, 8], drop: 6 } },
  { id: "ballet", zh: "芭蕾", en: "Ballerina", shape: { la: [-140, 142], ra: [140, -142], ll: [0, 0], rl: [52, -50], reach: 1.32 } },
  { id: "luckycat", zh: "招财猫", en: "Lucky cat", shape: { la: [-20, 80], ra: [96, 178], ll: [-4, -3], rl: [4, 3] } },
  { id: "horse", zh: "扎马步", en: "Horse stance", shape: { la: [-90, -90], ra: [28, -80], ll: [-62, -6], rl: [62, 6], drop: 12 } },
  { id: "teapot", zh: "小茶壶", en: "Teapot", shape: { la: [-46, 64], ra: [102, 140], ll: [-5, -3], rl: [5, 3], lean: -8 } },
  { id: "surfer", zh: "冲浪", en: "Surfer", shape: { la: [-78, -104], ra: [104, 76], ll: [-38, -6], rl: [40, 14], drop: 8, lean: 8 } },
];

export const poseName = (i: number, zh: boolean) => {
  const p = POSES[i];
  return p ? (zh ? p.zh : p.en) : "";
};

const R = Math.PI / 180;
const dir = (a: number): [number, number] => [Math.sin(a * R), Math.cos(a * R)];
const at = (p: [number, number], a: number, len: number): [number, number] => {
  const d = dir(a);
  return [p[0] + d[0] * len, p[1] + d[1] * len];
};
const pts = (...p: [number, number][]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** A pose's joints on a 100 × 120 board: the head, the lines of the body, and a phone if it holds one. */
export function jointsOf(s: Shape) {
  const hip: [number, number] = [50, 70 + (s.drop ?? 0)];
  const up = 180 - (s.lean ?? 0);
  const neck = at(hip, up, 32);
  const head = at(neck, up, 12);
  const shoulder = at(hip, up, 28);
  const shL = at(shoulder, up + 90, 7);
  const shR = at(shoulder, up - 90, 7);
  const hipL: [number, number] = [hip[0] - 4, hip[1]];
  const hipR: [number, number] = [hip[0] + 4, hip[1]];
  const limb = (from: [number, number], [a, b]: Limb, l1: number, l2: number) => {
    const mid = at(from, a, l1);
    return { mid, end: at(mid, b, l2) };
  };
  const long = s.reach ?? 1;
  const la = limb(shL, s.la, 18 * long, 17 * long);
  const ra = limb(shR, s.ra, 18 * long, 17 * long);
  const ll = limb(hipL, s.ll, 21, 21);
  const rl = limb(hipR, s.rl, 21, 21);
  const lines: [number, number][][] = [
    [hip, neck],
    [la.end, la.mid, shL, shR, ra.mid, ra.end],
    [hipL, ll.mid, ll.end],
    [hipR, rl.mid, rl.end],
  ];
  return { head, lines, phone: s.phone ? ([ra.end[0] - 4, ra.end[1] - 12] as [number, number]) : null };
}

/** One pose as a stick pictogram (100 × 120, drawn in currentColor). */
export function PosePic({ pose, className = "" }: { pose: number; className?: string }) {
  const p = POSES[pose];
  return p ? <ShapePic shape={p.shape} className={className} /> : null;
}

/** Any shape as a stick pictogram (追着镜头跑 has its own sixty). */
export function ShapePic({ shape, className = "" }: { shape: Shape; className?: string }) {
  const j = jointsOf(shape);
  return (
    <svg className={`pose-pic ${className}`} viewBox="0 0 100 120" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        {j.lines.map((l, i) => (
          <polyline key={i} points={pts(...l)} />
        ))}
      </g>
      <circle cx={j.head[0]} cy={j.head[1]} r="9" fill="currentColor" />
      {j.phone && <rect x={j.phone[0]} y={j.phone[1]} width="8" height="13" rx="2" fill="currentColor" />}
    </svg>
  );
}

/** The same pictogram onto a canvas, in its current colours (the club's big screen, club/screen.ts). */
export function poseLines(g: CanvasRenderingContext2D, pose: number) {
  const p = POSES[pose];
  if (!p) return;
  const j = jointsOf(p.shape);
  g.lineWidth = 8.5;
  g.lineCap = g.lineJoin = "round";
  for (const l of j.lines) {
    g.beginPath();
    l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
  g.beginPath();
  g.arc(j.head[0], j.head[1], 10, 0, Math.PI * 2);
  g.fill();
  if (j.phone) g.fillRect(j.phone[0], j.phone[1], 8, 13);
}
