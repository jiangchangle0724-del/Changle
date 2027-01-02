/**
 * 流氓十三张 with everyone on their own phone (made over Dec 22): the same round table as on one phone,
 * with your own seat always at the front, so left and right on the screen are left and right in the
 * room. The light goes round to whoever's turn it is; the card drawn comes up big on every phone at
 * once and goes back by itself; whoever is next simply draws. Nothing scrolls: the line that says
 * what is on, the table, the cards being kept, and what this phone can press.
 */
import { Layers } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AV_COLORS } from "../../account/Avatar";
import { TimerArc } from "../../components/TimerArc";
import { canSnatch, CUP_ALL, MANY, paceOf, perRank, POWER_RANK, ROGUE_MS, ruleFor, type Power, type Rule } from "../../data/rogue13";
import { seatArt } from "../../games/rogueArt";
import { BigCard } from "../../games/rogueBig";
import { askOf, canShoot, Opening, releaseShot, SavePhoto, Snapshot, useEye, useViewfinder, Viewfinder, type Shot } from "../../games/rogueCamera";
import { Deck, type DeckHandle, type Spot } from "../../games/rogueDeck";
import { HouseContext } from "../../games/rogueCards";
import { CUP_HOW, cupLine, KingsCup } from "../../games/rogueCup";
import { Hand, handSpot, type Held } from "../../games/rogueHand";
import { RogueRules, RogueSetup, SetupLine, setupSays } from "../../games/rogueHouse";
import { RogueLog } from "../../games/rogueLog";
import { Faces, GardenPick, SevensStart } from "../../games/rogueParts";
import { Dial, gardenArt, GARDENS } from "../../games/rogueRound";
import { CountOff, LateSeat, PeopleGrid, RING_MAX, SeatOffer, useCountSound } from "../../games/rogueSeats";
import { ShakeHint, useShakeToShuffle } from "../../games/rogueShake";
import { warmHi } from "../../games/rogueSounds";
import { RoundTable } from "../../games/rogueTable";
import { Trio } from "../../games/rogueTrio";
import { warmCards } from "../../games/rogueWarm";
import { UI, type T } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import type { RogueView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { useReached, useRoom, useRoomEvent } from "../RoomContext";
import { usePlayers, useWatching } from "../players";
import { HostButton, useYourTurn } from "./common";
import { useCardSting, useHostOnline, useOnlineTable } from "./rogueOnline";
import { NetSnatch } from "./rogueSnatchNet";
import "../../games/GameShell.css"; // (the line above the first card and its sheet: `.game-setup`)
import "../../styles/rogue-play.css";
import "../../styles/rogue-net.css";

const t = (zh: string, en: string): T => ({ zh, en });

/** How each card plays when everyone has their own phone, by the rule's id (the classic ones, and the troublemaker's cousins). */
const ONLINE_HOW: Record<string, T> = {
  buddy: t("以后你就是小姐。谁被罚，他的手机上会多一个喊陪酒的按钮，一按你就得过去陪他喝。你自己的手机上也有“小姐”，点一下，过去说句好听的。", "From now on you’re the hostess. Whoever gets a penalty can call you from their phone, and you go over and drink with them. Your own phone has a Hostess button too: tap it to go and say something nice."),
  gardens: t("选一个园。从下一位开始，灯到谁谁说一样，说完在自己手机上按一下。", "Pick a garden. Starting with the next player, whoever the light is on names one, then taps their phone."),
  grab: t("数字一亮，所有人抢着按。两个人同时按到同一个数，两个都喝；最后没抢到的也喝。", "When the number lights up, everyone races to tap it. Two on the same number both drink; whoever is left drinks too."),
  camera: t("照相机牌在你手机上，什么时候点你挑，只能点一次。点了对准大家，镜头一开都定住。咔嚓一下，谁动了，你手机上的照片会用红笔圈出来。", "The camera card is on your phone, good for one shot, whenever you like. Tap it and point it at everyone: they hold still, click, and whoever moved is ringed in red on your photo."),
  nose: t("摸鼻子牌在你手机上，只能点一次。你一点，所有人都要在手机上摸鼻子，最慢的喝。", "The nose card is on your phone, good for one tap. Tap it and everyone must touch theirs; the slowest drinks."),
  sevens: t("大家轮流在手机上报数，遇到 7 的倍数或带 7 的要按过。", "Everyone counts in turn on their phone; on a seven, tap pass."),
  wc: t("WC 票在你手机上。别人要去厕所，点一下那张票，喝一口再去。", "The pass is on your phone. Anyone else who needs the bathroom taps it on theirs and drinks first."),
  snatch: t("WC 票在你手机上。别人点一下那张票，要么喝一口再去，要么来抢：你接招，你们俩的手机一喊“抢”就按，快的拿票。", "The pass is on your phone. Anyone else taps it on theirs and drinks first, or comes for it: take them on, and when both your phones say GO, the faster hand gets it."),
  trouble: t("神经病牌在你手机上。谁接了你的话，点那张牌，点他，他喝。", "The troublemaker card is on your phone. Whoever answers you: tap the card, touch them, and they drink."),
  question: t("问题大师牌在你手机上。谁答了你的问题，点那张牌，点他，他喝。", "The question master's card is on your phone. Whoever answers you: tap the card, touch them, and they drink."),
  rulemaker: t("规矩牌在你手机上。谁犯规了，点那张牌，点他，他喝。", "The rule's card is on your phone. Whoever breaks it: tap the card, touch them, and they drink."),
};
ONLINE_HOW.cup = CUP_HOW;
/** The rounds played off the screen: the drawer names the loser on their phone afterwards. */
const JUDGE_HOW = t("玩完了，抽牌的人在桌上点出输的人；没人输就跳过。", "Once it's played, the drawer touches whoever lost, or skips if nobody did.");

/** The same, when the host has set the table's own penalty instead of drinking. */
const ONLINE_HOW_CUSTOM: Record<string, T> = {
  buddy: t("以后你就是小姐。谁被罚，他的手机上会多一个喊陪罚的按钮，一按你就得过去陪他一起受罚。你自己的手机上也有“小姐”，点一下，过去说句好听的。", "From now on you’re the hostess. Whoever gets a penalty can call you from their phone, and you go over and take it with them. Your own phone has a Hostess button too: tap it to go and say something nice."),
  grab: t("数字一亮，所有人抢着按。两个人同时按到同一个数，两个都受罚；最后没抢到的也受罚。", "When the number lights up, everyone races to tap it. Two on the same number both take the penalty, and so does whoever is left."),
  nose: t("摸鼻子牌在你手机上，只能点一次。你一点，所有人都要在手机上摸鼻子，最慢的受罚。", "The nose card is on your phone, good for one tap. Tap it and everyone must touch theirs; the slowest takes the penalty."),
  wc: t("WC 票在你手机上。别人要去厕所，点一下那张票，受完罚再去。", "The pass is on your phone. Anyone else who needs the bathroom taps it on theirs and takes the penalty first."),
  snatch: t("WC 票在你手机上。别人点一下那张票，要么受完罚再去，要么来抢：你接招，你们俩的手机一喊“抢”就按，快的拿票。", "The pass is on your phone. Anyone else taps it on theirs and takes the penalty first, or comes for it: take them on, and when both your phones say GO, the faster hand gets it."),
  trouble: t("神经病牌在你手机上。谁接了你的话，点那张牌，点他，他受罚。", "The troublemaker card is on your phone. Whoever answers you: tap the card, touch them, and they take the penalty."),
  question: t("问题大师牌在你手机上。谁答了你的问题，点那张牌，点他，他受罚。", "The question master's card is on your phone. Whoever answers you: tap the card, touch them, and they take the penalty."),
  rulemaker: t("规矩牌在你手机上。谁犯规了，点那张牌，点他，他受罚。", "The rule's card is on your phone. Whoever breaks it: tap the card, touch them, and they take the penalty."),
};
const onlineHow = (rule: Rule, custom: boolean): T | undefined => (custom ? ONLINE_HOW_CUSTOM[rule.id] ?? ONLINE_HOW[rule.id] : ONLINE_HOW[rule.id]) ?? (rule.kind === "judge" ? JUDGE_HOW : undefined);

/** The host may move the table along when someone's phone has gone quiet this long (at once if it is asleep). */
const SLOW_MS = 12000;

export function NetRogue({ v, onLeave }: { v: RogueView; onLeave: () => void }) {
  const { me, isHost, g, nameOf, offset, pens } = useRoom();
  const { tr, lang, sound } = useStore();
  const zh = lang === "zh";
  const pen = usePenaltyText();
  const custom = pen.isCustom;
  const players = usePlayers();
  const watching = useWatching();
  const tb = useOnlineTable(v, players, custom);
  const { house, rule, up, shuffling, idle, drinking, upNext, light, held, seats, people, sat, colors } = tb;
  const drawer = v.drawer === me;
  const busy = !!v.interrupt;
  const pay = custom ? (zh ? "受罚" : "pays") : zh ? "喝" : "drinks";
  const per = perRank(!!v.quick);

  useYourTurn(upNext === me && idle && !busy);
  // the pictures this deck can turn up, and her voice, before they are needed
  useEffect(() => {
    warmHi();
    warmCards(house);
  }, [house]);

  useCardSting(tb);
  // one voice for the table: the big screen's when there is one (`sound` is off here then), else the phone the moment belongs to
  useHostOnline(v, tb, { lang, custom }, { card: sound && drawer, power: sound && v.interrupt?.by === me, deck: sound && isHost });
  // (报数: everybody's own phone buzzes as they press; the host's counts out loud)
  useCountSound(v.line, sound && isHost, { lang, custom });

  /* ---------------- where the card comes from, and where it goes ---------------- */
  const root = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const top = useRef<DeckHandle>(null);
  const pulled = useRef<Spot | null>(null);
  const cameFrom = useRef<{ key: string; spot: Spot | null }>({ key: "", spot: null });
  if (up && cameFrom.current.key !== tb.cardKey) {
    cameFrom.current = { key: tb.cardKey, spot: pulled.current ?? top.current?.deckSpot() ?? null };
    pulled.current = null;
  }
  const draw = (spot: Spot | null) => {
    pulled.current = spot;
    g("draw");
  };

  /* ---------------- what this phone is asking its owner ---------------- */
  const [ask, setAsk] = useState<"trouble" | "wc" | null>(null);
  // the drawer has read the card and is ready to name whoever lost
  const [naming, setNaming] = useState("");
  useEffect(() => setAsk(null), [tb.cardKey, v.phase]);
  // before a deck's first card the host can have the table seated as the room is (报数: games/rogueSeats.tsx)
  const fresh = isHost && v.phase === "draw" && !v.log?.length && !shuffling && !busy && !v.line;

  const mine = upNext === me && idle && !busy && !watching;
  // someone's phone has gone quiet: the host can draw for them, or pass them by
  const away = !!upNext && !sat.find((p) => p.id === upNext)?.on;
  const stuckKey = `${v.phase}-${v.turn}-${v.drawer}-${up}-${!!drinking}-${!!v.line}`;
  const [slow, setSlow] = useState("");
  useEffect(() => {
    if (!isHost) return;
    const id = window.setTimeout(() => setSlow(stuckKey), away ? 1500 : SLOW_MS);
    return () => window.clearTimeout(id);
  }, [isHost, stuckKey, away]);
  const helpOut = isHost && slow === stuckKey && !busy && !drinking && !v.line;
  // (慢慢来: they have been drinking for a while, and whoever is next may go on)
  const long = useReached(v.rest ? v.rest.from + 5000 : null);
  /** What the drawer has to press is the drawer's; the host's too once the drawer's phone has gone quiet. */
  const drawerActs = drawer || (helpOut && !!v.drawer);
  const judging = v.phase === "judge" && drawerActs && naming === tb.cardKey;

  const name = (id: string | null | undefined, you = true): ReactNode => (id ? <b style={{ color: AV_COLORS[colors[id] ?? 0] }}>{id === me && you ? (zh ? "你" : "You") : nameOf(id)}</b> : null);
  const everyone = sat.map((p) => p.id);
  // (this phone came to a table that is seated already, and knows best where it is)
  const lost = !!v.late?.includes(me) && !watching && !v.line && sat.length > 2;

  // how far away this phone's own turn is, and who comes before that
  const untilMe = watching ? null : tb.turnsTo(me);
  const afterNext = tb.beside(upNext, 1) ?? "";

  let say: ReactNode = null;
  let pick: string[] | null = null;
  let onPick: ((id: string) => void) | undefined;
  let middle: ReactNode = null;
  let acts: ReactNode = null;
  const tip = (words: string) => <p className="rg-tip">{words}</p>;
  const ghost = (words: string, onClick: () => void, now = false) => (
    <button type="button" className={`btn btn-lg btn-ghost rg-fault ${now ? "is-now" : ""}`} onClick={onClick}>
      {words}
    </button>
  );

  const nose = v.interrupt?.kind === "nose" ? v.interrupt : null;
  // 抢票: somebody else has the pass, unused, and this is this phone's one go at them (a phone that is asleep isn't robbed)
  const risky = canSnatch(house) && !!v.tried && !!v.holders.wc && !v.wcUsed;
  const mayTake = risky && !watching && v.holders.wc !== me && !v.tried!.includes(me) && !!sat.find((p) => p.id === v.holders.wc)?.on;
  // (a timed round's buttons would be covered while its clock ran on)
  const wait = busy || v.phase === "garden" || v.phase === "grab" || v.phase === "sevens" || (!!v.slow && !idle);
  if (ask === "trouble") {
    const cousin = ruleFor(POWER_RANK.trouble, house).id;
    say = zh ? (cousin === "rulemaker" ? "谁犯规了？" : cousin === "question" ? "谁答了？" : "谁接话了？") : cousin === "rulemaker" ? "Who broke it?" : "Who answered?";
    pick = everyone.filter((id) => id !== me);
    onPick = (id) => {
      g("trouble", { target: id });
      setAsk(null);
    };
    acts = ghost(zh ? "没人" : "Nobody did", () => setAsk(null));
  } else if (ask === "wc") {
    const first = custom ? (zh ? "先受罚再去？" : "Penalty first, then go?") : zh ? "先喝一口再去？" : "Drink first, then go?";
    say = mayTake ? zh ? <>先{pay}，还是抢 {name(v.holders.wc)} 的票？</> : <>{custom ? "Pay" : "Drink"} first, or fight {name(v.holders.wc)} for it?</> : first;
    acts = (
      <>
        {ghost(zh ? "不去了" : "Never mind", () => setAsk(null))}
        <button
          type="button"
          className={`btn btn-lg btn-penalty ${mayTake ? "rg-fault" : ""}`}
          onClick={() => {
            g("wc");
            setAsk(null);
          }}
        >
          {custom ? (zh ? "我受罚" : "I'll take it") : zh ? "我喝" : "I'll drink"}
        </button>
        {mayTake && (
          <button
            type="button"
            className="btn btn-lg btn-gold rg-fault"
            disabled={wait}
            onClick={() => {
              g("snatch");
              haptic(20);
              setAsk(null);
            }}
          >
            {zh ? "抢票" : "Fight"}
          </button>
        )}
      </>
    );
  } else if (nose) {
    say = zh ? "摸鼻子！" : "Noses!";
    acts = tip(nose.by === me ? (zh ? "看谁最慢" : "See who's slowest") : zh ? `最后一个摸到的${pay}` : `The last one ${pay}`);
  } else if (up && v.card) {
    say = zh ? <>{name(v.drawer)} 抽到</> : <>{name(v.drawer)} drew</>;
    if (v.phase === "garden-pick") acts = drawerActs ? <GardenPick onPick={(kind) => g("garden", { kind })} /> : tip(zh ? `${nameOf(v.drawer)} 在选园子` : `${nameOf(v.drawer)} is choosing the garden`);
    else if (v.phase === "sevens-start") acts = drawerActs ? <SevensStart onStart={(n) => g("sevens", { start: n })} /> : tip(zh ? `${nameOf(v.drawer)} 在选从几开始` : `${nameOf(v.drawer)} is picking the start`);
    else if (v.phase === "grab") acts = tip(zh ? "手指准备好，数字一亮就抢" : "Finger ready: tap the number the moment it lights up");
    else if (v.phase === "judge")
      acts = drawerActs ? (
        <button
          type="button"
          className="btn btn-lg btn-primary"
          onClick={() => {
            setNaming(tb.cardKey);
            tb.letGo();
          }}
        >
          {zh ? "玩完了，点输的人" : "Played it. Who lost?"}
        </button>
      ) : (
        tip(zh ? `玩完了，${nameOf(v.drawer)} 来点输的人` : `${nameOf(v.drawer)} names the loser once it's played`)
      );
    else if (rule?.kind === "hold")
      acts = drawer ? (
        <button type="button" className="btn btn-lg btn-primary" onClick={tb.letGo}>
          {zh ? "收下" : "Keep it"}
        </button>
      ) : (
        tip(zh ? `${nameOf(v.drawer)} 收下了` : `${nameOf(v.drawer)} keeps it`)
      );
    else if (rule?.kind === "cup" && tb.kings > 0)
      acts = drawer ? (
        <button type="button" className="btn btn-lg btn-primary" onClick={tb.letGo}>
          {custom ? (zh ? "攒好了" : "It's in") : zh ? "倒好了" : "Poured"}
        </button>
      ) : (
        tip(custom ? (zh ? `${nameOf(v.drawer)} 往杯子里攒了一次` : `${nameOf(v.drawer)} saves one up`) : zh ? `${nameOf(v.drawer)} 在往杯子里倒` : `${nameOf(v.drawer)} is pouring`)
      );
    else if (rule?.kind === "pick")
      acts = drawer ? (
        <button type="button" className="btn btn-lg btn-penalty" onClick={tb.letGo}>
          {zh ? "指定一个人" : "Pick someone"}
        </button>
      ) : (
        tip(custom ? (zh ? `${nameOf(v.drawer)} 在指定谁受罚` : `${nameOf(v.drawer)} is choosing who pays`) : zh ? `${nameOf(v.drawer)} 在指定谁喝` : `${nameOf(v.drawer)} is choosing who drinks`)
      );
  } else if (v.phase === "pick") {
    say = drawerActs ? (zh ? `点谁${pay}？` : `Who ${pay}?`) : zh ? <>{name(v.drawer)} 在点人</> : <>{name(v.drawer)} is choosing</>;
    if (drawerActs) {
      pick = everyone.filter((id) => id !== v.drawer);
      onPick = (id) => g("pick", { target: id });
      acts = ghost(zh ? "拿不定？随便点一个" : "Can't decide? Pick for me", () => g("pick", { target: pick![Math.floor(Math.random() * pick!.length)] }));
    } else acts = tip(zh ? "会是谁呢" : "Who will it be?");
  } else if (judging) {
    say = zh ? "点一下输的人" : "Tap whoever lost";
    pick = everyone;
    onPick = (id) => g("judge", { target: id });
    acts = ghost(zh ? "没人输" : "Nobody lost", () => g("judge", {}));
  } else if (v.phase === "garden" && v.garden) {
    const gd = v.garden;
    const speaking = gd.speaker === me;
    const one = tr(GARDENS[gd.kind]?.one ?? GARDENS[0].one);
    say = zh ? <>{name(gd.speaker)} 说{one}</> : <>{name(gd.speaker)}: {one}</>;
    middle = (
      <NetDial key={`${gd.speaker}-${gd.said}`} total={tb.pace.garden} endsAt={gd.endsAt} onTap={speaking ? () => g("said") : undefined} label={zh ? "说了，下一个" : "Said it, next"}>
        <img src={gardenArt(gd.kind)} alt="" draggable={false} />
        <span>{speaking ? (zh ? "说了" : "Said it") : zh ? "在说" : "naming"}</span>
        <em className="tabular" data-t={gd.said} />
      </NetDial>
    );
    // the judge names who it was: the one who just finished (the word just heard), or the one speaking now
    const last = gd.last && gd.last !== me ? gd.last : null;
    // (nobody judges themselves: while it is the drawer's own word, the host does)
    const judge = drawer || (isHost && (gd.speaker === v.drawer || gd.last === v.drawer)) || drawerActs;
    acts = speaking ? (
      <button type="button" className="btn btn-lg btn-primary" onClick={() => g("said")}>
        {zh ? "说了，下一个" : "Said it. Next"}
      </button>
    ) : judge ? (
      <>
        {last && ghost(zh ? `${nameOf(last)} 重复了` : `${nameOf(last)} repeated`, () => g("repeat", { who: last }))}
        {ghost(zh ? `${nameOf(gd.speaker)} 说错了` : `${nameOf(gd.speaker)} fumbled`, () => g("repeat", { who: gd.speaker }), true)}
      </>
    ) : (
      tip(zh ? "听好了，说过的不能再说" : "Listen up: no repeats")
    );
  } else if (v.phase === "grab" && v.grab) {
    const gr = v.grab;
    const got = gr.claimed[me];
    const racing = got === undefined && !watching;
    say = racing ? (zh ? "抢！" : "Grab it!") : got !== undefined ? (zh ? `你抢到了 ${got}` : `You got ${got}`) : zh ? "抢数字" : "The race is on";
    middle = (
      <NetDial key={`g${gr.next}`} total={tb.pace.grab} endsAt={gr.endsAt} onDown={racing ? () => (haptic(12), g("grab", { n: gr.next })) : undefined} label={zh ? `抢 ${gr.next}` : `Grab ${gr.next}`}>
        <strong className="tabular is-num">{gr.next}</strong>
      </NetDial>
    );
    acts = tip(racing ? (zh ? `点中间的数字，剩下的那个${pay}` : `Tap the number. Whoever is left ${pay}`) : zh ? "看谁剩下" : "See who is left");
  } else if (v.phase === "sevens" && v.sevens) {
    const sv = v.sevens;
    const speaking = sv.speaker === me;
    const last = tb.said;
    say = speaking ? (zh ? <>到{name(me)}，报数还是过？</> : <>{name(me)}: the number, or pass?</>) : zh ? <>到 {name(sv.speaker)}</> : <>{name(sv.speaker)} is up</>;
    middle = (
      <NetDial key={sv.n} total={tb.pace.from} endsAt={sv.endsAt}>
        <strong className={last?.pass ? "is-word" : "tabular"}>{last ? (last.pass ? (zh ? "过" : "pass") : last.n) : ""}</strong>
        <span>{zh ? "刚才说的" : "just said"}</span>
      </NetDial>
    );
    acts = speaking ? (
      <>
        <button type="button" className="btn btn-lg btn-porcelain rg-count tabular" onClick={() => g("say", { pass: false })}>
          {sv.n}
        </button>
        <button type="button" className="btn btn-lg btn-gold rg-count" onClick={() => g("say", { pass: true })}>
          {zh ? "过" : "Pass"}
        </button>
      </>
    ) : (
      tip(zh ? "碰到 7 的倍数或带 7 的，说“过”" : "Sevens and anything with a 7: say pass")
    );
  } else if (shuffling) {
    say = zh ? "洗牌中" : "Shuffling";
    acts = tip(zh ? "新的一副，留着的牌都收回去了" : "A fresh deck: the kept cards are back in it");
  } else if (drinking) {
    // (the stamp says it all; this is under it, for whoever has put it away)
    const few = drinking.length <= 2;
    const is = drinking.length === 1 && drinking[0] !== me ? "is" : "are";
    const does = zh ? (custom ? "在受罚" : "在喝") : `${is} ${custom ? "paying" : "drinking"}`;
    say = few ? (
      <>
        {drinking.map((id, i) => (
          <span key={id}>
            {i > 0 && (zh ? "、" : " & ")}
            {name(id)}
          </span>
        ))}{" "}
        {does}
      </>
    ) : zh ? (
      `还有 ${drinking.length} 个人${does}`
    ) : (
      `${drinking.length} ${does}`
    );
    acts = upNext === me && !watching ? (long ? ghost(zh ? "不等了，我先抽" : "I'll draw now", () => g("enough")) : tip(zh ? "喝完就轮到你" : "You're up next")) : tip(zh ? `下一个抽牌：${nameOf(upNext ?? "")}` : `Draws next: ${nameOf(upNext ?? "")}`);
  } else {
    say = mine ? (zh ? "轮到你了" : "Your turn") : zh ? <>轮到 {name(upNext)}</> : <>{name(upNext)}&rsquo;s turn</>;
    acts = mine ? (
      <button type="button" className="btn btn-lg btn-primary" onClick={() => (v.left === 0 ? deal() : top.current?.take())}>
        {v.left === 0 ? (zh ? "洗牌，下一副" : "Shuffle, next deck") : zh ? "抽牌" : "Draw"}
      </button>
    ) : helpOut && upNext ? (
      <div className="rgn-host">
        <HostButton onClick={() => (v.left === 0 ? deal() : draw(null))}>{v.left === 0 ? (zh ? "洗牌，下一副" : "Shuffle, next deck") : zh ? `替 ${nameOf(upNext)} 抽` : `Draw for ${nameOf(upNext)}`}</HostButton>
        <HostButton onClick={() => (v.phase === "done" ? g("next") : g("skip", { at: `${v.phase}:${v.turn}` }))}>{zh ? "跳过" : "Skip"}</HostButton>
      </div>
    ) : (
      tip(watching ? (zh ? "你在旁观" : "You're watching") : untilMe === 1 ? (zh ? "下一个就是你" : "You're next") : untilMe ? (zh ? `还有 ${untilMe} 个人到你，下一个是 ${nameOf(afterNext)}` : `${untilMe} before you. Next: ${nameOf(afterNext)}`) : "")
    );
  }
  // a card whose drawer has gone quiet: the host may end it
  const endCard = helpOut && v.phase !== "draw" && v.phase !== "done" && !drawer;

  /* ---------------- the cards being kept ---------------- */
  // (the camera card: this phone's camera opens first, then the table freezes)
  const [arming, setArming] = useState<Arming>(null);
  const skipCamera = useCallback(() => setArming("blind"), []);
  const armed = useCallback(() => setArming(null), []);
  const action = (p: Power, who: string, used: boolean): { words?: string; onTap?: () => void; off?: boolean } => {
    if (watching) return {};
    if (p === "wc") return { words: mayTake ? (zh ? "抢票" : "Grab it") : zh ? "上厕所" : "WC", onTap: () => (who === me && !used ? g("wc") : setAsk((a) => (a === "wc" ? null : "wc"))) };
    if (who !== me) return {};
    if (p === "camera") return used ? {} : { words: zh ? "拍照" : "Shoot", onTap: () => setArming("open"), off: wait || !!arming };
    if (p === "nose") return used ? {} : { words: zh ? "喊摸鼻子" : "Call it", onTap: () => g("nose"), off: wait };
    if (p === "trouble") return { words: tr(ruleFor(POWER_RANK.trouble, house).action ?? t("谁接话了", "Got one")), onTap: () => setAsk((a) => (a === "trouble" ? null : "trouble")) };
    return { words: zh ? (custom ? "你陪着罚" : "你陪着喝") : "You're it" };
  };
  const cards: Held[] = held.map((h) => {
    const a = action(h.power, h.who, h.used);
    return { power: h.power, rank: h.rank, who: h.who === me ? (zh ? "你" : "You") : nameOf(h.who), color: colors[h.who] ?? 0, mine: h.who === me, used: h.used, risky: h.power === "wc" && risky, action: a.words, onTap: a.onTap, disabled: a.off };
  });

  /* ---------------- the log; the end of a deck ---------------- */
  const [logOpen, setLogOpen] = useState(false);
  const out = v.left === 0 && idle && !busy && !pens.length;
  useEffect(() => setLogOpen(out), [out]);
  const canDeal = out && (upNext === me || isHost);
  const deal = () => {
    g("shuffle");
    haptic(10);
  };
  const shake = useShakeToShuffle(canDeal, deal);

  const line: ReactNode =
    tb.trio
      ? <Trio trio={tb.trio} nameOf={(id) => (id === me ? (zh ? "你" : "You") : nameOf(id))} colorOf={(id) => colors[id] ?? 0} me={me} />
      : rule?.kind === "cup" && v.drawer
        ? cupLine(zh, custom, tb.kings, v.cup ?? 0, drawer ? (zh ? "你" : "You") : nameOf(v.drawer), drawer)
        : undefined;

  // (somebody came, or moved: the host has them count off again, between two cards)
  const mayCount = isHost && sat.length > 2;
  const quiet = (v.phase === "draw" || v.phase === "done") && !v.interrupt && !v.rest && !v.line && !shuffling;
  const rules = (close?: () => void) => (
    <RogueRules
      house={house}
      onCount={
        close && mayCount
          ? quiet
            ? () => {
                close();
                g("line");
              }
            : null
          : undefined
      }
      onPick={isHost ? (rank, id) => g("house", { rank, id }) : undefined}
      onWrite={isHost ? (rank, way) => g("house", { rank, ...way }) : undefined}
      slow={v.slow}
      onPace={isHost ? (slow) => g("pace", { slow }) : undefined}
      locked={v.card && v.phase !== "draw" && v.phase !== "done" ? v.card.rank : null}
      how={(r) => onlineHow(r, custom)}
    />
  );
  // your own seat is at the front; someone watching has the table turn to whoever's turn it is
  const mySeat = sat.findIndex((p) => p.id === me);
  const front = mySeat >= 0 ? mySeat : Math.max(0, sat.findIndex((p) => p.id === (light ?? upNext)));
  const marks = { ...tb.marks };
  if (tb.said) marks[tb.said.pid] = tb.said.pass ? (zh ? "过" : "pass") : tb.said.n;
  const big = up && v.card ? { ...v.card, key: tb.cardKey } : null;
  const round = v.phase === "garden" || v.phase === "grab" || v.phase === "sevens";
  const plates = useMemo(() => seats.map((s) => (s.id === me ? { ...s, me: true, name: zh ? "你" : "You" } : s)), [seats, me, zh]);
  const crowd = sat.length > RING_MAX;
  const roundFromMe = [...plates.slice(mySeat + 1), ...plates.slice(0, mySeat + 1)];
  const pickWord = zh ? `他${pay}` : pay;

  return (
    <HouseContext.Provider value={house}>
      <NetFrame title={UI.gameRogue} rules={rules} onLeave={onLeave}>
        <div ref={root} className={`rgp is-net ${big ? "is-up" : ""} ${round && !up ? "is-round" : ""}`}>
          <div className="rgp-bar" inert={!!v.line || lost}>
            <p className="rgp-say" role="status" key={big ? "up" : `${v.phase}${light ?? ""}${ask ?? ""}${drinking ? "d" : ""}`}>
              {say}
            </p>
            {endCard ? (
              <button type="button" className="rgp-left" onClick={() => g("skip", { at: `${v.phase}:${v.turn}` })}>
                {zh ? "结束" : "End"}
              </button>
            ) : (
              <button type="button" className="rgp-left tabular" onClick={() => setLogOpen(true)} aria-label={zh ? `牌谱，还剩 ${v.left} 张` : `Card log, ${v.left} left`}>
                <Layers size={16} strokeWidth={2.4} aria-hidden="true" />
                {v.left}
              </button>
            )}
          </div>
          <div className="rgp-round" inert={!!v.line || lost}>
            <RoundTable
              seats={plates}
              front={front}
              turn={light}
              pick={crowd ? null : pick}
              onPick={crowd ? undefined : onPick}
              pickWord={pickWord}
              moods={tb.faces}
              marks={marks}
              stock={v.stock}
              per={per}
              lit={tb.lit}
              sober={custom}
              dim={!!big}
            >
              {tb.cup && <KingsCup {...tb.cup} per={per} next={tb.kings === 1} sound={sound && drawer} wait={pens.length > 0} />}
              {middle ?? <Deck ref={top} remaining={v.left} played={tb.pile} canDraw={mine && !ask} onDraw={draw} onPile={() => setLogOpen(true)} shuffling={shuffling} />}
            </RoundTable>
            {/* (too many round it to hit the right one with a thumb) */}
            {crowd && pick && onPick && <PeopleGrid people={roundFromMe.filter((p) => pick!.includes(p.id))} onPick={onPick} pickWord={pickWord} label={zh ? "点一个人" : "Pick somebody"} />}
          </div>
          <div ref={hand} className="rgp-hand" inert={!!big || (!!round && !up) || !!v.line || lost}>
            {canDeal ? <ShakeHint shake={shake} /> : fresh && sat.length > 2 && !ask ? <SeatOffer big={sat.length >= MANY} again={!!v.seated} onStart={() => g("line")} loud={sound} /> : <Hand cards={cards} />}
          </div>
          {/* before a deck's first card the host says how the kings play */}
          {fresh && v.left > 0 && !ask && (
            <div className="rgn-setup">
              <SetupLine says={setupSays(house, zh, !!v.quick, !!v.slow)}>
                <RogueSetup house={house} onPick={(rank, id) => g("house", { rank, id })} quick={!!v.quick} onQuick={(on) => g("quick", { on })} slow={!!v.slow} onPace={(slow) => g("pace", { slow })} rules={rules()} voice={false} />
              </SetupLine>
            </div>
          )}
          <div className="rgn-acts" inert={!!v.line || lost}>
            {acts}
          </div>
          <BigCard
            card={big}
            from={cameFrom.current.spot}
            to={() => (rule?.kind === "hold" ? handSpot(hand.current) : (top.current?.pileSpot() ?? top.current?.deckSpot() ?? null))}
            say={line}
            act={rule?.kind === "cup" && !tb.kings && v.cup ? CUP_ALL : undefined}
            onTap={drawer && (rule?.kind === "hold" || rule?.kind === "pick") ? tb.letGo : undefined}
          />
          {lost && <LateSeat people={seats.filter((p) => p.id !== me && !v.late!.includes(p.id))} onPick={(id) => g("beside", { of: id })} onSkip={() => g("beside")} />}
          {v.line && (
            <CountOff
              people={seats}
              line={v.line}
              way={isHost ? "host" : watching ? "look" : "phone"}
              me={me}
              onHere={(id) => g("here", { after: v.line?.[v.line.length - 1] ?? "", ...(id === me ? {} : { who: id }) })}
              onOops={() => g("oops")}
              onStop={() => g("line", { on: false })}
              onEnough={() => g("seated")}
            />
          )}
        </div>
        <RogueLog open={logOpen} onClose={() => setLogOpen(false)} stock={v.stock ?? []} per={per} log={v.log ?? []} people={people} recap={out} onShuffle={canDeal ? deal : undefined} recapExtra={canDeal ? <ShakeHint shake={shake} /> : undefined} deck={v.deck ?? 1} />
        <NetSnatch v={v} colors={colors} sound={sound} offset={offset} />
        <Interrupts v={v} colors={colors} sound={sound} offset={offset} arming={arming} onSkip={skipCamera} onArmed={armed} />
      </NetFrame>
    </HouseContext.Provider>
  );
}

/** The round's clock in the middle of the table, by the room's own time. */
export function NetDial({ total, endsAt, onTap, onDown, label, children }: { total: number; endsAt: number; onTap?: () => void; onDown?: () => void; label?: string; children: ReactNode }) {
  const { now } = useRoom();
  // (the dial runs on this page's clock: the room's end, brought over once)
  const [span] = useState(() => {
    const ends = performance.now() + (endsAt - now());
    return { from: ends - total, ends };
  });
  return (
    <Dial from={span.from} ends={span.ends} onTap={onTap} onDown={onDown} label={label}>
      {children}
    </Dial>
  );
}

/* ---------------- the camera and the nose: they stop the whole table ---------------- */

type Arming = "open" | "blind" | null;

function Interrupts({ v, colors, sound, offset, arming, onSkip, onArmed }: { v: RogueView; colors: Record<string, number>; sound: boolean; offset: number; /** this phone's camera is opening for a photo (or its holder would rather go without) */ arming: Arming; onSkip: () => void; onArmed: () => void }) {
  const { me, g, nameOf } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const pen = usePenaltyText();
  const players = usePlayers();
  const watching = useWatching();
  const it = v.interrupt;
  const [flash, setFlash] = useState(0);
  useRoomEvent((e) => {
    // the shutter goes at the end of the freeze, when the holder's phone takes the picture (the sound waits the same, online/useTableSounds.ts)
    if (e.k === "fx" && e.fx === "camera") window.setTimeout(() => setFlash(Date.now()), ROGUE_MS.freeze);
  });
  const freezeOver = useReached(it?.kind === "camera" && it.phase === "freeze" ? it.endsAt : null);
  const freezing = it?.kind === "camera" && it.phase === "freeze" && !freezeOver;
  // the holder's phone is the camera (games/rogueCamera.tsx): it opens for the freeze, takes the still as it ends, and shows it to the holder
  const mine = it?.kind === "camera" && it.by === me;
  const [shot, setShot] = useState<Shot | null>(null);
  // (it opens before anyone has to freeze: the first time, a phone asks whether it may)
  const vf = useViewfinder((mine && !shot) || arming === "open");
  const eye = useEye(vf, mine && freezing && vf.status === "on");
  useEffect(() => {
    if (!arming) return;
    if (it) return onArmed();
    if (arming === "open" && canShoot() && vf.status !== "on" && vf.status !== "failed") return;
    g("camera");
    // (the table is busy with something else after all)
    const id = window.setTimeout(onArmed, 1500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arming, vf.status, !!it]);
  const snapped = useRef(false);
  const camKey = it?.kind === "camera" ? `${it.by}-${it.phase === "freeze" ? it.endsAt : "judge"}` : "";
  useEffect(() => {
    if (!mine) {
      snapped.current = false;
      setShot((old) => {
        releaseShot(old);
        return null;
      });
      return;
    }
    const over = it.phase !== "freeze" || freezeOver;
    if (!over || snapped.current) return;
    snapped.current = true;
    const spots = eye();
    void vf.snap().then((taken) => setShot(taken && { ...taken, spots }));
    // (the phase and the clock are what change)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, camKey, freezeOver]);
  useEffect(() => () => releaseShot(shot), [shot]);

  const noseAt = it?.kind === "nose" ? it.endsAt : 0;
  const [touched, setTouched] = useState(0);
  const mustTouch = it?.kind === "nose" && it.by !== me && !watching && !it.tapped.includes(me) && touched !== noseAt;
  const live = mine && vf.status === "on";
  return (
    <>
      <AnimatePresence>
        {flash > 0 && <motion.div key={flash} className="camera-flash" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} onAnimationComplete={() => setFlash(0)} />}
      </AnimatePresence>
      <AnimatePresence>
        {mustTouch && it?.kind === "nose" && (
          <motion.div key={`nose-${noseAt}`} className="interrupt-layer rgn-nose" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <p className="rgn-shout">{zh ? "摸鼻子！" : "Touch your nose!"}</p>
            <button
              type="button"
              className="rgn-face"
              aria-label={zh ? "摸鼻子" : "Touch your nose"}
              onPointerDown={() => {
                setTouched(noseAt);
                g("tap");
                haptic([14, 20, 14]);
                if (sound) sfx.pop();
              }}
              onClick={(e) => e.detail === 0 && (setTouched(noseAt), g("tap"))}
            >
              <img src={seatArt(colors[me] ?? 0, "wow")} alt="" draggable={false} />
              <i />
            </button>
            <p className="rgn-small">
              {zh ? `${nameOf(it.by)} 喊的，最慢的${pen.isCustom ? "受罚" : "喝"}` : `${nameOf(it.by)} called it: the slowest ${pen.isCustom ? "pays" : "drinks"}`}
            </p>
            <TimerArc seconds={paceOf(v.slow).nose / 1000} running endsAt={it.endsAt} offset={offset} size={56} />
          </motion.div>
        )}
        {arming && !it && (
          <motion.div key="arming" className="interrupt-layer" role="dialog" aria-modal="true" aria-label={zh ? "照相机" : "Camera"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Opening vf={vf} onSkip={onSkip} onCancel={onArmed} />
          </motion.div>
        )}
        {it?.kind === "camera" && (
          <motion.div key={`camera-${it.by}`} className="interrupt-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {freezing ? (
              <div className="interrupt-stage">
                {/* the table holds still until the seconds run out; on the holder's phone the camera's picture fills the frame */}
                <div className="rg-photo">
                  <div className="rg-photo-pic">
                    {!live && <p className={`interrupt-big ${zh ? "zh-display" : "en-display"}`}>{zh ? "定格" : "Freeze"}</p>}
                    {mine && <Viewfinder vf={vf} />}
                    <div className={live ? "rg-pic-timer" : undefined}>
                      <TimerArc seconds={ROGUE_MS.freeze / 1000} running endsAt={it.endsAt} offset={offset} size={live ? 48 : 64} ticking={false} />
                    </div>
                  </div>
                  <p className="rg-photo-line">{mine ? (zh ? "对准大家，到点自动拍" : "Point it at everyone. It shoots by itself.") : zh ? `${nameOf(it.by)} 在拍照，别动` : `${nameOf(it.by)} is taking a photo. Don't move.`}</p>
                </div>
                {live && <p className="hint">{zh ? "照片只留在你的手机上" : "The photo stays on your phone"}</p>}
              </div>
            ) : (
              <div className="interrupt-stage">
                <div className="rg-photo">
                  <div className="rg-photo-pic">
                    {mine && shot ? <Snapshot shot={shot} /> : <img className="rg-photo-sub" src={seatArt(colors[it.by] ?? 0, "wow")} alt="" />}
                    {/* the camera stays up until its still is taken (the snap needs the picture on screen) */}
                    {mine && !shot && <Viewfinder vf={vf} />}
                    {/* no answer by the deadline: nobody moved, and the table goes on without the holder */}
                    {it.phase === "judge" && (
                      <div className="rg-pic-timer">
                        <TimerArc seconds={ROGUE_MS.judge / 1000} running endsAt={it.endsAt} offset={offset} size={48} ticking={false} />
                      </div>
                    )}
                  </div>
                  <p className="rg-photo-line">{mine ? askOf(shot, zh) : zh ? `${nameOf(it.by)} 在看照片，看谁动了` : `${nameOf(it.by)} is checking who moved`}</p>
                </div>
                {mine && (
                  <>
                    <Faces people={players.filter((p) => p.id !== me)} colorOf={(id) => colors[id] ?? 0} onPick={(p) => g("moved", { target: p.id })} />
                    <div className="rg-photo-actions">
                      <button type="button" className={`btn ${shot?.spots?.length === 0 ? "btn-primary" : "btn-ghost"}`} onClick={() => g("moved", {})}>
                        {zh ? "没人动" : "Nobody moved"}
                      </button>
                      {shot && <SavePhoto shot={shot} name={`changle-rogue-${Date.now()}`} />}
                    </div>
                  </>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
