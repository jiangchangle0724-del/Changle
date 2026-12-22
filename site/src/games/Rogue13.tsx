import { Camera, DoorOpen, Hand, MessageCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePenaltyText, useStore, type Player } from "../store";
import { Deck } from "../lib/random";
import { haptic, sfx } from "../lib/sfx";
import { fullDeck, POWER_RANK, ROGUE_MS, ROGUE_NOTES, ruleFor, ruleWords, VARIANTS, type Card, type CustomWay, type Power, type Rank, type Rule } from "../data/rogue13";
import { GameShell, usePenalty, useTurnOrder } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { HeldCard, HouseContext, RogueTable, type LeaveTo } from "./rogueCards";
import { RogueRules, useHouseStorage } from "./rogueHouse";
import { releaseShot, SavePhoto, Snapshot, useViewfinder, Viewfinder, type Shot } from "./rogueCamera";
import { RogueLog, stockOf, type LogLine } from "./rogueLog";
import { ShakeHint, useShakeToShuffle } from "./rogueShake";
import { playPower, playSting, stingOf } from "./rogueSounds";
import { PlayerPicker } from "../components/PlayerPicker";
import { TimerArc } from "../components/TimerArc";
import type { PenaltyCall } from "../components/PenaltyStamp";
import { UI } from "../i18n";
import { useBackCloses } from "../router";

export { PlayingCard } from "./rogueCards";

type Phase = "idle" | "revealed" | "pick" | "group-loser";

/** How long the bottom button ignores taps after it changed what it does (a quick double tap is ~120–250ms apart). */
const SETTLE_MS = 450;

/** The deck has run out: the pile comes back onto the deck, then the deck riffles, then the next card comes. */
const GATHER_MS = 380;
const RIFFLE_MS = 820;

/**
 * A power being used on the one phone: the camera's freeze and then its judgement, the nose's
 * judgement, the bathroom question (and the pass being used), the troublemaker's question.
 */
type Using =
  | { power: "camera"; step: "freeze" | "judge" }
  | { power: "nose" }
  | { power: "wc"; went?: Player }
  | { power: "trouble" };

type Kept = {
  cards: number[];
  card: Card | null;
  phase: Phase;
  holders: Partial<Record<Rank, Player>>;
  /** the bathroom pass has been used once this deck (older saves: not yet) */
  wcUsed?: boolean;
  /** the camera and the nose go once per card: which ones their current holder has used (older saves: not yet) */
  used?: { camera?: boolean; nose?: boolean };
  reshuffled: boolean;
  turn: number;
  /** 牌谱: this deck's cards as they came, with names (older saves: it starts with the next card) */
  log?: LogLine[];
  /** this deck's penalties by name, the powers' included (the recap when the deck runs out) */
  tally?: Record<string, number>;
  /** which deck of the night this is, from 1 */
  decks?: number;
};

/** The cards, in the order a Deck keeps them by (its kept places point into this). */
const CARDS = fullDeck();

export function Rogue13({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="rogue" version={1}>
      {(saved) => <RogueGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function RogueGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, ui, tr, lang, sound } = useStore();
  const zh = lang === "zh";
  const [firstDeck] = useState(() => {
    const deck = new Deck<Card>(CARDS);
    if (saved) deck.restore(saved.cards);
    return deck;
  });
  const deck = useRef(firstDeck);
  const [card, setCard] = useState<Card | null>(saved?.card ?? null);
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? "idle");
  const [holders, setHolders] = useState<Partial<Record<Rank, Player>>>(saved?.holders ?? {});
  const [wcUsed, setWcUsed] = useState(saved?.wcUsed ?? false);
  const [used, setUsed] = useState<{ camera?: boolean; nose?: boolean }>(saved?.used ?? {});
  const [remaining, setRemaining] = useState(deck.current.remaining);
  const [reshuffled, setReshuffled] = useState(saved?.reshuffled ?? false);
  // the 牌谱 (Steve, 11-26): each card of this deck as it came, who drew it, who it landed on; and what is left of each rank
  const [log, setLog] = useState<LogLine[]>(saved?.log ?? []);
  const [tally, setTally] = useState<Record<string, number>>(saved?.tally ?? {});
  const [decks, setDecks] = useState(saved?.decks ?? 1);
  const [logOpen, setLogOpen] = useState(false);
  // (the kept places change exactly when the count does)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stock = useMemo(() => stockOf(deck.current.keep().map((i) => CARDS[i].rank)), [remaining]);
  const turn = useTurnOrder(saved?.turn ?? 0);
  const penalty = usePenalty();
  // the stamp on screen ends the turn (a card's penalty), or not (a power's: the card stays)
  const [turnStamp, setTurnStamp] = useState(false);
  const custom = usePenaltyText().isCustom;
  const [played, setPlayed] = useState(!!saved);
  // A stamp that ends the turn has already counted: pick up at the next draw without paying twice.
  const ending = !!penalty.call && turnStamp;
  useKeepProgress<Kept>({
    cards: deck.current.keep(),
    card: ending ? null : card,
    phase: ending ? "idle" : phase,
    holders,
    wcUsed,
    used,
    reshuffled,
    turn: ending ? (turn.index + 1) % Math.max(1, players.length) : turn.index,
    log,
    tally,
    decks,
  }, played);

  // 每张牌可换玩法: the table's house rules, kept on this phone between games
  const [house, setHouse] = useHouseStorage();
  const rule = card ? ruleFor(card.rank, house) : null;
  // the card's words: drinking, or the penalty set in settings
  const words = rule ? ruleWords(rule, custom) : null;

  // The bottom button changes what it does as the screen moves on (抽牌 → 记住了 → 抽牌) without
  // moving from under the thumb, so the second half of a quick double tap lands on the new button.
  // A tap in the first moments after the change is that same tap, not the next step.
  const changedAt = useRef(0);
  const moveOn = () => {
    changedAt.current = performance.now();
  };
  const tooSoon = () => performance.now() - changedAt.current < SETTLE_MS;

  // the table: the deck runs out → the pile gathers back onto it → it riffles → the next card comes
  const [gathering, setGathering] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  // where the card up on the table goes when it leaves: the pile, or (a power) down to the tray
  const [leaveTo, setLeaveTo] = useState<LeaveTo>("pile");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  /** The next card: off the deck, turned over. `r`: it came from a fresh shuffle. */
  const turnOver = (r: boolean) => {
    const { card: c } = deck.current.draw();
    setReshuffled(r);
    if (r) {
      setHolders({});
      setWcUsed(false);
      setUsed({});
    }
    setRemaining(deck.current.remaining);
    setCard(c);
    setPhase("revealed");
    // a new line in the log (a fresh deck starts a fresh log and a fresh tally)
    const by = turn.current?.name ?? "";
    setLog((l) => [...(r ? [] : l), { rank: c.rank, suit: c.suit, by, hit: [] }]);
    if (r) {
      setTally({});
      setDecks((d) => d + 1);
    }
    // the card's moment once it has turned over: a power's own cue, or the kind's sting and buzz
    const rule = ruleFor(c.rank, house);
    const sting = stingOf(rule);
    if (sound) {
      sfx.cardSlide();
      window.setTimeout(() => sfx.flip(), 180);
      if (rule.power) window.setTimeout(() => playPower(rule.power!), 520);
    }
    if (sting) window.setTimeout(() => playSting(sting), 460);
    else haptic(10);
  };

  const draw = () => {
    // one card at a time: a double tap on the deck lands on the card still turning over
    if (card || gathering || shuffling || tooSoon()) return;
    moveOn();
    setPlayed(true);
    if (deck.current.remaining > 0) {
      turnOver(false);
      return;
    }
    // the deck has run out: gather the pile, riffle, then deal
    setGathering(true);
    later(GATHER_MS, () => {
      setShuffling(true);
      if (sound) sfx.shuffle();
    });
    later(GATHER_MS + RIFFLE_MS, () => {
      setShuffling(false);
      setGathering(false);
      turnOver(true);
    });
  };

  const endTurn = () => {
    moveOn();
    setCard(null);
    setPhase("idle");
    turn.next();
  };

  /** The powers out on the table: the card's rank, its holder, the power. */
  const held = useMemo(
    () =>
      (Object.entries(holders) as [Rank, Player][])
        .filter(([rank, p]) => p && ruleFor(rank, house).power)
        .map(([rank, p]) => [rank, p, ruleFor(rank, house).power!] as [Rank, Player, Power]),
    [holders, house],
  );

  /** The holder of a power, if the card is out. */
  const holderOf = (power: Power) => held.find(([, , p]) => p === power)?.[1];
  const buddy = holderOf("buddy");

  /**
   * The stamp. With a drinking buddy at the table it carries the call: whoever is penalized can
   * shout for the buddy, who drinks too (on one phone that is said out loud, not tapped).
   */
  const punish = (call: PenaltyCall, endsTurn: boolean) => {
    // (everyone drinking already has the buddy in it)
    const withBuddy = buddy && call.kind !== "safe" && call.kind !== "everyone" && !call.who.includes(buddy.name);
    const line = !withBuddy
      ? undefined
      : custom
        ? zh
          ? `喊一声“陪罚”，${buddy.name} 陪着受罚`
          : `Shout “buddy!” and ${buddy.name} takes it too`
        : zh
          ? `喊一声“陪酒”，${buddy.name} 陪着喝`
          : `Shout “buddy!” and ${buddy.name} drinks too`;
    setTurnStamp(endsTurn);
    if (endsTurn) setLeaveTo("pile");
    // the card's own penalty goes on its line of the log (a power's lands during another card: it stays off); every one counts in the deck's tally
    const hit = call.kind === "everyone" && !call.who.length ? players.map((p) => p.name) : call.who;
    if (endsTurn && call.kind !== "safe") setLog((l) => (l.length ? [...l.slice(0, -1), { ...l[l.length - 1], hit: [...l[l.length - 1].hit, ...hit] }] : l));
    if (call.kind !== "safe")
      setTally((t) => {
        const n = { ...t };
        for (const w of hit) n[w] = (n[w] ?? 0) + 1;
        return n;
      });
    penalty.show(line ? { ...call, note: call.note ? `${call.note} · ${line}` : line } : call, endsTurn ? endTurn : undefined);
    // the buddy's toast, once the stamp has landed
    if (line && sound) window.setTimeout(() => playPower("buddy", 0.9), 1400);
  };

  const resolve = () => {
    if (!rule || !card || !words || tooSoon()) return;
    moveOn();
    const me = turn.current;
    switch (rule.kind) {
      case "pick":
        setPhase("pick");
        return;
      case "self-sip":
        punish({ who: [me.name], kind: "sip", note: tr(words.title) }, true);
        return;
      case "self-full":
        punish({ who: [me.name], kind: "full", note: tr(words.title) }, true);
        return;
      case "left":
        punish({ who: [turn.left.name], kind: "sip", note: tr(words.title) }, true);
        return;
      case "right":
        punish({ who: [turn.right.name], kind: "sip", note: tr(words.title) }, true);
        return;
      case "sides":
        punish({ who: [...new Set([turn.left.name, turn.right.name])], kind: "sip", note: tr(words.title) }, true);
        return;
      case "all":
        punish({ who: [], kind: "everyone", note: tr(words.title) }, true);
        return;
      case "group":
      case "judge":
        setPhase("group-loser");
        return;
      case "hold":
        setHolders((h) => ({ ...h, [card.rank]: me }));
        // a new pass is good for one more visit; a new camera or nose for one more call
        if (rule.power === "wc") setWcUsed(false);
        if (rule.power === "camera" || rule.power === "nose") setUsed((u) => ({ ...u, [rule.power!]: undefined }));
        // the card goes down to the tray, into the holder's keeping
        setLeaveTo("tray");
        endTurn();
        return;
    }
  };
  /** The card leaves without a stamp (nobody lost the round): onto the pile. */
  const passOn = () => {
    setLeaveTo("pile");
    endTurn();
  };

  /* ---------------- the powers, used from the one phone ---------------- */

  const [using, setUsing] = useState<Using | null>(null);
  const [flash, setFlash] = useState(0);
  // the phone's back button puts a power's screen away, like a sheet
  useBackCloses(!!using, () => setUsing(null));

  const camera = holderOf("camera");
  const nose = holderOf("nose");
  const wcHolder = holderOf("wc");
  const trouble = holderOf("trouble");
  // the power on screen, by its card (none if its card has gone back into the deck)
  const usingCard = using ? held.find(([, , p]) => p === using.power) : undefined;

  // the camera card takes a real photo (rogueCamera.tsx): the phone's camera opens for the freeze, the shutter goes at its end
  const vf = useViewfinder(using?.power === "camera" && using.step === "freeze");
  const [shot, setShot] = useState<Shot | null>(null);
  const shotRef = useRef<Shot | null>(null);
  shotRef.current = shot;
  useEffect(() => () => releaseShot(shotRef.current), []);
  const useCamera = () => {
    if (!camera || using || used.camera) return;
    setUsed((u) => ({ ...u, camera: true }));
    setUsing({ power: "camera", step: "freeze" });
    haptic(30);
  };
  /** The freeze is over: the shutter (the still, if the camera is on), and the holder looks at the photo. */
  const shoot = async () => {
    const taken = await vf.snap();
    setFlash(Date.now());
    if (sound) playPower("camera");
    haptic(30);
    setShot((old) => {
      releaseShot(old);
      return taken;
    });
    setUsing((u) => (u?.power === "camera" ? { power: "camera", step: "judge" } : u));
  };
  const useNose = () => {
    if (!nose || using || used.nose) return;
    setUsed((u) => ({ ...u, nose: true }));
    setUsing({ power: "nose" });
    if (sound) playPower("nose");
    haptic([20, 40, 20]);
  };
  const askWc = () => {
    if (!wcHolder || using) return;
    setUsing({ power: "wc" });
  };
  const askTrouble = () => {
    if (!trouble || using) return;
    setUsing({ power: "trouble" });
  };
  /** Someone picked on a power's screen: the screen goes, the stamp lands. */
  const powerPenalty = (p: Player, note: { zh: string; en: string }) => {
    setUsing(null);
    punish({ who: [p.name], kind: "sip", note: tr(note) }, false);
  };
  const wentToWc = (p: Player) => {
    if (wcHolder && p.id === wcHolder.id && !wcUsed) {
      setWcUsed(true);
      setUsing({ power: "wc", went: p });
      if (sound) playPower("wc");
      return;
    }
    powerPenalty(p, custom ? ROGUE_NOTES.wcCustom : ROGUE_NOTES.wc);
  };

  /** What a tap on a held card does, for whoever holds the phone. */
  const trayAction = (power: Power, rank: Rank): { words: string; onTap: () => void; used?: boolean; quiet?: boolean } | null => {
    switch (power) {
      case "camera":
        return { words: zh ? "拍照" : "Shoot", onTap: useCamera, used: !!used.camera };
      case "nose":
        return { words: zh ? "喊摸鼻子" : "Call it", onTap: useNose, used: !!used.nose };
      case "trouble":
        return { words: tr(ruleFor(rank, house).action ?? { zh: "谁接话了", en: "Who answered?" }), onTap: askTrouble };
      case "wc":
        return { words: zh ? "上厕所" : "Bathroom", onTap: askWc, used: wcUsed, quiet: true };
      default:
        return null;
    }
  };

  const actions =
    phase === "idle" ? (
      <button type="button" className="btn btn-primary btn-lg" onClick={draw} disabled={gathering || shuffling}>
        {gathering || shuffling ? (zh ? "洗牌中" : "Shuffling") : zh ? "抽牌" : "Draw"}
      </button>
    ) : phase === "revealed" && card && rule && words ? (
      <button type="button" className={`btn btn-lg ${rule.kind === "hold" ? "btn-primary" : "btn-penalty"}`} onClick={resolve}>
        {rule.kind === "pick"
          ? ui("pickOne")
          : rule.kind === "group" || rule.kind === "judge"
            ? zh
              ? "玩完了，谁输了"
              : "Played it. Who lost?"
            : rule.kind === "hold"
              ? zh
                ? "记住了"
                : "Got it"
              : rule.kind === "self-sip" || rule.kind === "self-full"
                ? custom
                  ? ui("iTakeIt")
                  : zh
                    ? "我喝"
                    : "I drink"
                : rule.kind === "all"
                  ? custom
                    ? ui("everyone")
                    : ui("everyoneDrinks")
                  : rule.kind === "left" || rule.kind === "right" || rule.kind === "sides"
                    ? zh
                      ? "罚"
                      : "Penalty"
                  : custom
                    ? ui("whoPenalty")
                    : ui("whoDrinks")}
      </button>
    ) : phase === "group-loser" ? (
      <button type="button" className="btn btn-lg btn-ghost" style={{ color: "var(--haze)" }} onClick={passOn}>
        {zh ? "没人输，下一位" : "No one lost. Next."}
      </button>
    ) : undefined;

  /** A rank switches its way of playing: a held card of its old power goes back in the deck (the classic way leaves no entry). */
  const pickWay = (rank: Rank, id: string) => {
    const was = ruleFor(rank, house);
    const now = ruleFor(rank, { [rank]: id });
    if (was.power && was.power !== now.power) setHolders((h) => (h[rank] ? { ...h, [rank]: undefined } : h));
    setHouse((h) => {
      const n = { ...h };
      if (now.id === VARIANTS[rank][0].id) delete n[rank];
      else n[rank] = id;
      return n;
    });
  };
  /** A way of the table's own for a rank (the same housekeeping as a pick). */
  const writeWay = (rank: Rank, way: CustomWay) => {
    const was = ruleFor(rank, house);
    if (was.power) setHolders((h) => (h[rank] ? { ...h, [rank]: undefined } : h));
    setHouse((h) => ({ ...h, [rank]: way }));
  };
  const rules = <RogueRules house={house} onPick={pickWay} onWrite={writeWay} locked={card?.rank ?? null} how={howOnOnePhone} />;

  // the pile: every card dealt from this deck but the one up on the table (none while it gathers back)
  const drawn = gathering ? 0 : Math.max(0, deck.current.total - remaining - (card ? 1 : 0));
  // the deck has run out: the sheet opens by itself as this deck's recap, and can deal the next (it goes when the next deck is dealt)
  const out = remaining === 0 && !card && phase === "idle" && !gathering && !shuffling;
  useEffect(() => setLogOpen(out), [out]);
  const recap = useMemo(() => (out ? players.map((p) => ({ name: p.name, n: tally[p.name] ?? 0 })) : null), [out, players, tally]);
  // a shake of the phone deals the next deck too
  const shake = useShakeToShuffle(out, draw);

  return (
    <HouseContext.Provider value={house}>
      <GameShell title={UI.gameRogue} rules={rules} onBack={onBack} penalty={penalty.call} onPenaltyDone={penalty.done} roster={{ turn: turn.current?.id }} actions={actions}>
        {!card && (
          <div className="turn-line">
            <span className="hint">{ui("yourTurn")}</span>
            <span className="turn-name">{turn.current?.name}</span>
            <span className="hint tabular">{ui("remaining", { n: remaining })}</span>
          </div>
        )}

        <div className="card-stage">
          <RogueTable card={card} remaining={remaining} drawn={drawn} canDraw={!card && !gathering && !shuffling} onDraw={draw} drawLabel={zh ? "下滑抽牌" : "Swipe down"} shuffling={shuffling} leaveTo={leaveTo} onPile={() => setLogOpen(true)} />
        </div>
        {out && <ShakeHint shake={shake} />}
        <RogueLog open={logOpen} onClose={() => setLogOpen(false)} stock={stock} log={log} recap={recap} onShuffle={out ? draw : undefined} recapExtra={<ShakeHint shake={shake} />} deck={decks} />

        <AnimatePresence mode="wait">
          {card && rule && words && phase === "revealed" && (
            <motion.div
              key={card.rank + card.suit}
              className="porcelain rule-card"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ delay: 0.45, duration: 0.3 }}
            >
              <h2 className={`rule-title ${zh ? "zh-display" : "en-display"}`}>{tr(words.title)}</h2>
              <p className="rule-body">{tr(words.rule)}</p>
              {howOnOnePhone(rule) && <p className="hint-ink rule-online">{tr(howOnOnePhone(rule)!)}</p>}
              {reshuffled && <p className="hint-ink">{ui("deckReshuffled")}</p>}
            </motion.div>
          )}

          {card && rule && words && (phase === "pick" || phase === "group-loser") && (
            <motion.div key="pick" className="porcelain rule-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="hint-ink" style={{ marginBottom: 10 }}>
                {phase === "pick" ? ui("chooseTarget") : zh ? "点一下输的人。没人输就跳过。" : "Tap whoever lost. Nobody? Skip."}
              </p>
              <PlayerPicker players={players} onPick={(p) => punish({ who: [p.name], kind: "sip", note: tr(words.title) }, true)} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* the powers out on the table: the holder calls it out loud, whoever holds the phone taps the card */}
        {held.length > 0 && (
          <div className="rg-tray">
            {held.map(([rank, p, power]) => {
              const act = trayAction(power, rank);
              return act ? (
                <HeldCard key={rank} rank={rank} who={p.name} action={act.words} quiet={act.quiet} used={act.used} disabled={act.used && power !== "wc"} onTap={act.onTap} />
              ) : (
                <HeldCard key={rank} rank={rank} who={p.name} />
              );
            })}
          </div>
        )}

        <AnimatePresence>
          {flash > 0 && (
            <motion.div key={flash} className="camera-flash" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} onAnimationComplete={() => setFlash(0)} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {using && usingCard && (
            <motion.div
              key={using.power + ("step" in using ? using.step : "")}
              className="interrupt-layer"
              role="dialog"
              aria-modal="true"
              aria-label={tr(ruleFor(usingCard[0], house).title)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {using.power === "camera" && camera ? (
                using.step === "freeze" ? (
                  <div className="interrupt-stage">
                    {/* the camera's picture in the frame while the table holds still; the shutter goes when the seconds run out */}
                    <div className="rg-photo">
                      <div className="rg-photo-pic">
                        {vf.status !== "on" && <p className={`interrupt-big ${zh ? "zh-display" : "en-display"}`}>{zh ? "定格" : "Freeze"}</p>}
                        <Viewfinder vf={vf} />
                        <div className={vf.status === "on" ? "rg-pic-timer" : undefined}>
                          <TimerArc seconds={ROGUE_MS.freeze / 1000} running size={vf.status === "on" ? 48 : 64} ticking={false} onEnd={() => void shoot()} />
                        </div>
                      </div>
                      <p className="rg-photo-line">{zh ? `${camera.name} 要拍了，别动` : `${camera.name} is taking the photo. Don't move.`}</p>
                    </div>
                    {vf.status === "on" && <p className="hint">{zh ? "照片只留在这部手机上" : "The photo stays on this phone"}</p>}
                  </div>
                ) : (
                  <div className="interrupt-stage">
                    <div className="rg-photo">
                      <div className="rg-photo-pic">
                        {shot ? (
                          <Snapshot shot={shot} />
                        ) : (
                          <>
                            <Camera size={44} />
                            <p className="interrupt-sub">{zh ? "谁动了？" : "Who moved?"}</p>
                          </>
                        )}
                      </div>
                      <p className="rg-photo-line">{shot ? (zh ? "谁动了？" : "Who moved?") : zh ? `${camera.name} 看照片` : `${camera.name} checks the photo`}</p>
                    </div>
                    <PlayerPicker players={players} exclude={[camera.id]} onPick={(p) => powerPenalty(p, ROGUE_NOTES.camera)} />
                    <div className="rg-photo-actions">
                      <button type="button" className="btn btn-ghost" onClick={() => setUsing(null)}>
                        {zh ? "没人动" : "Nobody moved"}
                      </button>
                      {shot && <SavePhoto shot={shot} name={`changle-rogue-${Date.now()}`} />}
                    </div>
                  </div>
                )
              ) : using.power === "nose" && nose ? (
                <div className="interrupt-stage">
                  <Hand size={52} className="rg-wiggle" />
                  <p className={`interrupt-big ${zh ? "zh-display" : "en-display"}`}>{zh ? "摸鼻子" : "Nose"}</p>
                  <p className="interrupt-sub">{zh ? `${nose.name} 喊摸鼻子。最后一个摸到的是谁？` : `${nose.name} says: nose! Who was last?`}</p>
                  <PlayerPicker players={players} exclude={[nose.id]} onPick={(p) => powerPenalty(p, ROGUE_NOTES.noseSlow)} />
                  <button type="button" className="btn btn-ghost" onClick={() => setUsing(null)}>
                    {zh ? "都挺快，算了" : "All quick enough"}
                  </button>
                </div>
              ) : using.power === "wc" && wcHolder ? (
                using.went ? (
                  <div className="interrupt-stage">
                    <DoorOpen size={52} className="rg-swing" />
                    <p className="interrupt-sub">{zh ? `${using.went.name} 用掉了 WC 票，去吧` : `${using.went.name} used the pass. Go ahead.`}</p>
                    <p className="hint">{zh ? "票用过一次就作废，下一张 8 再发一张。" : "The pass is good once. The next 8 deals a new one."}</p>
                    <button type="button" className="btn btn-primary btn-lg" onClick={() => setUsing(null)}>
                      {zh ? "好" : "OK"}
                    </button>
                  </div>
                ) : (
                  <div className="interrupt-stage">
                    <DoorOpen size={44} />
                    <p className="interrupt-sub">{zh ? "谁要去厕所？" : "Who needs the bathroom?"}</p>
                    <p className="hint">
                      {wcUsed
                        ? zh
                          ? `${wcHolder.name} 的 WC 票用过了，谁去都${custom ? "先受罚" : "先喝一口"}`
                          : `${wcHolder.name}'s pass is used up. Anyone who goes ${custom ? "takes the penalty" : "drinks"} first.`
                        : zh
                          ? `WC 票在 ${wcHolder.name} 手上，其他人${custom ? "先受罚" : "先喝一口"}再去`
                          : `${wcHolder.name} holds the pass. Anyone else ${custom ? "takes the penalty" : "drinks"} first.`}
                    </p>
                    <PlayerPicker players={players} onPick={wentToWc} />
                    <button type="button" className="btn btn-ghost" onClick={() => setUsing(null)}>
                      {zh ? "不去了" : "Never mind"}
                    </button>
                  </div>
                )
              ) : using.power === "trouble" && trouble ? (
                <div className="interrupt-stage">
                  <MessageCircle size={52} className="rg-bob" />
                  <p className="interrupt-sub">{zh ? `谁接了 ${trouble.name} 的话？` : `Who answered ${trouble.name}?`}</p>
                  <PlayerPicker
                    players={players}
                    exclude={[trouble.id]}
                    onPick={(p) => {
                      if (sound) playPower("trouble");
                      powerPenalty(p, ruleFor(POWER_RANK.trouble, house).note ?? ROGUE_NOTES.trouble);
                    }}
                  />
                  <button type="button" className="btn btn-ghost" onClick={() => setUsing(null)}>
                    {zh ? "没人接" : "Nobody did"}
                  </button>
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </GameShell>
    </HouseContext.Provider>
  );
}

const howOnOnePhone = (r: Rule) => ONE_PHONE_HOW_BY_ID[r.id] ?? (r.power ? ONE_PHONE_HOW[r.power] : r.kind === "judge" ? JUDGE_HOW : undefined);

/** The rounds played off the screen: whoever holds the phone names the loser afterwards. */
const JUDGE_HOW = { zh: "玩完了，点一下输的人；没人输就跳过。", en: "Once it's played, tap whoever lost, or skip if nobody did." };

/** The troublemaker's cousins, in their own words (the rest go by their power). */
const ONE_PHONE_HOW_BY_ID: Record<string, { zh: string; en: string }> = {
  question: { zh: "问题大师牌摆在下面。谁答了你的问题，点那张牌，点他。", en: "The question master's card sits below. Tap it and pick whoever answered you." },
  rulemaker: { zh: "规矩牌摆在下面。谁犯规了，点那张牌，点他。", en: "The rule's card sits below. Tap it and pick whoever broke it." },
};

/** How each power is used when the table shares one phone (under the card, and in the rules). */
const ONE_PHONE_HOW: Partial<Record<Power, { zh: string; en: string }>> = {
  buddy: { zh: "以后谁被罚，罚单上会提醒喊陪酒。", en: "From now on every penalty reminds the table to call the buddy." },
  camera: { zh: "照相机牌摆在下面，只能用一次。你喊照相机，谁拿着手机谁点那张牌：手机的摄像头打开，大家定住几秒，咔嚓一下，看照片点出动了的人。", en: "The camera card sits below, good for one shot. Shout it, whoever holds the phone taps the card: the phone's camera opens, everyone holds still, click, and the photo tells who moved." },
  nose: { zh: "摸鼻子牌摆在下面，只能用一次。你喊摸鼻子，点那张牌，点出最后一个摸到的。", en: "The nose card sits below, good for one call. Shout it, tap the card, then tap whoever touched theirs last." },
  wc: { zh: "WC 票摆在下面。谁要去厕所，点那张牌，点自己。", en: "The pass sits below. Whoever needs to go taps it and picks their name." },
  trouble: { zh: "神经病牌摆在下面。谁接了你的话，点那张牌，点他。", en: "The troublemaker card sits below. Tap it and pick whoever answered you." },
};
