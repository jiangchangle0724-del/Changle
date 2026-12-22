import { AnimatePresence } from "motion/react";
import { Dices, Ear, Ellipsis, Flame, Plus, RefreshCw, ShieldCheck, Trophy } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { SAY_NO, saysNo, type Heat, type Limit } from "../../data/truthDare";
import { durationOf } from "../../lib/duration";
import { reduced } from "../../lib/motion";
import { haptic } from "../../lib/sfx";
import { UI } from "../../i18n";
import { useWakeLock } from "../../party/sensors";
import type { SeatView, TruthView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Button, Pill, Sheet } from "../../ui";
import { CardWords, kindName, TruthCard, TruthFuse, TruthPicks, type CardHandle, type CardKind, type Slots } from "../../games/TruthCard";
import { Dumpling, seatColor, type Face } from "../../games/TruthDumpling";
import { TruthLimits, readLimits, writeLimits } from "../../games/TruthLimits";
import { TruthOwn } from "../../games/TruthOwn";
import { TruthRecap } from "../../games/TruthRecap";
import { carryFrom, useCarry, useKeyFocus, useNoDoubleTap, WhoUp } from "../../games/TruthReveal";
import { TruthRules } from "../../games/TruthRules";
import { hop, seatUnder, TruthTable } from "../../games/TruthTable";
import { WhisperCoin, WhisperNamed, WhisperNames, WhisperRead } from "../../games/TruthWhisper";
import { fairSeats } from "../../games/truthRules";
import { TruthRoom, useSpinMood, type RoomMood } from "../../games/TruthRoom";
import { truthSfx } from "../../games/truthSound";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { useReached, useRoom } from "../RoomContext";
import { useNetSpin } from "../useNetSpin";
import { usePlayers } from "../players";
import { HostButton, useYourTurn, Waiting } from "./common";
import "../../games/TruthDare.css";

/** Their own photo when they have one; everyone else is a dumpling (undefined: the table draws it). */
export const photoOf = (s: SeatView, size = 56) => (s.uid && s.av ? <SeatFace seat={s} size={size} /> : undefined);

/** The cork's way up and down (TruthTable), after which the two cards come up. */
const CORK_MS = 430;

/**
 * 真心话大冒险 online: the same table, cards and whisper as on one phone (games/TruthDare.tsx), on
 * every phone at once. The one whose turn it is spins; whoever the bottle picks chooses on their own
 * phone, and the card turns over on all of them together.
 */
export function NetTruth({ v, onLeave }: { v: TruthView; onLeave: () => void }) {
  const { me, isHost, g, nameOf } = useRoom();
  const { ui, tr, lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  useWakeLock(true);
  // the ring is the players, slot for slot as the server counts them (someone just watching isn't on it)
  const seats = usePlayers();
  const count = Math.max(2, seats.length);

  // the bottle rests where it last pointed. A phone that comes back in the middle of a spin hasn't
  // seen it turn: there it waits at whoever spins it, or it would know before everyone else
  const stopped = useReached(v.revealAt);
  const last = useRef(0);
  const watched = useRef(false);
  const chosenAt = v.chosen ? seats.findIndex((s) => s.id === v.chosen) : -1;
  const pointsAt = v.phase === "choose" && !stopped && !watched.current && !reduced() ? seats.findIndex((s) => s.id === v.spinner) : chosenAt;
  if (pointsAt >= 0) last.current = pointsAt;
  const rest = Math.min(last.current, count - 1);

  // a fair bottle: never the one spinning, nobody away, nobody picked far more often than the rest
  const fair = useMemo(
    () =>
      new Set(
        fairSeats(
          seats.map((s) => s.id),
          { spinner: v.spinner, picked: v.picked, away: (id) => !seats.find((s) => s.id === id)?.on },
        ),
      ),
    [seats, v.spinner, v.picked],
  );
  const mySpin = v.phase === "spin" && v.spinner === me;
  const { table, weak, sent: onItsWay } = useNetSpin({ scope: "truth", count, canSpin: mySpin, rest, friction: 1.1, tick: 0.55, pointer: true, still: reduced(), allow: (i) => fair.has(seats[i]?.id ?? "") });
  watched.current = table.spinning || (watched.current && v.phase !== "spin");
  const landed = stopped && !table.spinning;
  const chosenMe = v.chosen === me;
  const choosing = v.phase === "choose" && landed;
  useYourTurn(mySpin);
  useYourTurn(choosing && chosenMe);

  // 悄悄话: the one picked reads it alone; a name, then the coin (every phone sees it land at flipAt)
  const kind: CardKind = v.kind ?? "truth";
  const secret = v.kind === "secret";
  const coinDown = useReached(v.flipAt ?? 0);
  const coin = v.named && coinDown ? (v.coin ?? null) : null;
  /** tails: whoever was named may take the penalty to see it (not someone who named themselves: they've read it) */
  const mayPay = secret && coin === "hidden" && v.named !== v.chosen;
  useYourTurn(mayPay && v.named === me);
  /** they've had a look, then covered it and said a name */
  const [seen, setSeen] = useState(false);
  const [asked, setAsked] = useState(false);
  const cardKey = `${v.chosen}-${v.kind}-${secret ? (chosenMe ? v.prompt?.zh : "") : v.prompt?.zh}`;
  useEffect(() => {
    setSeen(false);
    setAsked(false);
  }, [cardKey, v.phase]);

  /* ---------- the table ---------- */
  const stage = useRef<HTMLDivElement>(null);
  const seatEl = (id: string | null | undefined) => stage.current?.querySelectorAll<HTMLElement>(".td-seat")[seats.findIndex((s) => s.id === id)];
  const faceOf = (id: string | null | undefined) => seatEl(id)?.querySelector<HTMLElement>(".td-seat-face");
  const start = useRef({ x: 0, y: 0 });
  const [nudged, setNudged] = useState(false);
  const tapped = useRef(false);
  useEffect(() => {
    if (!weak || tapped.current) return;
    setNudged(true);
    const id = window.setTimeout(() => setNudged(false), 1800);
    return () => window.clearTimeout(id);
  }, [weak]);
  const hands = {
    ...table.handlers,
    onPointerDown: (e: ReactPointerEvent<Element>) => {
      start.current = { x: e.clientX, y: e.clientY };
      tapped.current = false;
      if (!onItsWay.current) table.handlers.onPointerDown(e);
    },
    // a tap on the table spins it too
    onPointerUp: (e: ReactPointerEvent<Element>) => {
      const still = Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 8 && !table.wasDragged();
      tapped.current = still;
      table.handlers.onPointerUp(e);
      if (!still || v.phase !== "spin" || table.spinning) return;
      // (someone to poke while you wait)
      const hit = seatUnder(stage.current, e.clientX, e.clientY);
      if (hit >= 0) {
        if (sound) truthSfx.poke(hit);
        haptic(8);
        hop(stage.current, hit, "phew");
      } else if (mySpin) table.flick();
    },
  };

  /** the bottle's landings this phone has seen: each pops the cork and lights the room */
  const [pop, setPop] = useState(0);
  /** the cork has come down and the two cards are up */
  const [up, setUp] = useState(v.phase === "card" || choosing);
  const landedWas = useRef(choosing);
  useEffect(() => {
    const was = landedWas.current;
    landedWas.current = choosing;
    if (!choosing || was) return;
    // (who came back halfway: it stands at the one it picked as everyone else's stops)
    if (table.frontIndex !== rest) table.jump(rest);
    setPop((n) => n + 1);
    if (!sound) return;
    truthSfx.landed(v.heat, true);
    truthSfx.cork();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choosing]);
  const risen = useRef(up);
  risen.current = up;
  const rise = useCallback(() => {
    if (risen.current) return;
    risen.current = true;
    truthSfx.dealt();
    setUp(true);
  }, []);
  useEffect(() => {
    if (v.phase === "spin") setUp(false);
    else if (v.phase === "card") setUp(true);
    else if (choosing) {
      const id = window.setTimeout(rise, reduced() ? 0 : CORK_MS + 80);
      return () => window.clearTimeout(id);
    }
  }, [v.phase, choosing, rise]);

  /* ---------- sounds, for the whole table to hear ---------- */
  // a heartbeat as the bottle crawls; the choice; applause when a truth is told or a dare done; the coin
  const spinMood = useSpinMood(table.rotation, () => sound && truthSfx.beat(v.heat));
  const phaseWas = useRef(v.phase);
  useEffect(() => {
    const was = phaseWas.current;
    phaseWas.current = v.phase;
    if (v.phase !== "card" || was === "card" || !sound || !v.kind || v.rand) return;
    truthSfx.picked(v.kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase]);
  const [cheer, setCheer] = useState<{ id: string; n: number } | null>(null);
  const mood = useRef<Face>("phew");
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
  useEffect(() => {
    if (v.named && !coinDown && sound) truthSfx.coinUp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.named]);
  useEffect(() => {
    if (coin && sound) truthSfx.coinDown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coin]);

  /* ---------- the card ---------- */
  const slots = useRef<Slots>({});
  const scene = useRef<HTMLDivElement>(null);
  const card = useRef<CardHandle>(null);
  /** 听天由命: the light jumps between the two on every phone before the card turns over */
  const [fated, setFated] = useState(v.phase === "card");
  useEffect(() => {
    if (v.phase !== "card") setFated(false);
  }, [v.phase]);
  const fating = v.phase === "card" && !!v.rand && !fated && !secret;
  const open = v.phase === "card" && !fating;
  /** a card that was already on the table when this phone came back doesn't fly in again */
  const arrived = useRef(v.phase === "card" ? cardKey : "");
  const from = () => {
    if (arrived.current === cardKey) return null;
    const lay = slots.current[kind];
    if (lay && !turned.current) return lay;
    // a swap, or a whisper: up from the pile under the table
    const r = scene.current?.getBoundingClientRect();
    return r ? new DOMRect(r.left + r.width / 2 - 45, r.bottom - 20, 90, 120) : null;
  };
  /** a card has turned over this round already: the next one is a swap */
  const turned = useRef(false);
  const flown = useRef<{ key: string; from: DOMRect | null }>({ key: "", from: null });
  if (open && flown.current.key !== cardKey) {
    flown.current = { key: cardKey, from: from() };
    turned.current = true;
  }
  useEffect(() => {
    if (v.phase !== "card") {
      turned.current = false;
      arrived.current = "";
      flown.current = { key: "", from: null };
    }
  }, [v.phase]);

  const chosenSeat = chosenAt >= 0 ? seats[chosenAt] : undefined;
  const name = chosenMe ? ui("yourTurnNow") : nameOf(v.chosen);
  const showing = up && !!v.chosen && (v.phase === "card" || choosing);
  const place = open ? "card" : "choose";
  const lastUp = useRef(v.chosen);
  if (v.chosen) lastUp.current = v.chosen;
  const carry = useCarry(
    showing ? `${place}-${v.chosen}` : "",
    () => faceOf(v.chosen)?.getBoundingClientRect(),
    (at) => {
      carryFrom(faceOf(lastUp.current), at);
      hop(
        stage.current,
        seats.findIndex((x) => x.id === lastUp.current),
        mood.current,
      );
      mood.current = "phew";
    },
  );
  const whole = useRef<HTMLDivElement>(null);
  useKeyFocus(whole, `${v.phase}-${showing}-${open}-${asked}-${!!coin}`);
  const calmly = useNoDoubleTap(`${v.phase}-${showing}-${open}-${cardKey}-${asked}-${v.named}-${!!coin}`);
  const seconds = v.prompt && !secret ? durationOf(v.prompt) : null;
  const doneWord = v.kind === "truth" ? (zh ? "答完了" : "Answered") : zh ? "做到了" : "Done it";
  const pass = () => {
    mood.current = "hit";
    g("pass");
  };
  const done = () => g("done");

  /* ---------- the sheets ---------- */
  const [ownOpen, setOwnOpen] = useState(false);
  const slips = v.slips ?? { truth: 0, dare: 0, mine: 0 };
  const waiting = slips.truth + slips.dare;
  // my limits: kept on this phone, sent to the table whenever a game starts without them
  const [moreOpen, setMoreOpen] = useState(false);
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [mine, setMine] = useState<Limit[]>(() => readLimits().me ?? []);
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || !v.limits) return;
    sent.current = true;
    if (!v.limits.length && mine.length) g("limits", { list: mine });
  }, [v.limits, mine, g]);
  const setMyLimits = (list: Limit[]) => {
    setMine(list);
    writeLimits({ ...readLimits(), me: list });
    g("limits", { list });
  };

  const roomMood: RoomMood = v.phase === "spin" || (v.phase === "choose" && !landed) ? spinMood : v.phase === "choose" ? "picked" : secret && !v.named ? "secret" : "card";
  const ring = useMemo(() => seats.map((s, i) => ({ id: s.id, name: s.name, color: seatColor(i), avatar: photoOf(s), dots: v.tally?.[s.id]?.p, away: !s.on, me: s.id === me })), [seats, v.tally, me]);
  const people = ring.map((s) => ({ id: s.id, name: s.name, face: s.avatar ?? <Dumpling color={s.color} /> }));
  const namedAt = v.named ? seats.findIndex((s) => s.id === v.named) : -1;
  const heats: { h: Heat; name: string; className?: string }[] = [
    { h: 1, name: ui("mild") },
    { h: 2, name: ui("spicy"), className: "heat-spicy" },
    { h: 3, name: zh ? "特辣" : "Extreme", className: "heat-extreme" },
  ];

  const addCards = v.slips && (
    <button type="button" className="btn btn-quiet btn-sm own-open" onClick={() => setOwnOpen(true)} aria-label={(zh ? "加题" : "Add cards") + (waiting > 0 ? ` (${waiting})` : "")}>
      <Plus aria-hidden="true" />
      <span>{zh ? "加题" : "Cards"}</span>
      {waiting > 0 && (
        <span key={waiting} className="own-badge">
          {waiting}
        </span>
      )}
    </button>
  );

  // each moment's buttons, or what everyone else is waiting for (with the host's way past it, and a
  // way to slip a card into the pile while someone else is up)
  const skip = (x: string, at: string) => <HostButton onClick={() => g(x, { at })}>{ui("skip")}</HostButton>;
  const buttons =
    v.phase === "spin" ? (
      mySpin ? (
        <Button size="lg" onClick={() => table.flick()} disabled={table.spinning}>
          {table.spinning ? ui("spinning") : zh ? "轮到你转瓶子" : "Your spin"}
        </Button>
      ) : (
        <>
          <Waiting>{zh ? `等 ${nameOf(v.spinner)} 转瓶子` : `Waiting for ${nameOf(v.spinner)} to spin`}</Waiting>
          {skip("skip", `spin:${v.spinner}`)}
        </>
      )
    ) : v.phase === "choose" && !landed ? (
      <Waiting>{ui("spinning")}</Waiting>
    ) : v.phase === "choose" && chosenMe ? (
      <>
        {v.tally && (
          <Button tone="quiet" size="lg" icon={Ear} onClick={() => g("pick", { kind: "secret" })}>
            {kindName("secret", lang)}
          </Button>
        )}
        {v.rand !== undefined && (
          <Button tone="quiet" size="lg" icon={Dices} onClick={() => g("pick", { kind: "random" })}>
            {zh ? "听天由命" : "Surprise me"}
          </Button>
        )}
      </>
    ) : v.phase === "choose" ? (
      <>
        <Waiting>{zh ? `等 ${nameOf(v.chosen)} 选一张` : `${nameOf(v.chosen)} is picking a card`}</Waiting>
        {addCards}
        {skip("skip", `choose:${v.chosen}`)}
      </>
    ) : fating ? (
      <Waiting>{zh ? "听天由命……" : "Left to chance…"}</Waiting>
    ) : secret && v.named ? (
      !coin ? (
        <Waiting>{zh ? "看好了……" : "Here it goes…"}</Waiting>
      ) : (
        <>
          {mayPay && v.named === me && (
            <Button tone="danger" size="lg" onClick={() => g("peek")}>
              {zh ? "认罚看题" : "Pay to see it"}
            </Button>
          )}
          {chosenMe ? (
            <Button size="lg" tone={mayPay && v.named === me ? "quiet" : "primary"} onClick={done}>
              {zh ? "下一轮" : "Next round"}
            </Button>
          ) : (
            !(mayPay && v.named === me) && (
              <>
                <Waiting>
                  {mayPay
                    ? zh
                      ? `${nameOf(v.named)} 认罚就能看到问题`
                      : `${nameOf(v.named)} can take a penalty to see it`
                    : zh
                      ? `等 ${nameOf(v.chosen)} 开始下一轮`
                      : `Waiting for ${nameOf(v.chosen)} to move on`}
                </Waiting>
                {skip("done", `card:${v.chosen}`)}
              </>
            )
          )}
        </>
      )
    ) : chosenMe ? (
      secret ? (
        asked ? (
          <p className="td-says">{zh ? "大声说出一个名字，再点一下是谁" : "Say a name out loud, then tap who"}</p>
        ) : (
          <>
            <Button tone="danger" size="lg" onClick={pass}>
              {ui("pass")}
            </Button>
            <Button size="lg" disabled={!seen} onClick={() => setAsked(true)}>
              {zh ? "看完了" : "Got it"}
            </Button>
          </>
        )
      ) : (
        <>
          <Button
            tone="danger"
            size="lg"
            onClick={() => {
              card.current?.fling(-1);
              pass();
            }}
          >
            {ui("pass")}
          </Button>
          <Button
            size="lg"
            onClick={() => {
              card.current?.fling(1);
              done();
            }}
          >
            {doneWord}
          </Button>
        </>
      )
    ) : (
      <>
        <Waiting>
          {secret
            ? zh
              ? `等 ${nameOf(v.chosen)} 说出一个名字`
              : `Waiting for ${nameOf(v.chosen)} to say a name`
            : v.kind === "truth"
              ? zh
                ? `听 ${nameOf(v.chosen)} 说`
                : `Over to ${nameOf(v.chosen)}`
              : zh
                ? `看 ${nameOf(v.chosen)} 做`
                : `Over to ${nameOf(v.chosen)}`}
        </Waiting>
        {addCards}
        {skip("done", `card:${v.chosen}`)}
      </>
    );

  /* what's on a whisper's card, for the one reading it and for everyone else */
  const whisper = v.named ? (
    <div className="td-coin">
      <WhisperNamed
        by={nameOf(v.chosen)}
        name={nameOf(v.named)}
        face={namedAt >= 0 && (photoOf(seats[namedAt], 44) ?? <Dumpling color={seatColor(namedAt)} face={coin ? "picked" : "near"} />)}
        lang={lang}
        mine={chosenMe}
      />
      {coin === "open" && v.prompt ? <CardWords text={tr(v.prompt)} /> : <WhisperCoin landed={coin} lang={lang} named={mayPay && v.named !== me ? nameOf(v.named) : undefined} />}
      {coin === "open" && v.prompt && <p className="td-note">{zh ? "问题公开了，大家都能看" : "Out in the open: everyone sees it"}</p>}
    </div>
  ) : chosenMe && v.prompt ? (
    asked ? (
      <WhisperNames people={people} lang={lang} ask={zh ? "你说的是谁？" : "Whom did you name?"} onPick={(who) => g("name", { who })} />
    ) : (
      <WhisperRead text={tr(v.prompt)} says={zh ? "一个关于在座的人的问题，只有你看得到" : "A question about the people here. Only you will see it."} lang={lang} onRead={() => setSeen(true)} />
    )
  ) : (
    <div className="td-hush">
      <div className="td-hush-cover is-shut">
        <Ear aria-hidden="true" />
        <p>{zh ? `${nameOf(v.chosen)} 在看一个只有 TA 看得到的问题` : `${nameOf(v.chosen)} is reading a question only they can see`}</p>
      </div>
    </div>
  );

  return (
    <NetFrame title={UI.gameTruth} rules={<TruthRules lang={lang} net />} onLeave={onLeave}>
      <TruthRoom heat={v.heat} mood={roomMood} flash={pop} />
      <div ref={whole} onClickCapture={calmly} className="td is-net" data-phase={v.phase} data-up={showing ? "" : undefined} data-heat={v.heat}>
        <div className="td-top" inert={showing || undefined}>
          {isHost ? (
            <span className="lang-tab heat-tab" role="group" aria-label={ui("heat")}>
              {heats.map(({ h, name: label, className }) => (
                <button key={h} type="button" aria-pressed={v.heat === h} onClick={() => g("heat", { heat: h })} className={className}>
                  {h === 3 && <Flame aria-hidden="true" />}
                  {label}
                </button>
              ))}
            </span>
          ) : (
            <span className="td-heat" data-heat={v.heat}>
              {v.heat > 1 && <Flame aria-hidden="true" />}
              {heats[v.heat - 1].name}
            </span>
          )}
          {addCards}
          {v.limits && (
            <button type="button" className="btn btn-quiet btn-sm td-more" onClick={() => setMoreOpen(true)} aria-label={zh ? "我的底线和这局小结" : "My limits and the recap"}>
              <Ellipsis aria-hidden="true" />
            </button>
          )}
        </div>

        <div ref={stage} className="td-stage" inert={showing || undefined}>
          <TruthTable
            seats={ring}
            slots={count}
            rotation={table.rotation}
            heat={v.heat}
            dry={custom}
            lang={lang}
            picked={v.phase === "card" || choosing ? v.chosen : null}
            pop={pop}
            onBonk={() => {
              if (sound) truthSfx.bonk();
              haptic(chosenMe ? [18, 40, 18] : 12);
              rise();
            }}
            behind={showing}
            grab={mySpin && !table.spinning}
            handlers={hands}
            cheer={cheer}
          />
        </div>
        <div className="td-hint" aria-live="polite">
          {!mySpin || table.spinning ? null : nudged ? (zh ? "再用力一点" : "Harder than that") : zh ? "拨一下瓶子，或点一下" : "Flick the bottle, or tap it"}
        </div>

        <div ref={scene} className="td-scene" aria-live="polite" data-kind={open ? kind : undefined}>
          {showing && (
            <WhoUp
              ref={carry}
              place={place}
              name={name}
              face={
                (chosenSeat && photoOf(chosenSeat, 104)) ?? (
                  <Dumpling color={seatColor(Math.max(0, chosenAt))} face={fating ? "near" : !open || kind === "truth" ? "picked" : kind === "dare" ? "phew" : "idle"} />
                )
              }
            >
              {v.rand && (
                <Pill icon={Dices} tone="neutral">
                  {zh ? "听天由命" : "Left to chance"}
                </Pill>
              )}
              {v.own && <Pill tone="warning">{zh ? "大家出的" : "From the table"}</Pill>}
            </WhoUp>
          )}
          {showing && !open && (
            <TruthPicks lang={lang} slots={slots} onPick={chosenMe && v.phase === "choose" ? (k) => g("pick", { kind: k }) : undefined} fate={fating ? (kind as "truth" | "dare") : null} onFate={() => setFated(true)} />
          )}
          <AnimatePresence>
            {open && (v.prompt || secret) && (
              <TruthCard
                key={cardKey}
                ref={card}
                kind={kind}
                heat={v.heat}
                lang={lang}
                from={flown.current.from}
                text={v.prompt ? (v.own ? v.prompt.zh : tr(v.prompt)) : ""}
                yes={doneWord}
                no={zh ? "认罚" : "I'll pay"}
                onSwipe={secret || !chosenMe ? undefined : (dir) => (dir > 0 ? done() : pass())}
                waits
                corner={
                  chosenMe && v.swapLeft && !v.named && !asked ? (
                    <span className="td-corner">
                      <button type="button" className="td-swap" onClick={() => g("swap")} aria-label={zh ? "换一张（每局一次）" : "Swap it (once a game)"}>
                        <RefreshCw aria-hidden="true" />
                        {zh ? "换一张" : "Swap"}
                      </button>
                    </span>
                  ) : undefined
                }
                note={v.kind === "dare" && v.prompt && saysNo(v.prompt.zh) ? tr(SAY_NO) : undefined}
                foot={seconds !== null && v.prompt ? <TruthFuse key={v.prompt.zh} seconds={seconds} lang={lang} /> : undefined}
              >
                {secret ? whisper : undefined}
              </TruthCard>
            )}
          </AnimatePresence>
        </div>

        <div className="td-dock" data-kind={open ? kind : undefined}>
          {buttons}
        </div>
      </div>

      <TruthOwn
        open={ownOpen}
        onClose={() => setOwnOpen(false)}
        lang={lang}
        counts={slips}
        onAdd={(k, text) => g("add", { kind: k, text })}
        onClear={isHost ? () => g("clearOwn") : undefined}
      />
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} lang={lang} title={zh ? "更多" : "More"}>
        <div className="own-ways">
          <Button
            tone="quiet"
            block
            icon={ShieldCheck}
            onClick={() => {
              setMoreOpen(false);
              setLimitsOpen(true);
            }}
          >
            {(zh ? "我的底线" : "My limits") + (mine.length ? ` (${mine.length})` : "")}
          </Button>
          <Button
            tone="quiet"
            block
            icon={Trophy}
            onClick={() => {
              setMoreOpen(false);
              setRecapOpen(true);
            }}
          >
            {zh ? "这局小结" : "Recap"}
          </Button>
        </div>
      </Sheet>
      <TruthLimits open={limitsOpen} onClose={() => setLimitsOpen(false)} lang={lang} limits={mine} onChange={setMyLimits} />
      <Sheet open={recapOpen} onClose={() => setRecapOpen(false)} lang={lang} title={zh ? "这局小结" : "This game so far"}>
        <TruthRecap lang={lang} people={people} picked={v.picked ?? {}} tally={v.tally ?? {}} penalties />
      </Sheet>
    </NetFrame>
  );
}
