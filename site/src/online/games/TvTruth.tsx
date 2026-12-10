import { Eye, Flame } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { PorcelainDefs } from "../../components/Dish";
import { BottleBeam, BottleDefs, BottleGhosts, BottleGlass, BottleShade, PlateMarks, PlateShadow, useBottleIds, useBottleTrail } from "../../games/TruthBottle";
import { useFateFlicker } from "../../games/TruthReveal";
import { TruthRoom, useSpinMood, type RoomMood } from "../../games/TruthRoom";
import { WhisperCoin } from "../../games/TruthWhisper";
import { truthSfx } from "../../games/truthSound";
import { polar } from "../../lib/geom";
import { sfx } from "../../lib/sfx";
import type { TruthView } from "../../shared/protocol";
import { Bi, RoundTag, TvLineup, TvShow, useLang, useSeats } from "../../tv/show";
import { useScreenSpin } from "../../tv/spin";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";
import { useReached } from "../RoomContext";
import "../../styles/tv-truth.css";

/** how far the beam runs: to the faces round the table (43% of the box out) */
const REACH = 160;

/**
 * 真心话大冒险 on the big screen: the table from above with everyone around it and the bottle
 * spinning in the middle, the same spin every phone shows; beside it, whose turn it is, who the
 * bottle picked, and truth or dare. The card itself stays under its cover here: the one picked
 * lifts the lid on their own phone and reads it out, and the room hears it from them first.
 *
 * The room and the bottle are the phones' own (games/TruthRoom.tsx, games/TruthBottle.tsx): the
 * light follows the heat (red with embers at 特辣), the glass trails a fast spin, the face it points
 * at lights up as it passes, a heartbeat as it crawls, and when it lands a beam runs to whoever it
 * picked while everyone else falls back. A whisper's name and coin play out here too.
 */
export default function TvTruth({ v, sound }: TvViewProps<TruthView>) {
  const { zh, tx } = useLang();
  const { players, seat, name } = useSeats();
  const count = Math.max(2, players.length);

  // the bottle rests where it last pointed
  const last = useRef(0);
  const chosenIndex = v.chosen ? players.findIndex((s) => s.id === v.chosen) : -1;
  if (chosenIndex >= 0) last.current = chosenIndex;
  const rest = Math.min(last.current, count - 1);
  const table = useScreenSpin({ scope: "truth", count, rest, sound, friction: 1.1, tick: 0.55 });
  const landed = useReached(v.revealAt) && !table.spinning;

  // the phones' bottle, its trail, and the face it points at as it goes
  const id = useBottleIds();
  const bottle = useRef<SVGGElement>(null);
  const ghosts = useRef<(SVGUseElement | null)[]>([]);
  const faces = useRef<(Element | null)[]>([]);
  const shade = useRef<SVGPathElement | null>(null);
  const refs = useMemo(() => ({ bottle, ghosts, seats: faces, shade }), []);
  useBottleTrail(table.rotation, count, refs);

  // the room and its sounds: a heartbeat as the bottle crawls, a flash and the heat's sting when it
  // lands, the choice, applause when a truth is told or a dare done, the coin
  const spinMood = useSpinMood(table.rotation, () => sound && truthSfx.beat(v.heat));
  const [flash, setFlash] = useState(0);
  const landedNow = v.phase === "choose" && landed;
  useEffect(() => {
    if (!landedNow) return;
    setFlash((n) => n + 1);
    if (sound) truthSfx.landed(v.heat, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landedNow]);
  const phaseWas = useRef(v.phase);
  useEffect(() => {
    const was = phaseWas.current;
    phaseWas.current = v.phase;
    if (v.phase !== "card" || was === "card" || !sound || !v.kind) return;
    if (v.rand) sfx.dice(0.6, 0.7);
    else truthSfx.picked(v.kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase]);
  const done = Object.values(v.tally ?? {}).reduce((n, t) => n + (t.t ?? 0) + (t.d ?? 0), 0);
  const doneWas = useRef(done);
  useEffect(() => {
    if (done > doneWas.current && sound) truthSfx.done();
    doneWas.current = done;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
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
  // 听天由命: the tag flickers between truth and dare before it lands
  const fate = useFateFlicker(v.kind ?? "truth", v.phase === "card" && !!v.rand, sound);

  // everyone around the table, where the bottle can point at them
  const ring = useMemo(() => players.map((s, i) => ({ s, ...polar(50, 50, 43, -90 + i * (360 / count)) })), [players, count]);
  const picked = v.phase === "card" || (v.phase === "choose" && landed) ? v.chosen : null;
  const pickedAt = picked ? players.findIndex((s) => s.id === picked) : -1;
  const chosen = seat(v.chosen);
  const spinner = seat(v.spinner);
  const face = players.length > 8 ? 64 : 84;
  const mood: RoomMood = v.phase === "spin" || (v.phase === "choose" && !landed) ? spinMood : v.phase === "choose" ? "picked" : v.kind === "secret" && !v.named ? "secret" : "card";

  let side;
  if (v.phase === "spin" || (v.phase === "choose" && !landed))
    side = (
      <div className="tvtd-side" key={`spin-${v.spinner}`}>
        <h1 className="tvtd-head">
          {v.phase === "spin" ? <Bi t={{ zh: "转瓶子", en: "Spin the bottle" }} /> : <Bi t={{ zh: "转呀转……", en: "Round and round…" }} />}
        </h1>
        {spinner && <TvLineup people={[{ seat: spinner, state: "speaking" }]} big={240} className="tvtd-who" />}
        <p className="tvtd-line">
          {v.phase === "spin" ? tx(`${name(v.spinner)} 在手机上拨瓶子`, `${name(v.spinner)} flicks the bottle on their phone`) : tx("瓶口指到谁，谁来", "Whoever it points at is up")}
        </p>
      </div>
    );
  else if (v.phase === "choose")
    side = (
      <div className="tvtd-side" key={`choose-${v.chosen}`}>
        <h1 className="tvtd-head tvtd-name">{zh ? `${name(v.chosen)}！` : `${name(v.chosen)}!`}</h1>
        {chosen && <SeatFace seat={chosen} size={150} className="tvtd-face" />}
        <div className="tvtd-pick">
          <span className="tvtd-kind is-truth">
            <Bi t={{ zh: "真心话", en: "Truth" }} />
          </span>
          <span className="tvtd-or">{tx("还是", "or")}</span>
          <span className="tvtd-kind is-dare">
            <Bi t={{ zh: "大冒险", en: "Dare" }} />
          </span>
        </div>
        <p className="tvtd-line">{tx("在自己的手机上选", "Picking on their own phone")}</p>
      </div>
    );
  else if (v.kind === "secret" && v.named)
    side = (
      <div className="tvtd-side" key={`named-${v.chosen}-${v.named}`}>
        <p className="tvtd-tag is-secret">
          <Bi t={{ zh: "悄悄话", en: "Whisper" }} />
        </p>
        <p className="tvtd-line tvtd-named">
          <SeatFace seat={chosen} size={64} />
          {tx(`${name(v.chosen)} 说的是`, `${name(v.chosen)} named`)}
          <SeatFace seat={seat(v.named)} size={64} />
          <strong>{name(v.named)}</strong>
        </p>
        <div className="tvtd-coin">
          <WhisperCoin landed={coin} lang={zh ? "zh" : "en"} />
        </div>
        {coin && (
          <p className="tvtd-line">
            {coin === "open" ? tx("问题在每个人的手机上", "The question is on everyone's phone") : tx(`${name(v.named)} 认罚就能看到问题`, `${name(v.named)} can take a penalty to see it`)}
          </p>
        )}
      </div>
    );
  else
    side = (
      <div className="tvtd-side" key={`card-${v.chosen}-${v.kind}`}>
        <p className={`tvtd-tag is-${v.kind === "secret" ? "secret" : fate.shown === "dare" ? "dare" : "truth"}${fate.rolling ? " is-rolling" : ""}`} key={fate.rolling ? "rolling" : "landed"}>
          {v.kind === "secret" ? <Bi t={{ zh: "悄悄话", en: "Whisper" }} /> : fate.shown === "dare" ? <Bi t={{ zh: "大冒险", en: "Dare" }} /> : <Bi t={{ zh: "真心话", en: "Truth" }} />}
        </p>
        <Cover kind={v.kind === "dare" ? "dare" : "truth"} hot={v.heat === 3} />
        <p className="tvtd-line">
          <SeatFace seat={chosen} size={64} />
          {v.kind === "secret"
            ? tx(`${name(v.chosen)} 悄悄看题，再说出一个名字`, `${name(v.chosen)} reads it alone, then says one name`)
            : tx(`${name(v.chosen)} 掀开盖子，念出来`, `${name(v.chosen)} lifts the lid and reads it out`)}
        </p>
        <p className="tvtd-note">{tx("不做就认罚", "Refuse it and take the penalty")}</p>
      </div>
    );

  return (
    <TvShow
      game="truth"
      className={`tvtd is-${v.phase}`}
      phase={v.phase}
      set={<TruthRoom inline className="is-tv" heat={v.heat} mood={mood} flash={flash} />}
      round={
        <RoundTag>
          {v.heat >= 2 ? <Flame size={26} strokeWidth={2.6} aria-hidden="true" /> : null}
          {v.heat === 3 ? tx("特辣", "Extreme") : v.heat === 2 ? tx("刺激", "Spicy") : tx("温和", "Mild")}
        </RoundTag>
      }
    >
      <div className={`tvtd-table${pickedAt >= 0 ? " has-picked" : ""}`}>
        <svg viewBox="0 0 360 360" className="bottle-svg" data-heat={v.heat} data-mood={spinMood} aria-hidden="true">
          <PorcelainDefs />
          <BottleDefs id={id} reach={REACH} />
          <circle cx={180} cy={180} r={176} fill="url(#lampPool)" />
          <PlateShadow id={id} r={104} />
          <circle cx={180} cy={180} r={104} fill="url(#plate)" />
          <circle cx={180} cy={180} r={96} fill="none" stroke="var(--line)" strokeWidth={1.6} opacity={0.9} />
          <PlateMarks slots={count} r={104} />
          {pickedAt >= 0 && <BottleBeam id={id} at={pickedAt} slots={count} seat={players[pickedAt].id} reach={REACH} />}
          <BottleShade refs={shade} />
          <BottleGhosts id={id} refs={ghosts} />
          <g ref={bottle}>
            <BottleGlass id={id} landed={pickedAt >= 0} />
          </g>
        </svg>
        {ring.map(({ s, x, y }, i) => (
          <span
            key={s.id}
            ref={(el) => {
              faces.current[i] = el;
            }}
            className={`tvtd-seat ${s.id === picked ? "is-picked" : ""} ${s.id === v.spinner && v.phase === "spin" ? "is-turn" : ""} ${s.on ? "" : "is-away"}`}
            style={{ left: `${x}%`, top: `${y}%`, "--face": `${face}px` } as CSSProperties}
          >
            {s.id === picked && (
              <>
                <i className="tvtd-wave" aria-hidden="true" />
                <i className="tvtd-wave is-2" aria-hidden="true" />
              </>
            )}
            <SeatFace seat={s} size={face} />
            <span className="tvtd-seat-name">{s.name}</span>
          </span>
        ))}
      </div>
      {side}
    </TvShow>
  );
}

/**
 * The card under its cover, the phones' own (components/Cloche: the gel in stripes, an eye on it):
 * nothing of the card shows here until it's read out at the table. At 特辣 it glows hot.
 */
function Cover({ kind, hot }: { kind: "truth" | "dare"; hot: boolean }) {
  return (
    <div className="tvtd-cover-wrap">
      {hot && <i className="tvtd-heat" aria-hidden="true" />}
      <div className={`tvtd-cover is-${kind}`} aria-hidden="true">
        <span className="tvtd-cover-mark">
          <Eye size={56} strokeWidth={1.8} />
        </span>
      </div>
    </div>
  );
}
