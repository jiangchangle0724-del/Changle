import type { CSSProperties, ReactNode } from "react";
import { Check } from "lucide-react";
import type { Lang } from "../i18n";
import { art } from "../lib/art";
import { NameFace } from "../party/common";
import { fingersLeft, PROMPTS_FLIP, type Fingers } from "../shared/prompts";
import { prop } from "../ui/props";
import "./PromptPeople.css";

export type One = { id: string; name: string; color: string };

/** How many side by side: one row up to six (on a short phone up to eight), two rows for more. */
const across = (n: number) => (n <= 6 ? n : Math.ceil(n / 2));
const acrossShort = (n: number) => (n <= 8 ? n : Math.ceil(n / 2));
/** Their faces are as big as the row lets them be. */
const faceSize = (n: number) => (n <= 4 ? 56 : n <= 5 ? 52 : n <= 10 ? 44 : n <= 12 ? 40 : 36);
const faceShort = (n: number) => (n <= 6 ? 42 : 34);

/**
 * Everyone at the table, under the card all night. On one phone whoever has done it taps their own
 * face; online the faces show who has answered, take the votes in 谁最有可能, and turn over one by one
 * at the reveal. By each face, the sips so far, or with 数手指 the fingers still up.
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
  voters,
}: {
  people: One[];
  picked: readonly string[];
  /** 点名卡 names them: they sit this one out */
  named: string | null;
  /** the only one: everyone else steps back */
  star: string | null;
  /** whoever these are lights up (the winners on the gold card); everyone when null */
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
  /** online: their own face, not a letter from this phone's list */
  face?: (id: string, size: number) => ReactNode;
  /** online: this phone's own player */
  me?: string;
  /** online: who has answered, not what */
  answered?: readonly string[];
  /** who drinks, when it isn't whoever is picked out (反转 online) */
  cups?: readonly string[];
  /** online: the answers turn over one face at a time */
  flipping?: boolean;
  /** 谁最有可能 online: who pointed at each (a row is kept for them under every name) */
  voters?: Record<string, One[]>;
}) {
  const zh = lang === "zh";
  const n = people.length;
  if (!n) return null;
  const size = faceSize(n);
  // how many of whoever picked someone stand under them; the rest are a number
  const most = across(n) >= 5 || n > 6 ? 3 : 5;
  return (
    <div
      className={`pd-people${calling ? " is-calling" : ""}${flipping ? " is-flipping" : ""}${voters ? " has-voters" : ""}${fingers ? " has-hands" : ""}`}
      style={{ "--across": across(n), "--across-short": acrossShort(n), "--short": faceShort(n) / size, "--flip": `${PROMPTS_FLIP}ms` } as CSSProperties}
      role="group"
      aria-label={zh ? "谁" : "Who"}
    >
      {people.map((p, i) => {
        const on = picked.includes(p.id);
        const sits = p.id === named;
        const left = fingersLeft(fingers, lost, p.id);
        const sips = drinks[p.id] ?? 0;
        const cup = cups.includes(p.id);
        const back = sits || (star ? p.id !== star : lit ? !lit.includes(p.id) : false);
        const from = voters?.[p.id] ?? [];
        const so = fingers ? (zh ? `还剩 ${left} 根手指` : `${left} fingers left`) : sips ? (custom ? (zh ? `罚了 ${sips} 次` : `${sips} so far`) : zh ? `喝了 ${sips} 口` : `${sips} sips so far`) : "";
        return (
          <button
            key={p.id}
            type="button"
            className={`pd-one${on ? " is-on" : ""}${back ? " is-back" : ""}${p.id === star ? " is-star" : ""}${fingers && left === 0 ? " is-out" : ""}${p.id === me ? " is-me" : ""}`}
            style={{ "--who": p.color, "--i": i } as CSSProperties}
            aria-pressed={onTap && !sits ? on : undefined}
            aria-disabled={!onTap || sits || undefined}
            onClick={() => {
              if (onTap && !sits) onTap(p.id);
            }}
          >
            <span className="pd-one-face" aria-hidden="true">
              {face ? face(p.id, size) : <NameFace name={p.name} size={size} />}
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
