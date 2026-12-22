import { Crown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { StickCup } from "../../games/StickCup";
import { DareTimer } from "../../components/DareTimer";
import { durationOf } from "../../lib/duration";
import { UI } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import type { KingView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { useRoom } from "../RoomContext";
import { useWatching } from "../players";
import { HostButton, HostRow, SeatPicker, useYourTurn, Waiting } from "./common";
import { Moment } from "../../components/Figure";

export function NetKing({ v, onLeave }: { v: KingView; onLeave: () => void }) {
  const { me, g, nameOf, room } = useRoom();
  const kingSeat = v.king ? room?.seats.find((s) => s.id === v.king) : undefined;
  const { ui, tr, lang } = useStore();
  const pen = usePenaltyText();
  const inRound = v.inRound.includes(me);
  // (just watching: no stick this round, nor the next)
  const watching = useWatching();
  const amKing = v.king === me;
  const ready = v.ready.includes(me);
  useYourTurn(v.phase === "crown" && amKing);

  // which stick this phone pulled, per round; everyone else's come out of the holder from the right
  const [myStick, setMyStick] = useState<{ round: number; i: number } | null>(null);
  const stickOf = useMemo(() => {
    const map = new Map<string, number>();
    const mine = myStick?.round === v.round ? myStick.i : null;
    if (mine !== null) map.set(me, mine);
    let next = v.count - 1;
    for (const pid of v.pulledIds) {
      if (pid === me && mine !== null) continue;
      while (next >= 0 && [...map.values()].includes(next)) next--;
      if (next < 0) break;
      map.set(pid, next);
      next--;
    }
    return map;
  }, [v.pulledIds, v.count, v.round, myStick, me]);

  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (!v.pulled) {
      setRevealed(false);
      return;
    }
    // every stick sounds the same: nobody on the call hears who is king
    const id = window.setTimeout(() => {
      setRevealed(true);
      sfx.pluck(6, 0.8);
    }, 380);
    return () => window.clearTimeout(id);
  }, [v.pulled, v.round]);

  const [refusing, setRefusing] = useState(false);
  useEffect(() => setRefusing(false), [v.phase, v.round]);

  /** who holds a stick: a drawn one leaves every phone's cup */
  const ownerOf = (i: number) => [...stickOf.entries()].find(([, n]) => n === i)?.[0];

  const pull = (i: number) => {
    if (v.phase !== "deal" || v.pulled || !inRound) return;
    setMyStick({ round: v.round, i });
    g("pull");
    sfx.woodblock(1.3, 0.7);
    sfx.whoosh(0.3, true);
    haptic(12);
  };

  const token = v.myToken;
  // numbers read as the commands write them: 3号
  const tokenText = token === null ? "" : token === "K" ? (lang === "zh" ? "国王" : "King") : lang === "zh" ? `${token}号` : `No. ${token}`;

  const rules = (
    <p>
      {pen.line(
        {
          zh: "每个人在自己的手机上抽一支签，只有自己能看到。一支是国王，其余是号码。国王现身后抽一张命令，命令只叫号码不叫名字：被叫到的人在手机上按一下站出来，然后照做。不做的，国王罚他喝。",
          en: "Everyone draws a stick on their own phone, and only they see it. One is the king, the rest are numbers. The king draws a command that calls numbers, never names: whoever holds a called number taps to step forward, then does it. Refuse and the king makes you drink.",
        },
        {
          zh: "每个人在自己的手机上抽一支签，只有自己能看到。一支是国王，其余是号码。国王现身后抽一张命令，命令只叫号码不叫名字：被叫到的人在手机上按一下站出来，然后照做。不做的，国王判他受罚。",
          en: "Everyone draws a stick on their own phone, and only they see it. One is the king, the rest are numbers. The king draws a command that calls numbers, never names: whoever holds a called number taps to step forward, then does it. Refuse and the king hands you the penalty.",
        },
      )}
    </p>
  );

  return (
    <NetFrame title={UI.gameKing} rules={rules} onLeave={onLeave}>
      {/* (while it is being drawn, the stick says it) */}
      {token !== null && v.phase !== "deal" && (
        <p className="token-pill-row">
          <span className={`token-pill ${token === "K" ? "is-king" : ""}`}>
            {token === "K" && <Crown size={14} strokeWidth={2.6} />}
            {lang === "zh" ? `我是${tokenText}` : `I'm ${token === "K" ? "the King" : tokenText}`}
          </span>
          <span className="hint">{lang === "zh" ? "别说出来" : "Keep it to yourself"}</span>
        </p>
      )}

      <AnimatePresence mode="wait">
        {v.phase === "deal" && (
          <motion.div key={`deal-${v.round}`} className="stack" style={{ gap: 12 }} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <p className="hint" style={{ textAlign: "center" }}>
              {!inRound
                ? watching
                  ? "\u00a0"
                  : lang === "zh"
                    ? "这一轮发签时你还没入座，下一轮带上你"
                    : "You sat down after this round was dealt. Next round."
                : !v.pulled
                  ? lang === "zh"
                    ? "抽一支签，只有你看得到"
                    : "Draw a stick. Only you can see it."
                  : ready
                    ? ui("answeredN", { n: v.ready.length, m: v.count })
                    : revealed
                      ? lang === "zh"
                        ? `你是${tokenText}，记住，别说出来`
                        : `You're ${token === "K" ? "the King" : tokenText}. Tell no one.`
                      : "\u00a0"}
            </p>

            <StickCup
              count={v.count}
              gone={(i) => ownerOf(i) !== undefined}
              pulled={v.pulled ? (stickOf.get(me ?? "") ?? null) : null}
              token={token}
              held={revealed && token !== null}
              onPull={inRound ? pull : undefined}
            />

            {v.pulled && revealed && !ready && token !== null && (
              <motion.button type="button" className="btn btn-primary btn-lg btn-block" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} onClick={() => g("ready")}>
                {lang === "zh" ? "记住了" : "Got it"}
              </motion.button>
            )}
            {ready && <Waiting>{lang === "zh" ? "等其他人看完自己的签" : "Waiting for everyone to check their stick"}</Waiting>}
          </motion.div>
        )}

        {v.phase === "crown" && v.king && (
          <motion.div key={`crown-${v.round}`} className="stack" style={{ gap: 16, alignItems: "center" }} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            {kingSeat && <Moment seat={kingSeat} kind="king" />}
            <div className="porcelain reveal-card crown-card">
              <p className="hint-ink">{amKing ? (lang === "zh" ? "你是" : "You are") : lang === "zh" ? "国王是" : "The king is"}</p>
              <p className={`word-big king-red ${lang === "zh" ? "zh-display" : "en-display"}`}>{amKing ? (lang === "zh" ? "国王" : "the King") : nameOf(v.king)}</p>
              <p className="hint-ink">{lang === "zh" ? "其他人记好自己的号码，别说出来。" : "Everyone else: keep your number to yourself."}</p>
            </div>
            {amKing ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("command")}>
                {lang === "zh" ? "国王抽命令" : "Draw a command"}
              </button>
            ) : (
              <Waiting>{lang === "zh" ? `等国王 ${nameOf(v.king)} 抽命令` : `Waiting for King ${nameOf(v.king)}`}</Waiting>
            )}
          </motion.div>
        )}

        {v.phase === "command" && v.cmd && (
          <motion.div key={`cmd-${v.round}`} className="card-flow" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <p className="turn-line">
              <span className="hint">{lang === "zh" ? "国王" : "King"}</span>
              <span className="turn-name">{amKing ? ui("you") : nameOf(v.king)}</span>
            </p>
            <div className="porcelain prompt-card">
              <p className="prompt-text">{tr(v.cmd.text)}</p>
              <p className="hint-ink prompt-other">{lang === "zh" ? v.cmd.text.en : v.cmd.text.zh}</p>
            </div>
            {durationOf(v.cmd.text) !== null && <DareTimer seconds={durationOf(v.cmd.text)!} lang={lang} resetKey={v.round} />}
            <div className="called-row">
              {v.cmd.nums.map((n) => {
                const who = v.stepped[String(n)];
                return (
                  <motion.span key={n} className={`called-chip ${who ? "is-out" : ""}`} layout>
                    <span className="en-display">{lang === "zh" ? `${n}号` : `No. ${n}`}</span>
                    {who && <span className="called-who">{who === me ? ui("you") : nameOf(who)}</span>}
                  </motion.span>
                );
              })}
            </div>
            {typeof token === "number" && v.cmd.nums.includes(token) && !v.stepped[String(token)] && (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("step")}>
                {lang === "zh" ? `我是${token}号，站出来` : `I'm No. ${token}. Step up`}
              </button>
            )}
            {amKing ? (
              refusing ? (
                <div className="stack" style={{ gap: 10 }}>
                  <p className="hint">{pen.line({ zh: "谁不执行？点一下，他喝。", en: "Who refused? Tap them. They drink." }, { zh: "谁不执行？点一下，他受罚。", en: "Who refused? Tap them. They take the penalty." })}</p>
                  <SeatPicker
                    exclude={[v.king ?? "", ...v.refused]}
                    onPick={(pid) => {
                      g("refuse", { target: pid });
                      setRefusing(false);
                    }}
                  />
                  <button type="button" className="btn btn-ghost" onClick={() => setRefusing(false)}>
                    {ui("close")}
                  </button>
                </div>
              ) : (
                <div className="row" style={{ gap: 10 }}>
                  <button type="button" className="btn btn-penalty btn-block" onClick={() => setRefusing(true)}>
                    {lang === "zh" ? "有人不做" : "Someone refuses"}
                  </button>
                  <button type="button" className="btn btn-jade btn-block" onClick={() => g("next")}>
                    {lang === "zh" ? "执行完毕，下一轮" : "Done. Next round"}
                  </button>
                </div>
              )
            ) : (
              !(typeof token === "number" && v.cmd.nums.includes(token) && !v.stepped[String(token)]) && <Waiting>{lang === "zh" ? "国王看着呢" : "The king is watching"}</Waiting>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <HostRow>
        {v.phase === "deal" && <HostButton onClick={() => g("force")}>{ui("goNow")}</HostButton>}
        {v.phase === "crown" && !amKing && <HostButton onClick={() => g("command")}>{lang === "zh" ? "替国王抽命令" : "Draw for the king"}</HostButton>}
        {v.phase === "command" && !amKing && <HostButton onClick={() => g("next")}>{lang === "zh" ? "下一轮" : "Next round"}</HostButton>}
        {v.phase !== "deal" && <HostButton onClick={() => g("redeal")}>{lang === "zh" ? "重新发签" : "Redeal"}</HostButton>}
      </HostRow>
    </NetFrame>
  );
}
