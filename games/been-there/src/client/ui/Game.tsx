import { useEffect, useRef, useState } from "preact/hooks";
import { BOARD, CITY_AT, groupAt, type City, type GameEvent } from "../../engine";
import type { FeedItem, RoomView } from "../../room/protocol";
import { Stamp } from "../art/stamps";
import { BUZZ, buzz } from "../controls";
import { colon, getLang, money, spaceName, t, tx } from "../i18n";
import { sfx } from "../sound";
import { getState, send, serverNow } from "../store";
import { Assets } from "./Assets";
import { PotCall, PotChip } from "./Pot";
import { ClaimAsk, ClaimStrip } from "./Bags";
import { Drop, useDropPictures } from "./Drop";
import { dropShows, useDrop } from "./falling";
import { Board, moodOf, reducedMotion, thisGame } from "./Board";
import { Btn, Countdown, GroupIcon, SeatChip, Sheet, TeamChip, TeamFace, hostOf, moneyOrHidden, seatName, teamOf, useCountdown } from "./common";
import { Decision, isBare } from "./Decision";
import { useSheetDrag } from "./drag";
import { feedText } from "./feedText";
import { PhoneFinale } from "./Finale";
import { JoinIn, cameLate, openTeams } from "./JoinIn";
import { ForfeitHold } from "./Forfeit";
import { Gather } from "./Gather";
import { FullscreenButton, FullscreenGuide } from "./Fullscreen";
import { useHeld, useLeaving, useRerenderAt } from "./held";
import { useSide } from "./floats";
import { useGrip } from "./throwing";
import { Dock, FaceRing, InForce, Rivals, Wallet, wayTo, type Panel } from "./Hud";
import { ChevronIcon } from "./icons";
import { CardFace, MoneyFx, RollMoment, cardThisTurn, useFresh } from "./Moments";
import { Police, doublesKind } from "./Doubles";
import { SetCall } from "./Sets";
import { MidnightCall } from "./Midnight";
import { DealCall } from "./Deal";
import { Turn, useTurn } from "./Turn";
import { NewsBanner } from "./News";
import { RulesNow } from "./RulesOn";
import { ArrivalHello, ArrivalLocal, ArrivalSay, LocalSong, NowPlaying } from "./Local";
import { showing, useClaim } from "./claim";
import { ArrivalFrame } from "./Photo";
import { moveInPlay, planMove, rideEnd, rideMode, rideReady, rideUrgent, useRide, type RidePlan } from "./ridePlan";
import { SettingsSheet } from "./Settings";
import { spot } from "./spot";
import { stage } from "./stage3d";
import { Tip, useTip } from "./Tip";
import { NewDice } from "./Album";
import { Touchdown } from "./Touchdown";
import { Trade, type DealWith } from "./Trade";
import { Deeds } from "./Deeds";
import { QuizPop, TriviaCard } from "./Trivia";
import { IdleNote, useIdleWarn } from "./TurnClock";
import { useWakeLock } from "../wake";
import { SpeedMeter } from "./SpeedMeter";
import { SambaLesson, useDanceClock } from "./Samba";
import { ReactBubbles, ReactButton } from "./Reactions";
import { WorldBanner, WorldCard } from "./World";

/** The parts of the card that comes up with a question, top to bottom: what there is to answer first. */
type Part = "card" | "decision" | "trivia";
const PARTS: Part[] = ["decision", "card", "trivia"];

/** The team this phone is playing for right now. A phone handed round plays for several: the one with
 * something to answer, or whose turn it is, or the last one that was. */
function useMySeat(v: RoomView): number | undefined {
  const g = v.game!;
  const mine = v.you.seats;
  const was = useRef(mine[0]);
  const now =
    mine.length < 2
      ? mine[0]
      : (mine.find((x) => g.mustAct.includes(x)) ?? (mine.includes(g.s.turn) ? g.s.turn : mine.includes(was.current) ? was.current : mine[0]));
  was.current = now;
  return now;
}

/**
 * A player's screen. The table is the whole of it. Over it float the teams (ui/Hud.tsx: this team's
 * money first), the bar at the bottom, and, when there's something to answer, one card at the bottom (on
 * a screen wider than tall, at the right). A throw or the end of a turn is no card at all, only the big
 * round button in the middle of the bar. The team's cities, the trades and the log are sheets.
 */
export function Game({ v }: { v: RoomView }) {
  const g = v.game!;
  const s = g.s;
  const side = useSide();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [rival, setRival] = useState<number | null>(null);
  const [dealWith, setDealWith] = useState<DealWith | null>(null);
  const [menu, setMenu] = useState(false);
  const [place, setPlace] = useState(false);
  const [fsGuide, setFsGuide] = useState(false);
  const [postcard, setPostcard] = useState(false);
  const mySeat = useMySeat(v);
  // Here since the game was on already, with no team: a computer one is there to be taken over.
  const late = !v.settings.hotseat && !v.you.team;
  const [watching, setWatching] = useState(() => !cameLate());
  const picking = late && !watching;
  // The game has just come here and waits for its people: who's in, and on with it (put away, the line over the
  // bar brings it back; another sheet takes its place while it's open).
  const [looking, setLooking] = useState(false);
  const gather = g.gather && !picking && (v.you.host || !!v.you.team);
  // (a game that waits for its people asks nobody anything yet)
  // (while parcels come down, and till everyone has seen who caught what, nobody is asked anything: ui/falling.ts)
  const drop = useDrop(v);
  useDropPictures(v);
  const falling = dropShows(drop) && drop!.stopped === null;
  const myMove =
    !g.gather &&
    !drop &&
    (v.you.seats.some((x) => g.mustAct.includes(x)) ||
      (!!g.auction && v.you.seats.length > 0) ||
      (!!g.quiz && v.you.seats.includes(g.quiz.visitor)));
  // Something for this phone to answer: its move; for someone watching, the bet. (The waiting teams'
  // quiz pops up by itself, QuizPop.)
  const betting = !g.gather && !drop && mySeat === undefined && !!g.bets?.open;
  const needs = myMove || betting;
  const incoming = g.trades.filter((o) => v.you.seats.includes(o.to)).length;
  // The team's own move plays on the board (ridePlan.ts): first-person, or flat. The question and the
  // money that changed hands come back with the stamp (sooner when the ride is skipped).
  const { plan: ride, done: rideDone } = useRide(v);
  const [readyKey, setReadyKey] = useState(0);
  const ready = !ride || readyKey === ride.key;
  const readyAt = ready ? 0 : rideReady(ride);
  useRerenderAt(readyAt);
  const riding = !!ride && !ready && serverNow() < readyAt;
  // Money changes hands with the question: this team's own ride's (sooner when it's skipped), or with
  // another team's, as its token lands here in step with the big screen.
  const playing = moveInPlay(v);
  // (and out of somebody's suitcases, as three alike burst over the carousel)
  const claim = useClaim(v);
  const holdUntil = Math.max(riding ? readyAt : playing && !v.you.seats.includes(playing.seat) ? playing.ready : 0, claim?.pays ?? 0, drop?.end?.pays ?? 0);
  const cashShown = useHeld(
    v.you.seats.reduce((a, x) => a + (s.ps[x]?.cash ?? 0), 0),
    holdUntil,
  );
  usePhoneSounds(v, myMove, cashShown, ride);
  useWakeLock(true);
  // The card comes up with each question, and goes with the answer. Put away to look at the table, it
  // stays away until it's asked for, or the next question.
  const askKey = myMove ? `d${g.decision}` : betting ? "bet" : "";
  const [away, setAway] = useState("");
  const asked = askKey !== "" && away !== askKey;
  // (on a ride it steps aside, and comes back with whatever there is to answer: at once if it's on a
  // clock, while the ride gives way)
  const urgent = rideUrgent(v, ride);
  // A baggage claim (ui/claim.ts): on the phone of whoever opens the cases the card counts what's out, from when the
  // carousel comes up till it has gone down again; whatever is asked next waits for that, here and on the others.
  // (With the game stopped there's nothing to count, and what's stopped it is said where the card and the strip lie: a host
  // waiting for friends couldn't get back to them from under it.)
  const claimOn = !!claim && !g.paused && !g.gather && performance.now() >= claim.up - 2;
  const claimOurs = !!claim && v.you.seats.includes(claim.who);
  const claiming = claimOn && claimOurs && (showing(claim) || !claim!.win);
  const open = claiming || (asked && !(claim && (claimOurs || showing(claim))) && (!riding || urgent));
  // (only the big round button: no card over the table. Shut, it's that already when that's what comes next: so it grows
  // where it stays, and a quick finger finds it there; come up from below as a card does, it slid on from under one)
  const round = !claiming && isBare(v);
  const bare = open && round;
  // (and going, it goes with what was just answered on it: hud.css .playwin[data-open="0"])
  const asIs = { v, bare: round, wait: riding && !urgent, up: open };
  const leaving = useLeaving(asIs, open && !claiming, 220);
  const look = open ? asIs : leaving;
  // (the dice are in the hand, a finger on the button: what's said about them steps out of their way)
  const grip = useGrip();
  // (the sheets leave the board to be seen above them, or beside them: ui/common.tsx Sheet)
  const another = panel !== null || rival !== null || place;
  const gathering = gather && !looking && !another && !menu;
  const sheetUp = another || gathering;
  // (a new player's tips, one at a time, while nothing else is up)
  const quiet = riding || !!ride || !!claim || !!drop || sheetUp || menu || fsGuide || (open && !bare) || g.paused || !!g.auction || !!g.trivia?.open;
  // (a phone held upright is first told that the board is bigger sideways)
  const [turn, hideTurn] = useTurn();
  const [tip, hideTip] = useTip(s, mySeat, quiet || turn);
  const card = useRef<HTMLElement>(null);
  useSheetDrag(card, () => setAway(askKey), open && !bare && !side);
  // Rio: the dancing team's phone shows the lesson full screen while it dances.
  // (half-typed words wait, the keyboard down)
  useEffect(() => {
    if (drop) (document.activeElement as HTMLElement | null)?.blur?.();
  }, [drop?.id]);
  const dance = useDanceClock(v);
  const dancingHere = !!dance && !dance.over && !g.gather && v.you.seats.includes(dance.seat);
  const show = (x: Panel | null) => {
    setPanel(x);
    setRival(null);
  };
  const toggle = (x: Panel) => show(panel === x ? null : x);
  /** The trades, opened on this city: whoever has it is asked for it. */
  const askFor = (at: number) => {
    setDealWith({ seat: s.deeds[at]!.owner, want: at, key: (dealWith?.key ?? 0) + 1 });
    show("trade");
  };
  // What this phone has to answer is always first on the card. Each part is keyed, so it keeps its state (a half-made bid, a chosen option). (The quiz here
  // is only the card for a phone it isn't for, to read: the one to answer pops up, QuizPop.)
  const parts: Record<Part, preact.JSX.Element | null> = {
    card: <TurnCard key="card" v={look.v} wait={look.wait} />,
    decision: claiming ? <ClaimAsk key="claim" v={v} claim={claim!} /> : <Decision key="decision" v={look.v} live={bare && !quiet} up={look.up} />,
    trivia: <TriviaCard key="trivia" v={look.v} />,
  };
  // A new question goes back to the top of the card (the player may have scrolled down in the last one).
  const playBody = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (askKey && playBody.current) playBody.current.scrollTop = 0;
  }, [askKey]);
  // The end: the table stays where it is (the same one, not built again), its camera on the winner.
  if (v.phase === "over")
    return (
      <div class={`game finale over ${side ? "side-by" : "stacked"}`}>
        <main class="stage" key="stage">
          <Board v={v} finale={s.winner ?? 0} />
        </main>
        <PhoneFinale v={v} />
        <MidnightCall v={v} />
        {side && <FullscreenButton onGuide={() => setFsGuide(true)} />}
        {fsGuide && <FullscreenGuide onClose={() => setFsGuide(false)} />}
        <SpeedMeter />
      </div>
    );
  return (
    <div
      class={`game ${side ? "side-by" : "stacked"}${myMove ? " my-move" : ""}${open && !bare ? " play-open" : ""}${look.bare && look.up ? " bare-up" : ""}${grip ? " in-hand" : ""}${ride ? " riding" : ""}${riding ? " away" : ""}${sheetUp ? " sheet-up" : ""}${tip ? " tip-up" : ""}${claimOn ? " claim-on" : ""}${falling ? " drop-on" : ""}`}
    >
      <main class="stage" key="stage">
        <Board
          v={v}
          ride={ride}
          rideMode={rideMode(ride)}
          urgent={urgent}
          onRideReady={setReadyKey}
          onRideDone={rideDone}
          covered={sheetUp ? "sheet" : open && !bare ? "play" : claimOn && !claimOurs ? "claim" : null}
          onSheet={setPlace}
          onWant={mySeat !== undefined ? askFor : undefined}
          over={
            <>
              <JailFx v={v} ride={ride} />
              <ReactBubbles v={v} />
              <ReactButton v={v} hidden={!!ride} />
            </>
          }
        />
      </main>
      <header class="top" data-hud="top">
        {mySeat !== undefined ? (
          <Wallet key={mySeat} v={v} seat={mySeat} until={holdUntil} onOpen={() => toggle("mine")} />
        ) : late && openTeams(v).length ? (
          <button type="button" class="watching join" onClick={() => setWatching(false)}>
            {t("joinIn")}
          </button>
        ) : (
          <b class="watching">{t("spectators")}</b>
        )}
        {tip === "goal" && s.cfg.end.kind === "target" && (
          <Tip at="wallet" onClick={hideTip}>
            {t("tip_goal", { amount: money(s.cfg.end.amount) })}
          </Tip>
        )}
        <Rivals v={v} skip={mySeat} until={holdUntil} onPick={(seat) => (setPanel(null), setRival(seat))} />
        {side && <FullscreenButton onGuide={() => setFsGuide(true)} />}
        <div class="under-top">
          <PotChip v={v} />
          <InForce v={v} onPick={() => show("now")} />
          <NowPlaying v={v} />
          {turn && <Turn onClose={hideTurn} />}
        </div>
      </header>
      <div class="status">
        {/* (one thing said at a time; several teams on this phone still hear whose throw it is) */}
        {(tip !== "throw" || v.you.seats.length > 1) && <Banner v={v} onOpen={gather ? () => setLooking(false) : asked ? undefined : () => setAway("")} />}
        {tip === "throw" && (
          <Tip at="hero" onClick={hideTip}>
            {t("tip_throw")}
          </Tip>
        )}
        <Feed v={v} n={side ? 3 : 1} said />
      </div>
      {/* Always built, up or not: a half-made choice survives a look at the board. */}
      <section
        class={`playwin p-play${look.bare ? " bare" : ""}${claiming ? " claiming" : ""}`}
        ref={card}
        aria-label={t("tab_play")}
        data-open={open ? "1" : "0"}
        aria-hidden={open ? undefined : "true"}
      >
        <header class="playwin-head">
          <span class="playwin-grip" aria-hidden="true" />
          <button type="button" class="playwin-x" aria-label={t("playHide")} onClick={() => setAway(askKey)}>
            <ChevronIcon size={22} />
          </button>
        </header>
        <div class="playwin-body" ref={playBody}>
          {PARTS.map((k) => parts[k])}
          {mySeat === undefined && <Bets v={v} />}
        </div>
      </section>
      {claimOn && !claimOurs && (!claim!.win || showing(claim)) && <ClaimStrip v={v} claim={claim!} />}
      <Dock
        v={v}
        panel={panel}
        onPanel={toggle}
        onMenu={() => setMenu(true)}
        incoming={incoming}
        needs={needs && !(claimOn && !claimOurs)}
        playOpen={open}
        onPlay={() => setAway(asked ? askKey : "")}
        tip={tip === "build" || tip === "deal" ? tip : null}
        onTip={hideTip}
      />
      {panel === "mine" && (
        <Sheet title={t("mine")} onClose={() => setPanel(null)} half>
          <div class="p-mine">{mySeat !== undefined ? <Assets v={v} seat={mySeat} onWant={askFor} /> : <Bets v={v} />}</div>
        </Sheet>
      )}
      {/* (kept built while closed, like the card: a half-made offer survives) */}
      <Sheet title={t("tab_trade")} onClose={() => setPanel(null)} hidden={panel !== "trade"} half tall>
        <div class="p-trade">
          <Trade key={mySeat} v={v} seat={mySeat} shown={panel === "trade"} dealWith={dealWith} onSent={() => setPanel(null)} />
        </div>
      </Sheet>
      {panel === "log" && (
        <Sheet title={t("tab_log")} onClose={() => setPanel(null)} half>
          <div class="p-log">
            <Feed v={v} />
          </div>
        </Sheet>
      )}
      {panel === "now" && (
        <Sheet title={t("nowTitle")} onClose={() => setPanel(null)} half>
          <div class="p-now">
            <RulesNow v={v} />
            <WorldBanner v={v} />
            <NewsBanner v={v} />
          </div>
        </Sheet>
      )}
      {rival !== null && s.ps[rival] && (
        <RivalSheet
          v={v}
          seat={rival}
          onClose={() => setRival(null)}
          onTrade={
            mySeat !== undefined && !s.ps[mySeat].out && !s.ps[rival].out
              ? () => {
                  setDealWith({ seat: rival, key: (dealWith?.key ?? 0) + 1 });
                  show("trade");
                }
              : undefined
          }
        />
      )}
      {menu && <SettingsSheet v={v} onClose={() => setMenu(false)} />}
      {picking && <JoinIn v={v} onClose={() => setWatching(true)} />}
      {gathering && <Gather v={v} onClose={() => setLooking(true)} />}
      {fsGuide && <FullscreenGuide onClose={() => setFsGuide(false)} />}
      {!ride && <RollMoment v={v} />}
      <SetCall v={v} />
      <PotCall v={v} />
      <MidnightCall v={v} />
      <DealCall v={v} />
      {dancingHere && <SambaLesson v={v} size="full" />}
      {/* (with the money: this team's ride's stamp, another team's token landing here; the later of
          the two if another team throws while this team's ride is still on) */}
      <MoneyFx v={v} phone after={Math.max(holdUntil, playing && !v.you.seats.includes(playing.seat) ? playing.ready : 0)} />
      <SpeedMeter />
      <TurnCall myMove={myMove} />
      <Touchdown v={v} after={rideEnd(ride)} busy={dancingHere} onUp={setPostcard} />
      <NewDice hold={riding || !!ride || postcard || !!claim || !!drop || sheetUp || menu || g.paused || !!g.auction || !!g.trivia?.open || !!g.quiz || dancingHere} />
      <LocalSong v={v} />
      <QuizPop v={v} />
      {/* (over the card too: on its own turn a team would miss it) */}
      <WorldCard v={v} />
      {drop && <Drop key={drop.id} v={v} d={drop} />}
      <ForfeitHold v={v} />
    </div>
  );
}

/** Your turn: the edge of the screen glows for a moment (on a phone that can't buzz, this is the call). */
function TurnCall({ myMove }: { myMove: boolean }) {
  const [k, setK] = useState(0);
  const was = useRef(myMove);
  useEffect(() => {
    if (myMove && !was.current) setK((n) => n + 1);
    was.current = myMove;
  }, [myMove]);
  useEffect(() => {
    if (!k) return;
    const id = window.setTimeout(() => setK(0), 2000);
    return () => clearTimeout(id);
  }, [k]);
  return k ? <div class="turn-call" key={k} aria-hidden="true" /> : null;
}

/** Whether the team was sent to Immigration (feed id `jailId`) by its third doubles in a row, just thrown. */
function speedingBefore(v: RoomView, jailId: number): boolean {
  const i = v.feed.findIndex((f) => f.id === jailId);
  for (let k = i - 1; k >= 0 && k >= i - 3; k--) {
    const f = v.feed[k];
    if (f.t === "game" && f.e.t === "roll") return doublesKind(f.e) === "speeding";
  }
  return false;
}

/** Sent to Immigration without a ride (three doubles; a ride shows it itself): bars over the board.
 * After the third doubles, once their call and the police lights have come up (ui/Doubles.tsx). */
function JailFx({ v, ride }: { v: RoomView; ride: RidePlan | null }) {
  const sent = (f: FeedItem) => (f.t === "game" && f.e.t === "jail" && v.you.seats.includes(f.e.p) ? f.e : null);
  const newest = latestOf(v, sent);
  const speeding = !!newest && speedingBefore(v, newest.id);
  const hit = useFresh(v, sent, speeding ? 3300 : 2000);
  if (!hit || ride) return null;
  return (
    <>
      {speeding && <Police key={`p${hit.id}`} />}
      <div class={`jail-fx${speeding ? " late" : ""}`} key={hit.id} aria-hidden="true">
      <svg viewBox="0 0 120 120" class="bars">
        {[14, 38, 62, 86, 110].map((x) => (
          <rect key={x} x={x - 4} y="0" width="8" height="120" rx="4" />
        ))}
        <rect x="0" y="16" width="120" height="8" rx="4" />
      </svg>
      <b>{t("sentToImmigration")}</b>
      </div>
    </>
  );
}

/** The newest feed item `pick` accepts, as useFresh finds it (to know how long it should stay). */
function latestOf<T>(v: RoomView, pick: (f: FeedItem) => T | null): { id: number; x: T } | null {
  for (let i = v.feed.length - 1; i >= 0; i--) {
    const x = pick(v.feed[i]);
    if (x) return { id: v.feed[i].id, x };
  }
  return null;
}

/** The card your team drew this turn, until the turn passes (spectators see the team on turn's). On
 * the team's own move it comes off its deck as the window comes back up (`wait`: the window is away
 * for the ride, and a card drawn there would turn over with nobody watching). */
function TurnCard({ v, wait }: { v: RoomView; wait?: boolean }) {
  const card = cardThisTurn(v);
  if (wait || !card || (v.you.seats.length > 0 && !v.you.seats.includes(card.x.p))) return null;
  return <CardFace v={v} card={card} />;
}

export function Clock({ v }: { v: RoomView }) {
  const g = v.game!;
  const left = useCountdown(g.endsAt);
  if (g.timeUp) return <span class="clock warn">{t("lastRound")}</span>;
  if (g.endsAt !== null && left !== null) {
    const m = Math.floor(left / 60);
    const sec = String(left % 60).padStart(2, "0");
    return <span class="clock num">{t("timeLeft", { time: `${m}:${sec}` })}</span>;
  }
  const end = g.s.cfg.end;
  return end.kind === "target" ? <span class="clock num">{t("target", { amount: money(end.amount) })}</span> : null;
}

/** The line over the bar: whose turn it is and that they're throwing, a pause, the computer covering for
 * us, connection trouble. A question put away to look at the table is brought back from here too. */
function Banner({ v, onOpen }: { v: RoomView; onOpen?: () => void }) {
  const g = v.game!;
  const st = getState();
  const idle = useIdleWarn(v);
  const myTeam = v.teams.find((x) => x.id === v.you.team);
  if (st.status === "reconnecting" || st.status === "connecting") return <p class="banner warn">{t("reconnecting")}</p>;
  if (g.gather && onOpen)
    return (
      <button type="button" class="banner" onClick={onOpen}>
        {t("gatherTitle")}
      </button>
    );
  if (g.paused) return <p class="banner">{t("paused")}</p>;
  if (myTeam && (myTeam.autoplay || myTeam.covered) && !v.settings.hotseat)
    return (
      <button type="button" class="banner warn" onClick={() => send({ t: "autoplay", on: false })}>
        {t("autoplayOn")}
      </button>
    );
  // The turn clock's last 15 seconds, for everyone.
  if (idle) return <IdleNote v={v} warn={idle} banner />;
  const mine = v.you.seats.includes(g.s.turn);
  // Another team's dice are rolling and its token is on the way.
  const move = mine ? null : planMove(v, [g.s.turn]);
  if (move && serverNow() < move.start + 3200) return <p class="banner">{t("rolling", { team: seatName(v, g.s.turn) })}</p>;
  if (!mine) return <p class="banner">{t("turnOf", { team: seatName(v, g.s.turn) })}</p>;
  // (several teams on this phone: whose turn it is, with its face, so the phone gets to the right hands)
  const shared = v.you.seats.length > 1;
  const says = shared ? (
    <>
      <TeamFace color={teamOf(v, g.s.turn)?.color ?? 0} size={26} />
      <span>{t("turnOf", { team: seatName(v, g.s.turn) })}</span>
    </>
  ) : (
    t("yourTurn")
  );
  const look = `banner me${shared ? " who" : ""}`;
  return onOpen ? (
    <button type="button" class={look} onClick={onOpen}>
      {says}
    </button>
  ) : (
    <p class={look}>{says}</p>
  );
}

/** Another team, tapped at the top of the screen: its money, how close it is, its cities; and a trade. */
function RivalSheet({ v, seat, onClose, onTrade }: { v: RoomView; seat: number; onClose: () => void; onTrade?: () => void }) {
  const g = v.game!;
  const p = g.s.ps[seat];
  const team = teamOf(v, seat);
  const end = g.s.cfg.end;
  const cities = g.s.deeds.flatMap((d, at) => (d && d.owner === seat ? [{ at, d }] : []));
  const order = (at: number) => (groupAt(at) ?? 9) * 100 + at;
  cities.sort((a, b) => order(a.at) - order(b.at));
  return (
    <Sheet title={seatName(v, seat)} onClose={onClose} half>
      <div class="rival-sheet">
        <div class="rival-head">
          <FaceRing color={team?.color ?? 0} size={84} p={p.out ? null : wayTo(v, g.worth[seat])} mood={moodOf(v, seat)} />
          <dl class="rival-nums">
            <div>
              <dt>{t("cash")}</dt>
              <dd class="num">{moneyOrHidden(p.cash)}</dd>
            </div>
            <div>
              <dt>{t("worth")}</dt>
              <dd class="num">{moneyOrHidden(g.worth[seat])}</dd>
            </div>
            {end.kind === "target" && g.worth[seat] >= 0 && !p.out && (
              <div>
                <dt>{t("goalStill")}</dt>
                <dd class="num">{money(Math.max(0, end.amount - g.worth[seat]))}</dd>
              </div>
            )}
          </dl>
        </div>
        {v.settings.hideCash && !g.s.over && <p class="hint cash-note">{t("cashHiddenNote")}</p>}
        {cities.length ? (
          <Deeds v={v} seat={seat} />
        ) : (
          <p class="muted">{t("rivalNone")}</p>
        )}
        {onTrade && (
          <Btn kind="primary" wide onClick={onTrade}>
            {t("tradeWithTeam", { team: seatName(v, seat) })}
          </Btn>
        )}
      </div>
    </Sheet>
  );
}

/** The log, newest first. `said`: only what has happened, for the lines over the bar (whose turn it is
 * is said right beside them). */
export function Feed({ v, n, said }: { v: RoomView; n?: number; said?: boolean }) {
  // A move's lines wait for its token to land: where it lands is the stamp's to tell.
  const playing = moveInPlay(v);
  useRerenderAt(playing?.land ?? 0);
  const held = playing && serverNow() < playing.land ? playing.key : Infinity;
  // Newest first, and only as many lines as are shown.
  const lines: { id: number; text: string; party: boolean }[] = [];
  const ours = thisGame(v);
  for (let i = v.feed.length - 1; i >= 0 && lines.length < (n ?? 60); i--) {
    const f = v.feed[i];
    if (f.id >= held) continue;
    if (!ours(f)) break;
    if (said && f.t === "game" && f.e.t === "turn") continue;
    const text = feedText(v, f);
    if (text) lines.push({ id: f.id, text, party: f.t === "party" });
  }
  return (
    <ol class="feed" aria-live={n ? "polite" : undefined}>
      {lines.map((x) => (
        <li key={x.id} class={x.party ? "party" : ""}>
          {x.text}
        </li>
      ))}
    </ol>
  );
}

/** The city the team on turn has just come to (from `after`, server time: its token there), and the feed's
 * number of that landing; null between landings and anywhere that's no city. */
export function arrivedAt(v: RoomView, after = 0) {
  const s = v.game!.s;
  const pos = s.ps[s.turn]?.pos ?? -1;
  const city = CITY_AT[pos];
  if (!city || after > serverNow()) return null;
  for (let i = v.feed.length - 1; i >= 0; i--) {
    const f = v.feed[i];
    if (f.t === "game" && f.e.t === "land" && f.e.p === s.turn) return f.e.at === pos ? { city, land: f.id } : null;
  }
  return null;
}

/** How long the city's rule, and then the real thing behind it, stay up on the big screen (ms). */
const READ_MS = 9000;

/** What the city's rule does, and in its place, after as long as it takes to read out, the real thing behind
 * it; then the rule again. Both are laid out in the one place, so the card never changes size. */
function RuleAndFact({ city, factToo }: { city: City; factToo: boolean }) {
  const [fact, setFact] = useState(false);
  useEffect(() => {
    setFact(false);
    if (!factToo) return;
    const id = setInterval(() => setFact((x) => !x), READ_MS);
    return () => clearInterval(id);
  }, [city.id, factToo]);
  return (
    <div class="arrival-turns">
      <p class="arrival-rule" aria-hidden={fact}>
        <b>{tx(city.rule.title)}</b>
        {tx(city.rule.text)}
      </p>
      {factToo && (
        <p class="arrival-fact" aria-hidden={!fact}>
          <b>{t("realBasis")}</b>
          {tx(city.basis)}
        </p>
      )}
    </div>
  );
}

/** The big screen's card of that city: its picture right across with its name and hello over it, then what
 * its rule does and the real thing behind it, in turn, big enough for the sofa; how to say hello, the time
 * and the weather there as far as there's room (ui/Fit.tsx leaves them out rather than shrink). Who
 * has come, and what the table waits for, are over it (ui/Departures.tsx). */
export function Arrival({ v, after = 0 }: { v: RoomView; after?: number }) {
  const g = v.game!;
  const seat = g.s.turn;
  const here = arrivedAt(v, after);
  if (!here) return null;
  const { city, land: landId } = here;
  const stamped = v.feed.some((f) => f.id >= landId && f.t === "game" && f.e.t === "stamp" && f.e.p === seat);
  const lang = getLang();
  return (
    <article class="arrival" key={landId}>
      <div class="arrival-top">
        <ArrivalFrame id={city.id} />
        <div class="arrival-over">
          <h3>
            {tx(city.name)} <small>{lang === "zh" ? city.name.en : city.name.zh}</small>
          </h3>
          <ArrivalHello city={city.id} />
        </div>
      </div>
      <div class="arrival-text">
        <ArrivalSay city={city.id} />
        {/* (the real thing behind the rule, not while the quiz is asking about this very city) */}
        <RuleAndFact city={city} factToo={!(g.trivia?.open && g.trivia.city === city.id)} />
        <ArrivalLocal v={v} city={city.id} land={landId} seat={seat} />
      </div>
      {/* (the song playing has a place of its own: TvNowPlaying) */}
      {stamped && (
        <div class="arrival-stamp">
          <Stamp id={city.id} size={120} turn={-10} lang={lang} fresh />
        </div>
      )}
    </article>
  );
}

export function Bets({ v }: { v: RoomView }) {
  const g = v.game!;
  const b = g.bets;
  const me = v.members.find((m) => m.id === v.you.id);
  if (!b) return null;
  return (
    <div class="bets">
      <h3>{t("bets")}</h3>
      <p>{t("betQuestion", { team: seatName(v, b.seat) })}</p>
      {b.mine !== null ? (
        <p class="muted">{t("betPlaced", { choice: t(b.mine ? "betYes" : "betNo") })}</p>
      ) : b.open ? (
        <div class="choices">
          <Btn onClick={() => send({ t: "bet", yes: true })}>{t("betYes")}</Btn>
          <Btn onClick={() => send({ t: "bet", yes: false })}>{t("betNo")}</Btn>
        </div>
      ) : (
        <p class="muted">{t("betClosed")}</p>
      )}
      <p class="muted">
        {t("betOdds", { yes: b.yes, no: b.no })} · {me ? t("score", { n: me.score }) : ""}
      </p>
    </div>
  );
}

/** Id of the newest feed item (0 if none). */
export const lastId = (v: RoomView) => (v.feed.length ? v.feed[v.feed.length - 1].id : 0);

/**
 * Sounds and buzzes on a phone: my turn, the dice, money in and out (when it shows: a ride's money when
 * the token lands), and the big moments for my team: a city bought, a card drawn, sent to
 * Immigration, an auction, a trade offer, going broke. A phone that can't vibrate (an iPhone) gets
 * the sounds and what's on screen.
 */
/** Seoul, and a computer couldn't keep quiet (Room.slips). */
const sneezed = (v: RoomView, e: GameEvent) => e.t === "rule" && e.city === "seoul" && typeof e.sound === "number" && e.sound >= 0 && !!teamOf(v, e.sound)?.bot;

function usePhoneSounds(v: RoomView, myMove: boolean, cash: number, ride: RidePlan | null) {
  const g = v.game!;
  const ask = g.trivia?.open && g.trivia.answerFor !== null ? g.trivia.id : 0;
  const offers = g.trades.filter((o) => v.you.seats.includes(o.to)).length;
  const prev = useRef({ myMove, feed: lastId(v), cash, ask, offers, auction: !!g.auction });
  useEffect(() => {
    const p = prev.current;
    const mine = (seat: number | null) => seat !== null && v.you.seats.includes(seat);
    if (myMove && !p.myMove) {
      sfx.turn();
      buzz(g.auction && !p.auction ? BUZZ.auction : BUZZ.turn);
    } else if (ask && ask !== p.ask) {
      sfx.ask();
      buzz(BUZZ.tap);
    }
    const ev = v.feed.filter((f) => f.id > p.feed).flatMap((f) => (f.t === "game" ? [f.e] : []));
    // (our own throw clacks and lands in the ride; another team's rattles here)
    const myRoll = ev.some((e) => e.t === "roll" && mine(e.p));
    if (ev.some((e) => e.t === "roll") && !(myRoll && ride)) sfx.dice();
    // (our own doubles without a ride: their call as the dice settle, a ride plays its own)
    const myDbl = ev.flatMap((e) => (e.t === "roll" && mine(e.p) ? [doublesKind(e)] : [])).find((k) => k);
    if (myDbl && !ride && !reducedMotion())
      window.setTimeout(() => {
        if (myDbl === "speeding") sfx.siren();
        else sfx.doubles();
        buzz(BUZZ.doubles);
      }, 1000);
    if (ev.some((e) => e.t === "news" && e.on)) sfx.news();
    if (ev.some((e) => sneezed(v, e))) sfx.sneeze();
    // (with motion on, the touchdown plays the stamp in time with its own)
    if (reducedMotion() && ev.some((e) => e.t === "stamp" && mine(e.p))) sfx.stamp();
    const bought = ev.some((e) => (e.t === "buy" && mine(e.p)) || (e.t === "auction" && mine(e.winner)));
    if (bought) {
      sfx.stamp();
      // (on the 3D board its landmark springs up, half a second on: world3d/isles.ts GROW)
      if (stage.room) sfx.grow(0.5);
      buzz(BUZZ.buy);
    }
    // (our own buildings coming up out of the ground, going back into it, a chip turned face down)
    const managed = ev.flatMap((e) => (e.t === "manage" && mine(e.p) ? [e] : []));
    const built = managed.filter((e) => e.k === "build");
    if (built.length) {
      sfx.build(built.some((e) => (g.s.deeds[e.at]?.houses ?? 0) >= 5));
      buzz(BUZZ.buy);
    } else if (managed.some((e) => e.k === "sell")) sfx.sink();
    else if (managed.some((e) => e.k === "mortgage")) sfx.flip();
    // (on a ride these come as the token gets there)
    if (!ride && ev.some((e) => e.t === "card" && mine(e.p))) {
      sfx.card();
      buzz(BUZZ.card);
    }
    if (!ride && ev.some((e) => e.t === "jail" && mine(e.p))) {
      // (after the third doubles, the gate comes down once their call has: JailFx)
      const gate = () => {
        sfx.jail();
        buzz(BUZZ.jail);
      };
      if (myDbl === "speeding" && !reducedMotion()) window.setTimeout(gate, 1600);
      else gate();
    }
    if (ev.some((e) => e.t === "bankrupt" && mine(e.p))) buzz(BUZZ.alarm);
    if (offers > p.offers) {
      sfx.ask();
      buzz(BUZZ.offer);
    }
    // (money in and out: the wallet's till and pay sound, as the notes get there, ui/Moments.tsx Cash)
    prev.current = { myMove, feed: lastId(v) || p.feed, cash, ask, offers, auction: !!g.auction };
  });
}

export { Countdown };
