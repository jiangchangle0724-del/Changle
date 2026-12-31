import { Hand, PenLine, Undo2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { FAMILY_ALL, festAt, isHot, MILD, type Cat, type Mode, type Way } from "../data/prompts";
import { UI, type T } from "../i18n";
import { nyeNow } from "../router";
import { art } from "../lib/art";
import { confetti } from "../lib/confetti";
import { personHue } from "../lib/people";
import { haptic, sfx } from "../lib/sfx";
import { afterTap, Tick } from "../lib/tick";
import { track } from "../lib/track";
import { Guest } from "../online/table/Guest";
import { payers, WHO_PLAYERS, WHO_SHAKE, whoAwards } from "../shared/whodid";
import { usePenaltyText, useStore } from "../store";
import { GameShell, usePenalty } from "./GameShell";
import { CatTiles, FestToggle, HotNote, hotSays, PromptDeck, sayOf, Stamp, Titles, toggled } from "./PromptCard";
import { Countdown } from "./PromptCount";
import { PromptOwn } from "./PromptOwn";
import { PromptPeople } from "./PromptPeople";
import { PromptSay } from "./PromptSay";
import { useKeepProgress } from "./Resume";
import { Ways } from "./Setup";
import { WayTabs, WAY_TOY, wayName } from "./WayTabs";
import { ClosedCard, WhoCard, WhoCover, type Bagged } from "./WhoCard";
import { useWhoHand } from "./WhoHand";
import { again, begin, canTakeBack, givers, handIn, mine, newTable, point, read, skip, takeBack, tell, type WhoTable } from "./whoTable";

/** Taps on a button closer together than this are one press. */
const TAP_GAP = 320;
/** The stamp comes down this long after the bag is off, or isn't (ms). */
const STAMP_AFTER = 520;

/**
 * 谁干的 on one phone. It goes round first: each in turn looks through the deck where nobody else can see, and hands
 * in something they've done (a paper bag drops over their head). Then it lies in the middle: one is read out,
 * everyone points on three, whoever was pointed at is tapped, and the bag shakes and comes off, or it doesn't.
 */
export function WhoDecks<K extends object>({ onBack, saved, kept, packs, onPacks, festive, onFestive, onWay }: { onBack: () => void; saved: WhoTable | null; /** what the cards keep, with this beside it */ kept: K; packs: Cat[]; onPacks: (packs: Cat[]) => void; /** 限定's are among the cards to look through, on their nights */ festive: boolean; onFestive: (on: boolean) => void; /** to the cards, and where this was */ onWay: (mode: Mode, now: WhoTable) => void }) {
  const { players, lang, sound, family } = useStore();
  const zh = lang === "zh";
  const still = useReducedMotion() ?? false;
  const pen = usePenaltyText();
  const penalty = usePenalty();
  const line = (drink: T, custom: T, fold: T) => (family ? fold[lang] : pen.line(drink, custom));
  const ids = players.map((p) => p.id);
  const n = ids.length;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "";
  /** A name inside a Chinese sentence: a Latin one gets a space each side. */
  const inZh = (id: string) => nameOf(id).replace(/^(?=[\x21-\x7e])/, " ").replace(/(?<=[\x21-\x7e])$/, " ");
  const people = players.map((p, i) => ({ id: p.id, name: p.name, hue: personHue(i) }));
  const stand = (id: string, mood: Parameters<typeof Guest>[0]["mood"]) => {
    const i = players.findIndex((p) => p.id === id);
    return i < 0 ? null : <Guest c={people[i].hue} hat={players[i].h} mood={mood} />;
  };

  // (a phone put down in the middle of somebody's turn is handed to them again)
  const [t, setT] = useState<WhoTable>(() => (saved ? (saved.phase === "pick" ? { ...saved, phase: "pass" } : saved) : newTable()));
  const live = useRef(t);
  live.current = t;
  useKeepProgress<K & { packs: Cat[]; who: WhoTable }>({ ...kept, packs, who: t }, t.phase !== "cover" || Object.keys(t.drinks).length > 0);
  const go = (now: WhoTable) => {
    live.current = now;
    setT(now);
  };

  const timers = useRef<number[]>([]);
  const stop = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  useEffect(() => stop, []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const burst = useRef<HTMLCanvasElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const [counting, setCounting] = useState(false);
  const [calling, setCalling] = useState(false);
  const [writing, setWriting] = useState(false);

  /* ---------- the phone goes round ---------- */

  const night = festAt(nyeNow().getTime());
  const fest = festive ? night : null;
  const turn = ids[t.turn] ?? ids[0];
  const picking = t.phase === "pick";
  const give = (what: { at: number } | { text: string }) => {
    go(handIn(live.current, ids, what, packs));
    if (sound) later(200, () => sfx.sit(1, 0.9));
  };
  const hand = useWhoHand({ deck, packs, fest, share: [0, 1], not: t.used, on: picking, lang, sound, still, onHand: (at) => give({ at }) });

  /* ---------- the reveal ---------- */

  const told = t.phase === "told" ? t.told : null;
  const [step, setStep] = useState<"shaking" | "out" | "stamped">(told ? "stamped" : "shaking");
  const out = !!told && step !== "shaking";
  const by = out ? told.by : null;
  // (who has just had a sip says who did it: not before the bag is off)
  const drinks = told && !out ? Object.fromEntries(Object.entries(t.drinks).map(([id, k]) => [id, k - (payers(told, ids).includes(id) ? 1 : 0)])) : t.drinks;
  const bag: Bagged = !told ? "on" : step === "shaking" ? "shaking" : by ? "off" : "kept";
  const reveal = () => {
    const now = tell(live.current, ids, !family);
    if (now === live.current || !now.told || !now.up) return;
    const { told: v, up } = now;
    go(now);
    setStep("shaking");
    stop();
    const hold = still ? 500 : WHO_SHAKE;
    if (!still) {
      if (sound) sfx.drumroll(WHO_SHAKE / 1000);
      haptic([8, 90, 8, 90, 8, 70, 10, 60, 10, 50, 12]);
    }
    later(hold, () => {
      setStep("out");
      if (v.by) {
        haptic([24, 40, 24, 40, 50]);
        if (sound) {
          sfx.whoosh(0.4);
          later(150, () => sfx.reveal());
        }
        if (!still) confetti(burst.current, { x: 0.68, y: 0.28, count: v.how === "caught" ? 130 : 70, spread: 110, power: 14 });
      } else {
        haptic([30, 60, 30]);
        if (sound) sfx.sadTrombone(0.8);
      }
    });
    later(hold + STAMP_AFTER, () => {
      setStep("stamped");
      if (sound) {
        sfx.stamp(0.8);
        if (!family && !pen.isCustom) later(200, () => sfx.gulps(Math.min(5, payers(v, ids).length + 1), 0.8));
      }
    });
    // a table with a penalty of its own has to read what it is
    if (pen.isCustom && !family)
      later(hold + 1500, () => penalty.show({ who: v.how === "cold" ? [] : payers(v, ids).map(nameOf), kind: v.how === "cold" ? "everyone" : "sip", note: sayOf("who", up, lang) }));
  };
  const next = () => {
    stop();
    const was = live.current;
    const now = read(was);
    if (was.phase === "middle") track("start", "prompts-who", "one");
    go(now);
    setStep("shaking");
    if (now.phase === "over") {
      if (sound) sfx.crown();
      if (!still) confetti(burst.current, { x: 0.5, y: 0.28, count: 150, spread: 120, power: 17 });
      haptic([16, 30, 26]);
      return;
    }
    if (sound) {
      sfx.cardSlide();
      later(110, () => sfx.flip());
    }
    haptic(8);
  };

  /* ---------- what it says ---------- */

  const sip = line({ zh: "喝一口", en: "a sip" }, { zh: "受罚", en: "the penalty" }, { zh: "", en: "" });
  const ask = (): string => {
    switch (t.phase) {
      case "cover":
        return zh ? "手机传一圈，每人偷偷交一件" : "Pass it round. Everyone hands in one, in secret";
      case "pass":
        return zh ? `${t.turn + 1} / ${n}，拿稳了再点` : `${t.turn + 1} of ${n}. Tap once it's in their hands`;
      case "pick":
        return zh ? "找一件你真干过的，谁也看不到" : "Find one you've really done. Nobody sees which";
      case "middle":
        return givers(t) < 2 ? (zh ? "至少要两个人交" : "Two of you have to hand something in") : zh ? "都交了，看看是谁干的" : "All in. Let's see who did what";
      case "guess":
        return t.pointed.length ? (zh ? "被指到的都点上，再揭晓" : "Tap everyone who's pointed at, then reveal") : zh ? "念出来，数到三一起指，再点被指到的" : "Read it out, point on three, then tap whoever's pointed at";
      case "over":
        return t.cold.length ? (zh ? "要认的，现在认还来得及" : "Last chance to own up") : zh ? "全破了，再来一轮？" : "Every one solved. Another round?";
    }
    if (!told || !out) return zh ? "到底是……" : "And it was…";
    const who = told.by ? nameOf(told.by) : "";
    const whoZh = told.by ? inZh(told.by) : "";
    if (told.how === "caught") return family ? (zh ? `是${whoZh}！讲讲吧` : `It was ${who}! Story time`) : zh ? `是${whoZh}！${sip}，讲讲吧` : `It was ${who}! Take ${sip}, and tell us`;
    if (told.how === "last") return zh ? `没人指对！可是只剩${whoZh}了` : `Nobody got it! But that leaves only ${who}`;
    const among = zh ? `就在这 ${told.left.length} 个人里` : `It's one of these ${told.left.length}`;
    return family ? (zh ? `没人指对！${among}` : `Nobody got it! ${among}`) : zh ? `没人指对，全桌${sip}。${among}` : `Nobody got it: ${sip} for everyone. ${among}`;
  };
  // (thrown to the right without meaning to: as long as it's still in their hands it can come back)
  const undo = canTakeBack(t, ids);
  // while it goes round it's bags that count, not sips
  const round = t.phase === "pass" || picking || t.phase === "middle";
  const stamp = step !== "stamped" || !told ? null : told.how === "caught" ? (zh ? "破案！" : "Solved!") : told.how === "last" ? (zh ? "溜了！" : "Got away!") : zh ? "悬案" : "Unsolved";

  /* ---------- the buttons ---------- */

  const lastTap = useRef(Number.NEGATIVE_INFINITY);
  const once = (fn: () => void) => () => {
    const now = performance.now();
    if (now - lastTap.current < TAP_GAP) return;
    lastTap.current = now;
    afterTap(fn);
  };
  const main = (label: string, press: () => void, off = false) => (
    <button key="main" type="button" className="btn btn-lg btn-primary pd-main" onClick={once(press)} disabled={off}>
      {label}
      <Tick key="tick" />
    </button>
  );
  const start = () => {
    go(begin(live.current));
    if (sound) sfx.cardSlide();
    haptic(8);
  };
  const actions = (() => {
    switch (t.phase) {
      case "cover":
        return main(zh ? "开始" : "Start", start, n < WHO_PLAYERS);
      case "pass":
        return (
          <>
            <button key="skip" type="button" className="btn btn-lg btn-ghost" onClick={once(() => go(skip(live.current, ids)))}>
              {zh ? "跳过 TA" : "Skip"}
              <Tick />
            </button>
            {main(zh ? `我是${inZh(turn)}`.trimEnd() : `I'm ${nameOf(turn)}`, () => {
              go(mine(live.current));
              if (sound) sfx.flip();
              haptic(10);
            })}
          </>
        );
      case "pick":
        return (
          <>
            <button key="no" type="button" className="btn btn-lg btn-quiet" onClick={hand.skip}>
              {zh ? "没干过" : "Not me"}
              <Tick />
            </button>
            <button key="yes" type="button" className="btn btn-lg btn-primary pd-main wd-give" onClick={() => afterTap(hand.give)}>
              <Hand size={22} strokeWidth={2.4} aria-hidden="true" />
              {zh ? "就交这件" : "That's me"}
              <Tick />
            </button>
          </>
        );
      case "middle":
        return givers(t) < 2 ? main(zh ? "再传一圈" : "Pass it round again", start) : main(zh ? "念第一件" : "Read the first", next);
      case "guess":
        return (
          <>
            <button key="count" type="button" className={`btn btn-lg ${t.pointed.length ? "btn-ghost" : "btn-primary"} wd-count`} onClick={() => afterTap(() => setCounting(true))}>
              <img src={art("thumb", "count-3")} alt="" width={288} height={288} draggable={false} />
              {zh ? "数到三" : "Count to 3"}
              <Tick />
            </button>
            <button key="main" type="button" className={`btn btn-lg pd-main ${t.pointed.length ? "btn-primary" : "btn-ghost"}`} disabled={!t.pointed.length} onClick={once(reveal)}>
              {zh ? "揭晓" : "Reveal"}
              <Tick key="tick" />
            </button>
          </>
        );
      case "told":
        return main(t.pile.length ? (zh ? "下一件" : "Next one") : zh ? "看结案" : "Wrap it up", next, !out);
      case "over":
        return main(zh ? "再来一轮" : "Another round", () => {
          track("again", "prompts-who", "one");
          go(again(live.current));
        });
    }
  })();

  /* ---------- how it's played ---------- */

  const toWay = (way: Way, close?: () => void) => {
    if (way === "who") return;
    if (!close) return onWay(way, live.current);
    close();
    later(260, () => onWay(way, live.current));
  };
  const setup = {
    says: [
      wayName("who", lang),
      family ? (zh ? "全家版" : "Family") : hotSays(packs, lang) || (packs.length === MILD.length && (zh ? "不带辣" : "Nothing spicy")),
      packs.length < (family ? FAMILY_ALL : MILD).length && !isHot(packs) && (zh ? `${packs.length} 类题` : `${packs.length} categor${packs.length > 1 ? "ies" : "y"}`),
    ],
    children: (close: () => void) => (
      <>
        <Ways<Way>
          label={zh ? "玩法" : "Way to play"}
          value="who"
          onPick={(w) => toWay(w, close)}
          options={(["never", "likely", "who"] as const).map((w) => ({
            value: w,
            toy: WAY_TOY[w],
            label: wayName(w, lang),
            note: w === "never" ? line({ zh: "念出来，做过的人喝", en: "Read it out. Anyone who has, drinks" }, { zh: "念出来，做过的人受罚", en: "Read it out. Anyone who has takes the penalty" }, { zh: "念出来，做过的人弯一根手指", en: "Read it out. Anyone who has folds a finger" }) : w === "likely" ? (zh ? "数到三一起指人，看谁被指最多" : "Point on three, and see who gets the most") : zh ? "每人偷偷交一件真事，大家猜是谁" : "Everyone hands in something they've done. Guess whose it is",
          }))}
        />
        <section className="set-item">
          <h3 className="set-label">{zh ? "翻哪些题来挑" : "Cards to look through"}</h3>
          <CatTiles packs={packs} onToggle={(c) => onPacks(toggled(packs, c))} />
          <HotNote packs={packs} />
          {family && <p className="set-note">{zh ? "全家模式开着：不喝酒，也没有大人的题" : "Family mode is on: no drinks, nothing for adults only"}</p>}
        </section>
        {night && <FestToggle fest={night} on={festive} onChange={onFestive} />}
      </>
    ),
  };

  const rules = (
    <p>
      {line(
        {
          zh: "手机传一圈：轮到你，自己拿着看，从题库里翻一件你真干过的交上去，或者自己写，谁也不知道是哪件。传完放在桌子中间，一件一件念出来，数到三大家一起指是谁干的，干了的人也跟着指。把被指到的人都点上，再点「揭晓」。有人指对，纸袋就摘掉，TA 喝一口，讲讲经过；没人指对，全桌喝，手机谁也不告诉。",
          en: "Pass the phone round. On your turn, look at it alone, find something you've really done among the cards, or write it, and hand it in: nobody knows which it was. Then put the phone in the middle. Read them out one by one, and on three everyone points at whoever they think did it; whoever did it points at someone too. Tap everyone who's pointed at, then Reveal. Someone is right: the bag comes off, they drink and tell the story. Nobody is: the whole table drinks, and the phone won't say who it was.",
        },
        {
          zh: "手机传一圈：轮到你，自己拿着看，从题库里翻一件你真干过的交上去，或者自己写，谁也不知道是哪件。传完放在桌子中间，一件一件念出来，数到三大家一起指是谁干的，干了的人也跟着指。把被指到的人都点上，再点「揭晓」。有人指对，纸袋就摘掉，TA 受罚，讲讲经过；没人指对，全桌受罚，手机谁也不告诉。",
          en: "Pass the phone round. On your turn, look at it alone, find something you've really done among the cards, or write it, and hand it in: nobody knows which it was. Then put the phone in the middle. Read them out one by one, and on three everyone points at whoever they think did it; whoever did it points at someone too. Tap everyone who's pointed at, then Reveal. Someone is right: the bag comes off, they take the penalty and tell the story. Nobody is: the whole table takes it, and the phone won't say who it was.",
        },
        {
          zh: "手机传一圈：轮到你，自己拿着看，从题库里翻一件你真干过的交上去，或者自己写，谁也不知道是哪件。传完放在桌子中间，一件一件念出来，数到三大家一起指是谁干的，干了的人也跟着指。把被指到的人都点上，再点「揭晓」。有人指对，纸袋就摘掉，请 TA 讲讲经过；没人指对，手机谁也不告诉。",
          en: "Pass the phone round. On your turn, look at it alone, find something you've really done among the cards, or write it, and hand it in: nobody knows which it was. Then put the phone in the middle. Read them out one by one, and on three everyone points at whoever they think did it; whoever did it points at someone too. Tap everyone who's pointed at, then Reveal. Someone is right: the bag comes off, and they tell the story. Nobody is: the phone won't say who it was.",
        },
      )}
    </p>
  );

  const card = t.phase === "guess" || t.phase === "told" ? t.up : null;
  const key = t.phase === "pass" ? `pass-${t.turn}` : card ? `card-${t.n}` : t.phase;
  return (
    <GameShell
      title={UI.gamePrompts}
      rules={rules}
      onBack={onBack}
      counted
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      counts={Object.fromEntries(players.filter((p) => drinks[p.id]).map((p) => [p.name, drinks[p.id]]))}
      status={t.n > 0 ? { kind: "round", current: t.n, label: { zh: "第 {n} 件", en: "No. {n}" } } : undefined}
      actions={actions}
      setup={setup}
      recap={<Titles lang={lang} people={people} awards={whoAwards(ids, t.tally)} />}
    >
      <div className="pd-table is-who">
        {t.phase === "cover" && <WayTabs way="who" players={n} lang={lang} onPick={(w) => toWay(w)} />}
        <PromptDeck ref={deck}>
          <AnimatePresence>
            {!picking && (
              <motion.div
                key={key}
                className="pd-layer"
                initial={still ? { opacity: 0 } : { opacity: 0, y: 34, scale: 0.93, rotate: 2 }}
                animate={{ opacity: 1, y: 0, scale: 1, rotate: -0.6 }}
                exit={still ? { opacity: 0 } : { x: "-125%", y: 30, rotate: -13, transition: { duration: 0.42, ease: [0.3, 0, 0.6, 1] } }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
              >
                {card ? (
                  <WhoCard card={card} lang={lang} tag={zh ? `匿名 · ${t.n} / ${t.n + t.pile.length}` : `Anonymous · ${t.n} of ${t.n + t.pile.length}`} bag={bag} who={by && stand(by, told?.how === "caught" ? (step === "stamped" ? "squeeze" : "wow") : "cheer")}>
                    {stamp && (
                      <Stamp key={stamp} still={still}>
                        {stamp}
                      </Stamp>
                    )}
                  </WhoCard>
                ) : t.phase === "over" ? (
                  <ClosedCard lang={lang} of={t.n} people={people} tally={t.tally} cold={t.cold.map((d) => ({ ...d, by: null }))} stand={stand} />
                ) : t.phase === "pass" ? (
                  <WhoCover lang={lang} figure={stand(turn, "wave")} title={{ zh: `传给${inZh(turn)}`.trimEnd(), en: `Pass it to ${nameOf(turn)}` }} how={zh ? "只让 TA 一个人看" : "For their eyes only"} />
                ) : t.phase === "middle" ? (
                  <WhoCover lang={lang} bag="kept" title={{ zh: "放桌子中间", en: "Put it in the middle" }} how={zh ? "一件一件念，猜猜是谁干的" : "Read them out one by one. Who did it?"} />
                ) : (
                  <WhoCover lang={lang} family={family} fest={fest} how={zh ? "每人偷偷交一件真干过的事，大家猜是谁" : "Everyone hands in something they've done. Guess whose it is"} />
                )}
              </motion.div>
            )}
          </AnimatePresence>
          {hand.layers}
        </PromptDeck>
        <div className="pd-side">
          <div className={`pd-ask ${picking || undo ? "wd-ask" : "is-alone"}`}>
            <p role="status" className={out ? "is-said" : undefined}>
              <PromptSay lang={lang}>{ask()}</PromptSay>
            </p>
            {picking && (
              <button type="button" className="wd-write" onClick={() => afterTap(() => setWriting(true))}>
                <PenLine size={18} aria-hidden="true" />
                {zh ? "自己写" : "Write one"}
                <Tick />
              </button>
            )}
            {undo && (
              <button
                type="button"
                className="wd-write"
                aria-label={zh ? "撤回刚交的那件" : "Undo: take back what was just handed in"}
                onClick={() => {
                  afterTap(() => go(takeBack(live.current, ids)));
                  if (sound) sfx.cardSlide();
                  haptic(8);
                }}
              >
                <Undo2 size={18} aria-hidden="true" />
                {zh ? "撤回" : "Undo"}
                <Tick />
              </button>
            )}
          </div>
          {t.phase !== "over" && (
            <PromptPeople
              people={people}
              stand={stand}
              picked={by ? [by] : told ? [] : t.pointed}
              cups={out && !family ? payers(told, ids) : []}
              named={null}
              star={by}
              lit={out && !by ? told.left : null}
              stage={t.phase === "pass" || picking ? [turn] : undefined}
              bagged={round ? t.pile.map((d) => d.by) : []}
              drinks={family || round ? {} : drinks}
              gain={out && !family ? 1 : 0}
              fingers={0}
              lost={{}}
              custom={pen.isCustom}
              family={family}
              calling={calling}
              lang={lang}
              onTap={
                t.phase === "guess" && !counting
                  ? (id) => {
                      const now = point(live.current, id);
                      const more = now.pointed.length > live.current.pointed.length;
                      go(now);
                      if (sound) (more ? sfx.pluck(4 + now.pointed.length, 0.9) : sfx.woodblock(0.8, 0.5));
                      haptic(more ? 12 : 6);
                    }
                  : undefined
              }
            />
          )}
        </div>
        <p className="ui-visually-hidden" aria-live="polite">
          {t.phase === "guess" && card ? sayOf("who", card, lang) : ""}
        </p>
        <canvas ref={burst} className="pd-confetti" aria-hidden="true" />
        <AnimatePresence>
          {counting && (
            <Countdown
              go={zh ? "指！" : "Point!"}
              toy="count-1"
              sound={sound}
              still={still}
              onDone={() => {
                setCounting(false);
                setCalling(true);
                later(1100, () => setCalling(false));
              }}
            />
          )}
        </AnimatePresence>
      </div>
      <PromptOwn deed open={writing && picking} onClose={() => setWriting(false)} lang={lang} sound={sound} mode="never" onAdd={(_, text) => give({ text })} />
    </GameShell>
  );
}
