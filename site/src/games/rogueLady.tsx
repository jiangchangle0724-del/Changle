import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { reduced } from "../lib/anim";
import { haptic, sfx } from "../lib/sfx";
import { useStore } from "../store";
import type { Company } from "../components/PenaltyStamp";
import { warm } from "./rogueArt";
import type { LadyMove } from "./rogueLadyLines";
import { hushLady, ladyLine, ladySays, lineHeard, nextLine, warmLady } from "./rogueLadyVoice";
import "../styles/rogue-lady.css";

/**
 * 小姐 (Steve, 12-24): whoever has to drink, anyone can have her over. She comes on beside them, says
 * something nice, and strikes a pose; asked again, she has another line and another pose. On one phone it
 * is a button beside 继续 (Rogue13.tsx); online any phone with the stamp up can ask, and they all see her
 * (online/Overlays.tsx, tv/TvLady.tsx).
 *
 * Her moves are drawn frame by frame (scripts/art/rogue_lady.py), each one sheet of 24 that comes round to
 * where it began.
 */
const HER = "/art/v2/rogue/lady";
const FRAMES = 24;
const COLS = 6;
const CELL = { w: 440, h: 600 };
/** How long a move takes to come round, in seconds, and its frame for a phone that wants nothing moving. */
const FILM: Record<LadyMove, { long: number; still: number }> = {
  wink: { long: 2.2, still: 13 },
  fan: { long: 2.6, still: 1 },
  hair: { long: 2.6, still: 9 },
  kiss: { long: 2.6, still: 14 },
  dance: { long: 1.6, still: 5 },
  toast: { long: 2.6, still: 11 },
};
/** Where in the move a kiss leaves her lips; it is on its way for this long, in seconds. */
const KISS = { goes: 0.42, flies: 0.6 };
/** And in the line where she gives one, when it is heard (seconds in, on the tape of 12-24): her fingers stay on her lips until then. */
const SMACK: Record<string, { zh: number; en: number }> = { kiss: { zh: 2.5, en: 2.2 } };
const kissAt = (id: string, lang: "zh" | "en") => SMACK[id]?.[lang] ?? FILM.kiss.long * KISS.goes;

const reels = new Map<LadyMove, HTMLImageElement>();
function reel(move: LadyMove): HTMLImageElement {
  let img = reels.get(move);
  if (!img || (img.complete && !img.naturalWidth)) {
    img = new Image();
    img.decoding = "async";
    img.src = `${HER}/${move}.webp`;
    reels.set(move, img);
  }
  return img;
}
/** Her small pictures, and the move that goes with what she says next: one sheet at a time, never all six (0.4 MB each). */
export function warmMove(id: string) {
  if (typeof Image === "undefined") return;
  ["heart", "lips", "face"].forEach((n) => warm(`${HER}/${n}.webp`));
  reel(ladyLine(id)?.move ?? "wink");
}

/** One move, over and over. `kiss`: when she lets one go, for the move that has one; it starts over with every line (`n`). `onReady`: there is something of her to see. */
function Film({ move, kiss, n, onReady }: { move: LadyMove; kiss: number; n: number; onReady: () => void }) {
  const turn = move === "kiss" ? n : 0;
  const ref = useRef<HTMLCanvasElement>(null);
  const ready = useRef(onReady);
  ready.current = onReady;
  useEffect(() => {
    const cv = ref.current;
    const cx = cv?.getContext("2d");
    if (!cv || !cx) return;
    const { long, still } = FILM[move];
    // (she is speaking already: her moves keep to that, however long the picture takes to come)
    const from = performance.now();
    let raf = 0;
    let gone = false;
    let sheet: ImageBitmap | HTMLImageElement | null = null;
    const show = (n: number) => {
      cx.clearRect(0, 0, CELL.w, CELL.h);
      if (sheet) cx.drawImage(sheet, (n % COLS) * CELL.w, Math.floor(n / COLS) * CELL.h, CELL.w, CELL.h, 0, 0, CELL.w, CELL.h);
    };
    void (async () => {
      const img = reel(move);
      // (unpacked away from the page's own thread, and kept so for as long as she does this)
      await img.decode().catch(() => {});
      if (gone || !img.naturalWidth) return;
      sheet = reduced() || typeof createImageBitmap === "undefined" ? img : await createImageBitmap(img).catch(() => img);
      if (gone) return "close" in sheet ? sheet.close() : undefined;
      show(reduced() ? still : 0);
      ready.current();
      if (reduced()) return;
      let shown = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        const t = Math.max(0, now - from) / 1000;
        // (the first time round, up to the kiss, she takes as long as she needs to say what comes before it)
        const at = move !== "kiss" ? t / long : t < kiss ? (t / kiss) * KISS.goes : KISS.goes + (t - kiss) / long;
        const f = Math.floor(at * FRAMES) % FRAMES;
        if (f !== shown) show((shown = f));
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      if (sheet && "close" in sheet) sheet.close();
    };
  }, [move, kiss, turn]);
  return <canvas ref={ref} width={CELL.w} height={CELL.h} />;
}

/** Hearts coming off her, each in its own time. */
const HEARTS = [
  { x: 4, s: 0.8, d: 0.1, r: -14 },
  { x: 84, s: 1, d: 0.5, r: 12 },
  { x: 12, s: 0.5, d: 1.2, r: 8 },
  { x: 76, s: 0.6, d: 1.6, r: -10 },
  { x: 93, s: 0.45, d: 2.1, r: 16 },
];

/** She, on: her line in a bubble, the move that goes with it. `n` counts what she has said on this stamp. */
export function Lady({ id, n, lang }: { id: string; n: number; lang: "zh" | "en" }) {
  const line = ladyLine(id);
  // (she walks on once there is something of her to see)
  const [here, setHere] = useState(false);
  if (!line) return null;
  const move = line.move ?? "wink";
  return (
    <div className={`xj ${here ? "is-here" : ""}`} data-move={move}>
      <p className="xj-says" key={n}>
        {line[lang]}
      </p>
      <div className="xj-her" aria-hidden="true">
        <i className="xj-light" />
        {HEARTS.map((h, i) => (
          <img key={i} className="xj-heart" src={`${HER}/heart.webp`} alt="" draggable={false} style={{ "--x": `${h.x}%`, "--s": h.s, "--d": `${h.d}s`, "--r": `${h.r}deg` } as CSSProperties} />
        ))}
        <div className="xj-in">
          <div className="xj-hop" key={n}>
            <Film move={move} kiss={kissAt(id, lang)} n={n} onReady={() => setHere(true)} />
          </div>
        </div>
      </div>
      {move === "kiss" && here && <img key={`k${n}`} className="xj-blown" src={`${HER}/lips.webp`} alt="" draggable={false} aria-hidden="true" style={{ "--at": `${kissAt(id, lang)}s`, "--flies": `${KISS.flies}s` } as CSSProperties} />}
    </div>
  );
}

/** The kiss, once it has crossed over: on the cheek of whoever is drinking, for as long as the stamp is up. */
export const KissMark = () => <img className="xj-kissed" src={`${HER}/lips.webp`} alt="" draggable={false} aria-hidden="true" />;

/** The button that has her over, and has her say another once she is here. */
export function LadyButton({ here, onAsk, small = false }: { here: boolean; onAsk: () => void; small?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <button type="button" className={`btn xj-ask ${small ? "" : "btn-lg"} ${here ? "is-here" : ""}`} onClick={onAsk}>
      <img src={`${HER}/face.webp`} alt="" width={44} height={44} draggable={false} />
      {here ? (zh ? "再来一句" : "One more") : zh ? "小姐" : "Hostess"}
    </button>
  );
}

/** What is on for one stamp: what she says now, which one it is, and whether she is still saying it. */
export type LadyNow = { id: string; n: number; talking: boolean; kissed: boolean };

/** Keeps what she says to one stamp (`pen`: whatever tells one from the next), and the voice to the phone that has it. */
export function useLady(pen: unknown) {
  const { lang } = useStore();
  const [now, setNow] = useState<(LadyNow & { pen: unknown }) | null>(null);
  const timers = useRef<number[]>([]);
  const clear = () => timers.current.splice(0).forEach((t) => window.clearTimeout(t));
  // the stamp goes, and she with it, in the middle of a word if need be
  useEffect(
    () => () => {
      clear();
      hushLady();
    },
    [pen],
  );
  /** Have her say this one; `aloud` on the phone that speaks. How long it takes her, in seconds. */
  const say = useCallback(
    (id: string, aloud: boolean) => {
      const line = ladyLine(id);
      if (!line) return 0;
      clear();
      const long = ladySays(id, lang, aloud);
      setNow((was) => {
        const here = was && was.pen === pen ? was : null;
        return { pen, id, n: (here?.n ?? 0) + 1, talking: true, kissed: !!here?.kissed };
      });
      if (aloud) sfx.whoosh(0.25);
      haptic([8, 30, 8]);
      timers.current.push(window.setTimeout(() => setNow((was) => was && { ...was, talking: false }), long * 1000 + 300));
      if (line.move === "kiss") timers.current.push(window.setTimeout(() => setNow((was) => was && { ...was, kissed: true }), (kissAt(id, lang) + KISS.flies) * 1000));
      return long;
    },
    [pen, lang],
  );
  return { now: now?.pen === pen && pen ? now : null, say };
}

/** What she says next on this phone, settled ahead so her move is here when she is asked for it. */
let next: { id: string; custom: boolean } | null = null;
export function ladyNext(custom: boolean): string {
  if (!next || next.custom !== custom) next = { id: nextLine(custom), custom };
  warmMove(next.id);
  return next.id;
}
/** It has been said: another. */
export const ladySaid = (custom: boolean) => {
  next = null;
  ladyNext(custom);
};
/** Another phone has had her say it: not from this one next, too. */
export function ladyHeard(id: string, custom: boolean) {
  lineHeard(id);
  if (next?.id === id) ladySaid(custom);
}

/** One phone: the button beside 继续, and she herself once somebody has asked. */
export function useLadyHere(pen: unknown, custom: boolean): { company: Company | undefined; now: LadyNow | null } {
  const { lang, sound, family } = useStore();
  const { now, say } = useLady(pen);
  const asked = useRef(0);
  const up = !!pen && !family;
  useEffect(() => {
    if (!up) return;
    ladyNext(custom);
    if (sound) warmLady(lang, "more");
  }, [up, sound, lang, custom]);
  const company = useMemo<Company | undefined>(() => {
    if (!up) return undefined;
    const ask = () => {
      // (one tap, one line: the second half of a quick double tap is the same tap)
      if (performance.now() - asked.current < 350) return;
      asked.current = performance.now();
      say(ladyNext(custom), sound);
      ladySaid(custom);
    };
    return { button: <LadyButton here={!!now} onAsk={ask} />, stage: now ? <Lady id={now.id} n={now.n} lang={lang} /> : null };
  }, [up, now, custom, sound, lang, say]);
  return { company, now };
}
