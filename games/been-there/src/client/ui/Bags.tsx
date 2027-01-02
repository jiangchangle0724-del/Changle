// 拿错行李 · The wrong suitcase, on the screen: a button over each of the twelve cases on the carousel (the 3D board
// draws it, world3d/carousel.ts; without it there are pictures here, scripts/toys/bags.cjs), what's out so far on
// the card of whoever opens them and in a strip on everybody else's screen, and the call when three are alike.
// What happens when is ui/claim.ts's.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BAGS, BAG_KINDS, BAG_MATCH } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { file } from "../base";
import { BUZZ, buzz } from "../controls";
import { colon, getLang, money, t, tx } from "../i18n";
import { reducedMotion } from "../motion";
import { sfx } from "../sound";
import { send } from "../store";
import { CLAIM, caseAt, lands } from "../world3d/claim";
import { goneAt, type Claim } from "./claim";
import { TEAM_COLORS, TEAM_LETTERS, seatName, teamOf } from "./common";
import { FaceRing } from "./Hud";
import { stage } from "./stage3d";
import { IdleNote, useIdleWarn } from "./TurnClock";

const itemPic = (kind: number) => file(`flat/bag-${BAG_KINDS[kind].id}.webp`);
const casePic = (letter: string, open: boolean) => file(`flat/case-${letter}${open ? "-open" : ""}.webp`);

/** How many of each kind are out by now. */
const counts = (c: Claim): number[] => {
  const now = performance.now() - c.up;
  return BAG_KINDS.map((_, k) => c.open.filter((o) => o.kind === k && o.at <= now + 60).length);
};
/** What three of a kind are worth here: never more than their owner has. */
const worth = (c: Claim, k: number) => (c.win?.kind === k ? c.win.amount : c.has < 0 ? BAG_KINDS[k].take : Math.min(c.has, BAG_KINDS[k].take));

/** The claim on the board. `where`: without the 3D board, where a point of the board shows in its square (px), and
 * px to a board unit there. */
export function Bags({ v, claim, where }: { v: RoomView; claim: Claim; where?: (x: number, y: number) => { x: number; y: number; s: number } }) {
  const c = claim;
  const team = teamOf(v, c.from);
  const letter = TEAM_LETTERS[team?.color ?? 0];
  const color = TEAM_COLORS[team?.color ?? 0];
  const mine = v.you.seats.includes(c.who);
  const still = reducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(c);
  latest.current = c;
  const flat = !!where;
  const at = useRef(where);
  at.current = where;
  // The layer draws it from here (the sign says what it is, in the page's language).
  useLayoutEffect(() => {
    const was = stage.claim;
    stage.claim = { c, color, letter, label: t("claimSign"), press: was?.c.key === c.key ? was.press : -1, still };
  });
  useEffect(
    () => () => {
      stage.claim = null;
      stage.cases = null;
    },
    [],
  );
  // The buttons go round with the cases, and the call stays in the middle of them.
  useLayoutEffect(() => {
    let raf = 0;
    let was = "";
    const step = () => {
      raf = requestAnimationFrame(step);
      const el = box.current;
      if (!el) return;
      const c = latest.current;
      const gone = performance.now() - c.up;
      const spots = at.current ? null : stage.cases;
      if (!at.current && !spots) return;
      let cx = 0;
      let cy = 0;
      let cs = 0;
      const kids = el.querySelectorAll<HTMLElement>(":scope > .bag");
      let front = -1;
      let low = -Infinity;
      for (let i = 0; i < BAGS; i++) {
        const [bx, by] = at.current ? caseAt(i, still ? 0 : gone) : [0, 0];
        const p = at.current ? at.current(bx, by) : { x: spots![3 * i], y: spots![3 * i + 1], s: spots![3 * i + 2] };
        cx += p.x / BAGS;
        cy += p.y / BAGS;
        cs += p.s / BAGS;
        const kid = kids[i];
        if (!kid) continue;
        kid.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${p.s.toFixed(3)})`;
        // (the nearer to the viewer, the further in front)
        kid.style.zIndex = String(Math.round(p.y));
        if (p.y > low) {
          low = p.y;
          front = i;
        }
      }
      // (nobody has opened one yet: the nearest has a light round it that comes and goes)
      const hint = !c.open.length && gone > CLAIM.ready + 900;
      kids.forEach((kid, i) => kid.classList.toggle("hint", hint && i === front));
      const mid = `${cx.toFixed(0)}px ${cy.toFixed(0)}px ${cs.toFixed(3)}`;
      if (mid !== was) {
        was = mid;
        const [x, y, s] = mid.split(" ");
        el.style.setProperty("--x", x);
        el.style.setProperty("--y", y);
        el.style.setProperty("--s", s);
      }
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [c.key, flat]);

  useSounds(v, c);
  const now = performance.now();
  const age = now - c.up;
  const ready = age >= CLAIM.ready - 5;
  const going = now >= goneAt(c) - CLAIM.down;
  // One tap, one case. What's in it is the server's to say: till it does the case stays pressed down, and with two
  // of a kind out the next tap waits for the answer (it may be over by then).
  const asked = useRef(new Map<number, number>());
  const press = (i: number) => {
    if (stage.claim) stage.claim.press = i;
  };
  const tap = (i: number) => {
    const g = v.game!;
    if (!ready || c.win || c.open.some((o) => o.slot === i)) return press(-1);
    const sent = asked.current;
    for (const [slot, when] of sent) if (c.open.some((o) => o.slot === slot) || performance.now() - when > 1500) sent.delete(slot);
    if (sent.has(i) || (sent.size && counts(c).some((n) => n === BAG_MATCH - 1))) return press(-1);
    sent.set(i, performance.now());
    press(i);
    sfx.latch();
    buzz(BUZZ.tap);
    send({ t: "act", d: g.decision, a: { bag: i }, seat: c.who });
  };
  const opened = (i: number) => c.open.find((o) => o.slot === i && o.at <= age + 30);
  return (
    <div class={`bags${flat ? " flat" : ""}${mine ? " mine" : ""}${going ? " going" : ""}${c.win && age >= c.win.at ? " won" : ""}`} ref={box} style={{ "--team": color }}>
      {(mine || flat) &&
        Array.from({ length: BAGS }, (_, i) => {
          const o = opened(i);
          const pic = flat && (
            <span class="bag-pic" style={{ "--drop": `${Math.max(0, lands(i) - Math.max(0, age))}ms` }}>
              <img class="bag-shut" src={casePic(letter, false)} alt="" />
              <img class="bag-wide" src={casePic(letter, true)} alt="" />
              {o && <img class="bag-thing" src={itemPic(o.kind)} alt="" />}
            </span>
          );
          const cls = `bag${o ? " open" : ""}${o && c.win?.kind === o.kind ? " alike" : ""}`;
          if (!mine)
            return (
              <span key={i} class={cls} aria-hidden="true">
                {pic}
              </span>
            );
          return (
            <button
              key={i}
              type="button"
              class={cls}
              aria-label={o ? `${t("claimBag", { n: i + 1 })}${colon()}${tx(BAG_KINDS[o.kind].name)}` : t("claimBag", { n: i + 1 })}
              disabled={!ready || !!o || !!c.win}
              onPointerDown={() => press(i)}
              onPointerLeave={() => !asked.current.has(i) && press(-1)}
              onPointerCancel={() => press(-1)}
              onClick={() => tap(i)}
            >
              {pic}
            </button>
          );
        })}
      {flat && <span class="bag-sign">{t("claimSign")}</span>}
      {c.win && age >= c.win.at && <Call v={v} c={c} flat={flat} />}
    </div>
  );
}

/** Three alike, called over the middle of the carousel: what they are, and what they're worth to whom. */
function Call({ v, c, flat }: { v: RoomView; c: Claim; flat: boolean }) {
  const { kind, amount } = c.win!;
  const shared = v.you.seats.length > 1;
  const got = v.you.seats.includes(c.who);
  const lost = !got && v.you.seats.includes(c.from);
  return (
    <div class={`claim-call k${kind}${lost ? " lost" : ""}`} aria-hidden="true">
      {flat && (
        <span class="claim-row">
          {[0, 1, 2].map((i) => (
            <img key={i} src={itemPic(kind)} alt="" style={{ "--i": i }} />
          ))}
        </span>
      )}
      <b>{tx(BAG_KINDS[kind].three)}</b>
      <span class="num">
        {(shared || (!got && !lost)) && <FaceRing color={teamOf(v, c.who)?.color ?? 0} size={34} p={null} mood="happy" />}
        {lost ? "-" : "+"}
        {money(amount)}
      </span>
    </div>
  );
}

/** What's out so far: the three kinds, a place for each of the three it takes, and what those are worth. */
function Tally({ c }: { c: Claim }) {
  const out = counts(c);
  return (
    <ul class="tally">
      {BAG_KINDS.map((b, k) => (
        <li key={b.id} class={`${c.win && out[k] >= BAG_MATCH ? "won" : out[k] === BAG_MATCH - 1 ? "near" : ""}${c.win && c.win.kind !== k ? " past" : ""}`} aria-label={t("claimOut", { what: tx(b.name), n: out[k], amount: money(worth(c, k)) })}>
          <img src={itemPic(k)} alt="" />
          <span class="slots" aria-hidden="true">
            {Array.from({ length: BAG_MATCH }, (_, i) => (
              <i key={i} class={i < out[k] ? "on" : ""} />
            ))}
          </span>
          <b class="num">{money(worth(c, k))}</b>
        </li>
      ))}
    </ul>
  );
}

/** What it's about, for this screen: the taker's phone, the owner's, everybody else's. */
function line(v: RoomView, c: Claim): string {
  const [team, from] = [seatName(v, c.who), seatName(v, c.from)];
  const mine = v.you.seats.includes(c.who);
  const ours = !mine && v.you.seats.includes(c.from);
  if (!c.win || performance.now() < c.up + c.win.at) return mine ? t("claimAsk", { from }) : ours ? t("claimYours", { team }) : t("claimWatch", { team, from });
  const said = { team, from, three: tx(BAG_KINDS[c.win.kind].three), amount: money(c.win.amount) };
  return t(mine && v.you.seats.length === 1 ? "claimGot" : ours ? "claimLost" : "claimPaid", said);
}

/** On the card of whoever opens them. */
export function ClaimAsk({ v, claim }: { v: RoomView; claim: Claim }) {
  const idle = useIdleWarn(v);
  return (
    <div class="decide claim-ask" data-kind="bags">
      {v.you.seats.length > 1 && (
        <div class="ask-top">
          <p class="acting">
            <FaceRing color={teamOf(v, claim.who)?.color ?? 0} size={34} p={null} />
            <b>{seatName(v, claim.who)}</b>
          </p>
        </div>
      )}
      {idle && !claim.win && <IdleNote v={v} warn={idle} />}
      <p class="ask">{claim.win && performance.now() >= claim.up + claim.win.at ? `${tx(BAG_KINDS[claim.win.kind].three)}${getLang() === "zh" ? "！" : "!"}` : t("claimTitle")}</p>
      <p class="claim-line">{line(v, claim)}</p>
      <Tally c={claim} />
    </div>
  );
}

/** On everybody else's screen: whose cases are being gone through, and what's out. */
export function ClaimStrip({ v, claim, big }: { v: RoomView; claim: Claim; big?: boolean }) {
  const ours = v.you.seats.includes(claim.from);
  return (
    <div class={`claim-strip${big ? " tv" : ""}${ours ? " ours" : ""}`} aria-live="polite">
      <p>
        <FaceRing color={teamOf(v, claim.who)?.color ?? 0} size={big ? 60 : 32} p={null} mood={claim.win ? "happy" : "curious"} />
        <span>{line(v, claim)}</span>
      </p>
      <Tally c={claim} />
    </div>
  );
}

/** Its sounds, and the buzzes of the two it's about. */
function useSounds(v: RoomView, c: Claim) {
  const later = useRef<number[]>([]);
  const at = (ms: number, go: () => void) => later.current.push(window.setTimeout(go, Math.max(0, c.up + ms - performance.now())));
  useEffect(() => () => later.current.forEach(clearTimeout), []);
  const [began] = useState(() => performance.now());
  const about = (seat: number) => v.you.seats.includes(seat);
  useEffect(() => {
    // (a page that came in the middle of it: the belt has been running)
    if (began - c.up > 400) return;
    at(0, () => {
      sfx.claim(Array.from({ length: BAGS }, (_, i) => lands(i) / 1000));
      if (about(c.from) && !about(c.who)) buzz(BUZZ.turn);
    });
  }, [c.key]);
  const heard = useRef({ key: "", n: 0 });
  useEffect(() => {
    if (heard.current.key !== c.key) heard.current = { key: c.key, n: began - c.up > 400 ? c.open.length : 0 };
    for (; heard.current.n < c.open.length; heard.current.n++) {
      const o = c.open[heard.current.n];
      const nth = c.open.slice(0, heard.current.n + 1).filter((x) => x.kind === o.kind).length;
      at(o.at, () => {
        if (stage.claim?.press === o.slot) stage.claim.press = -1;
        sfx.found(o.kind, nth);
      });
    }
  }, [c.key, c.open.length]);
  useEffect(() => {
    if (!c.win) return;
    const { kind, at: when } = c.win;
    at(when, () => sfx.three(kind, CLAIM.burst / 1000));
    if (about(c.who) || about(c.from)) at(when + CLAIM.burst, () => buzz(BUZZ.buy));
  }, [c.key, !!c.win]);
}
