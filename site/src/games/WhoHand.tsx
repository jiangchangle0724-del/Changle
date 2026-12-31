import { animate, motion, motionValue, useTransform, type MotionValue } from "motion/react";
import { useCallback, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { CARDS, catAt, isTonights, type Cat, type Fest } from "../data/prompts";
import type { Lang } from "../i18n";
import { shuffle } from "../lib/random";
import { haptic, sfx } from "../lib/sfx";
import type { Speed } from "../lib/trail";
import { hasWho, suits, woven } from "../shared/prompts";
import { PromptCard } from "./PromptCard";
import { away, FLICK, Layer, useWidth, type Place } from "./PromptLayer";
import "./WhoCard.css";

/** Taps closer together than this are one press: the second half of a double tap would hand in a card nobody has read. */
const TAP_GAP = 260;

/** Which way it's leaning: 就交这件 to the right, 没干过 to the left. */
function Leaning({ x, lang }: { x: MotionValue<number>; lang: Lang }) {
  const yes = useTransform(x, [22, 96], [0, 1]);
  const no = useTransform(x, [-96, -22], [1, 0]);
  return (
    <>
      <motion.span className="wd-lean is-yes" style={{ opacity: yes }} aria-hidden="true">
        {lang === "zh" ? "就交这件" : "That's me"}
      </motion.span>
      <motion.span className="wd-lean is-no" style={{ opacity: no }} aria-hidden="true">
        {lang === "zh" ? "没干过" : "Not me"}
      </motion.span>
    </>
  );
}

/**
 * 交一件: nobody has to think of something. The deck's own cards go by, in private, and the first one that's true is
 * handed in: thrown to the right, or with the button. To the left goes what they've never done. The page around it
 * lays out the cards (`layers`, in a PromptDeck with `deck` on it) and the two buttons (`skip`, `give`).
 */
export function useWhoHand({
  deck,
  packs,
  fest = null,
  share: [k, n],
  not,
  on,
  lang,
  sound,
  still,
  onHand,
}: {
  deck: RefObject<HTMLDivElement | null>;
  packs: readonly Cat[];
  /** 限定: whose cards are among them tonight, if any */
  fest?: Fest | null;
  /** the k-th of n who are looking at once: each has a share of the deck, so no two hand in the same card */
  share: readonly [number, number];
  /** the ones handed in already */
  not?: readonly number[];
  /** looking through them now (otherwise only what's still in the air is there) */
  on: boolean;
  lang: Lang;
  sound: boolean;
  still: boolean;
  /** this one, by its place in CARDS.never */
  onHand: (at: number) => void;
}): { layers: ReactNode; skip: () => void; give: () => void } {
  const width = useWidth(deck);
  const kinds = packs.join();
  const pool = useMemo(
    () => {
      const share = (fits: (i: number) => boolean) => {
        const all = CARDS.never.map((_, i) => i).filter((i) => !CARDS.never[i].off && !hasWho(CARDS.never[i]) && fits(i));
        const mine = all.filter((_, i) => i % Math.max(1, n) === k);
        return shuffle(mine.length ? mine : all);
      };
      return { theirs: share((i) => isTonights(CARDS.never[i], packs, fest)), others: share((i) => suits(CARDS.never[i], packs)) };
    },
    // (the same 分类 in a new list is the same deck)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kinds, fest, k, n],
  );
  const left = useMemo(() => {
    const still = (list: number[]) => (not?.length ? list.filter((i) => !not.includes(i)) : list);
    const rest = woven(still(pool.theirs), still(pool.others));
    return rest.length ? rest : woven(pool.theirs, pool.others);
  }, [pool, not]);
  // each card that comes up has a number of its own, one higher than the last
  const [up, setUp] = useState(1);
  const [gone, setGone] = useState<{ key: number; at: number }[]>([]);
  const places = useRef(new Map<number, Place>());
  const place = (key: number): Place => {
    let p = places.current.get(key);
    if (!p) {
      p = { x: motionValue(0), y: motionValue(0), o: motionValue(1) };
      places.current.set(key, p);
      for (const old of places.current.keys()) if (old < key - 8) places.current.delete(old);
    }
    return p;
  };
  // (the first that comes up is number one)
  const at = (key: number) => left[(key - 1) % left.length];

  const lastTap = useRef(Number.NEGATIVE_INFINITY);
  const live = useRef({ up, at, on, onHand, width });
  live.current = { up, at, on, onHand, width };
  const toss = (dir: number, v: Speed) => {
    const now = live.current;
    if (!now.on) return;
    const key = now.up;
    const card = now.at(key);
    setGone((g) => [{ key, at: card }, ...g]);
    away(place(key), dir, v, now.width, still, () => setGone((g) => g.filter((x) => x.key !== key)));
    setUp(key + 1);
    live.current = { ...now, up: key + 1 };
    if (sound) sfx.cardSlide();
    if (dir > 0) {
      haptic([12, 30, 20]);
      now.onHand(card);
    } else {
      if (sound) window.setTimeout(() => sfx.flip(), 90);
      haptic(8);
    }
  };
  // (the cards keep one of each, and it does whatever is right by then)
  const doing = useRef(toss);
  doing.current = toss;
  const onThrow = useCallback((dir: number, v: Speed) => doing.current(dir, v), []);
  // tapped, not thrown: it leans over to show it can be
  const onTouch = useCallback(() => {
    if (!still) animate(place(live.current.up).x, 0, { type: "spring", stiffness: 260, damping: 13, velocity: 420 });
  }, [still]);
  const once = (fn: () => void) => () => {
    const now = performance.now();
    if (now - lastTap.current < TAP_GAP) return;
    lastTap.current = now;
    fn();
  };

  const stack = [...(on ? [{ role: "next" as const, key: up + 1, at: at(up + 1) }, { role: "up" as const, key: up, at: at(up) }] : []), ...gone.map((g) => ({ role: "gone" as const, ...g }))];
  return {
    skip: once(() => toss(-1, { x: -FLICK.x, y: FLICK.y })),
    give: once(() => toss(1, FLICK)),
    layers: stack.map(({ role, key, at: i }) => {
      const card = CARDS.never[i];
      const x = place(key).x;
      return (
        <Layer key={key} role={role} place={place(key)} above={place(key - 1)} width={width} fresh={key > 2} can={role === "up"} still={still} onThrow={onThrow} onTouch={onTouch} what={card} says={`${lang}:${kinds}:${fest}`}>
          {(toy) => (
            <PromptCard mode="who" card={{ zh: card.zh, en: card.en, cat: catAt(card, packs), season: card.season }} lang={lang} toyStyle={toy}>
              <Leaning x={x} lang={lang} />
            </PromptCard>
          )}
        </Layer>
      );
    }),
  };
}
