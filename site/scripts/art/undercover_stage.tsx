/**
 * A stage for the pictures of 谁是卧底 (undercover_how.py): the game's own stage (src/party/undercover/Stage.tsx), with its
 * people, lamp and hats put the way a picture wants them, word cards and a bubble over it. The dev server hands this file
 * to the game's own page, which has the styles.
 */
import { createRef, useEffect, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import type { Member } from "../../src/party/undercover/cast";
import { UC_ART } from "../../src/party/undercover/cast";
import type { StageEngine, Shot as View } from "../../src/party/undercover/engine";
import type { Look } from "../../src/party/undercover/Puppet";
import { Stage, type Light } from "../../src/party/undercover/Stage";
import type { Thread } from "../../src/party/undercover/Yarn";

type Card = { who: string; say: string; /** the other word */ odd?: boolean; turn?: number; up?: number };
export type Shot = {
  w: number;
  h: number;
  /** the stage itself, which corner of it the picture shows, and how much larger; `lampless`: only its light (a title goes there) */
  stage: { w: number; h: number; x: number; y: number; zoom?: number; top?: number; bottom?: number; sides?: number; lampless?: boolean };
  /** seat colour, and something on their head */
  cast: { id: string; c: number; hat?: Member["hat"] }[];
  view: View;
  light?: Light;
  looks?: Record<string, Look>;
  watch?: string;
  threads?: Thread[];
  cards?: Card[];
  cardSize?: number;
  /** what somebody says: where the bubble is and where its tail points, from the middle of their face */
  bubble?: { who: string; say: string; at: [number, number]; to: [number, number]; size: number };
  title?: { y: number; size: number };
};

const both = (x: string, zh: boolean) => x.split("|")[zh ? 0 : 1] ?? x;

function Picture({ s, zh, done }: { s: Shot; zh: boolean; done: () => void }) {
  const engine = createRef<StageEngine>();
  const [at, setAt] = useState<StageEngine | null>(null);
  const [n, again] = useState(0);
  useEffect(() => {
    // (where everybody stands is known once the stage has settled)
    const id = window.setTimeout(() => (setAt(engine.current), again((x) => x + 1)), 1500);
    const end = window.setTimeout(done, 2600);
    return () => (window.clearTimeout(id), window.clearTimeout(end));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const spot = (who: string, up: number) => at?.middleOf(who, up) ?? null;
  const size = s.cardSize ?? 150;
  return (
    <div lang={zh ? "zh-CN" : "en"} style={{ position: "fixed", inset: "0 auto auto 0", zIndex: 99999, width: s.w, height: s.h, overflow: "hidden", background: "#0a0720", color: "#f5f4fd" }}>
      {s.stage.lampless && <style>{`#shot .uc-lamp img, #shot .uc-cord { opacity: 0 !important; }`}</style>}
      <div style={{ position: "absolute", left: -s.stage.x, top: -s.stage.y, width: s.stage.w, height: s.stage.h, transform: `scale(${s.stage.zoom ?? 1})`, transformOrigin: "0 0" }}>
        <Stage
          cast={s.cast.map((m) => ({ id: m.id, name: m.id, color: m.c, hat: m.hat ?? null }))}
          looks={Object.fromEntries(s.cast.map((m) => [m.id, { nameless: true, ...s.looks?.[m.id] }]))}
          shot={s.view}
          light={s.light}
          watch={s.watch ?? null}
          threads={s.threads}
          free={{ top: s.stage.top ?? 0, bottom: s.stage.bottom ?? 0, left: s.stage.sides ?? 0, right: s.stage.sides ?? 0 }}
          engineRef={engine}
        >
          {s.cards?.map((c) => {
            const p = spot(c.who, 1);
            return p && <WordCard key={`${c.who}${n}`} c={c} zh={zh} size={size} x={p.x} y={p.y - size * (0.7 + (c.up ?? 0))} />;
          })}
          {s.bubble && spot(s.bubble.who, 0.5) && <Says b={s.bubble} zh={zh} from={spot(s.bubble.who, 0.5)!} />}
        </Stage>
      </div>
      {s.title && (
        <div style={{ position: "absolute", left: 0, right: 0, top: s.title.y, textAlign: "center", textShadow: "0 6px 30px rgba(10,7,32,.95), 0 0 80px rgba(10,7,32,.9)" }}>
          <div style={{ font: `900 ${s.title.size}px/1.08 var(--font-text)`, letterSpacing: "0.02em" }} lang="zh-CN">谁是卧底</div>
          <div style={{ marginTop: s.title.size * 0.06, font: `800 ${s.title.size * 0.4}px/1.1 var(--font-display)`, letterSpacing: "-0.02em", color: "#a9a4ff" }} lang="en">Undercover</div>
        </div>
      )}
      {s.title && <div style={{ position: "absolute", right: 34, top: 28, font: "700 24px/1 var(--font-text)", letterSpacing: "0.03em", opacity: 0.86 }}>changle.ca</div>}
    </div>
  );
}

function WordCard({ c, zh, size, x, y }: { c: Card; zh: boolean; size: number; x: number; y: number }) {
  const word = both(c.say, zh);
  const w = size * 0.72;
  // as big as its longest word allows
  const long = Math.max(...word.split(" ").map((part) => part.length * (zh ? 1 : 0.6)));
  const font = Math.min(w * 0.37, (w * 0.8) / long);
  const box: CSSProperties = { position: "absolute", left: x - w / 2, top: y - size / 2, width: w, height: size, rotate: `${c.turn ?? 0}deg`, filter: `drop-shadow(0 ${size * 0.05}px ${size * 0.08}px rgba(6,4,20,.7))${c.odd ? ` drop-shadow(0 0 ${size * 0.12}px rgba(255,95,122,.75))` : ""}` };
  return (
    <div style={box}>
      <img src={`${UC_ART}/card-front.webp`} alt="" style={{ width: "100%", height: "100%", display: "block" }} />
      <span style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center", color: c.odd ? "#e0274a" : "#1a1440", font: `900 ${font}px/1.12 var(--font-text)`, letterSpacing: zh ? "0.02em" : "-0.01em" }}>{word.split(" ").map((part) => <span key={part}>{part}</span>)}</span>
    </div>
  );
}

function Says({ b, zh, from }: { b: NonNullable<Shot["bubble"]>; zh: boolean; from: { x: number; y: number } }) {
  const size = b.size * (zh ? 1 : 0.8);
  const [x, y] = [from.x + b.at[0], from.y + b.at[1]];
  const start = [x + (from.x + b.to[0] - x) * 0.3, y];
  const [dx, dy] = [from.x + b.to[0] - start[0], from.y + b.to[1] - start[1]];
  const far = Math.hypot(dx, dy);
  const [ux, uy] = [dx / far, dy / far];
  const wide = size * 0.42;
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 9, filter: `drop-shadow(0 ${size * 0.14}px ${size * 0.26}px rgba(8,6,20,.6))` }}>
      <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
        <path d={`M${start[0] - uy * wide} ${start[1] + ux * wide} Q${start[0] + dx * 0.6} ${start[1] + dy * 0.6} ${start[0] + dx} ${start[1] + dy} Q${start[0] + dx * 0.5 + uy * wide} ${start[1] + dy * 0.5 - ux * wide} ${start[0] + uy * wide} ${start[1] - ux * wide}Z`} fill="#fffdf4" />
      </svg>
      <span style={{ position: "absolute", left: x, top: y, translate: "-50% -50%", padding: `${size * 0.3}px ${size * 0.8}px ${size * 0.38}px`, borderRadius: size, background: "#fffdf4", color: "#0e0c22", font: `900 ${size}px/1.2 var(--font-text)`, whiteSpace: "nowrap" }}>{both(b.say, zh)}</span>
    </div>
  );
}

let root: ReturnType<typeof createRoot> | undefined;
export async function draw(shot: Shot, zh: boolean) {
  root?.unmount();
  document.getElementById("shot")?.remove();
  const at = document.createElement("div");
  at.id = "shot";
  document.body.append(at);
  root = createRoot(at);
  await new Promise<void>((done) => root!.render(<Picture s={shot} zh={zh} done={done} />));
  await Promise.all([...at.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}
