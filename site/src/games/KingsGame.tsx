import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePenaltyText, useStore, type Player } from "../store";
import { Deck, randInt, shuffle } from "../lib/random";
import { haptic, sfx } from "../lib/sfx";
import { COMMANDS, commandText, type Command } from "../data/king";
import { GameShell, usePenalty } from "./GameShell";
import { Resume, useKeepProgress } from "./Resume";
import { Cloche } from "../components/Cloche";
import { DareTimer } from "../components/DareTimer";
import { durationOf } from "../lib/duration";
import { PlayerPicker } from "../components/PlayerPicker";
import { StickCup } from "./StickCup";
import { UI, fill } from "../i18n";

type Token = "K" | number;
type Phase = "draw" | "king" | "command" | "refusers";
type Kept = { tokens: Token[]; dealIndex: number; phase: Phase; command: { text: string; other: string; seconds: number | null; n: number } | null; taken: number[]; round: number; commands: number[]; paid: boolean };

export function KingsGame({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="king" version={1}>
      {(saved) => <KingGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function KingGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, ui, tr, lang, sound } = useStore();
  const [firstDeck] = useState(() => {
    const deck = new Deck<Command>(COMMANDS);
    if (saved) deck.restore(saved.commands);
    return deck;
  });
  const commands = useRef(firstDeck);
  const [tokens, setTokens] = useState<Token[]>(() => saved && !saved.paid ? saved.tokens : deal(players.length));
  const [dealIndex, setDealIndex] = useState(saved?.paid ? 0 : saved?.dealIndex ?? 0);
  const [pulled, setPulled] = useState<number | null>(null); // which stick in the holder was pulled
  const [revealed, setRevealed] = useState(false);
  const [phase, setPhase] = useState<Phase>(saved?.paid ? "draw" : saved?.phase ?? "draw");
  useEffect(() => {
    if (phase === "king" && sound) sfx.crown();
  }, [phase, sound]);
  /** `seconds`: the command names a time ("对视 30 秒"), so it gets a countdown; `n` tells draws apart */
  const [command, setCommand] = useState<Kept["command"]>(saved?.paid ? null : saved?.command ?? null);
  const [lidOpen, setLidOpen] = useState(false);
  const [taken, setTaken] = useState<number[]>(saved?.paid ? [] : saved?.taken ?? []);
  const [round, setRound] = useState((saved?.round ?? 1) + (saved?.paid ? 1 : 0));
  const penalty = usePenalty();
  const custom = usePenaltyText().isCustom;
  const [played, setPlayed] = useState(!!saved);
  // A half-read stick is hidden again; the number and all confirmed sticks stay the same.
  useKeepProgress<Kept>({ tokens, dealIndex, phase, command, taken, round, commands: commands.current.keep(), paid: !!penalty.call }, played);

  const king = useMemo(() => {
    const i = tokens.indexOf("K");
    return i >= 0 ? players[i] : null;
  }, [tokens, players]);

  const pull = (stickIndex: number) => {
    if (pulled !== null || taken.includes(stickIndex)) return;
    setPlayed(true);
    setPulled(stickIndex);
    if (sound) {
      sfx.woodblock(1.3, 0.7);
      sfx.whoosh(0.3, true);
    }
    haptic(12);
    window.setTimeout(() => {
      setRevealed(true);
      // every stick sounds the same: the table must not hear who is king
      if (sound) sfx.pluck(6, 0.8);
    }, 420);
  };

  // once per player: a double tap on 记住了 (the card still fading out takes the second tap) must
  // not skip the next player, who would never see their number
  const confirmed = useRef(-1);
  const confirm = () => {
    if (confirmed.current === dealIndex) return;
    confirmed.current = dealIndex;
    setTaken((t) => [...t, pulled!]);
    setPulled(null);
    setRevealed(false);
    if (dealIndex + 1 >= players.length) setPhase("king");
    else setDealIndex((i) => i + 1);
  };

  const drawCommand = () => {
    const c = commands.current.draw().card;
    const nums = shuffle(Array.from({ length: players.length - 1 }, (_, i) => i + 1)).slice(0, c.people);
    const vars = { a: nums[0] ?? randInt(1, players.length - 1), b: nums[1] ?? randInt(1, players.length - 1), c: nums[2] ?? randInt(1, players.length - 1) };
    const words = commandText(c, custom);
    setCommand((prev) => ({ text: fill(tr(words), vars), other: fill(lang === "zh" ? words.en : words.zh, vars), seconds: durationOf(words), n: (prev?.n ?? 0) + 1 }));
    setLidOpen(false);
    setPhase("command");
  };

  const newRound = () => {
    setTokens(deal(players.length));
    confirmed.current = -1;
    setDealIndex(0);
    setTaken([]);
    setPulled(null);
    setRevealed(false);
    setCommand(null);
    setRound((r) => r + 1);
    setPhase("draw");
  };

  const current = players[dealIndex];
  const myToken = tokens[dealIndex];

  // each moment's buttons, at the bottom by the thumb (the main one on the right)
  const actions =
    phase === "draw" ? (
      // (its room is kept while the stick is being pulled, so the cup never jumps)
      <motion.button key={dealIndex} type="button" className="btn btn-primary btn-lg" initial={false} animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }} disabled={!revealed} aria-hidden={!revealed} style={{ pointerEvents: revealed ? "auto" : "none" }} onClick={confirm}>
        {ui("gotIt")}
      </motion.button>
    ) : phase === "king" && king ? (
      <button type="button" className="btn btn-primary btn-lg" onClick={drawCommand}>
        {lang === "zh" ? "国王抽命令" : "King draws a command"}
      </button>
    ) : phase === "command" && lidOpen ? (
      <>
        <button type="button" className="btn btn-ghost btn-lg" onClick={() => setPhase("refusers")}>
          {lang === "zh" ? "有人不做" : "Someone refuses"}
        </button>
        <button type="button" className="btn btn-jade btn-lg" onClick={newRound}>
          {lang === "zh" ? "执行完毕" : "Done. New round"}
        </button>
      </>
    ) : undefined;

  const rules = (
    <p>
      {custom
        ? lang === "zh"
          ? "每人抽一支签，只能自己看。一支是国王，其余是号码。国王现身后抽一张命令，命令只说号码不说名字：被叫到的号码自己站出来执行。谁不执行谁受罚。每轮重新抽。"
          : "Everyone draws a stick and looks at it alone. One is the king, the rest are numbers. The king draws a command. Commands call numbers, never names: whoever holds that number steps up. Refuse and take the penalty. Redraw every round."
        : lang === "zh"
          ? "每人抽一支签，只能自己看。一支是国王，其余是号码。国王现身后抽一张命令，命令只说号码不说名字：被叫到的号码自己站出来执行。谁不执行谁喝。每轮重新抽。"
          : "Everyone draws a stick and looks at it alone. One is the king, the rest are numbers. The king draws a command. Commands call numbers, never names: whoever holds that number steps up. Refuse and drink. Redraw every round."}
    </p>
  );

  return (
    <GameShell
      title={UI.gameKing}
      rules={rules}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      status={{ kind: "round", current: round }}
      // who holds the phone while the sticks go round, then the king
      roster={{ turn: phase === "draw" ? current?.id : phase !== "refusers" ? king?.id : undefined }}
      actions={actions}
    >
      <AnimatePresence mode="wait">
        {phase === "draw" && current && (
          <motion.div key={`draw-${dealIndex}`} className="stack" style={{ gap: 12 }} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            {/* two lines of the same height either way, so the cup stays where it is */}
            {revealed ? (
              <>
                <p className="turn-line">
                  <span className="hint">{lang === "zh" ? `${current.name}，你是` : `${current.name}, you are`}</span>
                  <span className="turn-name">{myToken === "K" ? (lang === "zh" ? "国王" : "the King") : lang === "zh" ? `${myToken} 号` : `No. ${myToken}`}</span>
                </p>
                <p className="hint" style={{ textAlign: "center" }}>
                  {myToken === "K" ? (lang === "zh" ? "先别出声，等大家都抽完" : "Not a word until everyone has drawn") : lang === "zh" ? "记住号码，别说出来" : "Remember it. Tell no one."}
                </p>
              </>
            ) : (
              <>
                <p className="turn-line">
                  <span className="hint">{ui("passPhone")}</span>
                  <span className="turn-name">{current.name}</span>
                  <span className="hint tabular">
                    {dealIndex + 1} / {players.length}
                  </span>
                </p>
                <p className="hint" style={{ textAlign: "center" }}>
                  {pulled === null ? (lang === "zh" ? "抽一支签，只能自己看" : "Draw a stick. Your eyes only.") : "\u00a0"}
                </p>
              </>
            )}
            <StickCup count={players.length} gone={(i) => taken.includes(i)} pulled={pulled} token={myToken ?? null} held={revealed} onPull={pull} />
          </motion.div>
        )}

        {phase === "king" && king && (
          <motion.div key="king" className="stack" style={{ gap: 16, alignItems: "center" }} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <div className="porcelain reveal-card crown-card">
              <p className="hint-ink">{lang === "zh" ? "国王是" : "The king is"}</p>
              <p className={`word-big king-red ${lang === "zh" ? "zh-display" : "en-display"}`}>{king.name}</p>
              <p className="hint-ink">{lang === "zh" ? "其他人把号码记好，别说出来。" : "Everyone else: keep your number to yourself."}</p>
            </div>
          </motion.div>
        )}

        {phase === "command" && command && king && (
          <motion.div key="command" className="card-flow" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <p className="turn-line">
              <span className="hint">{lang === "zh" ? "国王" : "King"}</span>
              <span className="turn-name">{king.name}</span>
            </p>
            <Cloche open={lidOpen} onOpen={() => setLidOpen(true)}>
              <div className="prompt-card">
                <p className="prompt-text">{command.text}</p>
                <p className="hint-ink prompt-other">{command.other}</p>
              </div>
            </Cloche>
            {lidOpen && command.seconds !== null && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                <DareTimer seconds={command.seconds} lang={lang} resetKey={command.n} />
              </motion.div>
            )}
          </motion.div>
        )}

        {phase === "refusers" && (
          <motion.div key="refusers" className="stack" style={{ gap: 14 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <p className="hint">
              {custom
                ? lang === "zh"
                  ? "谁不执行？点一下，他受罚。"
                  : "Who refused? Tap them. They take the penalty."
                : lang === "zh"
                  ? "谁不执行？点一下，他喝。"
                  : "Who refused? Tap them. They drink."}
            </p>
            <PlayerPicker players={players} onPick={(p: Player) => penalty.show({ who: [p.name], kind: "sip" }, newRound)} />
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}

function deal(n: number): Token[] {
  const t: Token[] = ["K", ...Array.from({ length: Math.max(0, n - 1) }, (_, i) => i + 1)];
  return shuffle(t);
}
