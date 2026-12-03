// 对决 (Steve, 2026-12-02): round 2 as a knockout. Two places face each other, left and right;
// everyone picks one; the winner goes through, the other falls away, and the next pair flies in,
// until the final. Two of you who differ take turns deciding (the server keeps whose turn it is).
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CUISINES } from "../../engine";
import type { CardView, DuelMatch, RoomView } from "../../room/protocol";
import { t, tx, type Key } from "../i18n";
import { buzz, duration, play, reduced } from "../motion";
import { send } from "../store";
import { memberName } from "./common";
import { distance, price } from "./PlaceCard";

/** The stage's name, by how many places are left in it: 8, 4 or 2. */
const STAGE: Record<number, Key> = { 8: "duelStage8", 4: "duelStage4", 2: "duelStage2" };

export function Duel({ v, dock }: { v: RoomView; dock: ComponentChildren }) {
  const d = v.duel!;
  const card = (id: string) => v.cards.find((c) => c.place.id === id);
  const name = (memberId?: string) => {
    const m = v.members.find((x) => x.id === memberId);
    return m ? memberName(v, m) : "";
  };
  // A match just decided: its winner grows, the other falls away, then the next pair flies in.
  const [shown, setShown] = useState(d.match);
  const [leaving, setLeaving] = useState<(DuelMatch & { winner: string }) | null>(null);
  useEffect(() => {
    if (d.match === shown) return;
    if (reduced() || !d.last) {
      setShown(d.match);
      return;
    }
    setLeaving(d.last);
    buzz(d.last.how === "all" ? [12, 40, 12] : 12);
    const timer = setTimeout(() => {
      setLeaving(null);
      setShown(d.match);
    }, duration("emphasis") * 2.2);
    return () => clearTimeout(timer);
  }, [d.match]);
  const now = d.stages[d.stage][d.index];
  const pair = leaving ?? now;
  // While the last match leaves, the label still says which match it was.
  const at = leaving ? place(d.stages, leaving) ?? { stage: d.stage, index: d.index } : { stage: d.stage, index: d.index };
  const a = card(pair.a);
  const b = card(pair.b);
  const left = 2 ** (d.total - at.stage);
  const last = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (d.last && last.current && !reduced()) play(last.current, "picked");
  }, [d.match]);
  const pick = (id: string) => {
    if (leaving || d.mine === id) return;
    buzz(8);
    send({ t: "pick", match: d.match, id });
  };
  return (
    <>
      <Bracket v={v} />
      {d.last && (
        <p class="duel-last" ref={last} role="status">
          {lastLine(d.last, card(d.last.winner)?.place.name ?? "", name(d.last.by))}
        </p>
      )}
      <p class="duel-stage">
        {t("duelMatchOf", { stage: t(STAGE[left]), i: at.index + 1, n: d.stages[at.stage].length })}
      </p>
      {a && b && (
        <div class={`duel-pair${leaving ? " leaving" : ""}`} key={leaving ? `out-${d.match}` : `in-${d.match}`}>
          <DuelCard c={a} side="a" mine={!leaving && d.mine === a.place.id} result={leaving ? (leaving.winner === a.place.id ? "won" : "lost") : undefined} onPick={() => pick(a.place.id)} />
          <span class="duel-vs" aria-hidden="true">VS</span>
          <DuelCard c={b} side="b" mine={!leaving && d.mine === b.place.id} result={leaving ? (leaving.winner === b.place.id ? "won" : "lost") : undefined} onPick={() => pick(b.place.id)} />
        </div>
      )}
      <p class="muted small center">
        {d.mine ? t("duelPickedWait") : t("duelPickOne")}
        {d.nextTurn && ` · ${t("duelNextTurn", { who: name(d.nextTurn) })}`}
      </p>
      {dock}
    </>
  );
}

/** Where a decided match sits in the bracket. */
function place(stages: DuelMatch[][], m: DuelMatch): { stage: number; index: number } | null {
  for (let stage = stages.length - 1; stage >= 0; stage--) {
    const index = stages[stage].findIndex((g) => g.a === m.a && g.b === m.b);
    if (index >= 0) return { stage, index };
  }
  return null;
}

/** How the match just played went, in a line. */
function lastLine(m: DuelMatch & { winner: string }, winner: string, by: string): string {
  if (m.how === "all") return t("duelLastAll", { name: winner });
  if (m.how === "turn") return t("duelLastTurn", { name: winner, who: by });
  if (m.how === "most") return t("duelLastMost", { name: winner, a: Math.max(...(m.votes ?? [0, 0])), b: Math.min(...(m.votes ?? [0, 0])) });
  return t("duelLastRank", { name: winner });
}

/** One side of the match: the whole card is the button. */
function DuelCard({ c, side, mine, result, onPick }: { c: CardView; side: "a" | "b"; mine: boolean; result?: "won" | "lost"; onPick: () => void }) {
  const p = c.place;
  const cuisine = CUISINES[p.cuisine];
  const info = [p.rating ? `★ ${p.rating.toFixed(1)}` : "", price(p), c.drive ? t("driveMin", { n: c.driveMin }) : distance(c.meters)].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      class={`duel-card press side-${side}${mine ? " mine" : ""}${result ? ` ${result}` : ""}`}
      aria-pressed={mine}
      aria-label={`${p.name} · ${tx(cuisine)} · ${info}`}
      disabled={!!result}
      onClick={onPick}
    >
      <span class="duel-photo">
        {p.photo ? <img src={p.photo} alt="" loading="eager" decoding="async" /> : <span class="duel-emoji" aria-hidden="true">{cuisine.emoji}</span>}
        {mine && <span class="duel-mine">{t("duelYours")}</span>}
      </span>
      <span class="duel-name">{p.name}</span>
      <span class="duel-cuisine">{cuisine.emoji} {tx(cuisine)}</span>
      <span class="duel-info num">{info}</span>
    </button>
  );
}

/** The bracket at a glance: a dot for each match of each stage, filled once it's decided. */
function Bracket({ v }: { v: RoomView }) {
  const d = v.duel!;
  return (
    <div class="duel-bracket" aria-label={t("duelBracket")}>
      {Array.from({ length: d.total }, (_, s) => {
        const games = d.stages[s] ?? Array.from({ length: 2 ** (d.total - s - 1) }, () => ({}) as DuelMatch);
        return (
          <span key={s} class={`duel-round${s === d.stage ? " now" : s < d.stage ? " done" : ""}`}>
            <span class="duel-round-name">{t(STAGE[2 ** (d.total - s)])}</span>
            <span class="duel-dots">
              {games.map((g, i) => (
                <span key={i} class={`duel-dot${g.winner ? " won" : s === d.stage && i === d.index ? " live" : ""}`} />
              ))}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Round 2's way in, when two are at the table. */
export function DuelOffer({ v }: { v: RoomView }) {
  const lead = v.you.host || !v.members.find((m) => m.host)?.online;
  const n = v.cards.length >= 8 ? 8 : v.cards.length >= 4 ? 4 : 2;
  return (
    <div class="duel-offer">
      <span class="duel-offer-icon" aria-hidden="true">⚔️</span>
      <span class="duel-offer-text">
        <b>{t("duelOffer")}</b>
        <span class="muted small">{t("duelOfferNote", { n })}</span>
      </span>
      {lead ? (
        <button type="button" class="btn primary press" onClick={() => send({ t: "duel" })}>{t("duelStart")}</button>
      ) : (
        <span class="muted small">{t("duelWaitHost")}</span>
      )}
    </div>
  );
}
