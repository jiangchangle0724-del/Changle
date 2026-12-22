import { memo } from "react";

/** 谁是卧底 · the fingerprint on the word card: press here. Nested arches, broken here and there, the way a real one is. */
const RIDGES = (() => {
  const out: { d: string; dash: string }[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const r = 3.2 + i * 5.1;
    const ry = r * 1.16 + 1.5;
    const top = 44 - i * 0.7;
    // the legs run down and turn in a little; the outer ones are shorter, as the finger is round
    const down = 46 - i * i * 0.52;
    const left = top + down * (0.86 + ((i * 37) % 11) / 60);
    const right = top + down * (0.9 - ((i * 53) % 13) / 70);
    const lean = 2.4 + i * 0.35;
    out.push({
      d: `M${(50 - r + lean * 0.9).toFixed(1)} ${left.toFixed(1)} Q${(50 - r - 0.8).toFixed(1)} ${((left + top) / 2).toFixed(1)} ${(50 - r).toFixed(1)} ${top.toFixed(1)} A${r.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${(50 + r).toFixed(1)} ${top.toFixed(1)} Q${(50 + r + 1.4).toFixed(1)} ${((right + top) / 2 + 3).toFixed(1)} ${(50 + r - lean).toFixed(1)} ${right.toFixed(1)}`,
      dash: ["", "38 3.6 200", "24 3.4 40 3.4 200", "70 4 200", "31 3.6 58 3.6 200", "90 4 26 4 200", "46 4 70 4 200", "18 4 120 4 200"][i],
    });
  }
  return out;
})();

export const Fingerprint = memo(function Fingerprint() {
  return (
    <svg className="uc-print" viewBox="0 0 100 100" aria-hidden="true">
      {RIDGES.map((r, i) => (
        <path key={i} d={r.d} strokeDasharray={r.dash || undefined} style={{ "--i": i } as React.CSSProperties} />
      ))}
      <path d="M50 52 V70" />
    </svg>
  );
});
