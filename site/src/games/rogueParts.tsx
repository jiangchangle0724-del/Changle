/** Small pieces 流氓十三张's screens share: one phone (Rogue13.tsx) and everyone on their own (online/games/NetRogue.tsx). */
import { useState } from "react";
import { haptic } from "../lib/sfx";
import { useStore } from "../store";
import { seatArt } from "./rogueArt";
import { gardenArt, GARDENS, sevensStart } from "./rogueRound";

/** 逛三园: which garden. */
export function GardenPick({ onPick }: { onPick: (kind: number) => void }) {
  const { tr } = useStore();
  return (
    <div className="rg-gardens">
      {GARDENS.map((g, kind) => (
        <button key={g.art} type="button" className="rg-garden" onClick={() => onPick(kind)}>
          <img src={gardenArt(kind)} alt="" draggable={false} />
          <span>{tr(g.name)}</span>
        </button>
      ))}
    </div>
  );
}

/** 逢七过's first number: dealt, and dealt again with a tap. */
export function SevensStart({ onStart }: { onStart: (n: number) => void }) {
  const { lang } = useStore();
  const [n, setN] = useState(sevensStart);
  const again = () => {
    let to = n;
    while (to === n) to = sevensStart();
    setN(to);
  };
  return (
    <>
      <button type="button" className="btn btn-lg btn-ghost rg-fault" onClick={again}>
        {lang === "zh" ? "换个数" : "Another"}
      </button>
      <button type="button" className="btn btn-lg btn-primary" onClick={() => onStart(n)}>
        {lang === "zh" ? `从 ${n} 开始数` : `Start from ${n}`}
      </button>
    </>
  );
}

/** The people as their 团子, to be touched: where the table itself is covered (the photo). */
export function Faces<P extends { id: string; name: string }>({ people, colorOf, onPick }: { people: P[]; colorOf: (id: string) => number; onPick: (p: P) => void }) {
  return (
    <div className="rg-faces" role="group">
      {people.map((p) => (
        <button
          key={p.id}
          type="button"
          className="rg-face-pick"
          onClick={() => {
            haptic(14);
            onPick(p);
          }}
        >
          <img src={seatArt(colorOf(p.id), "idle")} alt="" draggable={false} />
          <span>{p.name}</span>
        </button>
      ))}
    </div>
  );
}
