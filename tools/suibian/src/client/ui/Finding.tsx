// Searching: what the table said it likes, going round on the lazy Susan while 骰子团子 thinks. It turns
// only while it's looking (a second or three), by script, so nothing loops at rest. Under it, what was
// understood, from the tap on, in the words the list will have over it: there each goes to its capsule.
import { Clock, Heart, Salad } from "lucide-preact";
import type { ComponentChildren, JSX } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { RoomView } from "../../room/protocol";
import { HAS, type CuisineId, type HasId, type Limits, type RangeId } from "../../engine";
import { dishName, getLang, t, tx, type Key } from "../i18n";
import { laid } from "../laid";
import { reduced } from "../motion";
import { whenLabel } from "../when";
import { dietWords, nothing } from "./DietCard";
import { HasSign } from "./PlaceCard";
import { Seats } from "./Seats";
import { Susan } from "./Susan";
import { rangeIcon, rangeShort } from "./Wishes";

/** What it's doing, one line after another: the search really does these, in this order. */
const LINES: Key[] = ["finding1", "finding2", "finding3"];
/** How long each is up (ms). */
const EACH = 1100;
/** Degrees a second. */
const SPEED = 34;

/** What is being looked for. */
export interface Ask {
  /** The food, in words; empty: anything. */
  what: string;
  range: RangeId;
  /** The area it's in, or null: from where the phone is. */
  area: string | null;
  at: number | null;
  has: readonly HasId[];
  limits: Limits | null;
}

/** What was asked for, in words: the line's own ("自助烤肉"), or the foods liked, the first two by name. */
export function inWords(words: string | null | undefined, foods: CuisineId[]): string {
  if (words) return getLang() === "en" ? words[0].toUpperCase() + words.slice(1) : words;
  return foods.slice(0, 2).map(dishName).join(t("listSep")) + (foods.length > 2 ? t("andMore", { n: foods.length }) : "");
}

/**
 * What the table asked for, in words. A friend whose page is in the other language than the line reads
 * what kind of food it is, in theirs. Empty: nothing in particular.
 */
export function wanting(v: RoomView): string {
  const liked = v.chips.filter((c) => c.likes > c.bans).sort((a, b) => b.likes - a.likes).map((c) => c.cuisine);
  const foreign = !v.you.host && liked.length > 0 && /[\u3400-\u9fff]/.test(v.words ?? "") === (getLang() === "en");
  return inWords(foreign ? null : v.words, liked);
}

export function Finding({ v }: { v: RoomView }) {
  const liked = v.chips.filter((c) => c.likes > 0).sort((a, b) => b.likes - a.likes).map((c) => c.cuisine);
  return <Looking liked={liked} ask={{ what: wanting(v), range: v.range, area: v.area, at: v.at, has: v.has, limits: v.you.limits }}><Seats v={v} face="think" tick={() => false} /></Looking>;
}

/** When this screen came, and when it last went (ms). */
let came = -Infinity;
let went = -Infinity;
/** The home page, the table that isn't there yet and the table draw it one after another: gone for less than this, it's the same one. */
const SAME = 500;

/** The search on screen, before the table says anything too (straight from the home page's line). */
export function Looking({ liked, ask, children }: { liked: CuisineId[]; ask: Ask; children?: ComponentChildren }) {
  // Whoever draws it next goes on where it was: the turn, the words, what was popping in.
  const [ago] = useState(() => {
    const now = performance.now();
    if (now - went > SAME) came = now;
    return Math.round(now - came);
  });
  useLayoutEffect(() => () => void (went = performance.now()), []);
  const first = Math.min(LINES.length - 1, Math.floor(ago / EACH));
  const [line, setLine] = useState(first);
  useEffect(() => {
    if (line >= LINES.length - 1) return;
    const next = setTimeout(() => setLine(line + 1), (line + 1) * EACH - (performance.now() - came));
    return () => clearTimeout(next);
  }, [line]);
  // The most wanted dishes, or, when everything's fine by everyone, the ones for this time of day.
  const dishes = [...new Set<CuisineId>([...liked, ...laid(ask.at ?? Date.now())])].slice(0, liked.length ? Math.max(6, Math.min(8, liked.length)) : 8);
  const turn = useRef((step: (deg: number) => void) => {
    if (reduced()) return () => {};
    let frame = requestAnimationFrame(function go(now) {
      // It gets going gently, as something heavy does.
      const s = Math.max(0, now - came) / 1000;
      step(-SPEED * (s < 0.6 ? (s * s) / 1.2 : s - 0.3));
      frame = requestAnimationFrame(go);
    });
    return () => cancelAnimationFrame(frame);
  });
  return (
    <>
      <section class="stage lobby-stage">
        <Susan class="laid" quiet angle={turn} label={t("finding")} plates={dishes.map((c) => ({ key: c, dish: c, label: dishName(c), on: liked.includes(c) }))}>
          {children}
        </Susan>
      </section>
      <section class="ask center" role="status">
        <h2>{t("finding")}</h2>
        <Sought ask={ask} ago={ago} />
        <p key={line} data-anim={ago && line === first ? undefined : "fade"}>{t(LINES[line])}</p>
      </section>
    </>
  );
}

/** What it understood, each with the sign it has over the list. Said, not to tap: it's looking already. */
function Sought({ ask, ago }: { ask: Ask; ago: number }) {
  const Range = rangeIcon(ask.range);
  const parts: [part: string, sign: JSX.Element, text: string][] = [["range", <Range aria-hidden="true" />, rangeShort(ask.range, ask.area)], ["when", <Clock aria-hidden="true" />, whenLabel(ask.at)]];
  if (ask.what) parts.unshift(["what", <Heart aria-hidden="true" />, ask.what]);
  // (「能带狗的」 with no food in it is looked for as 可以带狗的餐厅: said once is enough)
  for (const id of ask.has) if (!HAS[id].said.test(ask.what)) parts.push([id, <HasSign id={id} />, tx({ zh: HAS[id].zh, en: HAS[id].tag })]);
  if (!nothing(ask.limits)) parts.push(["diet", <Salad aria-hidden="true" />, dietWords(ask.limits)]);
  return (
    <p class="sought" style={{ "--ago": `${ago}ms` }}>
      {parts.map(([part, sign, text], i) => <span key={part} class="wish" data-part={part} data-anim="join" style={{ "--enter-order": i }}>{sign}<span>{text}</span></span>)}
    </p>
  );
}
