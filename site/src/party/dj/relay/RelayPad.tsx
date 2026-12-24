/**
 * 禁词接歌 on a phone. What it shows depends on whose phone it is: whoever sings has the word, the clock and the faces
 * of whoever can go next (a press says "sung" and picks at once); their team can press it for them, and has 救命; the
 * other team has the forbidden word and one big button; whoever watches has both words and the button too. The page
 * takes the colour of the team that sings.
 */
import { ArrowRight, Check, ChevronDown, Dices, Flag, LifeBuoy, Lock, Mic, PenLine, RotateCcw, Siren, ThumbsDown, Users, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { confetti } from "../../../lib/confetti";
import { haptic } from "../../../lib/sfx";
import { SeatFace } from "../../../online/People";
import { useRoom } from "../../../online/RoomContext";
import { other, pickable, RELAY, sideOf, type RelayView, type Side } from "../../../shared/dj/relay";
import { useStore } from "../../../store";
import { Button } from "../../../ui/Button";
import { Sheet } from "../../../ui/Sheet";
import type { G } from "../phone/ask";
import { Toy } from "../toys";
import { Sign } from "./Sign";
import { askOf, L, quoted, RELAY_NAME, sideName } from "./words";

type Props = { r: RelayView; g: G; zh: boolean; nameOf: (pid: string) => string; gel?: string; aside: () => void; again: () => void };

export function RelayPad({ r, g, zh, nameOf, gel, aside, again }: Props) {
  const { me, isHost, room, now } = useRoom();
  const seat = (pid: string) => room?.seats.find((s) => s.id === pid);
  const mine = sideOf(r, me);
  const say = (what: string, more: Record<string, unknown> = {}) => g("relay", { do: what, ...more });
  const singing = r.at === "sing" && r.who === me;
  const ours = mine === r.turn;
  const foe = other(r.turn);

  // a turn come round to this phone is felt
  const bits = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (singing) haptic([40, 60, 90]);
  }, [singing, r.from]);
  useEffect(() => {
    if (r.at === "out") haptic([30, 40, 30, 40, 120]);
    if (r.at !== "over" || !r.out || mine !== other(r.out.side) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    confetti(bits.current, { x: 0.12, y: 0.8, count: 90, angle: -62, spread: 44, power: 17 });
    confetti(bits.current, { x: 0.88, y: 0.8, count: 90, angle: -118, spread: 44, power: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.at]);

  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 3500);
    return () => window.clearTimeout(t);
  }, [sure]);
  const [setting, setSetting] = useState(false);

  /** the line before, its word still there to be called */
  const [late, setLate] = useState(false);
  const prev = r.at === "sing" ? r.prev : null;
  useEffect(() => {
    if (!prev || mine === prev.side) return setLate(false);
    const left = RELAY.lateMs - 700 - (now() - prev.at);
    if (left <= 0) return setLate(false);
    setLate(true);
    const t = window.setTimeout(() => setLate(false), left);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prev?.at, mine]);

  const who = nameOf(r.who);
  const loser = r.out?.side;
  const won: Side | null = r.out ? other(r.out.side) : null;
  const next = pickable(r, foe);

  let kicker: ReactNode;
  let line: ReactNode;
  if (r.at === "ready") {
    kicker = L(zh, `第 ${r.round} 局 · ${sideName(r.turn, zh)}先唱`, `Round ${r.round} · ${sideName(r.turn, zh)} goes first`);
    line = r.who === me ? L(zh, "你第一个唱", "You're first") : L(zh, `${who} 第一个唱`, `${who} is first`);
  } else if (r.at === "sing") {
    kicker = L(zh, `${sideName(r.turn, zh)}在唱 · 第 ${r.chain + 1} 句`, `${sideName(r.turn, zh)} · line ${r.chain + 1}`);
    line = singing ? L(zh, "轮到你唱！", "Your turn!") : L(zh, `${who} 在唱`, `${who} is singing`);
  } else if (r.at === "out" && r.out) {
    const w = r.bans[r.out.side] ?? "";
    kicker = L(zh, `第 ${r.round} 局 · 归${sideName(won!, zh)}`, `Round ${r.round} goes to ${sideName(won!, zh)}`);
    line = r.out.why === "ban" ? L(zh, `${nameOf(r.out.who)} 唱到了${quoted(w, true)}`, `${nameOf(r.out.who)} sang ${quoted(w, false)}`) : L(zh, `${nameOf(r.out.who)} 没接上`, `${nameOf(r.out.who)} ran out of time`);
  } else {
    kicker = L(zh, "结束", "Game over");
    line = won ? L(zh, `${sideName(won, zh)}赢了！`, `${sideName(won, zh)} wins!`) : "";
  }

  // (while someone sings, the button to call it has the word on it; whoever watches has both)
  const told = (["a", "b"] as const).filter((x) => r.bans[x] !== undefined && x !== mine && (r.at === "ready" || !mine));

  return (
    <section className={`rl is-${r.at} turn-${r.at === "over" && won ? won : r.turn}`} aria-label={zh ? RELAY_NAME.zh : RELAY_NAME.en}>
      <div className="rl-wash" aria-hidden="true" />
      <header className="rl-head">
        <Button tone="icon" icon={ChevronDown} label={L(zh, "先去点歌，游戏接着", "Back to the songs, the game goes on")} onClick={aside} />
        <Score r={r} zh={zh} mine={mine} />
        {sure ? (
          <button type="button" className="rl-sure" onClick={() => (haptic(20), say("stop"))}>
            {L(zh, "结束？", "End it?")}
          </button>
        ) : (
          <Button tone="icon" icon={X} label={L(zh, "不玩了", "End the game")} onClick={() => (r.at === "over" ? say("stop") : setSure(true))} />
        )}
      </header>

      <p className="rl-kicker">{kicker}</p>
      <h2 key={`${r.at}${r.who}${r.chain}`} className={singing || (r.at === "ready" && r.who === me) ? "is-me" : undefined} aria-live="polite">
        {r.at !== "over" && r.at !== "out" && <SeatFace seat={seat(r.who)} size={36} />}
        {line}
      </h2>

      {r.at === "over" && won ? (
        <div className="rl-won">
          <Toy name="popper" />
          <b className="tabular">
            <span className="is-a">{r.score.a}</span>
            <i>:</i>
            <span className="is-b">{r.score.b}</span>
          </b>
          <span className="rl-faces is-row">
            {r.teams[won].map((p) => (
              <SeatFace key={p} seat={seat(p)} size={48} />
            ))}
          </span>
          {r.best > 1 && <small>{L(zh, `今晚最长的一局接了 ${r.best} 句`, `Tonight's longest round: ${r.best} lines`)}</small>}
        </div>
      ) : (
        <div className="rl-stage">
          <Sign r={r} now={now} />
          {r.nope && r.at === "sing" && now() - r.nope.at < RELAY.nopeMs && (
            <p key={r.nope.at} className="rl-nope" role="status">
              {L(zh, "不算，再来一句", "Doesn't count!")}
            </p>
          )}
        </div>
      )}
      {(r.at === "ready" || r.at === "sing") && <p className={`rl-ask${r.about || singing || r.at === "ready" ? "" : " is-spare"}`}>{askOf(r, zh)}</p>}

      {/* what this phone knows that the singers don't */}
      {(r.at === "ready" || r.at === "sing") &&
        told.map((x) => (
          <p key={x} className={`rl-secret is-${x} ${r.at === "sing" && x !== r.turn ? "is-later" : ""}`}>
            <small>{L(zh, `${sideName(x, zh)}不能唱`, `${sideName(x, zh)} mustn't sing`)}</small>
            <b>{r.bans[x]}</b>
            {r.at === "ready" && <em>{L(zh, "别说出来，听到就抓", "Keep it quiet. Hear it, call it")}</em>}
          </p>
        ))}
      {mine && r.at === "ready" && (
        <p className="rl-own">
          <Lock size={16} aria-hidden="true" />
          {L(zh, `你们也有一个不能唱的词，只有${sideName(other(mine), zh)}知道`, `Your team has one too. Only ${sideName(other(mine), zh)} knows it`)}
        </p>
      )}
      {r.at === "out" && r.out && loser && (
        <p className="rl-both">{L(zh, `${sideName(won!, zh)}不能唱的是${quoted(r.bans[won!] ?? "", true)}${r.out.why === "time" ? `，${sideName(loser, zh)}的是${quoted(r.bans[loser] ?? "", true)}` : ""}`, `${sideName(won!, zh)}'s word was ${quoted(r.bans[won!] ?? "", false)}${r.out.why === "time" ? `, ${sideName(loser, zh)}'s was ${quoted(r.bans[loser] ?? "", false)}` : ""}`)}</p>
      )}
      <div className="rl-acts">
        {late && prev && r.bans[prev.side] && (
          <button type="button" className="rl-late" onClick={() => (haptic([30, 40, 60]), say("caught", { who: prev.who }))}>
            <Siren size={20} aria-hidden="true" />
            {L(zh, `抓！${nameOf(prev.who)} 刚才唱到${quoted(r.bans[prev.side]!, true)}`, `Caught: ${nameOf(prev.who)} just sang ${quoted(r.bans[prev.side]!, false)}`)}
          </button>
        )}

        {r.at === "ready" && (
          <>
            {(ours || !mine) && (
              <Button tone="primary" size="lg" block icon={Mic} onClick={() => (haptic(14), say("go"))}>
                {L(zh, "准备好了，开唱", "Ready, start singing")}
              </Button>
            )}
            <div className="rl-two">
              {r.swaps > 0 && (
                <Button tone="quiet" icon={Dices} onClick={() => (haptic(8), say("swap"))}>
                  {L(zh, `换一个（${r.swaps}）`, `Another (${r.swaps})`)}
                </Button>
              )}
              {!mine && (
                <Button tone="quiet" icon={PenLine} onClick={() => setSetting(true)}>
                  {L(zh, "自己出题", "Your own words")}
                </Button>
              )}
            </div>
          </>
        )}

        {r.at === "sing" && ours && (
          <>
            {r.help?.songs && r.help.side === mine && (
              <div className="rl-help" role="status">
                {r.help.songs.length ? (
                  r.help.songs.map((x) => (
                    <span key={x.t}>
                      <b>{x.t}</b>
                      <small>{x.a}</small>
                    </span>
                  ))
                ) : (
                  <span>{L(zh, "歌单里也没有，靠你们了", "Nothing in our songs either. It's on you")}</span>
                )}
              </div>
            )}
            <p className="rl-pick">{singing ? L(zh, "唱完了，点一个人接", "Sung? Pick who's next") : L(zh, `${who} 唱完了，点一个人接`, `${who} is done? Pick who's next`)}</p>
            <div className="rl-faces" data-n={Math.min(next.length, 5)}>
              {next.map((p) => (
                <button key={p} type="button" onClick={() => (haptic(16), say("sung", { who: r.who, to: p }))} aria-label={L(zh, `唱完了，${nameOf(p)} 接`, `Sung. ${nameOf(p)} is next`)}>
                  <SeatFace seat={seat(p)} size={56} />
                  <span>{nameOf(p)}</span>
                </button>
              ))}
            </div>
            {r.helps[r.turn] > 0 && (
              <Button tone="quiet" block icon={LifeBuoy} onClick={() => (haptic(10), say("help"))}>
                {L(zh, "想不出来，给几首歌", "Stuck? Get a few songs")}
              </Button>
            )}
          </>
        )}

        {r.at === "sing" && !ours && (
          <>
            <button type="button" className="rl-catch" onClick={() => (haptic([30, 40, 60]), say("caught", { who: r.who }))}>
              <small>{L(zh, `${sideName(r.turn, zh)}不能唱`, `${sideName(r.turn, zh)} mustn't sing`)}</small>
              <b>{r.bans[r.turn] ?? ""}</b>
              <span>
                <Siren size={26} aria-hidden="true" />
                {L(zh, "听到就按，抓！", "Heard it? Caught!")}
              </span>
            </button>
            <div className="rl-two">
              <Button tone="quiet" icon={ThumbsDown} onClick={() => (haptic(10), say("nope"))}>
                {L(zh, "不算，再来一句", "Doesn't count")}
              </Button>
              {!mine && <Join r={r} me={me} zh={zh} say={say} />}
            </div>
          </>
        )}

        {r.at === "out" && r.out && won && (
          <>
            {r.score[won] < r.win && (
              <Button tone="primary" size="lg" block icon={ArrowRight} onClick={() => (haptic(14), say("next"))}>
                {L(zh, "下一局", "Next round")}
              </Button>
            )}
            <div className="rl-two">
              {(mine !== r.out.side || isHost) && (
                <Button tone="quiet" icon={RotateCcw} onClick={() => (haptic(10), say("undo"))}>
                  {r.out.why === "ban" ? L(zh, "没唱到，接着来", "They didn't. Go on") : L(zh, "唱了，接着来", "They did sing. Go on")}
                </Button>
              )}
              {!mine && <Join r={r} me={me} zh={zh} say={say} />}
            </div>
          </>
        )}

        {r.at === "over" && (
          <>
            <Button tone="primary" size="lg" block icon={RotateCcw} onClick={() => (haptic(14), say("start", { a: r.teams.a, b: r.teams.b, pace: r.pace, win: r.win, deck: r.deck }))}>
              {L(zh, "再来一局", "Play again")}
            </Button>
            <div className="rl-two">
              <Button tone="quiet" icon={Users} onClick={again}>
                {L(zh, "换队伍", "New teams")}
              </Button>
              <Button tone="quiet" icon={Flag} onClick={() => (haptic(10), say("stop"))}>
                {L(zh, "接着放歌", "Back to the music")}
              </Button>
            </div>
          </>
        )}
      </div>

      <OwnWords on={setting && r.at === "ready"} close={() => setSetting(false)} zh={zh} gel={gel} set={(w) => say("set", w)} />
      <canvas ref={bits} className="djr-bits" aria-hidden="true" />
    </section>
  );
}

/** Red 1 : 0 Blue, a light for each round still to win. */
function Score({ r, zh, mine }: { r: RelayView; zh: boolean; mine: Side | null }) {
  const side = (x: Side) => (
    <span className={`rl-score is-${x} ${mine === x ? "is-mine" : ""}`}>
      <b>{sideName(x, zh)}</b>
      <span aria-label={String(r.score[x])}>
        {Array.from({ length: r.win }, (_, i) => (
          <i key={i} className={i < r.score[x] ? "is-on" : undefined} />
        ))}
      </span>
    </span>
  );
  return (
    <div className="rl-scores">
      {side("a")}
      {side("b")}
    </div>
  );
}

function Join({ r, me, zh, say }: { r: RelayView; me: string; zh: boolean; say: (what: string) => void }) {
  const { room } = useRoom();
  if (room?.seats.find((s) => s.id === me)?.watch) return null;
  return r.late.includes(me) ? (
    <Button tone="quiet" icon={Check} disabled>
      {L(zh, "下一局加入", "In next round")}
    </Button>
  ) : (
    <Button tone="quiet" icon={Mic} onClick={() => (haptic(8), say("join"))}>
      {L(zh, "我也要唱", "Let me sing")}
    </Button>
  );
}

/** Whoever isn't singing sets the round's words, as a host would. */
function OwnWords({ on, close, zh, gel, set }: { on: boolean; close: () => void; zh: boolean; gel?: string; set: (w: { say: string; a: string; b: string }) => void }) {
  const { lang } = useStore();
  const [w, setW] = useState({ say: "", a: "", b: "" });
  const rows = [
    { k: "say" as const, max: RELAY.sayMax, zh: "都要唱到的字", en: "The word to sing", p: L(zh, "比如：花", "love, night…") },
    { k: "a" as const, max: RELAY.banMax, zh: "红队不能唱", en: "Red mustn't sing", p: L(zh, "比如：玫瑰", "baby") },
    { k: "b" as const, max: RELAY.banMax, zh: "蓝队不能唱", en: "Blue mustn't sing", p: L(zh, "比如：春天", "forever") },
  ];
  const full = !!w.say.trim() && !!w.a.trim() && !!w.b.trim();
  return (
    <Sheet open={on} onClose={close} lang={lang} title={L(zh, "自己出题", "Your own words")} gel={gel}>
      <form
        className="rl-own-words"
        onSubmit={(e) => {
          e.preventDefault();
          if (!full) return;
          haptic(14);
          set(w);
          setW({ say: "", a: "", b: "" });
          close();
        }}
      >
        {rows.map((x) => (
          <label key={x.k}>
            <span>{zh ? x.zh : x.en}</span>
            <input value={w[x.k]} maxLength={x.max} placeholder={x.p} autoComplete="off" enterKeyHint={x.k === "b" ? "done" : "next"} onChange={(e) => setW({ ...w, [x.k]: e.target.value })} />
          </label>
        ))}
        <Button type="submit" tone="primary" size="lg" block disabled={!full}>
          {L(zh, "就唱这个", "Use these")}
        </Button>
      </form>
    </Sheet>
  );
}
