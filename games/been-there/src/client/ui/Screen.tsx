// The big screen (TV or laptop): the board, everyone's standing, and how to join. No controls but the two
// ways off it (TvWays.tsx).
// Every team's move plays here too, in step with the thrower's phone (ridePlan.ts): the dice, a
// small push in after the token, the departures board flipping up the cities it passes, the stamp.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { RoomView } from "../../room/protocol";
import { getLang, money, spaceName, t } from "../i18n";
import { TeamDice } from "./Album";
import { audioReady, isMuted, sfx } from "../sound";
import { send, serverNow, useApp } from "../store";
import { useWakeLock } from "../wake";
import { ClaimStrip } from "./Bags";
import { Drop, useDropPictures } from "./Drop";
import { dropShows, useDrop } from "./falling";
import { PotCall } from "./Pot";
import { Board, flightToFly, moodOf, reducedMotion } from "./Board";
import { useClaim } from "./claim";
import { Countdown, GameTitle, TEAM_COLORS, moneyOrHidden, seatName, teamLabel, teamOf } from "./common";
import { PlacePic } from "./AskParts";
import { Departures } from "./Departures";
import { quizItemText } from "./feedText";
import { FitColumn } from "./Fit";
import { ForfeitHold } from "./Forfeit";
import { TvFinale } from "./Finale";
import { Arrival, Clock, Feed, arrivedAt, lastId } from "./Game";
import { useHeld, useRerenderAt } from "./held";
import { FaceRing, wayTo } from "./Hud";
import { CrownIcon, RobotIcon } from "./icons";
import { file, joinUrl, playHere, tableFrom } from "../base";
import { Qr } from "./Lobby";
import { CardFace, MoneyFx, TvDice, useFreshCard, useTableCard } from "./Moments";
import { doublesKind } from "./Doubles";
import { SetCall } from "./Sets";
import { MidnightCall, MidnightNext, useMidnight } from "./Midnight";
import { DealCall } from "./Deal";
import { NewsBanner } from "./News";
import { TvOn } from "./RulesOn";
import { LocalSong, TvNowPlaying } from "./Local";
import { rowsOf } from "./Ride";
import { moveInPlay, rideEnd, rideLand, rideReady, useTableMove, type RidePlan } from "./ridePlan";
import { warmTable } from "./warm3d";
import { SambaLesson, useDanceClock } from "./Samba";
import { Touchdown } from "./Touchdown";
import { TriviaCard } from "./Trivia";
import { IdleNote, useIdleWarn } from "./TurnClock";
import { reactionWord, useSays } from "./Reactions";
import { WorldBanner, WorldCard } from "./World";
import { TvWays } from "./TvWays";

/** What's on it is read from a sofa: every size on the page goes by the screen's own (tv.css .on-tv). */
function useTvPage() {
  useLayoutEffect(() => {
    document.documentElement.classList.add("on-tv");
    return () => document.documentElement.classList.remove("on-tv");
  }, []);
}

export function Screen({ v }: { v: RoomView }) {
  // (a TV left on the board shouldn't go dark between turns)
  useWakeLock(true);
  useTvPage();
  useEars();
  return (
    <>
      {v.phase === "lobby" ? <TvLobby v={v} /> : <TvGame v={v} />}
      <TvWays lang={getLang()} people={v.members.some((m) => m.online && m.role !== "screen")} started={v.phase !== "lobby"} onPlay={() => playHere(v.code, tableFrom(v))} />
    </>
  );
}

/** The code to type in, as large as its column takes: four W's are half again as wide as four of most. */
function JoinCode({ code, table }: { code: string; table: boolean }) {
  const el = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    let there = true;
    const fit = () => {
      const p = el.current;
      if (!there || !p) return;
      p.style.fontSize = "";
      const over = p.scrollWidth / p.clientWidth;
      if (over > 1) p.style.fontSize = `${parseFloat(getComputedStyle(p).fontSize) / over}px`;
    };
    fit();
    // (its own letters may come after it)
    void document.fonts?.ready.then(fit);
    addEventListener("resize", fit);
    return () => {
      there = false;
      removeEventListener("resize", fit);
    };
  }, [code]);
  return (
    <p class={table ? "code tablecode" : "code num"} ref={el}>
      {code}
    </p>
  );
}

/** Before the game: the table, the code to scan, and everyone who's here as they come in. */
function TvLobby({ v }: { v: RoomView }) {
  const table = tableFrom(v);
  const people = v.teams.filter((x) => !x.bot && x.members.length > 0);
  const host = v.members.find((m) => m.id === v.hostId);
  // (the 3D table is fetched meanwhile, as on a phone)
  useEffect(() => warmTable(), []);
  return (
    <main class="screen lobby-tv">
      <div class="lobby-pic" aria-hidden="true" style={{ "--tall": `url(${file("3d/table-tall.webp")})`, "--wide": `url(${file("3d/table-wide.webp")})` }} />
      <section class="tv-join">
        <GameTitle />
        <div class="join-tv">
          <Qr text={joinUrl(v.code, table, "qr")} size={260} />
          <div>
            <p class="tv-scan">{t("scanIn")}</p>
            <JoinCode code={table ?? v.code} table={!!table} />
            <p class="muted">{t(table ? "scanToJoinTable" : "scanToJoin", { host: location.host })}</p>
          </div>
        </div>
        <p class="tv-wait">
          <i />
          {/* (a game takes two teams, a computer's counts: Lobby.tsx) */}
          {people.length === 0 ? t("tvNobody") : v.teams.length < 2 ? t("needTwo") : t("tvHostStarts", { name: host?.name || t("hostName") })}
        </p>
        <MidnightNext big />
      </section>
      {v.teams.length > 0 && (
        <ul class="teams tv" aria-label={t("teams")}>
          {v.teams.map((team) => {
            const who = team.members.map((id) => v.members.find((m) => m.id === id)?.name).filter((n) => n && n !== team.name);
            return (
              <li key={team.id} class={team.bot ? "bot" : ""}>
                <FaceRing color={team.color} size={120} p={null} mood="happy" />
                {team.bot && (
                  <i class="rival-bot" title={t("computerTeam")}>
                    <RobotIcon size={26} />
                  </i>
                )}
                <TeamDice team={team} size={74} />
                <b>{teamLabel(team)}</b>
                {who.length > 0 && <small>{who.join("、")}</small>}
              </li>
            );
          })}
        </ul>
      )}
      <MidnightCall v={v} big mid />
      <SoundHint />
    </main>
  );
}

/** The teams along the top: who's playing, what each is worth and how near to winning (the ring round
 * its face), its cash. What a move did to them shows as its token gets there; what a team says from its phone (a
 * reaction) comes from under its plate. */
function TvTeams({ v }: { v: RoomView }) {
  const g = v.game!;
  const s = g.s;
  const hold = Math.max(moveInPlay(v)?.ready ?? 0, useClaim(v)?.pays ?? 0, useDrop(v)?.end?.pays ?? 0);
  const ps = useHeld(s.ps, hold);
  const worth = useHeld(g.worth, hold);
  const best = Math.max(...worth.map((w, seat) => (ps[seat].out ? -1 : (w ?? -1))));
  const leads = worth.filter((w, seat) => !ps[seat].out && w === best).length === 1;
  const says = useSays(v);
  return (
    <ul class="tv-teams" data-n={ps.length}>
      {ps.map((p, seat) => {
        const team = teamOf(v, seat);
        const away = !!team && !team.bot && !team.members.some((id) => v.members.find((m) => m.id === id)?.online);
        const note = p.out ? t("out") : p.jail ? t("inJail") : team?.covered ? t("covered") : away ? t("away") : null;
        return (
          <li key={seat} data-team={seat} class={`${seat === s.turn && !p.out ? "turn" : ""}${p.out ? " out" : ""}${p.jail ? " jailed" : ""}`} style={{ "--team": TEAM_COLORS[team?.color ?? 0] }}>
            <FaceRing color={team?.color ?? 0} size={92} p={wayTo(v, worth[seat])} mood={says.get(seat)?.r ?? moodOf(v, seat)} />
            {leads && worth[seat] === best && !p.out && best >= 0 && (
              <i class="tv-crown" title={t("leading")}>
                <CrownIcon size={26} />
              </i>
            )}
            <span class="tv-name">
              <b>{seatName(v, seat)}</b>
              {note && <small class="tag">{note}</small>}
            </span>
            <span class="tv-worth num">{moneyOrHidden(worth[seat])}</span>
            <small class="tv-cash num">
              {t("cash")} {moneyOrHidden(p.cash)}
            </small>
            {says.has(seat) && (
              <b class="tv-say" key={says.get(seat)!.id} aria-hidden="true">
                {reactionWord(says.get(seat)!.r)}
              </b>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** When a move's card turns over (server time): on the space where the token waits for it to send it
 * on, or where it lands. 0 if the move drew none. */
function cardShowAt(m: RidePlan | null): number {
  if (!m) return 0;
  if (m.cardId) return m.start + (rowsOf(m).find((r) => r.kind === "card")?.at ?? m.t.land);
  return m.card ? m.start + m.t.land : 0;
}

function TvGame({ v }: { v: RoomView }) {
  const g = v.game!;
  const table = tableFrom(v);
  const { plan: move, done } = useTableMove(v);
  // (the latest move, played or playing: its dice, card and sounds aren't shown twice)
  const lastMove = useRef<RidePlan | null>(null);
  if (move) lastMove.current = move;
  useScreenSounds(v, move);
  const card = useFreshCard(v, cardShowAt(lastMove.current));
  // The arrival card comes up when the token lands.
  const landAt = move ? rideLand(move) : 0;
  useRerenderAt(landAt);
  // (a city's card or a question is up in the column: the board over it says only who's awaited)
  const brief = !!g.trivia || !!arrivedAt(v, landAt);
  const dance = useDanceClock(v);
  // (not while a city has its New Year: everyone's watching that, and it has the middle: ui/Midnight.tsx)
  const eve = useMidnight();
  const warn = useIdleWarn(v);
  const idle = eve ? null : warn;
  // (somebody's suitcases going round in the middle of the board: what's out of them so far, in the column)
  const drop = useDrop(v);
  useDropPictures(v);
  const claim = useClaim(v);
  const bags = claim && performance.now() >= claim.up - 2 ? claim : null;
  // With the 3D board in its room a drawn card comes off the real deck on the table and is held up for
  // the room to read (world3d/cards.ts), not laid over the middle of the board: unless the middle is
  // showing something else (TvCenter, below: an auction, a quiz, the silence, the turn clock).
  const midBusy = !!g.auction || !!g.quiz || (!!g.silenceUntil && g.silenceUntil > v.now) || !!idle || !!drop;
  const onTable = useTableCard(v, midBusy ? null : card);
  // The end: the table stays where it is (the same one, not built again), its camera on the winner.
  if (v.phase === "over")
    return (
      <main class="screen over big finale">
        <div class="tv-board" key="board">
          <Board v={v} big finale={g.s.winner ?? 0} over={<MidnightCall v={v} big />} />
        </div>
        {/* (the teams' place along the top, kept: the table stays the size it was) */}
        <div class="tv-top" data-hud="top" aria-hidden="true" />
        <TvFinale v={v} />
        <SoundHint />
      </main>
    );
  return (
    <main class={`screen${dropShows(drop) ? " drop-on" : ""}`}>
      <div class="tv-board" key="board">
        <Board
          v={v}
          big
          center={TvCenter({ v, card: onTable ? null : card, idle })}
          over={
            <>
              <TvDice v={v} played={lastMove.current} />
              <SetCall v={v} big />
              <PotCall v={v} big />
              <MidnightCall v={v} big mid={!midBusy && (onTable || !card)} />
              <DealCall v={v} big />
              <WorldCard v={v} big />
            </>
          }
          ride={move}
          rideMode="tv"
          onRideDone={done}
        />
        {dance && <SambaLesson v={v} size="tv" />}
      </div>
      <header class="tv-top" data-hud="top">
        <TvTeams v={v} />
      </header>
      <aside class={`tv-side${g.trivia ? " quiz-up" : ""}`} data-hud="right">

        {/* What's happening now: whose turn it is and where they are, and whatever is on, one thing as
            big as there's room for. Under it the last things that happened. */}
        <FitColumn class="tv-now">
          <TriviaCard v={v} big />
          {bags ? <ClaimStrip v={v} claim={bags} big /> : <Departures v={v} move={move} brief={brief} />}
          <TvOn v={v} />
          <Arrival v={v} after={landAt} />
          <WorldBanner v={v} big />
          <NewsBanner v={v} big />
        </FitColumn>
        <div class="tv-table">
          <TvNowPlaying v={v} />
          {g.bets && g.bets.yes + g.bets.no > 0 && (
            <p class="muted">
              {t("betQuestion", { team: seatName(v, g.bets.seat) })} {t("betOdds", { yes: g.bets.yes, no: g.bets.no })}
            </p>
          )}
          <Feed v={v} n={3} said />
          {v.settings.hideCash && <p class="hint cash-note">{t("cashHiddenNote")}</p>}
        </div>
      </aside>
      {g.paused && <p class="tv-paused">{t(g.gather ? "gatherTitle" : "paused")}</p>}
      {/* (in the corner of the table: how to come in, and what it takes to win) */}
      <div class="tv-door">
        <Qr text={joinUrl(v.code, table, "qr")} size={84} />
        <p>
          <span class={table ? "code tablecode" : "code num"}>
            {table ? t("tableCode") : t("room")} {table ?? v.code}
          </span>
          <Clock v={v} />
        </p>
      </div>
      <MoneyFx v={v} after={Math.max(rideReady(move), claim?.pays ?? 0, drop?.end?.pays ?? 0)} />
      <Touchdown v={v} big after={rideEnd(move)} />
      <LocalSong v={v} />
      {drop && <Drop key={drop.id} v={v} d={drop} big />}
      <ForfeitHold v={v} big />
      <SoundHint />
    </main>
  );
}

/**
 * The phones are silent for this screen (App.tsx, useQuiet): while its browser still wants a tap nobody hears anything,
 * so the room is told, and the host's phone says to go and tap it. (Each line starts from "it can be heard": room.ts)
 */
function useEars() {
  const open = useApp().status === "open";
  useEffect(() => {
    if (!open) return;
    let deaf = false;
    const id = setInterval(() => {
      const now = !isMuted() && !audioReady();
      if (now === deaf) return;
      deaf = now;
      send({ t: "ears", on: !now });
    }, 1_500);
    return () => clearInterval(id);
  }, [open]);
}

/**
 * A TV or laptop opened straight on the board can't play a sound until someone touches it (the
 * browser's rule): a quiet line says so, until a tap or a key press on the remote.
 */
function SoundHint() {
  const [, tick] = useState(0);
  const quiet = !isMuted() && !audioReady();
  useEffect(() => {
    if (!quiet) return;
    const check = () => window.setTimeout(() => tick((n) => n + 1), 150);
    document.addEventListener("pointerdown", check, { passive: true });
    document.addEventListener("keydown", check);
    return () => {
      document.removeEventListener("pointerdown", check);
      document.removeEventListener("keydown", check);
    };
  }, [quiet]);
  return quiet ? <p class="sound-hint">{t("soundTap")}</p> : null;
}

function TvCenter({ v, card, idle }: { v: RoomView; card: ReturnType<typeof useFreshCard>; idle: ReturnType<typeof useIdleWarn> }) {
  const g = v.game!;
  if (g.auction)
    return (
      <div class="boardcenter big">
        <div class="tv-lot">
          <PlacePic at={g.auction.at} />
          <p class="pending">{t("auction", { space: spaceName(g.auction.at) })}</p>
        </div>
        <p class="huge num">{g.auction.price ? money(g.auction.price) : "$10"}</p>
        {g.auction.leader !== null ? (
          <p class="tv-leads">
            <FaceRing color={teamOf(v, g.auction.leader)?.color ?? 0} size={92} p={null} mood="happy" />
            {t("auctionLead", { team: seatName(v, g.auction.leader) })}
          </p>
        ) : (
          <p>{t("auctionNone")}</p>
        )}
        <Countdown until={g.auction.endsAt} label="soldIn" />
      </div>
    );
  if (g.quiz)
    return (
      <div class="boardcenter big">
        <p class="pending">{t("quizWatch", { team: seatName(v, g.quiz.visitor), item: quizItemText(g.quiz.item) })}</p>
        <Countdown until={g.quiz.endsAt} />
      </div>
    );
  if (g.silenceUntil && g.silenceUntil > v.now)
    return (
      <div class="boardcenter big">
        <p class="pending">🤫 {t(g.alone ? "silenceAlone" : "silenceTitle")}</p>
        <Countdown until={g.silenceUntil} />
        <small class="muted">{t(g.alone ? "silenceSneeze" : "silencePull")}</small>
      </div>
    );
  // The turn clock's last 15 seconds.
  if (idle) return <IdleNote v={v} warn={idle} tv />;
  if (card) return <CardFace v={v} card={card} big />;
  return null;
}

/** The big screen's sounds. What a move brings sounds when its token gets there: the plane once it
 * has landed, money with the stamp. The move itself (the dice settling, each space, the stamp) is the
 * ride's. A new turn is the airport chime: the next team's boarding call. */
function useScreenSounds(v: RoomView, move: RidePlan | null) {
  const last = useRef(lastId(v));
  const asked = useRef(v.game?.trivia?.id ?? 0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const tv = v.game?.trivia;
    if (tv && tv.id !== asked.current) {
      asked.current = tv.id;
      sfx.ask();
    }
    const fresh = v.feed.filter((f) => f.id > last.current);
    last.current = lastId(v) || last.current;
    if (!fresh.length) return;
    const at = (when: number, play: () => void) => {
      const wait = when - serverNow();
      if (wait > 30) timers.current.push(window.setTimeout(play, wait));
      else play();
    };
    // (the plane, as it takes off for its island: a moment after the stamp)
    const flight = flightToFly(v);
    if (flight && fresh.some((f) => f.id === flight.key)) at(serverNow() + (flight.at ?? 0) - performance.now(), sfx.flight);
    if (fresh.some((f) => f.t === "game" && f.e.t === "news" && f.e.on)) sfx.news();
    if (fresh.some((f) => f.t === "game" && f.e.t === "turn")) sfx.turn();
    if (fresh.some((f) => f.t === "party" || f.t === "timeup")) sfx.alert();
    else if (fresh.some((f) => f.t === "game" && f.e.t === "roll")) {
      sfx.dice();
      // (doubles a move doesn't play, with their call as the dice settle: ui/Moments.tsx TvDice)
      const dbl = fresh.flatMap((f) => (f.t === "game" && f.e.t === "roll" && f.id !== move?.key ? [doublesKind(f.e)] : [])).find((k) => k);
      if (dbl && !reducedMotion()) timers.current.push(window.setTimeout(() => (dbl === "speeding" ? sfx.siren() : sfx.doubles()), 1000));
    }
    else if (fresh.some((f) => f.t === "game" && (f.e.t === "buy" || f.e.t === "auction" || f.e.t === "bonus"))) at(rideReady(move), sfx.coin);
    else if (fresh.some((f) => f.t === "game" && f.e.t === "manage" && f.e.k === "build"))
      sfx.build(fresh.some((f) => f.t === "game" && f.e.t === "manage" && f.e.k === "build" && (v.game?.s.deeds[f.e.at]?.houses ?? 0) >= 5));
    else if (fresh.some((f) => f.t === "game" && f.e.t === "manage" && f.e.k === "sell")) sfx.sink();
    else if (fresh.some((f) => f.t === "game" && f.e.t === "manage" && f.e.k === "mortgage")) sfx.flip();
    else if (reducedMotion() && fresh.some((f) => f.t === "game" && f.e.t === "stamp")) sfx.stamp();
  });
}
