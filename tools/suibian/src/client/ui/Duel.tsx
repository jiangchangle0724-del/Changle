// 对决 (Steve, 2026-12-02): round 2 as a knockout. Two places face each other, left and right;
// everyone picks one; the winner goes through, the other falls away, and the next pair flies in,
// until the final. Two of you who differ take turns deciding (the server keeps whose turn it is).
import { Heart } from "lucide-preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CUISINES } from "../../engine";
import type { CardView, DuelMatch, RoomView } from "../../room/protocol";
import { t, tx, type Key } from "../i18n";
import { buzz, duration, play, reduced } from "../motion";
import { send } from "../store";
import { Dock, Faces, memberName } from "./common";
import { leads } from "./Lobby";
import { Cover, DoorTag, Stars, price, whereIs } from "./PlaceCard";
import { NextRound } from "./Waiting";

/** The stage's name, by how many places are left in it: 8, 4 or 2. */
const STAGE: Record<number, Key> = { 8: "duelStage8", 4: "duelStage4", 2: "duelStage2" };

export function Duel({ v }: { v: RoomView }) {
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
      <section class="ask center">
        <p class="duel-stage">{t("duelMatchOf", { stage: t(STAGE[left]), i: at.index + 1, n: d.stages[at.stage].length })}</p>
        <h2>{t(d.mine && !leaving ? "duelPickedWait" : "duelPickOne")}</h2>
      </section>
      {a && b && (
        <div class={`duel-pair${leaving ? " leaving" : ""}`} key={leaving ? `out-${d.match}` : `in-${d.match}`}>
          <DuelCard c={a} side="a" mine={!leaving && d.mine === a.place.id} result={leaving ? (leaving.winner === a.place.id ? "won" : "lost") : undefined} onPick={() => pick(a.place.id)} />
          <span class="duel-vs" aria-hidden="true">VS</span>
          <DuelCard c={b} side="b" mine={!leaving && d.mine === b.place.id} result={leaving ? (leaving.winner === b.place.id ? "won" : "lost") : undefined} onPick={() => pick(b.place.id)} />
        </div>
      )}
      <Bracket v={v} />
      {(d.last || d.nextTurn) && (
        <p class="duel-last small center" ref={last} role="status">
          {d.last && lastLine(d.last, card(d.last.winner)?.place.name ?? "", name(d.last.by))}
          {d.nextTurn && <span class="muted">{d.last && " · "}{t("duelNextTurn", { who: name(d.nextTurn) })}</span>}
        </p>
      )}
      <Dock side={<Faces v={v} />}>
        {leads(v) ? <NextRound v={v} /> : <p class="muted small">{t(d.mine ? "duelPickedWait" : "duelPickOne")}</p>}
      </Dock>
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
  const info = [price(p), c.drive && !c.area ? t("driveMin", { n: c.driveMin }) : whereIs(c)].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      class={`duel-card press side-${side}${mine ? " mine" : ""}${result ? ` ${result}` : ""}${c.door === "closed" ? " shut" : ""}`}
      aria-pressed={mine}
      disabled={!!result}
      onClick={onPick}
    >
      <Cover c={c} eager links={false}>
        <DoorTag c={c} />
        {mine && <span class="duel-mine"><Heart aria-hidden="true" />{t("duelYours")}</span>}
      </Cover>
      <span class="duel-words">
        <b class="duel-name">{p.name}</b>
        <Stars p={p} />
        <span>{tx(CUISINES[p.cuisine])}</span>
        <span class="num">{info}</span>
      </span>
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
