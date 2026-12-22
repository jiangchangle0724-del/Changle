import { Check, Trophy } from "lucide-react";
import { AV_COLORS, seatColor } from "../../account/Avatar";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { TimerArc } from "../../components/TimerArc";
import { MILD } from "../../data/prompts";
import { CatChips, FingersSwitch, Hands, leadOf, OutLine, PromptBack, PromptCard, PromptDeck, PromptsRecap, toggled } from "../../games/PromptCard";
import { UI } from "../../i18n";
import { confetti } from "../../lib/confetti";
import { haptic, sfx } from "../../lib/sfx";
import type { PromptsView } from "../../shared/protocol";
import { asFingers } from "../../shared/prompts";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui";
import { NetFrame } from "../NetFrame";
import { useCue, useRoom } from "../RoomContext";
import { usePlayers, useWatching } from "../players";
import { HostButton, HostRow, joinNames, SeatPicker, TurnLine, useYourTurn, Waiting } from "./common";
import { Lineup, Moment } from "../../components/Figure";
import { warm } from "../../ui/props";

export function NetPrompts({ v, onLeave }: { v: PromptsView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, offset } = useRoom();
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const pen = usePenaltyText();
  // who answers: the players (someone just watching doesn't, and isn't counted)
  const players = usePlayers();
  const watching = useWatching();
  const reader = v.reader === me;
  const never = v.mode === "never";
  // (a room from before 分类 and 数手指 sends neither: every 分类 but 辣, not counting)
  const packs = v.packs?.length ? v.packs : MILD;
  const spicy = packs.includes("spicy");
  const fingers = asFingers(v.fingers);
  const [recapOpen, setRecapOpen] = useState(false);
  useYourTurn(v.phase === "draw" && reader);
  // a new card asks everyone at once
  useCue(v.phase === "answer", () => {
    sfx.pop();
    haptic(10);
  });
  // 全员沦陷: every phone throws confetti as the answers flip (with reduced motion it never fires)
  const burst = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  useCue(v.phase === "reveal" && !!v.result && "all" in v.result && !!v.result.all, () => {
    if (!still) confetti(burst.current, { x: 0.5, y: 0.3, count: 160, spread: 120, power: 18 });
  });

  const rules = (
    <p>
      {pen.line(
        {
          zh: "我从来没有：念卡的人抽一张，每个人在自己手机上偷偷选做过还是没做过，最后一起亮出来，做过的都喝；只有一个人做过，就请 TA 讲讲。谁最有可能：每个人在手机上投一个人，票最多的喝。三十秒没选完就直接亮。数手指：每人五根或十根，喝一次弯一根，谁先弯完谁喝一杯，这局结束。分类由主人在上面选，辣是大胆的成人题，点上才会出。",
          en: "Never Have I Ever: the reader draws a card; everyone secretly answers on their own phone, then all answers flip at once and everyone who has done it drinks. If only one person has, they tell the story. Most Likely To: everyone votes for someone on their phone; the most votes drinks. After thirty seconds the answers flip anyway. Fingers: everyone starts with five or ten and folds one each time they drink. The first to run out finishes their drink and the game is over. The host picks the categories at the top; Spicy is the bold, adults-only one, dealt only when it's on.",
        },
        {
          zh: "我从来没有：念卡的人抽一张，每个人在自己手机上偷偷选做过还是没做过，最后一起亮出来，做过的都受罚；只有一个人做过，就请 TA 讲讲。谁最有可能：每个人在手机上投一个人，票最多的受罚。三十秒没选完就直接亮。数手指：每人五根或十根，罚一次弯一根，谁先弯完谁受大罚，这局结束。分类由主人在上面选，辣是大胆的成人题，点上才会出。",
          en: "Never Have I Ever: the reader draws a card; everyone secretly answers on their own phone, then all answers flip at once and everyone who has done it takes the penalty. If only one person has, they tell the story. Most Likely To: everyone votes for someone on their phone; the most votes takes the penalty. After thirty seconds the answers flip anyway. Fingers: everyone starts with five or ten and folds one for each penalty. The first to run out takes the big one and the game is over. The host picks the categories at the top; Spicy is the bold, adults-only one, dealt only when it's on.",
        },
      )}
    </p>
  );

  const result = v.result;
  // 点名卡: the player the card names sits it out (doesn't answer 我从来没有, can't be voted for)
  const who = v.who ?? null;
  const whoName = who ? nameOf(who) : "";
  const aboutMe = !!who && who === me;
  const seatOf = (pid: string) => room?.seats.find((s) => s.id === pid);
  const people = players.map((s) => ({ id: s.id, name: s.name, color: AV_COLORS[seatColor(s)] }));
  const counts = result && result.counts ? Object.entries(result.counts).sort((a, b) => b[1] - a[1]) : [];
  const out = result?.out ?? [];
  // who was caught this card: their finger count jumps
  const caught = result ? (result.yes ?? result.top ?? []) : [];
  const canDraw = reader || isHost;
  const names = (ids: string[]) => joinNames(ids.map(nameOf), lang);

  // 我从来没有's reveal, said in one line: nobody, everybody, the only one (story time), or who
  const neverLine = () => {
    const yes = result?.yes ?? [];
    if (!yes.length) return { big: zh ? "全场清白" : "Clean sweep", small: pen.line({ zh: "没人做过，都不用喝", en: "Nobody has. Nobody drinks." }, { zh: "没人做过，都不用罚", en: "Nobody has. No penalty." }) };
    if (result && "all" in result && result.all) return { big: zh ? "全员沦陷！" : "Everyone has!", small: zh ? "一起举杯" : "Raise your glasses" };
    if (result && "only" in result && result.only)
      return { big: zh ? `全场只有 ${nameOf(result.only)} 做过` : `Only ${nameOf(result.only)} has`, small: zh ? "请 TA 讲讲是怎么回事" : "Story time: tell us everything" };
    return { big: zh ? `做过的：${names(yes)}` : `Done it: ${names(yes)}`, small: null };
  };

  return (
    <NetFrame title={UI.gamePrompts} rules={rules} onLeave={onLeave}>
      <div className="deck-stage pd-stage">
        <div className="segmented-row" style={{ justifyContent: "center" }}>
          <div className="lang-tab heat-tab" role="group">
            <button aria-pressed={never} disabled={!isHost} onClick={() => g("mode", { mode: "never" })}>
              {zh ? "我从来没有" : "Never have I ever"}
            </button>
            <button aria-pressed={!never} disabled={!isHost} onClick={() => g("mode", { mode: "likely" })}>
              {zh ? "谁最有可能" : "Most likely to"}
            </button>
          </div>
        </div>
        {/* everyone sees the 分类, the host changes them (the card that's up stays); 数手指 the host
            sets between cards */}
        <CatChips packs={packs} onToggle={(c) => g("packs", { packs: toggled(packs, c) })} disabled={!isHost} strip={!!v.card} />
        {isHost && v.phase === "draw" && <FingersSwitch fingers={fingers} onFingers={(f) => g("fingers", { n: f })} />}
        <PromptDeck spicy={spicy} left={v.left}>
          <AnimatePresence mode="popLayout" initial={false}>
            {v.card ? (
              <motion.div key={v.card.zh} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ x: -300, rotate: -10, opacity: 0, transition: { duration: 0.3 } }}>
                <PromptCard mode={v.mode} card={v.card} lang={lang} name={whoName} />
              </motion.div>
            ) : (
              <motion.div key={`down-${v.mode}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <PromptBack
                  mode={v.mode}
                  hint={canDraw ? (zh ? "点一下抽一张，念出来" : "Tap to draw a card, then read it out") : leadOf(v.mode, lang)}
                  onDraw={canDraw && v.phase === "draw" ? () => g("draw") : undefined}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </PromptDeck>

        <AnimatePresence mode="wait">
          {v.phase === "draw" && (
            <motion.div key="draw" className="stack" style={{ gap: 8 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <TurnLine pid={v.reader} lead={zh ? "念卡" : "Reading"} />
              {canDraw ? (
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("draw")}>
                  {zh ? "抽一张" : "Draw a card"}
                </button>
              ) : (
                <Waiting>{zh ? `等 ${nameOf(v.reader)} 抽卡` : `Waiting for ${nameOf(v.reader)} to draw`}</Waiting>
              )}
              <p className="hint tabular" style={{ textAlign: "center" }}>
                {ui("remaining", { n: v.left })}
              </p>
            </motion.div>
          )}

          {v.phase === "answer" && (
            <motion.div key={`answer-${v.card?.zh}`} className="stack" style={{ gap: 12 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="row answer-head">
                <TimerArc seconds={30} running endsAt={v.endsAt} offset={offset} size={64} />
                <p className="hint tabular">{ui("answeredN", { n: v.answered.length, m: players.length - (never && who ? 1 : 0) })}</p>
              </div>
              {watching ? null : never && aboutMe ? (
                <p className="pd-about-me">{zh ? "这张说的是你。看看谁会承认。" : "This one's about you. See who owns up."}</p>
              ) : never ? (
                <>
                  <p className="hint" style={{ textAlign: "center" }}>
                    {zh ? "偷偷选，最后一起亮" : "Answer in secret. Everyone flips together."}
                  </p>
                  <div className="row" style={{ gap: 10 }}>
                    <button type="button" className={`btn btn-lg btn-block ${v.mine === true ? "btn-penalty" : "btn-ghost"}`} aria-pressed={v.mine === true} onClick={() => g("ans", { yes: true })}>
                      {v.mine === true && <Check size={18} strokeWidth={3} />}
                      {zh ? "我做过" : "I have"}
                    </button>
                    <button type="button" className={`btn btn-lg btn-block ${v.mine === false ? "btn-porcelain" : "btn-ghost"}`} aria-pressed={v.mine === false} onClick={() => g("ans", { yes: false })}>
                      {v.mine === false && <Check size={18} strokeWidth={3} />}
                      {zh ? "没做过" : "Never"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="hint" style={{ textAlign: "center" }}>
                    {zh ? "投一个人，不能投自己" : "Vote for someone. Not yourself."}
                  </p>
                  <SeatPicker exclude={who ? [me, who] : [me]} selected={typeof v.mine === "string" ? [v.mine] : []} onPick={(pid) => g("vote", { target: pid })} />
                </>
              )}
            </motion.div>
          )}

          {v.phase === "reveal" && result && (
            <motion.div key={`reveal-${v.card?.zh}`} className="stack" style={{ gap: 12, alignItems: "center" }} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              {never ? (
                <Lineup items={(result.yes ?? []).filter((pid) => seatOf(pid)).map((pid) => ({ seat: seatOf(pid)!, pose: "cheers" as const }))} />
              ) : (
                result.top &&
                result.top.length > 0 && (
                  <div className="moment-row">
                    {result.top.slice(0, 3).map((pid) => {
                      const st = seatOf(pid);
                      return st ? <Moment key={pid} seat={st} kind="picked" small /> : null;
                    })}
                  </div>
                )
              )}
              {never ? (
                (() => {
                  const line = neverLine();
                  const nope = players.map((s) => s.id).filter((pid) => pid !== who && (result.yes ?? []).length > 0 && !(result.yes ?? []).includes(pid));
                  return (
                    <div className="pd-reveal">
                      <p className="reveal-line">{line.big}</p>
                      {line.small && <p className="hint">{line.small}</p>}
                      {nope.length > 0 && !("all" in result && result.all) && <p className="hint">{zh ? `没做过：${names(nope)}` : `Never: ${names(nope)}`}</p>}
                    </div>
                  );
                })()
              ) : (
                <ul className="vote-list">
                  {counts.length === 0 && <li className="hint">{zh ? "没人投票" : "No votes"}</li>}
                  {counts.map(([pid, n]) => (
                    <li key={pid} className={result.top?.includes(pid) ? "is-top" : ""}>
                      <span>{nameOf(pid)}</span>
                      <span className="vote-bar" style={{ width: `${(n / Math.max(1, counts[0][1])) * 100}%` }} aria-hidden="true" />
                      <span className="tabular">{n}</span>
                    </li>
                  ))}
                </ul>
              )}
              {/* someone folded their last finger: said here, where everyone is looking */}
              {out.length > 0 && <OutLine names={out.map(nameOf)} fingers={fingers} lang={lang} />}
              {canDraw ? (
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("next")}>
                  {out.length ? (zh ? "再来一局" : "Play again") : ui("next")}
                </button>
              ) : (
                <Waiting>{ui("waitingFor", { name: nameOf(v.reader) })}</Waiting>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {fingers > 0 && <Hands people={people} fingers={fingers} lost={v.lost ?? {}} lang={lang} hot={v.phase === "reveal" ? caught : []} />}

        <div className="pd-more">
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => setRecapOpen(true)}>
            <Trophy aria-hidden="true" />
            {zh ? "这局小结" : "Recap"}
          </button>
        </div>

        <HostRow>{v.phase === "answer" && <HostButton onClick={() => g("force")}>{ui("goNow")}</HostButton>}</HostRow>
      </div>
      <Sheet open={recapOpen} onClose={() => setRecapOpen(false)} lang={lang} title={zh ? "这局小结" : "This game so far"}>
        <PromptsRecap lang={lang} people={people} tally={v.tally ?? {}} />
      </Sheet>
      <canvas ref={burst} className="pd-confetti" aria-hidden="true" />
    </NetFrame>
  );
}
NetPrompts.ahead = () => warm(["hand-5"]);
