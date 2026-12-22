import { memo, type Ref } from "react";

/** 谁是卧底 · a 团子's face, drawn over its picture: a hundred units across, the eyes where the picture has them. */
export type FaceName = "calm" | "happy" | "think" | "sly" | "shock" | "worry" | "cry" | "dizzy" | "sleep" | "talk" | "blank" | "cool";

const L = 34.6;
const R = 65.4;
const Y = 60.3;
const INK = "#14102a";

function Dot({ x, r = 5.2, shine = true }: { x: number; r?: number; shine?: boolean }) {
  return (
    <>
      <ellipse cx={x} cy={Y} rx={r} ry={r * 1.2} fill={INK} />
      {shine && <ellipse cx={x - r * 0.28} cy={Y - r * 0.5} rx={r * 0.34} ry={r * 0.4} fill="#fff" />}
    </>
  );
}
const stroke = { fill: "none", stroke: INK, strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const Smile = ({ w = 5, d = 4.6 }: { w?: number; d?: number }) => <path d={`M${50 - w} 65.4 Q50 ${65.4 + d} ${50 + w} 65.4`} {...stroke} />;

function Eyes({ face }: { face: FaceName }) {
  switch (face) {
    case "happy":
      return (
        <>
          <path d={`M${L - 5.4} 62 Q${L} 54 ${L + 5.4} 62`} {...stroke} strokeWidth={3} />
          <path d={`M${R - 5.4} 62 Q${R} 54 ${R + 5.4} 62`} {...stroke} strokeWidth={3} />
        </>
      );
    case "sly":
      return (
        <>
          {[L, R].map((x) => (
            <g key={x}>
              <path d={`M${x - 5.6} ${Y - 1.2} A5.6 6.4 0 0 0 ${x + 5.6} ${Y - 1.2} Z`} fill={INK} />
              <path d={`M${x - 7} ${Y - 1.3} H${x + 7}`} {...stroke} />
              <circle cx={x - 1.6} cy={Y + 1.4} r="1.2" fill="#fff" />
            </g>
          ))}
        </>
      );
    case "shock":
      return (
        <>
          {[L, R].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy={Y} rx="7" ry="8" fill="#fff" stroke={INK} strokeWidth="1.6" />
              <circle cx={x} cy={Y} r="2.6" fill={INK} />
            </g>
          ))}
        </>
      );
    case "dizzy":
      return (
        <>
          {[L, R].map((x) => (
            <path key={x} d={`M${x - 4.4} ${Y - 4.4} L${x + 4.4} ${Y + 4.4} M${x + 4.4} ${Y - 4.4} L${x - 4.4} ${Y + 4.4}`} {...stroke} strokeWidth={3} />
          ))}
        </>
      );
    case "sleep":
      return (
        <>
          <path d={`M${L - 5} 60 Q${L} 64.6 ${L + 5} 60`} {...stroke} />
          <path d={`M${R - 5} 60 Q${R} 64.6 ${R + 5} 60`} {...stroke} />
        </>
      );
    case "cry":
      return (
        <>
          <Dot x={L} r={5.8} />
          <Dot x={R} r={5.8} />
        </>
      );
    case "blank":
      return null;
    default:
      return (
        <>
          <Dot x={L} />
          <Dot x={R} />
        </>
      );
  }
}

function Rest({ face }: { face: FaceName }) {
  switch (face) {
    case "calm":
    case "cool":
      return <Smile />;
    case "happy":
      return <path d="M43.6 65 Q50 77 56.4 65 Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />;
    case "talk":
      return <ellipse className="uc-mouth" cx="50" cy="68.4" rx="4.4" ry="4.2" fill={INK} />;
    case "think":
      return (
        <>
          <path d="M46 67.6 H54.6" {...stroke} />
          <path d={`M${R - 6} 50.4 Q${R} 46.6 ${R + 6} 49.4`} {...stroke} />
        </>
      );
    case "sly":
      return (
        <>
          <path d="M44.4 66 Q51 71.4 57.4 64" {...stroke} />
          <path d={`M${L - 7} 51.6 L${L + 5} 54.8 M${R + 7} 51.6 L${R - 5} 54.8`} {...stroke} />
        </>
      );
    case "shock":
      return <ellipse cx="50" cy="70.4" rx="3.7" ry="4.7" fill={INK} />;
    case "worry":
      return (
        <>
          <path d="M43.4 68.6 Q46.6 65.4 50 68.4 T56.6 68" {...stroke} />
          <path d={`M${L - 5.6} 52.6 L${L + 5} 49 M${R + 5.6} 52.6 L${R - 5} 49`} {...stroke} />
          <path d="M79.6 49 C83 54.4 84 56.4 84 58 A4 4 0 0 1 76 58 C76 56.4 76.8 54.4 79.6 49 Z" fill="#8fe3ff" opacity="0.95" />
        </>
      );
    case "cry":
      return (
        <>
          <path d="M43.4 71 Q50 63.6 56.6 71" {...stroke} />
          <path d={`M${L - 6} 52.4 L${L + 5} 48.6 M${R + 6} 52.4 L${R - 5} 48.6`} {...stroke} />
          <g className="uc-tears" fill="#8fe3ff">
            <path d={`M${L - 3.4} 67 q-3.6 9 -1.6 17 q3.4 3 5.6 0 q1.4 -8 .4 -17 z`} />
            <path d={`M${R + 3.4} 67 q3.6 9 1.6 17 q-3.4 3 -5.6 0 q-1.4 -8 -.4 -17 z`} />
          </g>
        </>
      );
    case "dizzy":
      return <path d="M43 69.6 Q46.4 65.6 50 69.4 T57 69" {...stroke} />;
    case "sleep":
      return <ellipse cx="50" cy="68" rx="2.6" ry="2" fill={INK} />;
    case "blank":
      return (
        <text x="50" y="76" textAnchor="middle" className="uc-what">
          ?
        </text>
      );
    default:
      return null;
  }
}

export const Face = memo(function Face({ face, eyes }: { face: FaceName; eyes?: Ref<SVGGElement> }) {
  return (
    <svg className="uc-face" viewBox="0 0 100 100" aria-hidden="true" data-face={face}>
      <g ref={eyes} className="uc-eyes">
        <g className="uc-blink">
          <Eyes face={face} />
        </g>
      </g>
      <Rest face={face} />
      {/* in the dark only the eyes are left */}
      <g className="uc-night">
        {[L, R].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={Y} rx="6.6" ry="7.6" fill="#f5f4fd" />
            <circle cx={x} cy={Y + 0.6} r="3" fill={INK} />
          </g>
        ))}
      </g>
    </svg>
  );
});
