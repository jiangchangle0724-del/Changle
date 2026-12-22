import { useReducedMotion } from "motion/react";
import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Check } from "lucide-react";
import type { Lang } from "../i18n";
import { art } from "../lib/art";
import { fingersLeft, PROMPTS_FLIP, type Fingers } from "../shared/prompts";
import { prop } from "../ui/props";
import { bringDumplings, Dumpling, type Face } from "./TruthDumpling";
import "./PromptPeople.css";

export type One = { id: string; name: string; color: string };
/** (one face changes: the others aren't drawn again) */
const Doll = memo(Dumpling);

/** How many side by side: one row up to six (on a short phone up to eight), two rows for more. */
const across = (n: number) => (n <= 6 ? n : Math.ceil(n / 2));
const acrossShort = (n: number) => (n <= 8 ? n : Math.ceil(n / 2));
/** Their faces are as big as the row lets them be. */
const faceSize = (n: number) => (n <= 4 ? 56 : n <= 5 ? 52 : n <= 10 ? 44 : n <= 12 ? 40 : 36);
const faceShort = (n: number) => (n <= 6 ? 42 : 34);
/** (online there are two big buttons under them as well) */
const faceNet = (n: number) => (n <= 6 ? faceSize(n) : n <= 8 ? 40 : 35);

/**
 * Everyone at the table, under the card all night: a 骰子团子 each, in the color they have all evening,
 * and a face that plays along (online in the hat they put on; someone with a photo of their own has that). On one phone whoever
 * has done it taps their own; online they show who has answered, take the votes in 谁最有可能, and turn
 * over one by one at the reveal. By each, the sips so far, or with 数手指 the fingers still up.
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
  voters,
  photo,
  stand,
}: {
  people: One[];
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
  /** the count has just reached zero: now tap */
  calling: boolean;
  lang: Lang;
  /** absent while there's nothing to answer (the cover, the gold card) */
  onTap?: (id: string) => void;
  /** the gold card: whoever has something to be happy about */
  glad?: readonly string[];
  /** online: a small round face, for whoever pointed at someone */
  face?: (id: string, size: number) => ReactNode;
  /** online: their own photo, when they have one; everyone else as they sat down at the table, in what they put on */
  photo?: (id: string, size: number) => ReactNode | undefined;
  stand?: (id: string, face: Face) => ReactNode;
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
  const n = people.length;
  const row = useRef<HTMLDivElement>(null);
  const still = useReducedMotion() ?? false;
  const colors = people.map((p) => p.color).join();
  const plain = !stand;
  useEffect(() => {
    if (plain) bringDumplings(colors.split(","));
  }, [colors, plain]);
  // somebody blinks now and then
  useEffect(() => {
    if (still || !plain) return;
    let id = 0;
    const next = () => {
      id = window.setTimeout(() => {
        const eyes = row.current?.querySelectorAll('[data-face="idle"] .dp-look');
        eyes?.[Math.floor(Math.random() * eyes.length)]?.animate([{ transform: "none" }, { transform: "scaleY(0.08)" }, { transform: "none" }], { duration: 170, easing: "ease-in-out" });
        next();
      }, 1300 + Math.random() * 2400);
    };
    next();
    return () => window.clearTimeout(id);
  }, [still, plain]);
  if (!n) return null;
  const size = stand ? faceNet(n) : faceSize(n);
  const settled = gain > 0 || !!lit;
  /** How they take it. */
  const moodOf = (id: string, i: number): Face => {
    if (i >= turned) return "idle";
    if (id === named) return "away";
    if (fingers && fingersLeft(fingers, lost, id) === 0) return "hit";
    if (cups.includes(id) && settled) return id === star ? "picked" : "hit";
    if (picked.includes(id) && !settled) return "picked";
    // (after a card: everyone it missed)
    if (settled || glad.includes(id)) return "laugh";
    return calling ? "near" : "idle";
  };
  // how many of whoever picked someone stand under them; the rest are a number
  const most = across(n) >= 5 || n > 6 ? 3 : 5;
  return (
    <div
      ref={row}
      className={`pd-people${calling ? " is-calling" : ""}${flipping ? " is-flipping" : ""}${voters ? " has-voters" : ""}${fingers ? " has-hands" : ""}`}
      style={{ "--across": across(n), "--across-short": acrossShort(n), "--short": faceShort(n) / size, "--face": `${size}px`, "--flip": `${PROMPTS_FLIP}ms` } as CSSProperties}
      role="group"
      aria-label={zh ? "谁" : "Who"}
    >
      {people.map((p, i) => {
        const on = picked.includes(p.id);
        const sits = p.id === named;
        const left = fingersLeft(fingers, lost, p.id);
        const sips = drinks[p.id] ?? 0;
        const cup = cups.includes(p.id);
        const back = !sits && (star ? p.id !== star : lit ? !lit.includes(p.id) : false);
        const from = voters?.[p.id] ?? [];
        const own = photo?.(p.id, size);
        const so = fingers ? (zh ? `还剩 ${left} 根手指` : `${left} fingers left`) : sips ? (custom ? (zh ? `罚了 ${sips} 次` : `${sips} so far`) : zh ? `喝了 ${sips} 口` : `${sips} sips so far`) : "";
        return (
          <button
            key={p.id}
            type="button"
            className={`pd-one${on ? " is-on" : ""}${sits ? " is-sat" : back ? " is-back" : ""}${p.id === star ? " is-star" : ""}${fingers && left === 0 ? " is-out" : ""}${p.id === me ? " is-me" : ""}`}
            style={{ "--who": p.color, "--i": i } as CSSProperties}
            aria-pressed={onTap && !sits ? on : undefined}
            aria-disabled={!onTap || sits || undefined}
            onClick={() => {
              if (onTap && !sits) onTap(p.id);
            }}
          >
            <span className={`pd-one-face${own ? "" : stand ? " is-doll is-guest" : " is-doll"}`} aria-hidden="true">
              {own ?? stand?.(p.id, moodOf(p.id, i)) ?? <Doll color={p.color} face={moodOf(p.id, i)} />}
              {cup && <img className="pd-one-cup" src={art("thumb", custom ? "shock" : "cheers")} alt="" width={288} height={288} draggable={false} />}
              {answered?.includes(p.id) && (
                <span className="pd-one-in">
                  <Check strokeWidth={4} />
                </span>
              )}
              {fingers > 0 ? (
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
          </button>
        );
      })}
    </div>
  );
}
