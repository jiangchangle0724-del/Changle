import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import {
  BOARD,
  BOARD_SIZE,
  CAIRO,
  CITY_AT,
  JOURNEY_CARDS,
  ROUTE_SPACES,
  TRASH_QUIZ,
  activePlayers,
  canBuildFree,
  canSell,
  groupAt,
  priceOf,
  raisePlan,
  rentAt,
  type Action,
  type Pending,
} from "../../engine";
import { TIMING, type RoomView } from "../../room/protocol";
import { colon, getLang, groupName, money, spaceName, t, tx, type Key } from "../i18n";
import { BUZZ, allowShake, buzz, onShake } from "../controls";
import { reducedMotion } from "../motion";
import { prefs } from "../prefs";
import { send } from "../store";
import { Btn, Countdown, HapticBtn, SeatChip, moneyOrHidden, seatName, teamOf, useCountdown, useShakeState } from "./common";
import { Fuse, PlacePic, SetDots, TeamPick, Where, otherName, wouldComplete } from "./AskParts";
import { Deeds } from "./Deeds";
import { FaceRing } from "./Hud";
import { isNew, tell } from "./Tip";
import { canBuildNow, nothingLeft } from "./tips";
import { sfx } from "../sound";
import { startThrow, useHold } from "./throwing";
import { SambaLesson, useDanceClock } from "./Samba";
import { quizItemText } from "./feedText";
import { IdleNote, useIdleWarn, type IdleWarn } from "./TurnClock";
import { LocalMoney } from "./Local";
import { CloseIcon, DiceIcon, NextIcon } from "./icons";
import { cardThisTurn } from "./Moments";

/** One line saying what the table is waiting for (for people who aren't deciding, and the big screen). */
export function pendingSummary(v: RoomView): string {
  const g = v.game!;
  const s = g.s;
  const pd = s.pending;
  if (!pd) return "";
  const name = (seat: number) => seatName(v, seat);
  // Who is deciding, and the question they see (without the small print in brackets at its end).
  const asks = (who: number, key: Key, vars?: Record<string, string | number>, of = "") =>
    `${name(who)} · ${of}${t(key, vars).replace(/\s*[（(][^（）()]*[）)]$/, "")}`;
  // (a city's question comes after its rule's name, as on the card it's asked on)
  const city = CITY_AT["at" in pd && typeof pd.at === "number" ? pd.at : (s.ps[s.turn]?.pos ?? -1)];
  const rule = city ? `${tx(city.rule.title)}${colon()}` : "";
  switch (pd.k) {
    case "permit":
      return asks(pd.who, "permitAsk");
    case "card-route":
      return asks(pd.who, "pickRoute");
    case "card-player":
      return asks(pd.who, "pickPlayer");
    case "card-house":
      return asks(pd.who, pd.card === "review" ? "pickReview" : pd.card === "typhoon" ? "pickTyphoon" : "pickCash");
    case "koi":
      return asks(pd.who, "koiAsk", { rent: money(pd.rent) });
    case "tango":
      return asks(pd.who, "tangoAsk", undefined, rule);
    case "ban":
      return asks(pd.who, "banAsk", undefined, rule);
    case "dance":
      return asks(pd.who, "danceAsk", { secs: TIMING.dance / 1000 }, rule);
    case "mumbai":
      return asks(pd.who, "mumbaiAsk", undefined, rule);
    case "peek":
      return city ? `${name(pd.who)} · ${tx(city.rule.title)}` : t("waitingFor", { who: name(pd.who) });
    case "bet":
      return asks(pd.who, "betAsk", undefined, rule);
    case "jump":
      return asks(pd.who, "jumpAsk", { space: spaceName((s.ps[pd.who].pos + BOARD_SIZE / 2) % BOARD_SIZE) }, rule);
    case "reverse":
      return asks(pd.who, "reverseAsk", undefined, rule);
    case "sales":
      return asks(pd.who, "salesAsk", undefined, rule);
    case "policy":
      return asks(pd.who, "policyAsk", undefined, rule);
    case "auction":
      return t("auction", { space: spaceName(pd.at) });
    case "water":
      return rule + t("waterAsk");
    case "scores":
      return t("scoreAsk", { team: name(pd.dancer) });
    case "freeze":
      return rule + t("freezeAsk", { team: name(pd.who) });
    case "splash":
      return rule + t("splashAsk");
    case "coe":
      return rule + t("coeAsk");
    case "quiz":
      return g.quiz ? t("quizWatch", { team: name(pd.visitor), item: quizItemText(g.quiz.item) }) : "";
    case "silence":
      return t(v.game?.alone ? "silenceAlone" : "silenceTitle");
    case "buy":
      return `${name(pd.who)} · ${t("buyAsk", { space: spaceName(pd.at) })}`;
    case "barrier":
      return t("barrierAsk", { team: name(pd.visitor) });
    case "tango-reply":
      return `${name(pd.who)} · ${t("tangoReply", { from: name(pd.from) })}`;
    case "bags":
      return t("claimWatch", { team: name(pd.who), from: name(pd.from) });
    case "debt":
      return `${name(pd.who)} · ${t("debtTitle", { amount: money(pd.amount), cash: moneyOrHidden(s.ps[pd.who].cash) })}`;
    default:
      return t("waitingFor", { who: name((pd as { who: number }).who) });
  }
}

/** Whether all there is to do is press one button (throw, end the turn): the big round one in the middle
 * of the bar, no card over the table. (A card drawn this turn is still to be read: that takes a card.) */
export function isBare(v: RoomView): boolean {
  const g = v.game!;
  const pd = g.s.pending;
  if (!pd || g.paused || g.auction || g.quiz || cardThisTurn(v)) return false;
  return (pd.k === "roll" && !pd.jail && v.you.seats.includes(pd.who)) || (pd.k === "end" && v.you.seats.includes(pd.who));
}

/** Questions that carry their own heading, or have no city behind them. */
const PLAIN = ["roll", "end", "buy", "debt", "koi", "permit", "card-route", "card-player", "card-house", "tango-reply"];
const SIMULTANEOUS = ["water", "scores", "freeze", "splash", "coe"];

/**
 * Whether `key` has stayed the same for a moment. A question that has just come up takes no taps until
 * then, so the second half of a quick double tap on the button before it can't answer it.
 */
function useSettled(key: unknown, ms = 350) {
  const [settled, setSettled] = useState<unknown>(undefined);
  useEffect(() => {
    const t = setTimeout(() => setSettled(key), ms);
    return () => clearTimeout(t);
  }, [key]);
  return settled === key;
}

/** `live`: the player is looking at it, with nothing else up (the turn may end by itself then). `up`: the card is. */
export function Decision({ v, live = true, up = true }: { v: RoomView; live?: boolean; up?: boolean }) {
  const g = v.game!;
  const acting = v.you.seats.find((x) => g.mustAct.includes(x));
  // Each question of ours comes in fresh (its own state, its slide-in) and settles before it takes a
  // tap. While we only watch, the panel stays put, so its live updates are read out.
  const key = acting === undefined ? "watch" : `${g.decision}:${acting}`;
  // (A card settles as it comes up, however long it has been waiting for that: the question is known while its move still
  // plays, and a tap to skip the move, and another, found a choice under it. The round button is live at once.)
  const settled = useSettled(isBare(v) ? key : `${key}|${up}`);
  // One answer per decision and team: a quick second tap would only come back as "too late". (A
  // refused answer can be tried again after a moment.)
  const sent = useRef({ key: "", at: 0 });
  const act = (a: Action) => {
    if (sent.current.key === key && performance.now() - sent.current.at < 1500) return;
    sent.current = { key, at: performance.now() };
    buzz(BUZZ.tap);
    send({ t: "act", d: g.decision, a, seat: acting });
  };
  // (the turn clock's last 15 seconds, at the top of the question it's about)
  const idle = useIdleWarn(v);
  return (
    <div key={key} class={settled ? "settle" : "settle settling"}>
      <Panel v={v} acting={acting} act={act} idle={idle} live={live && settled} />
    </div>
  );
}

function Panel({ v, acting, act, idle, live }: { v: RoomView; acting: number | undefined; act: (a: Action) => void; idle: IdleWarn | null; live: boolean }) {
  const g = v.game!;
  const s = g.s;
  const pd = s.pending;
  const mine = v.you.seats;
  if (g.paused) return <div class="decide waiting">{t("paused")}</div>;
  if (!pd) return null;
  if (pd.k === "auction" && g.auction) return <AuctionPanel v={v} />;
  if (pd.k === "quiz" && g.quiz) return <QuizPanel v={v} />;
  if (pd.k === "silence") return <SilencePanel v={v} acting={acting} act={act} pd={pd} />;
  if (acting === undefined) return <Waiting v={v} idle={idle} />;
  // (a question of a city's comes under its picture and its rule's name; one about the player's own
  // money or cards, or that says all of it itself, doesn't)
  const from = "at" in pd && typeof pd.at === "number" ? pd.at : s.ps[s.turn]?.pos;
  const where =
    pd.k === "roll" && pd.jail ? <Where at={s.ps[acting].pos} note={t("jailNote")} /> : !PLAIN.includes(pd.k) && from !== undefined && CITY_AT[from] ? <Where at={from} /> : null;
  // (several teams on this phone: whose question it is)
  const shared = mine.length > 1;
  return (
    <div class="decide" data-kind={pd.k}>
      {(where || shared) && (
        <div class="ask-top">
          {where}
          {shared && (
            <p class="acting">
              <FaceRing color={teamOf(v, acting)?.color ?? 0} size={34} p={null} />
              <b>{seatName(v, acting)}</b>
            </p>
          )}
        </div>
      )}
      {idle && <IdleNote v={v} warn={idle} />}
      <Ask v={v} pd={pd} seat={acting} act={act} live={live} />
      {SIMULTANEOUS.includes(pd.k) && <Votes v={v} />}
    </div>
  );
}

/** The throw: a tap throws the dice; a finger that stays down has them in the hand first, rattling, and lifts to throw. */
function ThrowBtn({ roll, hero, children }: { roll: () => void; hero?: boolean; children: ComponentChildren }) {
  const { down, tap } = useHold(roll, () => (prefs.holdSaid = HOLD_SAID));
  return (
    <HapticBtn kind="primary" wide hero={hero} onClick={tap} onDown={down}>
      {children}
    </HapticBtn>
  );
}
/** …which a few throws say, once the shaking has been said, until it's been tried. */
const HOLD_SAID = 3;
function HoldHint() {
  const [say] = useState(() => prefs.holdSaid < HOLD_SAID && !isNew("throw"));
  useEffect(() => {
    if (say) prefs.holdSaid += 1;
  }, []);
  return say ? <span class="shake-hint">{t("holdHint")}</span> : null;
}

/** The first few throws on a phone say it can be shaken; after that it's known (and in the menu). */
const SHAKE_SAID = 3;
/**
 * Shake the phone to roll: listening while the roll is up. Before that, a tap on "turn on", from which
 * an iPhone asks whether the page may feel motion; and where the phone said no (or asked nothing), how
 * to let it ask again, open at once after a tap that didn't work.
 */
function ShakeToRoll({ roll }: { roll: () => void }) {
  const state = useShakeState();
  const [tried, setTried] = useState(false);
  // (not on the very first throw: one thing at a time)
  const [say] = useState(() => prefs.shakeSaid < SHAKE_SAID && !isNew("throw"));
  useEffect(() => {
    if (say && state !== "off") prefs.shakeSaid += 1;
  }, []);
  const latest = useRef(roll);
  latest.current = roll;
  useEffect(() => onShake(() => latest.current()), [state]);
  // (straight from the tap: nothing may come before the question, or an iPhone won't ask it)
  const ask = () => void allowShake().then((s) => setTried(s !== "on"));
  if (state === "off" || (!say && !tried)) return <HoldHint />;
  if (state === "on") return <span class="shake-hint">{t("shakeHint")}</span>;
  if (state === "ask" && !tried)
    return (
      <Btn kind="ghost" class="shake-ask" onClick={ask}>
        {t("shakeEnable")}
      </Btn>
    );
  return (
    <details class="shake-no" open={tried}>
      <summary>{t("shakeNo")}</summary>
      <p>{t("shakeFix")}</p>
      <Btn kind="ghost" onClick={ask}>
        {t("shakeAgain")}
      </Btn>
    </details>
  );
}

/**
 * Rio's judges: the 1 to 10 buttons light up once the dance is over (the vote's 25 s start then). Until
 * then the lesson plays small above them: the dancing team getting ready, the countdown, the dance.
 */
function Scores({ v, dancer, act }: { v: RoomView; dancer: number; act: (a: Action) => void }) {
  const dance = useDanceClock(v);
  const dancing = dance !== null && !dance.over;
  // (a computer dances a short one, and nobody has to see it out: a score can be given at once)
  const early = dancing && dance.short;
  // (the one-phone demo: this phone is the dancing team's too, and shows the lesson full screen over
  // these buttons until it's over; a second teacher dancing unseen under it would only cost frames)
  const covered = dancing && v.you.seats.includes(dance.seat);
  return (
    <>
      {dance && !covered && <SambaLesson v={v} size="small" />}
      <p class="ask">{dancing && !early ? t("sambaWatch", { team: seatName(v, dancer) }) : t("scoreAsk", { team: seatName(v, dancer) })}</p>
      <div class="choices grid5">
        {Array.from({ length: 10 }, (_, i) => (
          <Btn key={i} disabled={dancing && !early} onClick={() => act({ score: i + 1 })}>
            {i + 1}
          </Btn>
        ))}
      </div>
    </>
  );
}

function Votes({ v }: { v: RoomView }) {
  const g = v.game!;
  const total = g.answered.length + g.mustAct.length;
  return (
    <p class="votes">
      {t("answered", { n: g.answered.length, total })} · <Countdown until={g.deadline} />
    </p>
  );
}

function Waiting({ v, idle }: { v: RoomView; idle?: IdleWarn | null }) {
  const g = v.game!;
  const pd = g.s.pending!;
  const simultaneous = SIMULTANEOUS.includes(pd.k);
  return (
    <div class="decide waiting" aria-live="polite">
      <p>{pendingSummary(v)}</p>
      {idle && <IdleNote v={v} warn={idle} />}
      {simultaneous && <Votes v={v} />}
      {!simultaneous && g.mustAct.length > 0 && (
        <p class="muted">
          {g.mustAct.map((seat) => (
            <SeatChip key={seat} v={v} seat={seat} small />
          ))}
        </p>
      )}
    </div>
  );
}

function Choices<T>({ items, label, pick }: { items: T[]; label: (x: T) => string | preact.JSX.Element; pick: (x: T) => void }) {
  return (
    <div class="choices">
      {items.map((x, i) => (
        <Btn key={i} onClick={() => pick(x)}>
          {label(x)}
        </Btn>
      ))}
    </div>
  );
}

/** A city, a route or a service to buy: what it is, what it costs and what's left after, what it brings
 * in, how its set stands. */
function Buy({ v, at, price, seat, act }: { v: RoomView; at: number; price: number; seat: number; act: (a: Action) => void }) {
  const s = v.game!.s;
  const me = s.ps[seat];
  const city = CITY_AT[at];
  const r = city ? s.cfg.rents[city.id] : null;
  const route = BOARD[at].k === "route";
  const left = me.cash - price;
  const set = wouldComplete(s, seat, at);
  // (the very first city: what buying one is for, in place of its rule)
  const [first] = useState(() => isNew("buy"));
  useEffect(() => {
    if (first) return () => tell("buy");
  }, []);
  return (
    <>
      <div class="buy">
        <PlacePic at={at} />
        <p class="buy-name">
          <b>{spaceName(at)}</b>
          {otherName(at) && <small>{otherName(at)}</small>}
        </p>
        <SetDots v={v} at={at} />
        {/* (in dollars it's on the button; here, what it would be there) */}
        <p class="buy-price">
          <b class="num">{money(price)}</b>
          <LocalMoney city={city?.id} n={price} />
        </p>
        <p class="buy-rent">
          {r ? t("rentRange", { a: money(r[0]), b: money(r[6]) }) : route ? t("routeRent", { list: s.cfg.routeRent.map(money).join(" / ") }) : t("serviceRent", { a: s.cfg.serviceTimes[0], b: s.cfg.serviceTimes[1] })}
        </p>
      </div>
      {set ? (
        <p class="buy-tip gold">{t("completesSet", { set: groupName(groupAt(at)!) })}</p>
      ) : first ? (
        <p class="buy-tip lit">{t("tip_buy")}</p>
      ) : (
        city && (
          <p class="buy-tip">
            <b>{tx(city.rule.title)}</b>
            {colon()}
            {tx(city.rule.text)}
          </p>
        )
      )}
      <div class="choices answers">
        <Btn onClick={() => act({ yes: false })}>{t("buyNo")}</Btn>
        <HapticBtn kind="primary" disabled={left < 0} onClick={() => act({ yes: true })}>
          <span class="two">
            <span>{t("buyYes", { price: money(price) })}</span>
            <small>{left < 0 ? t("shortBy", { amount: money(-left) }) : price !== priceOf(s, at) ? t("pointsNote") : t("leftAfter", { amount: money(left) })}</small>
          </span>
        </HapticBtn>
      </div>
    </>
  );
}

/**
 * More to pay than there is in cash. The way out is worked out (engine/helper.ts raisePlan: what to
 * mortgage or sell so that the least is lost) and one button does it and pays; whoever would rather
 * choose opens their cities. Only when all of it wouldn't be enough is there going broke.
 */
function Debt({ v, amount, to, seat, act }: { v: RoomView; amount: number; to: number; seat: number; act: (a: Action) => void }) {
  const s = v.game!.s;
  const cash = s.ps[seat].cash;
  const [own, setOwn] = useState(false);
  const [sure, setSure] = useState(false);
  const sureSettled = useSettled(sure);
  const plan = raisePlan(s, seat, amount);
  const sells = plan.ops.filter((x) => x.k === "sell").length;
  const pledged = plan.ops.filter((x) => x.k === "mortgage").map((x) => spaceName(x.at));
  const zh = getLang() === "zh";
  const steps = [sells > 0 && (sells === 1 ? t("raiseSellOne") : t("raiseSell", { n: sells })), pledged.length > 0 && t("raiseMortgage", { list: pledged.join(zh ? "、" : ", ") })];
  const line = steps.filter(Boolean).join(zh ? "，" : ", ");
  const how = line.slice(0, 1).toUpperCase() + line.slice(1);
  const covered = cash >= amount;
  const broke = (
    <Btn kind="danger" onClick={() => setSure(true)}>
      {t("goBroke")}
    </Btn>
  );
  return (
    <>
      <p class="ask">{to >= 0 ? t("debtTo", { amount: money(amount), team: seatName(v, to) }) : t("debtBank", { amount: money(amount) })}</p>
      <div class="debt-way" style={{ "--have": Math.max(0, Math.min(1, cash / amount)) }}>
        <i />
        <span>{t("debtHave", { cash: money(cash) })}</span>
        <b>{covered ? t("debtEnough") : t("shortBy", { amount: money(amount - cash) })}</b>
      </div>
      {!covered && !own && <p class="buy-tip">{plan.enough ? how : t("raiseNot", { amount: money(plan.cash) })}</p>}
      {sure ? (
        <div class={sureSettled ? "confirm" : "confirm settling"} role="alertdialog" aria-label={t("confirmBroke")}>
          <p>{t("confirmBroke")}</p>
          <div class="choices">
            <Btn onClick={() => setSure(false)}>{t("keepPlaying")}</Btn>
            <Btn kind="danger" onClick={() => act({ bankrupt: true })}>
              {t("confirmBrokeYes")}
            </Btn>
          </div>
        </div>
      ) : covered ? (
        <div class="choices answers">
          <HapticBtn kind="primary" onClick={() => act({ pay: true })}>
            {t("pay", { amount: money(amount) })}
          </HapticBtn>
        </div>
      ) : plan.enough ? (
        <div class="choices answers">
          <Btn aria-expanded={own} onClick={() => setOwn(!own)}>
            {own ? t("raiseBack") : t("raiseOwn")}
          </Btn>
          <HapticBtn kind="primary" onClick={() => act({ raise: true })}>
            <span class="two">
              <span>{t("raiseDo")}</span>
              <small>{t("leftAfterPay", { amount: money(plan.cash - amount) })}</small>
            </span>
          </HapticBtn>
        </div>
      ) : (
        <div class="choices answers">{broke}</div>
      )}
      {own && !covered && (
        <>
          <p class="hint">{t("raiseOwnHint")}</p>
          <Deeds v={v} seat={seat} />
          {!sure && broke}
        </>
      )}
    </>
  );
}

/** How long the end of a turn with nothing left to do waits before it goes by itself (ms). */
const END_MS = 2600;

/**
 * The end of the turn: the big round button. With nothing left to do (ui/tips.ts nothingLeft) the ring
 * round it runs down and the turn ends by itself; a touch anywhere else on the screen stops it, and
 * then it waits to be pressed.
 */
function EndTurn({ v, seat, act, live }: { v: RoomView; seat: number; act: (a: Action) => void; live: boolean }) {
  const g = v.game!;
  const [stopped, setStopped] = useState(false);
  const offers = g.trades.filter((o) => o.to === seat || o.from === seat).length;
  const going = live && !stopped && prefs.autoEnd && !g.paused && nothingLeft(g.s, seat, offers);
  const latest = useRef(act);
  latest.current = act;
  const button = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!going) return;
    const id = window.setTimeout(() => !document.hidden && latest.current({}), END_MS);
    const stop = (e: Event) => {
      if (!button.current?.contains(e.target as Node)) setStopped(true);
    };
    addEventListener("pointerdown", stop, true);
    addEventListener("keydown", stop, true);
    return () => {
      clearTimeout(id);
      removeEventListener("pointerdown", stop, true);
      removeEventListener("keydown", stop, true);
    };
  }, [going]);
  return (
    <div class="end-turn" ref={button}>
      <Btn kind="primary" wide class="hero" onClick={() => act({})}>
        <span class="hero-in">
          <NextIcon size={28} />
          <span>{t("endTurn")}</span>
        </span>
      </Btn>
      {going && (
        <svg class="end-ring" viewBox="0 0 100 100" aria-hidden="true" style={{ "--end": `${END_MS}ms` }}>
          <circle cx="50" cy="50" r="47" pathLength={1} />
        </svg>
      )}
    </div>
  );
}

function Ask({ v, pd, seat, act, live }: { v: RoomView; pd: Pending; seat: number; act: (a: Action) => void; live: boolean }) {
  const g = v.game!;
  const s = g.s;
  const me = s.ps[seat];
  const others = activePlayers(s).filter((q) => q !== seat);
  const name = (q: number) => seatName(v, q);
  switch (pd.k) {
    case "roll": {
      const waiver = me.keep.some((c) => c === "waiver" || c === "waiver2");
      // The dice leave the hand at once: tumbling on the board, a click and a tick, before the server answers.
      const throwDice = (a: Action) => {
        startThrow();
        sfx.tap();
        act(a);
      };
      const roll = () => throwDice(pd.jail ? { how: "roll" } : {});
      // (no "your turn" line: the banner over the board says it)
      return (
        <>
          {pd.jail ? (
            <>
              <ThrowBtn roll={roll}>{t("rollJail")}</ThrowBtn>
              <Btn wide onClick={() => act({ how: "pay" })}>
                {t("payOut")}
              </Btn>
              {waiver && (
                <Btn wide onClick={() => act({ how: "waiver" })}>
                  {t("useWaiver")}
                </Btn>
              )}
            </>
          ) : (
            <ThrowBtn hero roll={roll}>
              {/* (one item in the button's grid: held down, its die rattles with the ones in the hand, hud.css) */}
              <span class="hero-in">
                <span class="roll-die">
                  <DiceIcon />
                </span>
                <span>{t("roll")}</span>
              </span>
            </ThrowBtn>
          )}
          {me.jetlag && <p class="muted">{t("jetlag")}</p>}
          {/* (one line under the dice where they fit: shaking, and where building is) */}
          <div class="roll-more hint">
            <ShakeToRoll roll={roll} />
            {canBuildNow(s, seat) && <span>{t("manageFirst")}</span>}
          </div>
        </>
      );
    }
    case "end":
      return (
        <>
          <EndTurn v={v} seat={seat} act={act} live={live} />
          {canBuildNow(s, seat) && <p class="hint center">{t("manageFirst")}</p>}
        </>
      );
    case "permit": {
      const at = (d: number) => spaceName((((me.pos + pd.steps + d) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE);
      return (
        <>
          <p class="ask">{t("permitAsk")}</p>
          <div class="choices col">
            <Btn onClick={() => act({ delta: -1 })}>{t("permitLess", { space: at(-1) })}</Btn>
            <Btn kind="primary" onClick={() => act({ delta: 0 })}>
              {t("permitSame", { space: at(0) })}
            </Btn>
            <Btn onClick={() => act({ delta: 1 })}>{t("permitMore", { space: at(1) })}</Btn>
          </div>
        </>
      );
    }
    case "buy":
      return <Buy v={v} at={pd.at} price={pd.price} seat={seat} act={act} />;
    case "debt":
      return <Debt v={v} amount={pd.amount} to={pd.to} seat={seat} act={act} />;
    case "card-route":
      return (
        <>
          <p class="ask">{t("pickRoute")}</p>
          <div class="choices pairs">
            {ROUTE_SPACES.map((at) => {
              const { owner } = s.deeds[at]!;
              return (
                <Btn key={at} onClick={() => act({ at })}>
                  <span class="two">
                    <span>{spaceName(at)}</span>
                    <small>{owner >= 0 ? name(owner) : money(priceOf(s, at))}</small>
                  </span>
                </Btn>
              );
            })}
          </div>
        </>
      );
    case "card-player":
      return (
        <>
          <p class="ask">{t("pickPlayer")}</p>
          <TeamPick v={v} seats={others} pick={(q) => act({ player: q })} />
        </>
      );
    case "card-house": {
      const options = s.deeds
        .map((d, at) => ({ d, at }))
        .filter(({ d, at }) => d && d.owner === seat && (pd.card === "review" ? canBuildFree(s, seat, at) : canSell(s, seat, at) && at !== CAIRO))
        .map((x) => x.at);
      const key: Key = pd.card === "review" ? "pickReview" : pd.card === "typhoon" ? "pickTyphoon" : "pickCash";
      return (
        <>
          <p class="ask">{t(key)}</p>
          <Choices items={options} label={spaceName} pick={(at) => act({ at })} />
        </>
      );
    }
    case "koi":
      return (
        <>
          <p class="ask">{t("koiAsk", { rent: money(pd.rent) })}</p>
          <div class="choices">
            <Btn kind="primary" onClick={() => act({ yes: true })}>
              {t("useIt")}
            </Btn>
            <Btn onClick={() => act({ yes: false })}>{t("keepIt")}</Btn>
          </div>
        </>
      );
    case "water":
      return (
        <>
          <p class="ask">{t("waterAsk")}</p>
          <div class="choices">
            <Btn onClick={() => act({ use: false })}>{t("save_water")}</Btn>
            <Btn onClick={() => act({ use: true })}>{t("use_water")}</Btn>
          </div>
        </>
      );
    case "tango":
      return (
        <>
          <p class="ask">{t("tangoAsk")}</p>
          <TeamPick v={v} seats={others} sub={(q) => t("standsAt", { space: spaceName(s.ps[q].pos) })} pick={(q) => act({ partner: q })} />
          <div class="choices answers">
            <Btn onClick={() => act({ partner: null })}>{t("noTango")}</Btn>
          </div>
        </>
      );
    case "tango-reply":
      return (
        <>
          <p class="ask">{t("tangoReply", { from: name(pd.from) })}</p>
          <p class="muted">
            {spaceName(s.ps[pd.from].pos)} ⇄ {spaceName(me.pos)}
          </p>
          <div class="choices">
            <Btn kind="primary" onClick={() => act({ yes: true })}>
              {t("accept")}
            </Btn>
            <Btn onClick={() => act({ yes: false })}>{t("refuse50")}</Btn>
          </div>
        </>
      );
    case "ban":
      return (
        <>
          <p class="ask">{t("banAsk")}</p>
          <Choices items={[0, 1, 2]} label={(p) => t("banPair", { a: 2 * p + 1, b: 2 * p + 2 })} pick={(pair) => act({ pair })} />
        </>
      );
    case "dance":
      return (
        <>
          <p class="ask">{t("danceAsk", { secs: TIMING.dance / 1000 })}</p>
          <div class="choices">
            <HapticBtn kind="primary" onClick={() => act({ yes: true })}>
              {t("dance")}
            </HapticBtn>
            <Btn onClick={() => act({ yes: false })}>{t("noDance")}</Btn>
          </div>
        </>
      );
    case "scores":
      return <Scores v={v} dancer={pd.dancer} act={act} />;
    case "mumbai":
      return <Mumbai v={v} seat={seat} act={act} />;
    case "peek":
      return <Peek cards={g.peek ?? []} act={act} />;
    case "bet": {
      const max = Math.min(200, me.cash);
      const amounts = [50, 100, 150, 200].filter((x) => x <= max);
      return (
        <>
          <p class="ask">{t("betAsk")}</p>
          <div class="choices sums">
            {amounts.map((n) => (
              <Btn key={n} onClick={() => act({ bet: n })}>
                {money(n)}
              </Btn>
            ))}
          </div>
          <div class="choices answers">
            <Btn onClick={() => act({ bet: 0 })}>{t("betNone")}</Btn>
          </div>
        </>
      );
    }
    case "freeze": {
      const owner = s.deeds[pd.at]!.owner;
      return (
        <>
          <p class="ask">{t("freezeAsk", { team: name(pd.who) })}</p>
          <p class="muted">
            {spaceName(pd.at)} · {money(rentAt(s, pd.at, 0))} → {money(s.cfg.rents[CITY_AT[pd.at]!.id][0])} · {t("owner")} {owner >= 0 ? name(owner) : ""}
          </p>
          <div class="choices">
            <Btn onClick={() => act({ yes: true })}>{t("yesVote")}</Btn>
            <Btn onClick={() => act({ yes: false })}>{t("noVote")}</Btn>
          </div>
        </>
      );
    }
    case "jump":
      return (
        <>
          <p class="ask">{t("jumpAsk", { space: spaceName((me.pos + BOARD_SIZE / 2) % BOARD_SIZE) })}</p>
          <div class="choices">
            <Btn kind="primary" onClick={() => act({ yes: true })}>
              {t("jump")}
            </Btn>
            <Btn onClick={() => act({ yes: false })}>{t("stay")}</Btn>
          </div>
        </>
      );
    case "splash":
      return (
        <>
          <p class="ask">{t("splashAsk")}</p>
          <TeamPick v={v} seats={others} pick={(q) => act({ target: q })} />
        </>
      );
    case "reverse":
      return (
        <>
          <p class="ask">{t("reverseAsk")}</p>
          <div class="choices">
            <Btn onClick={() => act({ yes: true })}>{t("reverse")}</Btn>
            <Btn onClick={() => act({ yes: false })}>{t("keepOrder")}</Btn>
          </div>
        </>
      );
    case "coe":
      return <SealedBid cash={me.cash} act={act} />;
    case "barrier":
      return (
        <>
          <p class="ask">{t("barrierAsk", { team: name(pd.visitor) })}</p>
          <div class="choices">
            <Btn kind="primary" disabled={me.cash < 50} onClick={() => act({ yes: true })}>
              {t("raise")}
            </Btn>
            <Btn onClick={() => act({ yes: false })}>{t("noRaise")}</Btn>
          </div>
        </>
      );
    case "sales":
      return (
        <>
          <p class="ask">{t("salesAsk")}</p>
          <div class="choices">
            <Btn onClick={() => act({ yes: true })}>{t("callSales")}</Btn>
            <Btn onClick={() => act({ yes: false })}>{t("notNow")}</Btn>
          </div>
        </>
      );
    case "policy":
      return (
        <>
          <p class="ask">{t("policyAsk")}</p>
          <div class="choices">
            <Btn onClick={() => act({ yes: true })}>{t("buyPolicy")}</Btn>
            <Btn onClick={() => act({ yes: false })}>{t("notNow")}</Btn>
          </div>
        </>
      );
    default:
      return <p>{pd.k}</p>;
  }
}

function Mumbai({ v, seat, act }: { v: RoomView; seat: number; act: (a: Action) => void }) {
  const s = v.game!.s;
  const [from, setFrom] = useState<number | null>(null);
  const froms = s.deeds.map((d, at) => ({ d, at })).filter(({ d, at }) => d && d.owner === seat && canSell(s, seat, at)).map((x) => x.at);
  const tos =
    from === null
      ? []
      : s.deeds
          .map((d, at) => ({ d, at }))
          .filter(({ d, at }) => {
            if (!d || d.owner !== seat || at === from) return false;
            const copy: typeof s = JSON.parse(JSON.stringify(s));
            copy.deeds[from]!.houses -= 1;
            return canBuildFree(copy, seat, at);
          })
          .map((x) => x.at);
  return (
    <>
      <p class="ask">{t("mumbaiAsk")}</p>
      <p class="muted">{t("mumbaiFrom")}</p>
      <Choices items={froms} label={(at) => `${from === at ? "✓ " : ""}${spaceName(at)}`} pick={setFrom} />
      {from !== null && (
        <>
          <p class="muted">{t("mumbaiTo")}</p>
          <Choices items={tos} label={spaceName} pick={(to) => act({ from, to })} />
        </>
      )}
      <Btn def onClick={() => act({})}>
        {t("noMove")}
      </Btn>
    </>
  );
}

/**
 * The next Journey cards, in the order they'll be drawn. One tapped goes to the front, the next one
 * tapped after it; one already in its place, tapped again, is taken out of it (and those after it).
 * `cards` are indexes into the Journey deck.
 */
function Peek({ cards, act }: { cards: number[]; act: (a: Action) => void }) {
  const [{ order, set }, setState] = useState({ order: cards, set: 0 });
  // (the rows slide to where they now belong)
  const list = useRef<HTMLOListElement>(null);
  const tops = useRef(new Map<number, number>());
  const rows = () => Array.from(list.current?.children ?? []) as HTMLElement[];
  const pick = (c: number) => {
    sfx.tap();
    tops.current = new Map(rows().map((el, i) => [order[i], el.offsetTop]));
    const i = order.indexOf(c);
    if (i < set) return setState({ order, set: i });
    const next = order.filter((x) => x !== c);
    next.splice(set, 0, c);
    // (the last one left is in its place with the one before it)
    setState({ order: next, set: set + 1 >= cards.length - 1 ? cards.length : set + 1 });
  };
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    rows().forEach((el, i) => {
      const dy = (tops.current.get(order[i]) ?? el.offsetTop) - el.offsetTop;
      if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    });
  }, [order]);
  return (
    <>
      <p class="ask">{t(cards.length > 1 ? "peekAsk" : "peekOne")}</p>
      <ol class="peek" ref={list}>
        {order.map((c, i) => {
          const card = JOURNEY_CARDS[c];
          return (
            <li key={c}>
              <button type="button" aria-pressed={i < set} disabled={cards.length < 2} onClick={() => pick(c)}>
                <i class="num">{i + 1}</i>
                <span>
                  <b>{tx(card.title)}</b>
                  <small>{tx(card.text)}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div class="choices answers">
        <Btn kind="primary" onClick={() => act({ order })}>
          {t("putBack")}
        </Btn>
      </div>
    </>
  );
}

/** A sum bid in secret: a few to start from, a step up or down, and in it goes. */
function SealedBid({ cash, act }: { cash: number; act: (a: Action) => void }) {
  const [amount, setAmount] = useState(Math.min(20, cash));
  const step = (d: number) => setAmount(Math.max(0, Math.min(cash, amount + d)));
  return (
    <>
      <p class="ask">{t("coeAsk")}</p>
      <p class="muted">{t("coeWhat")}</p>
      <div class="choices sums">
        {[20, 50, 100, 150].filter((n) => n <= cash).map((n) => (
          <Btn key={n} class={n === amount ? "on" : ""} onClick={() => setAmount(n)}>
            {money(n)}
          </Btn>
        ))}
      </div>
      <div class="sum-step">
        <button type="button" aria-label={t("bidLess")} disabled={amount <= 0} onClick={() => step(-10)}>
          −
        </button>
        <b class="num" aria-live="polite">
          {money(amount)}
        </b>
        <button type="button" aria-label={t("bidMore")} disabled={amount >= cash} onClick={() => step(10)}>
          +
        </button>
      </div>
      <div class="choices answers">
        <Btn onClick={() => act({ bid: 0 })}>{t("noBid")}</Btn>
        <Btn kind="primary" disabled={amount <= 0} onClick={() => act({ bid: amount })}>
          {t("bidSecret", { n: money(amount) })}
        </Btn>
      </div>
    </>
  );
}

function AuctionPanel({ v }: { v: RoomView }) {
  const g = v.game!;
  const a = g.auction!;
  const s = g.s;
  const seats = v.you.seats.filter((x) => !s.ps[x].out);
  const min = a.price === 0 ? 10 : a.price + 10;
  const team = a.leader === null ? undefined : teamOf(v, a.leader);
  return (
    <div class="decide auction" aria-live="polite">
      <div class="lot-head">
        <PlacePic at={a.at} />
        <div class="lot-in">
          <p class="lot-kind">{t("stripAuction")}</p>
          <p class="ask">{spaceName(a.at)}</p>
          <SetDots v={v} at={a.at} />
        </div>
        <div class={`lot-bid${a.leader !== null && seats.includes(a.leader) ? " ours" : ""}`}>
          {a.leader === null ? (
            <p class="muted">{t("auctionNone")}</p>
          ) : (
            <>
              <FaceRing color={team?.color ?? 0} size={36} p={null} />
              <b class="num">{money(a.price)}</b>
              <small>{seats.includes(a.leader) ? t("auctionYou") : seatName(v, a.leader)}</small>
            </>
          )}
        </div>
      </div>
      <Fuse key={`${a.price}${a.going ? "!" : ""}`} until={a.endsAt} ms={a.going ? TIMING.auctionGone : a.leader === null ? TIMING.auctionOpen : TIMING.auctionStep} />
      <div class="choices answers bidders">
        {seats.map((seat) => (
          <div class={`bids${seats.length > 1 ? " shared" : ""}`} key={seat}>
            {seats.length > 1 && <SeatChip v={v} seat={seat} small />}
            {[min, min + 40, min + 90].map((amount, i) => (
              <Btn
                key={i}
                kind={i === 0 ? "primary" : undefined}
                disabled={a.leader === seat || s.ps[seat].cash < amount}
                onClick={() => send({ t: "bid", aid: a.id, amount, seat })}
              >
                {seats.length > 1 ? money(amount) : t("bidAt", { price: money(amount) })}
              </Btn>
            ))}
            {/* (out of it: with only computers left they settle it at once, and nobody sits through the count) */}
            <Btn class="bid-pass" kind="quiet" title={t("bidPass")} disabled={a.leader === seat || a.out.includes(seat)} onClick={() => send({ t: "pass", aid: a.id, seat })}>
              {seats.length > 1 ? <CloseIcon size={20} /> : t(a.out.includes(seat) ? "bidOut" : "bidPass")}
            </Btn>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuizPanel({ v }: { v: RoomView }) {
  const g = v.game!;
  const q = g.quiz!;
  const mine = v.you.seats.includes(q.visitor);
  return (
    <div class="decide quiz" aria-live="polite">
      {CITY_AT[g.s.ps[g.s.turn]?.pos] && <Where at={g.s.ps[g.s.turn].pos} />}
      <p class="ask">{mine ? t("quizAsk", { item: quizItemText(q.item) }) : t("quizWatch", { team: seatName(v, q.visitor), item: quizItemText(q.item) })}</p>
      <p>
        <Countdown until={q.endsAt} />
      </p>
      {mine && (
        <div class="choices grid2">
          {TRASH_QUIZ.map((b, i) => (
            <Btn key={i} onClick={() => send({ t: "quiz", qid: q.id, choice: i })}>
              {tx(b.bin)}
            </Btn>
          ))}
        </div>
      )}
    </div>
  );
}

function SilencePanel({ v, acting, act, pd }: { v: RoomView; acting: number | undefined; act: (a: Action) => void; pd: Extract<Pending, { k: "silence" }> }) {
  const g = v.game!;
  const left = useCountdown(g.silenceUntil);
  const others = activePlayers(g.s).filter((q) => q !== pd.who);
  if (left !== null && left > 0)
    return (
      <div class="decide silence" aria-live="polite">
        <p class="ask">{t(g.alone ? "silenceAlone" : "silenceTitle")}</p>
        <p class="huge num">{left}</p>
        <p class="muted">{t(g.alone ? "silenceSneeze" : "silencePull")}</p>
      </div>
    );
  if (acting !== pd.who) return <Waiting v={v} />;
  return (
    <div class="decide silence">
      {CITY_AT[g.s.ps[g.s.turn]?.pos] && <Where at={g.s.ps[g.s.turn].pos} />}
      <p class="ask">{t("silenceAsk")}</p>
      <TeamPick v={v} seats={others} pick={(q) => act({ sound: q })} />
      <div class="choices answers">
        <Btn onClick={() => act({ sound: null })}>{t("nobody")}</Btn>
      </div>
    </div>
  );
}
