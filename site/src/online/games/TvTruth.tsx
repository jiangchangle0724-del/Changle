import { Flame } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CardArt, TruthPicks, type CardKind, type Slots } from "../../games/TruthCard";
import type { Face } from "../../games/TruthDumpling";
import { Garland } from "../../games/TruthFest";
import { TruthRoom, useSpinMood, type RoomMood } from "../../games/TruthRoom";
import { TruthTable } from "../../games/TruthTable";
import { WhisperCoin } from "../../games/TruthWhisper";
import { truthSfx } from "../../games/truthSound";
import { reduced } from "../../lib/motion";
import type { TruthView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { Bi, RoundTag, TvShow, useLang, useSeats } from "../../tv/show";
import { useScreenSpin } from "../../tv/spin";
import type { TvViewProps } from "../../tv/views";
import { useReached, useRoom } from "../RoomContext";
import { hueOf, Sits, sitting, useBottleAt, useRises, useSway } from "./truthSeat";
import "../../styles/tv-truth.css";

const NOTHING = { onPointerDown: () => {}, onPointerMove: () => {}, onPointerUp: () => {}, onPointerCancel: () => {} };

/**
 * 真心话大冒险 on the big screen: the phones' own table (games/TruthTable.tsx), as large as the screen
 * allows: the glass bottle, everyone round it with their eyes on it, the cork on whoever it picked;
 * beside it, whose turn it is, then truth or dare as the same two cards. The card itself stays face
 * down here: the one picked turns it over on their own phone and reads it out, and the room hears it
 * from them first. A whisper's name and coin play out here too.
 */
export default function TvTruth({ v, sound }: TvViewProps<TruthView>) {
  const { zh, tx } = useLang();
  const lang = zh ? "zh" : "en";
  const { players, name } = useSeats();
  const host = useRoom().room?.host;
  const custom = usePenaltyText().isCustom;
  const count = Math.max(2, players.length);

  // the bottle rests where it last pointed. A screen that comes on in the middle of a spin hasn't seen
  // it turn: there it waits at whoever spins it, or it would give away who it picks
  const stopped = useReached(v.revealAt);
  const watched = useRef(false);
  const rest = useBottleAt(players, v.phase === "choose" && !stopped && !watched.current ? v.spinner : v.chosen, v.spinner);
  const table = useScreenSpin({ scope: "truth", count, rest, sound, friction: 1.1, tick: 0.55 });
  const sway = useSway(table, players.map((s) => s.id).join(), 0, rest);
  watched.current = table.spinning || (watched.current && v.phase !== "spin");
  const landed = stopped && !table.spinning;
  const choosing = v.phase === "choose" && landed;

  // the room and its sounds: a heartbeat as the bottle crawls, the cork, the choice, applause when a
  // truth is told or a dare done, the coin
  const spinMood = useSpinMood(table.rotation, () => sound && truthSfx.beat(v.heat));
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
    truthSfx.landed(v.heat, true);
    truthSfx.cork();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choosing]);
  const rise = useCallback(() => setUp(true), []);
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
  const [cheer, setCheer] = useState<{ id: string; n: number } | null>(null);
  const did = useRef(v.tally);
  useEffect(() => {
    const was = did.current ?? {};
    did.current = v.tally;
    const made = (t: { t?: number; d?: number } | undefined) => (t?.t ?? 0) + (t?.d ?? 0);
    const who = Object.keys(v.tally ?? {}).find((id) => made(v.tally?.[id]) > made(was[id]));
    if (!who) return;
    if (sound) truthSfx.done();
    setCheer((c) => ({ id: who, n: (c?.n ?? 0) + 1 }));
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
  useEffect(() => {
    if (feast && sound) truthSfx.feast(feast);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feast, v.chosen]);

  const rises = useRises(players, host);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ring = useMemo(() => players.map((s, i) => ({ id: s.id, name: s.name, color: hueOf(s), ...sitting(s, host, 100), rise: rises[i], dots: v.tally?.[s.id]?.p, away: !s.on })), [players, v.tally, host, rises.join()]);
  const who = (id: string | null | undefined, face: Face, size: number) => {
    const i = players.findIndex((s) => s.id === id);
    if (i < 0) return null;
    return (
      <span className="tvtd-face" style={{ "--face": `${size}px` } as CSSProperties}>
        <Sits seat={players[i]} host={host} face={face} size={size} />
      </span>
    );
  };
  const mood: RoomMood = v.phase === "spin" || (v.phase === "choose" && !landed) ? spinMood : v.phase === "choose" ? "picked" : v.kind === "secret" && !v.named ? "secret" : "card";

  let side;
  if (v.phase === "spin" || !up || (v.phase === "choose" && !choosing))
    side = (
      <div className="tvtd-side" key={`spin-${v.spinner}`}>
        {who(v.spinner, v.phase === "spin" ? "idle" : "near", 210)}
        <h1 className="tvtd-head">
          {v.phase === "spin" ? tx(`${name(v.spinner)} 来转`, `${name(v.spinner)} spins`) : <Bi t={{ zh: "转呀转……", en: "Round and round…" }} />}
        </h1>
        <p className="tvtd-line">{v.phase === "spin" ? tx("在自己手机上拨一下瓶子", "Flick the bottle on your phone") : tx("瓶口指到谁，谁来", "Whoever it points at is up")}</p>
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
        <p className="tvtd-line">{fating ? tx("听天由命……", "Left to chance…") : tx("在自己的手机上选一张", "Picking a card on their phone")}</p>
      </div>
    );
  else if (v.kind === "secret" && v.named)
    side = (
      <div className="tvtd-side" key={`named-${v.chosen}-${v.named}`}>
        <p className="tvtd-line tvtd-named">
          {who(v.chosen, "idle", 84)}
          {tx(`${name(v.chosen)} 说的是`, `${name(v.chosen)} named`)}
          {who(v.named, coin ? "picked" : "near", 84)}
          <strong>{name(v.named)}</strong>
        </p>
        <div className="tvtd-coin">
          <WhisperCoin landed={coin} lang={lang} />
        </div>
        {coin && (
          <p className="tvtd-line">
            {coin === "open"
              ? tx("问题在每个人的手机上", "The question is on everyone's phone")
              : v.named === v.chosen
                ? tx(`问题只有 ${name(v.chosen)} 知道`, `Only ${name(v.chosen)} knows the question`)
                : tx(`${name(v.named)} 认罚就能看到问题`, `${name(v.named)} can take a penalty to see it`)}
          </p>
        )}
      </div>
    );
  else
    side = (
      <div className="tvtd-side" key={`card-${v.chosen}-${v.kind}`} data-kind={kind}>
        <div className={`td-card tvtd-card is-${kind}`} data-kind={kind} data-heat={v.heat}>
          <CardArt kind={kind} lang={lang} />
          {feast && <Garland season={feast} />}
        </div>
        <p className="tvtd-up">
          {who(v.chosen, kind === "dare" ? "phew" : kind === "truth" ? "picked" : "idle", 80)}
          <strong className="tvtd-name is-small">{name(v.chosen)}</strong>
        </p>
        <p className="tvtd-line">
          {kind === "secret"
            ? tx("自己看题，再大声说出一个名字", "Reads it alone, then says one name out loud")
            : tx("念出来。做不到就认罚", "Reads it out. Refuse, and take the penalty")}
        </p>
      </div>
    );

  return (
    <TvShow
      game="truth"
      className={`tvtd is-${v.phase}`}
      phase={v.phase}
      set={<TruthRoom inline className="is-tv" heat={v.heat} mood={mood} flash={pop} />}
      round={
        <RoundTag>
          {v.heat >= 2 ? <Flame size={26} strokeWidth={2.6} aria-hidden="true" /> : null}
          {v.heat === 3 ? tx("特辣", "Extreme") : v.heat === 2 ? tx("辣", "Spicy") : tx("温和", "Mild")}
        </RoundTag>
      }
    >
      <div className="td-stage tvtd-table">
        <TruthTable
          seats={ring}
          slots={count}
          rotation={table.rotation}
          sway={sway}
          heat={v.heat}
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
      {side}
    </TvShow>
  );
}
