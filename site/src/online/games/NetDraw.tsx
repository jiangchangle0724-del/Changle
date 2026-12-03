import { Check, Lightbulb, RefreshCw, RotateCcw, Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { TimerArc } from "../../components/TimerArc";
import { UI } from "../../i18n";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { DRAW_GUESS_MAX, DRAW_ROUND_MS, type DrawView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { NetPlate } from "../NetPlate";
import { useRoom, useRoomEvent } from "../RoomContext";
import { usePlayers, useWatching } from "../players";
import { HostButton, HostRow, TurnLine, useYourTurn, Waiting } from "./common";
import { hintBlanks, hintSay, hintZh, hintZhSay, hintZhShown } from "./drawHint";
import { WordCards } from "../../party/draw/WordCards";
import { LapEnd, type Piece } from "../../party/draw/LapEnd";
import { keepInk, Replay, type Ink } from "../../party/draw/Replay";
import { SeatFace } from "../People";
import { Pill } from "../../ui";
import "../../styles/draw.css";

const ROUND_S = DRAW_ROUND_MS / 1000;

export function NetDraw({ v, onLeave }: { v: DrawView; onLeave: () => void }) {
  const { me, isHost, g, act, nameOf, offset, room, strokes } = useRoom();
  const { ui, tr, lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const drawer = v.drawer === me;
  const solved = v.solved.includes(me);
  const players = usePlayers();
  const watching = useWatching();
  useYourTurn(drawer && v.phase === "pick");
  // names stay known after a seat is gone, so a drawer who walks off mid-round is still named
  const names = useRef(new Map<string, string>());
  useEffect(() => {
    for (const s of room?.seats ?? []) names.current.set(s.id, s.name);
  }, [room]);
  const gone = v.left ? (names.current.get(v.left) ?? (lang === "zh" ? "画的人" : "The drawer")) : "";

  const ranked = useMemo(
    () => players.map((s) => ({ id: s.id, name: s.name, pts: v.scores[s.id] ?? 0 })).sort((a, b) => b.pts - a.pts),
    [players, v.scores],
  );
  const diffLabel = (d: 1 | 2 | 3) => (d === 1 ? (lang === "zh" ? "简单" : "Easy") : d === 2 ? (lang === "zh" ? "中等" : "Medium") : lang === "zh" ? "困难" : "Hard");
  // what a right guess scores at least: the first one scores twice that, and the drawer scores with each
  const worth = (d: 1 | 2 | 3) => (lang === "zh" ? `${d} 分起` : `${d}+ ${ui("score")}`);

  const [guess, setGuess] = useState("");
  const feed = useRef<HTMLUListElement>(null);
  // down to the newest guess as each comes in (by its number: past 40 the list stays 40 long)
  const newest = v.guesses[v.guesses.length - 1]?.n ?? v.guesses.length;
  useEffect(() => {
    feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: "smooth" });
  }, [newest]);
  useEffect(() => setGuess(""), [v.round]);

  // each round's drawing, kept as the word goes up: drawn again then, and in the lap's gallery at its end
  const gallery = useRef(new Map<number, Ink[]>());
  const [replays, setReplays] = useState(0);
  const shown = useMemo(() => {
    if (v.phase !== "result") return null;
    const ink = keepInk(strokes.list);
    gallery.current.set(v.round, ink);
    return ink;
    // (once as each round's word goes up: strokes still holds the drawing then)
  }, [v.phase, v.round]);
  useEffect(() => setReplays(0), [v.round]);
  // the lap's end: a burst of confetti on every phone
  useEffect(() => {
    if (v.phase === "final" && !reduced()) confetti(burst.current, { x: 0.5, y: 0.2, count: 180, spread: 120, power: 18 });
  }, [v.phase]);

  const hint = v.hint ? (lang === "zh" ? (v.hint.zhShown ? hintZhShown(v.hint.zhShown) : hintZh(v.hint)) : hintBlanks(v.hint.en)) : "";
  const hintLabel = v.hint ? (lang === "zh" ? (v.hint.zhShown ? hintZhSay(v.hint.zhShown) : undefined) : hintSay(v.hint.en)) : undefined;

  // a right guess, as it happens: the one who got it gets the confetti and what it scored; the drawer
  // hears what they scored with it; everyone else, who got it (so they hurry)
  const latest = useRef(v);
  latest.current = v;
  const burst = useRef<HTMLCanvasElement>(null);
  const [cheer, setCheer] = useState<{ id: number; big: boolean; text: string } | null>(null);
  const cheers = useRef(0);
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "correct" || !e.pid) return;
    const now = latest.current;
    if (now.phase !== "draw") return;
    const first = !now.solved.length || now.solved[0] === e.pid;
    const who = nameOf(e.pid);
    let text: string;
    let big = false;
    if (e.pid === me) {
      const pts = first ? 2 * now.d : now.d;
      text = lang === "zh" ? `猜中了！+${pts} 分` : `You got it! +${pts}`;
      big = true;
      sfx.correct();
      haptic([12, 40, 12]);
      if (!reduced()) confetti(burst.current, { x: 0.5, y: 0.25, count: 140, spread: 100, power: 16 });
    } else if (now.drawer === me) {
      const pts = first ? now.d : 1;
      text = lang === "zh" ? `${who} 猜中了，你 +${pts} 分` : `${who} got it: +${pts} for you`;
      haptic(16);
    } else {
      text = lang === "zh" ? `${who} 猜中了` : `${who} got it`;
    }
    const id = ++cheers.current;
    setCheer({ id, big, text });
    window.setTimeout(() => setCheer((c) => (c?.id === id ? null : c)), big ? 2200 : 1800);
  });

  // your own guess came back nearly right: a nudge (the badge on it says so)
  const mineNear = v.guesses.filter((x) => x.pid === me && x.near).length;
  const nearSeen = useRef(mineNear);
  useEffect(() => {
    if (mineNear > nearSeen.current) haptic(18);
    nearSeen.current = mineNear;
  }, [mineNear]);
  const nearMark = (
    <span className="guess-near">{lang === "zh" ? "差一点" : "So close"}</span>
  );

  const rules = (
    <p>
      {lang === "zh"
        ? `轮到的人从三个词里挑一个（简单、中等、困难各一个，不满意可以换一批），只有他的手机看得到，然后在画板上画，一分钟。他画的每一笔都实时出现在大家的手机上。其他人在自己手机上打字猜。过了一半时间会提示是哪一类（比如动物），最后 15 秒再亮出一个字；猜得接近，你自己的手机上会说「差一点」，别人看不到。猜中得分：简单 1、中等 2、困难 3，第一个猜中的得两倍。画的人也得分：第一个人猜中时得 1、2、3 分，之后每多一个人猜中再加 1 分。猜得差不多（时钟猜钟表），画的人点一下那条就算对。没人猜中，画的人${custom ? "受罚" : "喝"}。每人画一次算一圈，一圈画完看领奖台、这一圈的奖和所有的画，画可以存成图片。`
        : `The drawer picks one of three words (one easy, one medium, one hard, or once three others); only their phone shows them. They draw on the board for a minute and every stroke appears live on every phone. Everyone else types guesses on their own phone. Halfway through, everyone is told what kind of thing it is (an animal, say), and with 15 seconds left a letter shows too. A guess that's nearly right says "So close", on your phone only. A right guess scores 1, 2 or 3 by difficulty, and the first one scores twice that. The drawer scores 1, 2 or 3 for the first right guess, and 1 more for each one after it. Close enough (plane for airplane)? The drawer taps that guess to count it. Nobody gets it? The drawer ${custom ? "takes the penalty" : "drinks"}. Once everyone has drawn, the lap ends with a podium, a few awards and all its drawings, which you can save as pictures.`}
    </p>
  );

  return (
    <NetFrame title={UI.gameDraw} rules={rules} onLeave={onLeave} dock={!(drawer && v.phase === "draw")}>
      <AnimatePresence mode="wait">
        {v.phase === "pick" && (
          <motion.div key={`pick-${v.round}`} className="stack" style={{ gap: 16 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <TurnLine pid={v.drawer} lead={lang === "zh" ? "这轮画画的是" : "Drawing this round"} />
            {drawer && v.choices?.length ? (
              <div className="draw-pick">
                <p className="hint">{lang === "zh" ? "挑一个词来画，点一下就开始，只有你看得到" : "Tap a word to start drawing it. Only you can see these."}</p>
                <WordCards choices={v.choices} onChoose={(k) => g("pick", { k })} worth={worth} />
                {!v.rerolled && (
                  <button type="button" className="btn btn-ghost btn-sm draw-reroll" onClick={() => g("reroll")}>
                    <RefreshCw size={16} aria-hidden="true" />
                    {lang === "zh" ? "换一批（一次）" : "Three other words (once)"}
                  </button>
                )}
              </div>
            ) : drawer ? (
              // (a rooms server from before the three words: pick a difficulty, as it used to be)
              <div className="porcelain setup-card">
                <p className="hint-ink" style={{ margin: "10px 0 12px" }}>
                  {lang === "zh" ? "选个难度，分数不一样。词只有你能看到。" : "Pick a difficulty. Harder words score more. Only you will see the word."}
                </p>
                <div className="stack" style={{ gap: 10 }}>
                  {([1, 2, 3] as const).map((d) => (
                    <button key={d} type="button" className={`btn btn-block ${d === 1 ? "btn-jade" : d === 2 ? "btn-gold" : "btn-porcelain"}`} onClick={() => g("pick", { d })}>
                      {diffLabel(d)} · {worth(d)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <Waiting>{lang === "zh" ? `${nameOf(v.drawer)} 在选词` : `${nameOf(v.drawer)} is choosing a word`}</Waiting>
            )}
            {ranked.some((p) => p.pts > 0) && <Scores ranked={ranked} />}
          </motion.div>
        )}

        {v.phase === "draw" && (
          <motion.div key={`draw-${v.round}`} className="stack" style={{ gap: 12 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="row draw-head">
              <TimerArc seconds={ROUND_S} running endsAt={v.endsAt} offset={offset} size={64} />
              {drawer && v.word ? (
                <div className="draw-word">
                  <span className={`draw-word-main ${lang === "zh" ? "zh-display" : "en-display"}`}>{tr(v.word)}</span>
                  <span className="hint">
                    {lang === "zh" ? v.word.en : v.word.zh} · {diffLabel(v.d)}
                  </span>
                </div>
              ) : (
                <div className="draw-word">
                  {hintLabel ? (
                    <span className="draw-hint tabular" role="img" aria-label={hintLabel}>
                      {hint}
                    </span>
                  ) : (
                    <span className="draw-hint tabular">{hint}</span>
                  )}
                  {v.hint?.kind && (
                    <motion.span key="kind" className="draw-kind" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 18 }}>
                      <Pill tone="accent" icon={Lightbulb}>
                        {lang === "zh" ? `提示：${v.hint.kind.zh}` : `Hint: ${v.hint.kind.en}`}
                      </Pill>
                    </motion.span>
                  )}
                  <span className="hint">
                    {nameOf(v.drawer)} · {diffLabel(v.d)} · {worth(v.d)}
                  </span>
                </div>
              )}
            </div>

            <NetPlate canDraw={drawer} />

            {drawer ? (
              <div className="stack" style={{ gap: 8 }}>
                <p className="hint" style={{ textAlign: "center" }}>
                  {v.solved.length
                    ? lang === "zh"
                      ? `${v.solved.length} 人猜中了`
                      : `${v.solved.length} got it`
                    : lang === "zh"
                      ? "不能写字，不能说话"
                      : "No letters, no talking"}
                </p>
                <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "center" }} onClick={() => g("giveup")}>
                  {lang === "zh" ? "画不下去了，结束这轮" : "End this round"}
                </button>
              </div>
            ) : solved ? (
              <p className="solved-line">
                <Check size={18} strokeWidth={3} />
                {lang === "zh" ? "你猜中了，等其他人" : "You got it. Waiting for the others."}
              </p>
            ) : watching ? null : (
              <form
                className="field guess-field"
                onSubmit={(e) => {
                  e.preventDefault();
                  const t = guess.trim();
                  if (!t) return;
                  g("guess", { text: t });
                  setGuess("");
                }}
              >
                <input value={guess} onChange={(e) => setGuess(e.target.value)} placeholder={lang === "zh" ? "猜是什么" : "Your guess"} maxLength={DRAW_GUESS_MAX} enterKeyHint="send" autoComplete="off" aria-label={lang === "zh" ? "猜是什么" : "Your guess"} />
                <button type="submit" className="btn btn-gold btn-sm" disabled={!guess.trim()}>
                  <Send size={15} />
                  {lang === "zh" ? "猜" : "Guess"}
                </button>
              </form>
            )}

            {drawer && v.guesses.some((x) => !x.ok) && (
              <p className="hint guess-take-hint">{lang === "zh" ? "猜得差不多？点一下那条就算对" : "Close enough? Tap a guess to count it"}</p>
            )}
            {v.guesses.length > 0 && (
              <ul className="guess-list" ref={feed} aria-live="polite">
                {v.guesses.map((x, i) =>
                  drawer && !x.ok ? (
                    // the drawer counts a guess that's close enough (时钟 for 钟表)
                    <li key={x.n ?? `i${i}`} className="is-take">
                      <button type="button" className={`guess-take ${x.near ? "is-near" : ""}`} onClick={() => g("accept", { text: x.text })}>
                        <span className="guess-who">{nameOf(x.pid)}</span>
                        <span className="guess-text">{x.text}</span>
                        {x.near && nearMark}
                        <span className="guess-take-mark">
                          <Check size={16} strokeWidth={3} aria-hidden="true" />
                          {lang === "zh" ? "算对" : "Count it"}
                        </span>
                      </button>
                    </li>
                  ) : (
                    <li key={x.n ?? `i${i}`} className={x.ok ? "is-ok" : x.near ? "is-near" : ""}>
                      <span className="guess-who">{x.pid === me ? ui("you") : nameOf(x.pid)}</span>
                      <span>{x.ok ? (lang === "zh" ? "猜中了" : "got it") : x.text}</span>
                      {!x.ok && x.near && nearMark}
                    </li>
                  ),
                )}
              </ul>
            )}
          </motion.div>
        )}

        {v.phase === "result" && (
          <motion.div key={`result-${v.round}`} className="stack" style={{ gap: 14 }} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <div className="porcelain reveal-card">
              <p className="hint-ink">{lang === "zh" ? "答案" : "The word was"}</p>
              {v.word && <p className={`word-big ${lang === "zh" ? "zh-display" : "en-display"}`}>{tr(v.word)}</p>}
              {v.word && <p className="hint-ink">{lang === "zh" ? v.word.en : v.word.zh}</p>}
              <p className="hint-ink" style={{ marginTop: 6 }}>
                {v.solved.length
                  ? lang === "zh"
                    ? `猜中：${v.solved.map(nameOf).join("、")}`
                    : `Got it: ${v.solved.map(nameOf).join(", ")}`
                  : v.left
                    ? lang === "zh"
                      ? `${gone} 不画了，这轮不罚`
                      : `${gone} stopped drawing. No penalty this round.`
                    : v.alone
                      ? lang === "zh"
                        ? "没人猜了，这轮不罚"
                        : "Nobody left to guess. No penalty this round."
                      : lang === "zh"
                      ? `没人猜中，${nameOf(v.drawer)} ${custom ? "受罚" : "喝"}`
                      : `Nobody got it. ${nameOf(v.drawer)} ${custom ? "takes the penalty" : "drinks"}.`}
              </p>
            </div>
            {shown && shown.length > 0 ? (
              <div className="stack" style={{ gap: 6 }}>
                <Replay key={replays} ink={shown} label={v.word ? (lang === "zh" ? `「${v.word.zh}」这幅画，再画一遍` : `The drawing of "${v.word.en}", drawn again`) : undefined} />
                <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "center" }} onClick={() => setReplays((n) => n + 1)}>
                  <RotateCcw size={15} aria-hidden="true" />
                  {lang === "zh" ? "再看一遍怎么画的" : "Watch it drawn again"}
                </button>
              </div>
            ) : (
              <NetPlate canDraw={false} />
            )}
            <Scores ranked={ranked} />
            {v.upnext !== undefined && (
              <p className="hint" style={{ textAlign: "center", margin: 0 }}>
                {v.upnext
                  ? lang === "zh"
                    ? `下一位：${nameOf(v.upnext)}`
                    : `Next: ${nameOf(v.upnext)}`
                  : lang === "zh"
                    ? "这一圈每人都画过了"
                    : "Everyone has drawn this lap"}
              </p>
            )}
            {drawer || isHost ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("next")}>
                {v.upnext === null ? (lang === "zh" ? "看这一圈的结果" : "See how the lap went") : lang === "zh" ? "下一位画" : "Next drawer"}
              </button>
            ) : (
              <Waiting>{ui("waitingFor", { name: nameOf(v.drawer) })}</Waiting>
            )}
          </motion.div>
        )}

        {v.phase === "final" && (
          <motion.div key={`final-${v.lap ?? 1}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <LapEnd
              zh={lang === "zh"}
              lap={v.lap ?? 1}
              top={ranked.filter((p) => p.pts > 0).map((p) => ({ ...p, face: <SeatFace seat={room?.seats.find((x) => x.id === p.id)} size={52} /> }))}
              awards={(v.awards ?? []).map((a) => ({ a, who: nameOf(a.pid) }))}
              pieces={(v.rounds ?? []).map(
                (r): Piece => ({ key: `${r.round}`, ink: gallery.current.get(r.round) ?? null, word: r.word, by: names.current.get(r.drawer) ?? nameOf(r.drawer), got: r.solved.map((pid) => names.current.get(pid) ?? nameOf(pid)) }),
              )}
              actions={
                isHost ? (
                  <>
                    <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("again")}>
                      {lang === "zh" ? "再来一圈" : "Another lap"}
                    </button>
                    <button type="button" className="btn btn-ghost btn-block" onClick={() => act({ a: "end" })}>
                      {lang === "zh" ? "不玩了，回到桌上" : "Stop and go back to the table"}
                    </button>
                  </>
                ) : (
                  <Waiting>{lang === "zh" ? "等房主决定再来一圈还是不玩了" : "Waiting for the host: another lap, or stop"}</Waiting>
                )
              }
            />
          </motion.div>
        )}
      </AnimatePresence>
      <canvas ref={burst} className="draw-confetti" aria-hidden="true" />
      <AnimatePresence>
        {cheer && (
          <motion.div
            key={cheer.id}
            className={`draw-cheer ${cheer.big ? "is-big" : ""}`}
            role="status"
            initial={{ opacity: 0, y: -16, scale: cheer.big ? 0.7 : 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={cheer.big ? { type: "spring", stiffness: 380, damping: 16 } : undefined}
          >
            {cheer.big && <Check size={22} strokeWidth={3} aria-hidden="true" />}
            {cheer.text}
          </motion.div>
        )}
      </AnimatePresence>

      <HostRow>
        {v.phase === "draw" && !drawer && <HostButton onClick={() => g("giveup")}>{lang === "zh" ? "结束这轮" : "End round"}</HostButton>}
        {/* a drawer who's away: the host takes one of their three words for them, unseen */}
        {v.phase === "pick" && !drawer && <HostButton onClick={() => g("pick", { any: true })}>{lang === "zh" ? `替 ${nameOf(v.drawer)} 随便挑一个` : `Pick any word for ${nameOf(v.drawer)}`}</HostButton>}
      </HostRow>
    </NetFrame>
  );
}

function Scores({ ranked }: { ranked: { id: string; name: string; pts: number }[] }) {
  const { me } = useRoom();
  const { ui } = useStore();
  return (
    <ul className="score-list">
      {ranked.map((p) => (
        <li key={p.id} className={p.id === me ? "is-me" : ""}>
          <span>
            {p.name}
            {p.id === me ? ` · ${ui("you")}` : ""}
          </span>
          <span className="tabular">{p.pts}</span>
        </li>
      ))}
    </ul>
  );
}
