import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Check } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Lang } from "../i18n";
import { art } from "../lib/art";
import { Tick } from "../lib/tick";
import { fetchFaces, type Mood } from "../online/table/Guest";
import { fingersLeft, PROMPTS_FLIP, type Fingers } from "../shared/prompts";
import { prop } from "../ui/props";
import { Bag } from "./WhoCard";
import "./PromptPeople.css";

/** `hue`: the number of their color tonight (shared/looks.ts) */
export type One = { id: string; name: string; hue: number };

/** How many side by side: one row up to six (on a short phone up to eight), two rows for more. */
const across = (n: number) => (n <= 6 ? n : Math.ceil(n / 2));
const acrossShort = (n: number) => (n <= 8 ? n : Math.ceil(n / 2));
/** Their faces are as big as the row lets them be. */
const faceSize = (n: number) => (n <= 4 ? 56 : n <= 5 ? 52 : n <= 6 ? 44 : n <= 10 ? 38 : n <= 12 ? 36 : 32);
const faceShort = (n: number) => (n <= 6 ? 42 : n <= 8 ? 34 : 32);
/** (`tight`, online: there are two big buttons under them as well; in 谁最有可能 a row of whoever picked them, under each) */
const faceNet = (n: number, voters: boolean) => (n <= 6 ? faceSize(n) : n <= 8 && !voters ? 40 : 35);

/**
 * Everyone at the table, under the card all night: whoever they are on the home page and in the lobby (骰子团子
 * in their own color and what they put on; online, their own 公仔 or photo if they have one), with a face that
 * plays along. On one phone whoever has done it taps their own; online they show who has answered, take the
 * votes in 谁最有可能, and turn over one by one at the reveal. By each, the sips so far, or with 数手指 the
 * fingers still up.
 */
export function PromptPeople({
  people,
  picked,
  named,
  star,
  lit,
  drinks,
  gain,
  fingers,
  lost,
  custom,
  family = false,
  calling,
  lang,
  onTap,
  face,
  me,
  answered,
  cups = picked,
  flipping = false,
  turned = people.length,
  glad = [],
  stage = [],
  drawing = false,
  bagged,
  voters,
  photo,
  stand,
  tight = false,
}: {
  people: One[];
  /** them, as they came tonight, with this face (Guest.tsx; online their own 公仔 if they have one, Sitter.tsx) */
  stand: (id: string, mood: Mood) => ReactNode;
  picked: readonly string[];
  /** 点名卡 names them: they sit this one out */
  named: string | null;
  /** the only one: everyone else steps back */
  star: string | null;
  /** online, at the reveal: these stand out, the rest take a step back */
  lit?: readonly string[] | null;
  drinks: Record<string, number>;
  /** what this card just cost each of `picked` (0: not stamped yet) */
  gain: number;
  fingers: Fingers;
  lost: Record<string, number>;
  /** the table's own penalty instead of drinking */
  custom: boolean;
  /** a family table: it costs a finger, so there's nothing in anyone's hand */
  family?: boolean;
  /** the count has just reached zero: now tap */
  calling: boolean;
  lang: Lang;
  /** absent while there's nothing to answer (the cover, the gold card) */
  onTap?: (id: string) => void;
  /** the gold card: whoever has something to be happy about */
  glad?: readonly string[];
  /** 全家版's little act: whoever is on stage */
  stage?: readonly string[];
  /** 替罪羊: the light is going round, and it's on `star` */
  drawing?: boolean;
  /** 谁干的: whoever has handed something in has a paper bag over their head till the reading begins */
  bagged?: readonly string[];
  /** online: a small round face, for whoever pointed at someone */
  face?: (id: string, size: number) => ReactNode;
  /** online: their own photo, when they have one */
  photo?: (id: string, size: number) => ReactNode | undefined;
  tight?: boolean;
  /** online: this phone's own player */
  me?: string;
  /** online: who has answered, not what */
  answered?: readonly string[];
  /** who drinks, when it isn't whoever is picked out (反转 online) */
  cups?: readonly string[];
  /** online: the answers turn over one face at a time; and how many have */
  flipping?: boolean;
  turned?: number;
  /** 谁最有可能 online: who pointed at each (a row is kept for them under every name) */
  voters?: Record<string, One[]>;
}) {
  const zh = lang === "zh";
  const still = useReducedMotion() ?? false;
  const n = people.length;
  // (a face or an arm that's asked for only when it's needed comes late)
  const hues = people.map((p) => p.hue).join();
  useEffect(() => {
    fetchFaces();
    for (const c of hues.split(",")) if (c) new Image().src = art("guest", `arm-${c}`);
  }, [hues]);
  if (!n) return null;
  const size = tight ? faceNet(n, !!voters) : faceSize(n);
  const settled = gain > 0 || !!lit;
  /** How they take it. */
  const moodOf = (id: string, i: number): Mood => {
    if (i >= turned) return "idle";
    if (id === named) return "sleep";
    if (stage.length) return stage.includes(id) ? "cheer" : "happy";
    if (fingers && fingersLeft(fingers, lost, id) === 0) return "squeeze";
    if (cups.includes(id) && settled) return id === star ? "wow" : "squeeze";
    if (picked.includes(id) && !settled) return "wow";
    // (after a card: everyone it missed)
    if (settled || glad.includes(id)) return "happy";
    return calling ? "wow" : "idle";
  };
  // how many of whoever picked someone stand under them; the rest are a number
  const most = across(n) >= 5 || n > 6 ? 3 : 5;
  return (
    <div
      className={`pd-people${calling ? " is-calling" : ""}${drawing ? " is-drawing" : ""}${flipping ? " is-flipping" : ""}${voters ? " has-voters" : ""}${fingers ? " has-hands" : ""}`}
      style={{ "--across": across(n), "--across-short": acrossShort(n), "--short": faceShort(n) / size, "--face": `${size}px`, "--flip": `${PROMPTS_FLIP}ms` } as CSSProperties}
      role="group"
      aria-label={zh ? "谁" : "Who"}
    >
      {people.map((p, i) => {
        const on = picked.includes(p.id);
        const sits = p.id === named;
        // (online: nobody points at themself, so their own face steps back while there's pointing to do)
        const self = !!onTap && p.id === me;
        // (online: their finger folds as their face turns over; before that it would give them away)
        const left = fingersLeft(fingers, lost, p.id) + (fingers && i >= turned && cups.includes(p.id) ? 1 : 0);
        const sips = drinks[p.id] ?? 0;
        const cup = cups.includes(p.id);
        const back = !sits && (star ? p.id !== star : lit ? !lit.includes(p.id) : false);
        const from = voters?.[p.id] ?? [];
        const own = photo?.(p.id, size);
        const bag = !!bagged?.includes(p.id);
        const so = fingers ? (zh ? `还剩 ${left} 根手指` : `${left} fingers left`) : sips ? (custom ? (zh ? `罚了 ${sips} 次` : `${sips} so far`) : zh ? `喝了 ${sips} 口` : `${sips} sips so far`) : "";
        return (
          <button
            key={p.id}
            type="button"
            className={`pd-one${on ? " is-on" : ""}${sits || self ? " is-sat" : back ? " is-back" : ""}${p.id === star ? " is-star" : ""}${stage.includes(p.id) ? " is-star is-stage" : ""}${fingers && left === 0 ? " is-out" : ""}${p.id === me ? " is-me" : ""}${bag ? " is-bagged" : ""}`}
            style={{ "--i": i } as CSSProperties}
            aria-pressed={onTap && !sits && !self ? on : undefined}
            aria-disabled={!onTap || sits || self || undefined}
            onClick={() => {
              if (onTap && !sits && !self) onTap(p.id);
            }}
          >
            <span className={`pd-one-face${own ? "" : " is-guest"}`} aria-hidden="true">
              {own ?? stand(p.id, moodOf(p.id, i))}
              {bagged && (
                <AnimatePresence initial={false}>
                  {bag && (
                    <motion.span
                      key="bag"
                      className="pd-one-bag"
                      initial={still ? { opacity: 0 } : { y: "-70%", rotate: -14, opacity: 0 }}
                      animate={{ y: 0, rotate: 0, opacity: 1 }}
                      exit={still ? { opacity: 0 } : { y: "-80%", rotate: 34, opacity: 0, transition: { duration: 0.34, delay: Math.min(i, 8) * 0.05, ease: [0.4, 0, 1, 1] } }}
                      transition={{ type: "spring", stiffness: 520, damping: 21, opacity: { duration: 0.08 } }}
                    >
                      <Bag small />
                    </motion.span>
                  )}
                </AnimatePresence>
              )}
              {cup && !family && <img className="pd-one-cup" src={art("thumb", custom ? "shock" : "cheers")} alt="" width={288} height={288} draggable={false} />}
              {answered?.includes(p.id) && (
                <span className="pd-one-in">
                  <Check strokeWidth={4} />
                </span>
              )}
              {stage.includes(p.id) ? null : fingers > 0 ? (
                <span key={left} className={`pd-one-hand${left <= 1 ? " is-last" : ""}`}>
                  <img src={prop(`hand-${Math.min(5, left)}`)} alt="" width={288} height={288} draggable={false} />
                  <b className="tabular">{left}</b>
                </span>
              ) : (
                sips > 0 && (
                  <b key={sips} className="pd-one-n tabular">
                    {sips}
                  </b>
                )
              )}
              {gain > 0 && cup && !fingers && <b className="pd-one-gain tabular">+{gain}</b>}
            </span>
            <span className="pd-one-name">{sits ? (zh ? "说的是 TA" : "it's them") : p.name}</span>
            {(sits || so) && (
              <span className="ui-visually-hidden">
                {sits ? ` ${p.name}` : ""}
                {so && `${zh ? "，" : ", "}${so}`}
              </span>
            )}
            {voters && (
              <span className="pd-one-from" aria-label={from.length ? (zh ? `${from.map((x) => x.name).join("、")} 选的` : `picked by ${from.map((x) => x.name).join(", ")}`) : undefined}>
                {from.slice(0, from.length > most ? most - 1 : most).map((x, k) => (
                  <i key={x.id} style={{ "--k": k } as CSSProperties} aria-hidden="true">
                    {face?.(x.id, 18)}
                  </i>
                ))}
                {from.length > most && <b className="tabular">+{from.length - most + 1}</b>}
              </span>
            )}
            {onTap && !sits && !self && <Tick key="tick" />}
          </button>
        );
      })}
    </div>
  );
}
