// The crowd's moments on a phone, as a short order under the eyes and clear of both thumbs: what the
// whole crowd does now (停下，看海), why (渡轮鸣笛了), and a line that runs out with it. Then, for a
// moment, how you did: 跟上了, or that you were the only one moving. That's how the rules are learnt:
// by doing them, once, instead of reading them first. Only this phone is told.
import { useEffect, useRef, useState } from "preact/hooks";
import { DRILL_MS, DRILL_WINDOW, THIN_MS, type MomentKind } from "../../engine";
import type { GameView } from "../../room/protocol";
import { t, type Key } from "../i18n";
import { Icon, type IconName } from "./chrome";
import { MOMENT_ICON, useThinningNews } from "./roundFx";

const ORDER: Record<MomentKind, { what: Key; why: Key }> = {
  horn: { what: "orderHorn", why: "whyHorn" },
  bike: { what: "orderBike", why: "whyBike" },
  dance: { what: "orderDance", why: "whyDance" },
  blackout: { what: "orderBlackout", why: "whyBlackout" },
  gong: { what: "orderGong", why: "whyGong" },
  drill: { what: "orderDrill", why: "whyDrill" },
  spot: { what: "orderSpot", why: "whySpot" },
  crackers: { what: "orderCrackers", why: "whyCrackers" },
  fireworks: { what: "orderFireworks", why: "whyFireworks" }
};
/** the moments everyone stands still for, and how soon a body has to have stopped */
const STOPS: readonly MomentKind[] = ["horn", "gong", "blackout", "fireworks"];
const GRACE_MS = 1_100;
/** faster than this over the floor is walking (the rules' units a second) */
const WALKING = 1.6;
const SAID_MS = 1_700;

export type Verdict = "instep" | "moved" | "nopunch" | "nodance";
const VERDICT: Record<Verdict, Key> = { instep: "inStep", moved: "outMoved", nopunch: "outPunch", nodance: "outDance" };

/** What the frames say about one moment: how many counted, and how many of them were out of step. */
export interface Steps {
  kind: MomentKind;
  frames: number;
  out: number;
  punched: boolean;
  down: boolean;
}
/** One frame of a moment added up: `into` ms since it began. (Pure: tests/feel.test.ts plays it.) */
export function addStep(steps: Steps, into: number, me: { p: string; vx: number; vy: number }, driftX: number): Steps {
  const down = steps.down || me.p === "stunned";
  if (steps.kind === "drill") {
    // (the crowd's window, and a beat either side: a frame shows the fist a little after it's thrown)
    const inWindow = into >= DRILL_WINDOW[0] - 200 && into <= DRILL_WINDOW[1] + 200;
    return { ...steps, down, frames: steps.frames + 1, punched: steps.punched || (inWindow && (me.p === "windup" || me.p === "punch")) };
  }
  if (into < GRACE_MS) return { ...steps, down };
  const out = steps.kind === "dance" ? me.p !== "dance" : Math.hypot(me.vx - driftX, me.vy) > WALKING;
  return { ...steps, down, frames: steps.frames + 1, out: steps.out + (out ? 1 : 0) };
}
/** How it went, once it's over (null: nothing to say: knocked down, or a moment the crowd doesn't stand still for). */
export function verdictOf(steps: Steps): Verdict | null {
  if (steps.down || steps.frames < 6) return null;
  if (steps.kind === "drill") return steps.punched ? "instep" : "nopunch";
  if (steps.kind === "dance") return steps.out > steps.frames / 2 ? "nodance" : "instep";
  if (!STOPS.includes(steps.kind)) return null;
  return steps.out > steps.frames * 0.35 ? "moved" : "instep";
}

function useInStep(game: GameView): { verdict: Verdict; id: number } | null {
  const steps = useRef<(Steps & { lasts: number }) | null>(null);
  const [said, setSaid] = useState<{ verdict: Verdict; id: number } | null>(null);
  const moment = game.phase === "playing" ? game.moment : null;
  const me = game.avatars.find((avatar) => avatar.me);
  // (the room's frames come many times a second: each is looked at once)
  useEffect(() => {
    const now = steps.current;
    if (moment && (!now || now.kind !== moment.kind)) {
      steps.current = { kind: moment.kind, frames: 0, out: 0, punched: false, down: false, lasts: moment.kind === "drill" ? DRILL_MS : moment.endsInMs };
    } else if (moment && now && me) {
      steps.current = { ...now, ...addStep(now, now.lasts - moment.endsInMs, me, game.drift.x) };
    } else if (!moment && now) {
      steps.current = null;
      const verdict = game.me && !game.me.trickster && game.phase === "playing" ? verdictOf(now) : null;
      if (verdict) setSaid({ verdict, id: game.endsAt - game.remainingMs });
    }
  }, [game.avatars, moment?.kind]);
  useEffect(() => {
    if (!said) return;
    const timer = window.setTimeout(() => setSaid(null), SAID_MS);
    return () => window.clearTimeout(timer);
  }, [said?.id]);
  return said;
}

/** The order while a moment lasts, then how you did; and the crowd leaving, in a round's last half minute. */
export function Order(props: { game: GameView }) {
  const { game } = props;
  const thinning = useThinningNews(game);
  const said = useInStep(game);
  // (how long this one lasts in all: the line runs out with it, whenever this phone first saw it)
  const lasts = useRef(0);
  const kind = game.phase === "playing" ? game.moment?.kind ?? null : null;
  const seen = useRef<MomentKind | null>(null);
  if (kind !== seen.current) {
    seen.current = kind;
    lasts.current = game.moment?.endsInMs ?? 0;
  }
  if (game.phase !== "playing") return null;
  const card = (key: string, icon: IconName, what: string, why: string | null, extra = "", ms = 0) => (
    <p class={`order${extra}`} role="status" key={key}>
      <span class="order-icon">
        <Icon name={icon} size={22} />
      </span>
      <span class="order-text">
        <strong>{what}</strong>
        {why && <small>{why}</small>}
      </span>
      {ms > 0 && <i class="order-left" style={{ animationDuration: `${ms}ms` }} aria-hidden="true" />}
    </p>
  );
  if (kind) return card(kind, MOMENT_ICON[kind], t(ORDER[kind].what), t(ORDER[kind].why), kind === "bike" || kind === "crackers" ? " is-danger" : "", lasts.current);
  if (said) return card(`said-${said.id}`, said.verdict === "instep" ? "check" : "eye", t(VERDICT[said.verdict]), null, said.verdict === "instep" ? " is-good" : " is-bad");
  if (thinning) return card("thinning", "leave", t("orderThinning"), t("whyThinning", { n: THIN_MS / 1_000 }));
  return null;
}
