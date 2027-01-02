import { Dices, Flame, Heart } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { fetchFollow, GuestFollow } from "../../games/guest/GuestFollow";
import { GuestStage } from "../../games/guest/GuestStage";
import { dareOf, GuestFoot, watchSays } from "../../games/guest/TruthGuest";
import { CardArt, TruthCard, TruthPicks, type CardKind, type Slots } from "../../games/TruthCard";
import type { Face } from "../../games/TruthDumpling";
import { FeastPill } from "../../games/TruthFest";
import { TruthFinale } from "../../games/TruthFinale";
import { WarmPill } from "../../games/TruthReveal";
import { TruthRoom, useSpinMood, type RoomMood } from "../../games/TruthRoom";
import { heatNote, useTurned } from "../../games/TruthSetup";
import { TruthTable } from "../../games/TruthTable";
import { WhisperCoin } from "../../games/TruthWhisper";
import { asideOf, cardSays, meant, meantSays } from "../../games/truthRules";
import { truthSfx } from "../../games/truthSound";
import { lookOf, sayNo, saysNo } from "../../data/truthDare";
import { asKnown, followed, forAll, racedSays } from "../../data/truthGuests";
import { reduced } from "../../lib/motion";
import type { TruthView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { Pill } from "../../ui";
import { Bi, RoundTag, TvShow, useLang, useSeats } from "../../tv/show";
import { useScreenSpin } from "../../tv/spin";
import type { TvViewProps } from "../../tv/views";
import { isTv } from "../onTv";
import { useReached, useRoom } from "../RoomContext";
import { hueOf, Sits, sitting, timesOf, useBottleAt, useRested, useRises, useSway } from "./truthSeat";
import "../../styles/tv-truth.css";

const NOTHING = { onPointerDown: () => {}, onPointerMove: () => {}, onPointerUp: () => {}, onPointerCancel: () => {} };

/**
 * 真心话大冒险 on the big screen: the phones' own table (games/TruthTable.tsx), as large as the screen
 * allows: the glass bottle, everyone round it with their eyes on it, the cork on whoever it picked;
 * beside it, whose turn it is, then truth or dare as the same two cards, and then the card itself, turned
 * over as on every phone and large enough to read from the sofa, in the screen's language and under it in
 * the other (Steve, 2026-12-25; until then it lay face down here, to be read out). A whisper's name and
 * coin play out here too, and the question only once the coin has opened it.
 */
/** 猜歌名 for a dare: its own file, when a card wants it */
const RaceTv = lazy(() => import("../../games/guest/RaceTable").then((m) => ({ default: m.RaceTv })));

export default function TvTruth({ v: sent, sound }: TvViewProps<TruthView>) {
  const v = useMemo(() => asKnown(sent), [sent]);
  const { zh, tx, tr, other } = useLang();
  const lang = zh ? "zh" : "en";
  const { players, name } = useSeats();
  const { room, me, now, g } = useRoom();
  const host = room?.host;
  const custom = usePenaltyText().isCustom;
  const count = Math.max(2, players.length);

  // the bottle rests where it last pointed. A screen that comes on in the middle of a spin hasn't seen
  // it turn: there it waits at whoever spins it, or it would give away who it picks
  const stopped = useRested(v.revealAt);
  const watched = useRef(false);
  const rest = useBottleAt(players, v.phase === "choose" && !stopped && !watched.current ? v.spinner : v.chosen, v.spinner);
  const table = useScreenSpin({ scope: "truth", count, rest, sound, friction: 1.1, tick: 0.55 });
  const sway = useSway(table, players.map((s) => s.id).join(), 0, rest);
  watched.current = table.spinning || (watched.current && v.phase !== "spin");
  const landed = stopped && !table.spinning;
  const choosing = v.phase === "choose" && landed;

  // the room and its sounds: a heartbeat as the bottle crawls, the cork, the choice, applause when a
  // truth is told or a dare done, the coin; 只玩走心, and its candlelight, as the host turns it on or off
  const heart = !!v.heart;
  const look = lookOf(v.heat, heart);
  const newHeat = useTurned(v.heat, heart);
  const heartWas = useRef(heart);
  useEffect(() => {
    if (heartWas.current === heart) return;
    heartWas.current = heart;
    if (sound) truthSfx.hearts(heart);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heart]);
  const spinMood = useSpinMood(table.rotation, () => sound && truthSfx.beat(look));
  const [pop, setPop] = useState(0);
  const [up, setUp] = useState(v.phase === "card" || choosing);
  const landedWas = useRef(choosing);
  useEffect(() => {
    const was = landedWas.current;
    landedWas.current = choosing;
    if (!choosing || was) return;
    // (who came on halfway: it stands at the one it picked as everyone else's stops)
    if (table.frontIndex !== rest) table.jump(rest);
    setPop((n) => n + 1);
    if (!sound) return;
    truthSfx.landed(look, true);
    truthSfx.cork();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choosing]);
  const risen = useRef(up);
  risen.current = up;
  const rise = useCallback(() => {
    if (risen.current) return;
    risen.current = true;
    if (sound) truthSfx.dealt();
    setUp(true);
  }, [sound]);
  useEffect(() => {
    if (v.phase === "spin") setUp(false);
    else if (v.phase === "card") setUp(true);
    else if (choosing) {
      const id = window.setTimeout(rise, reduced() ? 0 : 510);
      return () => window.clearTimeout(id);
    }
  }, [v.phase, choosing, rise]);
  const phaseWas = useRef(v.phase);
  useEffect(() => {
    const was = phaseWas.current;
    phaseWas.current = v.phase;
    if (v.phase !== "card" || was === "card" || !sound || !v.kind || v.rand) return;
    truthSfx.picked(v.kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase]);
  const [cheer, setCheer] = useState<{ id: string; n: number; warm?: boolean } | null>(null);
  /** the card that is up, or was last, is one of 走心 */
  const heartfelt = useRef(false);
  if (v.phase === "card") heartfelt.current = !!v.warm;
  const did = useRef(v.tally);
  useEffect(() => {
    const was = did.current ?? {};
    did.current = v.tally;
    const made = (t: { t?: number; d?: number } | undefined) => (t?.t ?? 0) + (t?.d ?? 0);
    const who = Object.keys(v.tally ?? {}).find((id) => made(v.tally?.[id]) > made(was[id]));
    if (!who) return;
    if (sound) truthSfx.done();
    setCheer((c) => ({ id: who, n: (c?.n ?? 0) + 1, warm: heartfelt.current }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.tally]);
  // 悄悄话: whom the one picked named, and the coin (everyone sees it land at the same moment)
  const coinDown = useReached(v.flipAt ?? 0);
  const coin = v.kind === "secret" && v.named && coinDown ? (v.coin ?? null) : null;
  useEffect(() => {
    if (v.named && !coinDown && sound) truthSfx.coinUp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.named]);
  useEffect(() => {
    if (coin && sound) truthSfx.coinDown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coin]);
  // 听天由命: the light jumps between the two cards before one is left
  const [fated, setFated] = useState(v.phase === "card");
  useEffect(() => {
    if (v.phase !== "card") setFated(false);
  }, [v.phase]);
  const kind: CardKind = v.kind ?? "truth";
  const fating = v.phase === "card" && !!v.rand && !fated && kind !== "secret";
  const slots = useRef<Slots>({});
  /** the card that's up only comes up on this feast (TruthFest.tsx): not before the light has stopped jumping */
  const feast = fating ? undefined : v.season;
  /** the card turned over, for the whole room */
  const words = v.phase === "card" && !fating && up && (kind !== "secret" || coin === "open") ? v.prompt : null;
  /** (which card it is: one the table wrote can get its other language a moment later) */
  const reads = words ? cardSays(v) : undefined;
  // the kind's own sting as it can be read, as on the phones
  const readAt = useRef(reads);
  useEffect(() => {
    if (!reads || readAt.current === reads) return;
    readAt.current = reads;
    if (!sound) return;
    truthSfx.revealed(kind, look);
    if (feast) truthSfx.feast(feast);
    if (v.from) truthSfx.stamped(0.62);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reads]);
  /** 左边的人, 对面的人…: who that is, once the table knows how they really sit (with two there's only the other one) */
  const whom = words && kind !== "secret" && (room?.placed || players.length === 2) ? meant(words.zh, players, v.chosen) : null;

  const rises = useRises(players, host);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ring = useMemo(() => players.map((s, i) => ({ id: s.id, name: s.name, color: hueOf(s), ...sitting(s, host, 100), rise: rises[i], dots: v.tally?.[s.id]?.p, times: timesOf(v, s.id, up), away: !s.on })), [players, v.tally, v.picked, v.phase, up, host, rises.join()]);
  const who = (id: string | null | undefined, face: Face, size: number) => {
    const i = players.findIndex((s) => s.id === id);
    if (i < 0) return null;
    return (
      <span className="tvtd-face" style={{ "--face": `${size}px` } as CSSProperties}>
        <Sits seat={players[i]} host={host} face={face} size={size} />
      </span>
    );
  };
  /** 结算: the film, then the scoreboard in the table's place */
  const over = v.phase === "end";
  const [board, setBoard] = useState(false);
  useEffect(() => {
    if (!over) setBoard(false);
  }, [over]);
  const tableBox = useRef<HTMLDivElement>(null);
  const mood: RoomMood = over || v.phase === "spin" || (v.phase === "choose" && !landed) ? spinMood : v.phase === "choose" ? "picked" : v.kind === "secret" && !v.named ? "secret" : "card";

  /** 串场: a piece of another game (games/guest/): it waits behind its card, and plays over the whole screen once their phone starts it */
  const show = v.show;
  /** ...and 猜歌名 is itself on this screen for three songs */
  const [away, setAway] = useState(false);
  const race = v.guest?.game === "tune" ? v.guest.how : null;
  const lent = show?.on === "tv" ? show.guest : words && v.guest && forAll(v.guest) ? v.guest : null;
  /** this is somebody's phone, and there is a TV as well: the TV is what's heard (online/oneSound.ts) */
  const second = isTv(room, me) && (room?.screens ?? 0) > 0;
  // 你画我猜, 戏精大赏: their own phone plays it, and this screen follows
  const follows = words && v.guest && followed(v.guest) ? v.guest : null;
  useEffect(() => {
    if (follows) fetchFollow(follows, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!follows]);

  /** 悄悄话: who said whose name */
  const named = v.kind === "secret" && v.named && (
    <p className="tvtd-line tvtd-named">
      {who(v.chosen, "idle", 84)}
      {tx(`${name(v.chosen)} 说的是`, `${name(v.chosen)} named`)}
      {who(v.named, coin ? "picked" : "near", 84)}
      <strong>{name(v.named)}</strong>
    </p>
  );

  let side;
  if (v.phase === "spin" || !up || (v.phase === "choose" && !choosing))
    side = (
      <div className="tvtd-side" key={`spin-${v.spinner}`}>
        {who(v.spinner, v.phase === "spin" ? "idle" : "near", 210)}
        <h1 className="tvtd-head">
          {v.phase === "spin" ? tx(`${name(v.spinner)} 来转`, `${name(v.spinner)} spins`) : <Bi t={{ zh: "转呀转……", en: "Round and round…" }} />}
        </h1>
        <p className="tvtd-line">{v.phase === "spin" ? (newHeat ? tx(heatNote(v.heat, true, heart), heatNote(v.heat, false, heart)) : tx("在自己手机上拨一下瓶子", "Flick the bottle on your phone")) : tx("瓶口指到谁，谁来", "The person it points to is next")}</p>
      </div>
    );
  else if (v.phase === "choose" || fating)
    side = (
      <div className="tvtd-side" key={`choose-${v.chosen}`}>
        <p className="tvtd-up">
          {who(v.chosen, fating ? "near" : "picked", 108)}
          <strong className="tvtd-name">{name(v.chosen)}</strong>
        </p>
        <div className="tvtd-picks">
          <TruthPicks lang={lang} slots={slots} fate={fating ? (kind as "truth" | "dare") : null} onFate={() => setFated(true)} quiet={!sound} />
        </div>
        <p className="tvtd-line">{fating ? tx("听天由命……", "Random pick…") : tx("在自己的手机上选一张", "Picking a card on their phone")}</p>
      </div>
    );
  else if (words)
    side = (
      <div className="tvtd-side tvtd-word" key={`word-${v.chosen}-${reads}`} data-kind={kind}>
        {kind === "secret" ? (
          named
        ) : (
          <p className="tvtd-up">
            {who(v.chosen, kind === "dare" ? "phew" : "picked", 84)}
            <strong className="tvtd-name is-small">{name(v.chosen)}</strong>
            {!whom && <span className="tvtd-line">{kind === "truth" ? tx("老实回答", "has to answer") : tx("来做", "has to do this")}</span>}
            {whom && (
              <span className="td-whom">
                <span className="td-whom-faces">
                  {whom.who.map((s) => (
                    <span key={s.id}>
                      <Sits seat={s} host={host} />
                    </span>
                  ))}
                </span>
                {meantSays(whom, zh)}
              </span>
            )}
          </p>
        )}
        <TruthCard
          kind={kind}
          heat={v.heat}
          heart={!!v.heart}
          lang={lang}
          from={null}
          text={tr(words)}
          feast={feast}
          world={v.from}
          guest={v.guest}
          also
          tags={
            <>
              {v.rand && !feast && !v.warm && (
                <Pill icon={Dices} tone="neutral">
                  {tx("听天由命", "Random pick")}
                </Pill>
              )}
              {v.own && <Pill tone="warning">{tx("大家出的", "Your group's card")}</Pill>}
              {feast && <FeastPill season={feast} lang={lang} />}
              {v.warm && <WarmPill lang={lang} />}
            </>
          }
          note={kind === "dare" && saysNo(words.zh) ? tr(sayNo(words.zh)) : undefined}
          foot={
            <>
              {other(words) !== tr(words) && <p className="tvtd-also" lang={zh ? "en" : "zh"}>{other(words)}</p>}
              {v.guest && (v.shown || show) && <GuestFoot guest={v.guest} shown={v.shown} out={v.raced && race ? racedSays(race, { win: v.raced.win.map(name), lose: v.raced.lose.map(name) }, lang) : undefined} watch={show ? watchSays(show, name(show.by), zh, true) : undefined} lang={lang} />}
            </>
          }
        />
      </div>
    );
  else if (v.kind === "secret" && v.named)
    side = (
      <div className="tvtd-side" key={`named-${v.chosen}-${v.named}`}>
        {named}
        <div className="tvtd-coin">
          <WhisperCoin landed={coin} lang={lang} />
        </div>
        {coin && (
          <p className="tvtd-line">
            {v.named === v.chosen
              ? tx(`问题只有 ${name(v.chosen)} 知道`, `Only ${name(v.chosen)} knows the question`)
              : tx(`${name(v.named)} 认罚就能看到问题`, `${name(v.named)} can take the penalty to see it`)}
          </p>
        )}
      </div>
    );
  else
    side = (
      <div className="tvtd-side" key={`card-${v.chosen}-${v.kind}`} data-kind={kind}>
        <div className={`td-card tvtd-card is-${kind}`} data-kind={kind} data-heat={look}>
          <CardArt kind={kind} lang={lang} />
        </div>
        <p className="tvtd-up">
          {who(v.chosen, "idle", 80)}
          <strong className="tvtd-name is-small">{name(v.chosen)}</strong>
        </p>
        <p className="tvtd-line">{tx("自己看题，再大声说出一个名字", "Reads it alone, then says one name out loud")}</p>
      </div>
    );

  return (
    <>
    <TvShow
      game="truth"
      className={`tvtd is-${v.phase}${words ? " has-word" : ""}${away ? " is-away" : ""}`}
      phase={v.phase}
      set={<TruthRoom inline className="is-tv" heat={look} mood={mood} flash={pop} />}
      round={
        <RoundTag>
          {(v.heat > 1 || !v.heart) && (
            <span className="tvtd-flames" data-heat={v.heat} aria-hidden="true">
              {Array.from({ length: v.heat }, (_, i) => (
                <Flame key={i} size={30} strokeWidth={2.4} />
              ))}
            </span>
          )}
          {v.heart && (
            <span className="tvtd-flames is-heart" aria-hidden="true">
              <Heart size={30} strokeWidth={2.4} />
            </span>
          )}
          {v.heart ? tx("走心", "From the heart") : v.heat === 3 ? tx("特辣", "Extreme") : v.heat === 2 ? tx("辣", "Spicy") : tx("温和", "Mild")}
        </RoundTag>
      }
    >
      {!board && (
        <div ref={tableBox} className="td-stage tvtd-table">
          <TruthTable
            seats={ring}
            slots={count}
            rotation={table.rotation}
            sway={sway}
            heat={look}
            dry={custom}
            lang={lang}
            picked={v.phase === "card" || choosing ? v.chosen : null}
            pop={pop}
            onBonk={() => {
              if (sound) truthSfx.bonk();
              rise();
            }}
            grab={false}
            handlers={NOTHING}
            cheer={cheer}
          />
        </div>
      )}
      {!over && side}
      {over && (
        <TruthFinale
          key={v.endAt}
          tv
          guests={ring.map((p, i) => ({ id: p.id, name: p.name, color: p.color, face: <Sits seat={players[i]} host={host} size={100} /> }))}
          picked={v.picked ?? {}}
          tally={v.tally ?? {}}
          been={v.been}
          heat={look}
          dry={custom}
          lang={lang}
          since={now() - (v.endAt ?? 0)}
          sound={sound}
          table={tableBox}
          onBoard={() => setBoard(true)}
        />
      )}
      {show && followed(show.guest) && (
        <GuestFollow
          key={show.at}
          me={me ?? ""}
          show={show}
          lang={lang}
          heat={v.heat}
          by={name(show.by)}
          face={who(show.by, "idle", 60)}
          people={[...players].sort((a, b) => Number(b.id === show.by) - Number(a.id === show.by)).map((s) => ({ id: s.id, name: s.name, color: hueOf(s), hat: s.h }))}
          aside={words ? asideOf(words.zh) : undefined}
          tell={() => {}}
          tv
          sound={sound && !second}
          second={second}
        />
      )}
      {lent && (
        <GuestStage
          key={lent.game === "dance" ? lent.song : lent.game}
          tv
          guest={lent}
          by={v.phase === "card" ? dareOf(name(v.chosen), lang) : undefined}
          playing={show?.on === "tv"}
          second={second}
          go={show?.go}
          onGo={() => g("showGo", { at: show?.at })}
          lang={lang}
          heat={v.heat}
          who={name(v.chosen)}
          people={[...players].sort((a, b) => Number(b.id === v.chosen) - Number(a.id === v.chosen)).map((s) => ({ id: s.id, name: s.name, color: hueOf(s), hat: s.h }))}
          sound={sound}
          seed={show?.at ?? 0}
          onOver={() => g("showOver", { at: show?.at })}
        />
      )}
    </TvShow>
    {race && (
      <Suspense fallback={null}>
        <RaceTv play={v.play} how={race} lang={lang} nameOf={name} sound={sound && !second} onAway={setAway} />
      </Suspense>
    )}
    </>
  );
}
