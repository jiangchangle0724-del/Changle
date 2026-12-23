import { Check, Crown, Keyboard, Megaphone, Send, Share2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { TimerArc } from "../../components/TimerArc";
import { deckName } from "../../data/postit";
import { suggest } from "../../data/postitQuestions";
import { GAME_BY_ID } from "../../games/registry";
import { play } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { NetFrame } from "../../online/NetFrame";
import { useRoom } from "../../online/RoomContext";
import { HostButton, HostRow, useYourTurn } from "../../online/games/common";
import { useWatching } from "../../online/players";
import { bringIntoView } from "../../online/useActionsInView";
import type { PostitReply, PostitView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { POSTIT_ART, warm } from "./art";
import { DeckSheet, MIX } from "./DeckPicker";
import { BUZZ, buzz, paper as sound, tick } from "./feel";
import { markerReady } from "./paper/marker";
import { askingOf, Clues, Forehead, knownBy, Paddles, REPLY, ReplyIcon, sittersOf, verdictOf, type Sitter } from "./parts";
import { PosterSheet } from "./PosterSheet";
import { Reveal } from "./Reveal";
import { WriteNote } from "./WriteNote";
import "../../styles/party.css";
import "./net.css";

/** a tap this soon after the turn moved on was meant for the last one */
const LATE_MS = 900;

/**
 * 额头便利贴 online. Everyone writes a note for the next one round, in their own hand, and sticks it on
 * their forehead. Then, in turn: ask (out loud, or off the cards), the table answers, and guess out loud
 * for the table to judge. What each has found out stays beside them; whoever gets theirs peels it off.
 */
export function NetPostit({ v, onLeave }: { v: PostitView; onLeave: () => void }) {
  const { room, me, nameOf } = useRoom();
  const { lang, family } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const seats = room?.seats;
  const people = useMemo(() => sittersOf(v.order, seats ?? [], (id) => (id === me ? (lang === "zh" ? "你" : "You") : nameOf(id))), [v.order, seats, nameOf, me, lang]);
  const mine = v.turn === me && v.phase === "play";
  useYourTurn(mine);

  // the pen, and everybody's picture
  const looks = people.map((p) => `${p.color % 15}/${p.paper}`).join();
  useEffect(() => {
    void markerReady();
    warm(...looks.split(",").flatMap((x) => [`${POSTIT_ART}/who-${x.split("/")[0]}.webp`, `${POSTIT_ART}/stuck-${x.split("/")[1]}.webp`]));
  }, [looks]);

  // they have just got it: their own note is theirs to take off (once: not again after a reload). It comes
  // up in the same moment as the news: a moment later, and the page behind would have said the word
  const solved = v.solved.includes(me);
  const [taken, setTaken] = useState(solved);
  useEffect(() => {
    if (!solved) setTaken(false);
  }, [solved]);
  const self = people.find((p) => p.id === me);
  const body = useRef<HTMLDivElement>(null);
  // (where they stood till now: they come forward from there)
  const stood = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    if (!solved) stood.current = body.current?.querySelector(".pi-spot.is-mine .pi-who")?.getBoundingClientRect() ?? null;
  });
  useFromTop(body, `${v.phase} ${v.turn} ${v.claim ? 1 : 0}`);

  const rules = (
    <p>
      {zh
        ? `每个人给下一位写一张便利贴：用手指写、画，打字，或者随机来一个，然后贴到 TA 额头上。所有人都看得到别人的，只有自己的看不到。轮到你时，问一个只能回答是或不是的问题：大声问，或者点一张牌。大家说是，接着问；说不是，几秒后换人。想好了就点「我要猜」，大声说出来，大家来判对不对。${custom ? "猜错受罚，最后一个没猜出来的也受罚。" : "猜错喝一口，最后一个没猜出来的喝一杯。"}每个人的轮数一样：别人都猜出来了、你还少问一轮，就有最后一次机会。`
        : `Everyone makes a note for the next player: write or draw it with a finger, type it, or let the deck pick, and stick it on their forehead. Everyone sees everyone's but their own. On your turn, ask a yes-or-no question: out loud, or off a card. If the table says yes, go on; if no, it moves on in a few seconds. When you know, tap "I know!" and say it out loud: the others say whether it's right. ${custom ? "A wrong guess takes the penalty, and so does the last one still guessing." : "A wrong guess is a sip; the last one still guessing drinks a full glass."} Everyone gets the same number of turns: if the others have theirs and you are a turn behind, you get a last chance.`}
    </p>
  );

  return (
    <NetFrame title={GAME_BY_ID.postit.name} rules={rules} onLeave={onLeave}>
      <div className={`pi is-net is-${v.phase}`} ref={body}>
        {v.phase === "write" && <Writing v={v} people={people} zh={zh} family={family} />}
        {v.phase === "play" && <Playing v={v} people={people} zh={zh} mine={mine} custom={custom} />}
        {v.phase === "end" && <TheEnd v={v} people={people} zh={zh} custom={custom} />}
      </div>
      {solved && !taken && self && <Reveal from={stood} color={self.color} paper={self.paper} note={v.notes[me]} ink={v.inks?.[me]} by={v.by?.[me] && v.by[me] !== me ? nameOf(v.by[me]) : undefined} zh={zh} onDone={() => setTaken(true)} />}
    </NetFrame>
  );
}

/**
 * Whoever's turn it is stands at the top of the page, so each turn starts there, with what this phone
 * has to press in view. (Left to itself the frame looks after the lowest new button, the host's.)
 */
function useFromTop(root: React.RefObject<HTMLDivElement | null>, key: string) {
  useLayoutEffect(() => {
    const body = root.current?.closest<HTMLElement>(".net-body");
    if (!body) return;
    // (on its side the page scrolls inside the frame)
    const inner = /auto|scroll/.test(getComputedStyle(body).overflowY);
    (inner ? body : window).scrollTo({ top: 0 });
  }, [root, key]);
  // (after the frame has begun to listen for it)
  useEffect(() => {
    // at the end there is nothing to press before everyone's note has been seen
    const press = [...(root.current?.querySelectorAll<HTMLElement>(".pi-answer, .pi-card, .pi-write-go, .pi-over > li:first-child") ?? [])];
    if (press.length) bringIntoView(press);
  }, [root, key]);
}

/* ---------------------------------------------------------------- the notes are being written */

function Writing({ v, people, zh, family }: { v: PostitView; people: Sitter[]; zh: boolean; family: boolean }) {
  const { g, offset } = useRoom();
  const target = people.find((p) => p.id === v.myTarget);
  const done = !!target && v.written.includes(target.id);
  const waiting = people.filter((p) => !v.written.includes(p.id)).length;
  // the host can start without the rest: offered once their own is on, or when half the time has gone
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!v.endsAt) return;
    const id = window.setTimeout(() => setLate(true), Math.max(0, v.endsAt - 38_000 - (Date.now() + offset)));
    return () => window.clearTimeout(id);
  }, [v.endsAt, offset]);
  return (
    <>
      <div className="pi-net-head">
        <h2>
          {target && !done ? (zh ? `给 ${target.name} 写一张` : `Write ${target.name}'s note`) : zh ? "等大家写完" : "Waiting for the rest"}
          <small className="tabular" role="status">
            {zh ? `${v.written.length}/${v.order.length} 张写好了` : `${v.written.length} of ${v.order.length} ready`}
          </small>
        </h2>
        <TimerArc seconds={75} running endsAt={v.endsAt} offset={offset} size={48} resetKey="write" />
      </div>
      {target ? (
        <WriteNote
          key={target.id}
          name={target.name}
          color={target.color}
          paper={target.paper}
          zh={zh}
          stuck={done}
          note={v.notes[target.id]}
          ink={v.inks?.[target.id]}
          deck={deckName(v.pick)[zh ? "zh" : "en"]}
          onMade={(m) => ("random" in m ? g("random", { family }) : g("write", m))}
        />
      ) : null}
      {(done || !target) && waiting > 0 && (
        <Little people={people} on={(p) => v.written.includes(p.id)} zh={zh} label={(p, on) => (on ? (zh ? `${p.name} 的写好了` : `${p.name}'s is written`) : zh ? `${p.name} 的还没写` : `${p.name}'s isn't written yet`)} />
      )}
      <HostRow>
        <DeckChoice v={v} />
        {(done || !target || late) && <HostButton onClick={() => g("begin")}>{zh ? "不等了，没写的随机" : "Start now, random for the rest"}<Tick /></HostButton>}
      </HostRow>
    </>
  );
}

/** Everyone in a row, small: a note on those who have one. */
function Little({ people, on, zh, label }: { people: Sitter[]; on: (p: Sitter) => boolean; zh: boolean; label: (p: Sitter, on: boolean) => string }) {
  return (
    <ul className="pi-little" lang={zh ? "zh-CN" : "en"}>
      {people.map((p) => (
        <li key={p.id} className={on(p) ? "is-on" : ""}>
          <img src={`${POSTIT_ART}/who-${p.color % 15}.webp`} alt={label(p, on(p))} width={480} height={480} decoding="async" draggable={false} />
          {on(p) && <img className="pi-little-note" src={`${POSTIT_ART}/stuck-${p.paper}.webp`} alt="" width={480} height={480} decoding="async" draggable={false} />}
        </li>
      ))}
    </ul>
  );
}

/** The host: where the notes nobody writes come from. */
function DeckChoice({ v }: { v: PostitView }) {
  const { g, isHost } = useRoom();
  const { lang, family } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  if (!isHost || v.pick === undefined) return null;
  return (
    <>
      <HostButton onClick={() => setOpen(true)}>{zh ? `随机的词：${deckName(v.pick).zh}` : `Random notes: ${deckName(v.pick).en}`}<Tick /></HostButton>
      <DeckSheet open={open} onClose={() => setOpen(false)} pick={v.pick ?? MIX} onPick={(id) => g("pick", { id, family })} />
    </>
  );
}

/* ---------------------------------------------------------------- round the table */

function Playing({ v, people, zh, mine, custom }: { v: PostitView; people: Sitter[]; zh: boolean; mine: boolean; custom: boolean }) {
  const { me, g, nameOf } = useRoom();
  const watching = useWatching();
  const up = people.find((p) => p.id === v.turn);
  const others = people.filter((p) => p.id !== v.turn);
  const asking = askingOf(v, zh);
  const clues = v.clues?.[v.turn] ?? [];
  // when the turn came round to whoever has it (a tap meant for the last question is not an answer to the next)
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
  }, [v.turn]);
  if (!up) return null;
  const answers = !watching && v.order.includes(me) && !mine;
  const near = v.guess && !v.guess.ok && !v.solved.includes(v.guess.by) && v.order.includes(v.guess.by) ? v.guess.by : null;
  return (
    <>
      <div className="pi-side">
        <p className="pi-turn" role="status">
          {v.final ? <em>{zh ? "最后一次机会" : "Last chance"}</em> : null}
          {mine ? (zh ? "轮到你问" : "Your turn to ask") : zh ? `${up.name} 在问` : `${up.name} is asking`}
          <small className="tabular">{zh ? `${v.solved.length}/${v.order.length} 猜出来了` : `${v.solved.length} of ${v.order.length} got theirs`}</small>
        </p>
        <div className={`pi-spot ${mine ? "is-mine" : ""}`} key={up.id}>
          <Forehead p={up} v={v} zh={zh} both />
        </div>
        {asking && !v.claim && (
          <p className={`pi-bubble ${v.spoken ? "is-aloud" : ""}`} key={asking + clues.length}>
            {v.spoken && <Megaphone size={18} strokeWidth={2.6} aria-hidden="true" />}
            {v.spoken ? (mine ? (zh ? "大声问出来" : "Ask it out loud") : zh ? `${up.name} 在大声问，听着` : `${up.name} is asking out loud. Listen`) : asking}
          </p>
        )}
        <GuessToast v={v} zh={zh} nameOf={nameOf} me={me} />
      </div>

      <div className="pi-main">
        {v.claim ? (
          mine ? (
            <Claiming v={v} zh={zh} others={others} custom={custom} />
          ) : (
            <Judging v={v} zh={zh} up={up} others={others} can={answers} />
          )
        ) : mine ? (
          <Asking v={v} zh={zh} others={others} custom={custom} />
        ) : (
          <>
            {answers && (
              <div className="pi-answers" role="group" aria-label={zh ? "回答" : "Answer"}>
                {(["yes", "no", "maybe"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`pi-answer is-${r}`}
                    aria-pressed={v.replies[me] === r}
                    onClick={(e) => {
                      if (performance.now() - since.current < LATE_MS) return;
                      g("reply", { r });
                      sfx.vote(r === "yes" ? 2 : r === "no" ? 0 : 1, 0.8);
                      buzz(BUZZ.tick);
                      play(e.currentTarget.firstElementChild, [{ transform: "scale(0.7) rotate(-14deg)" }, { transform: "scale(1.15) rotate(6deg)", offset: 0.6 }, { transform: "none" }], { duration: 260, easing: "ease-out" });
                    }}
                  >
                    <ReplyIcon r={r} size={30} />
                    {REPLY[r][zh ? "zh" : "en"]}
                    <Tick />
                  </button>
                ))}
              </div>
            )}
            {answers && <p className="pi-tip">{asking ? "" : zh ? `${up.name} 开口问了，就在这里回答` : `Answer here once ${up.name} asks`}</p>}
            <Paddles people={others.filter((p) => p.id !== me)} said={v.replies} zh={zh} />
            <Clues clues={clues} zh={zh}>
              <b>{zh ? `${up.name} 已经知道` : `${up.name} knows`}</b>
            </Clues>
          </>
        )}

        <Wall v={v} people={people.filter((p) => p.id !== v.turn)} zh={zh} me={me} />

        <HostRow>
          {near && <HostButton onClick={() => g("accept")}>{zh ? `算 ${nameOf(near)} 猜对` : `Count ${nameOf(near)} as right`}<Tick /></HostButton>}
          {!mine && <HostButton onClick={() => g("pass")}>{zh ? `跳过 ${up.name}` : `Skip ${up.name}`}<Tick /></HostButton>}
        </HostRow>
      </div>
    </>
  );
}

/** The rest of the table and their notes: a tap holds one up close. */
function Wall({ v, people, zh, me }: { v: PostitView; people: Sitter[]; zh: boolean; me: string }) {
  const [near, setNear] = useState<string | null>(null);
  useEffect(() => {
    if (!near) return;
    const id = window.setTimeout(() => setNear(null), 2600);
    return () => window.clearTimeout(id);
  }, [near]);
  if (!people.length) return null;
  return (
    <ul className="pi-wall" aria-label={zh ? "大家的额头" : "Everyone's forehead"}>
      {people.map((p) => (
        <li key={p.id} className={`${v.solved.includes(p.id) ? "is-solved" : ""} ${near === p.id ? "is-near" : ""}`}>
          {/* (a picture that says what it says; a tap only brings it nearer, so it is no button to look after) */}
          <span className="pi-wall-who" role="img" aria-label={`${p.name}: ${v.inks?.[p.id] ? (zh ? "画的" : "a drawing") : (v.notes[p.id]?.[zh ? "zh" : "en"] ?? "?")}`} onClick={() => (tick(), setNear(near === p.id ? null : p.id))}>
            <Forehead p={p} v={v} zh={zh} />
          </span>
          <span className="pi-wall-name">
            {v.solved.includes(p.id) && <Check size={13} strokeWidth={3.4} aria-hidden="true" />}
            {p.id === me ? (zh ? "你" : "You") : p.name}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Your turn: a question off the cards, one of your own, or the guess. */
function Asking({ v, zh, others, custom }: { v: PostitView; zh: boolean; others: Sitter[]; custom: boolean }) {
  const { g, me, offset } = useRoom();
  const { lang } = useStore();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const clues = v.clues?.[me] ?? [];
  // what is on the table counts as asked, and as answered once the table has said
  const now = { yes: 0, no: 0, maybe: 0 } as Record<PostitReply, number>;
  for (const r of Object.values(v.replies)) now[r]++;
  const said = now.yes + now.no + now.maybe;
  const enough = said > 0 && said >= Math.ceil(others.filter((p) => p.seat?.on !== false).length * 0.6);
  const verdict = v.asking && enough ? verdictOf(now) : null;
  const live = v.askingId ?? null;
  const cards = useMemo(() => {
    const { known, asked } = knownBy(clues);
    if (live) {
      asked.push(live);
      if (verdict === "yes" || verdict === "no") known[live] = verdict;
    }
    return suggest(known, asked, v.pick ?? MIX, 6);
  }, [clues, live, verdict, v.pick]);
  // (a server not yet updated knows nothing of guesses said out loud: it is typed there)
  const aloud = v.claim !== undefined;
  const [guess, setGuess] = useState("");
  const left = v.moveAt ? Math.max(0, v.moveAt - (Date.now() + offset)) : 0;
  const ask = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    sound.flip();
    buzz(BUZZ.tick);
    play(e.currentTarget, [{ transform: "none", opacity: 1 }, { transform: "translateY(-26px) rotate(-3deg)", opacity: 0 }], { duration: 200, easing: "ease-out" });
    g("ask", { q: id, lang, text: cards.find((c) => c.id === id)?.t[lang] });
  };
  return (
    <>
      {v.final && (
        <p className="pi-last" role="status">
          {/* (broken between the two sentences, when it has to be) */}
          <span>{zh ? "别人都猜出来了。" : "Everyone else has theirs. "}</span>
          <span>{zh ? `问完再猜，猜错或放弃，${custom ? "受罚" : "喝一杯"}。` : `Ask, then guess: miss or give up, and ${custom ? "the penalty is yours" : "it's the full glass"}.`}</span>
        </p>
      )}
      {v.asking && (
        <div className="pi-said">
          <Paddles people={others} said={v.replies} zh={zh} />
          {verdict && (
            <p className={`pi-verdict is-${verdict}`} key={`${clues.length}${verdict}`} role="status">
              <ReplyIcon r={verdict} size={22} />
              {verdict === "yes" ? (zh ? "是！接着问" : "Yes! Ask on") : verdict === "no" ? (zh ? "不是" : "No") : zh ? "说不准" : "Hard to say"}
            </p>
          )}
        </div>
      )}
      <Clues clues={clues} zh={zh}>
        <b>{zh ? "你已经知道" : "You know"}</b>
      </Clues>
      {!v.asking && !clues.length && <p className="pi-tip">{zh ? "大声问一个「是不是」，或者点一张牌" : "Ask a yes-or-no question out loud, or tap a card"}</p>}
      <div className="pi-cards" key={cards.map((c) => c.id).join()}>
        {cards.map((c, i) => (
          <button key={c.id} type="button" className="pi-card" style={{ "--i": i } as CSSProperties} onClick={(e) => ask(e, c.id)}>
            {c.t[lang]}
            <Tick />
          </button>
        ))}
      </div>
      {typing ? (
        <form
          className="field pi-ask-typed"
          onSubmit={(e) => {
            e.preventDefault();
            // (a second tap on send finds the box empty: the question already asked stays)
            const q = text.trim();
            if (!q) return;
            g("ask", { text: q });
            setText("");
            setTyping(false);
            sfx.pop();
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={80} autoFocus autoComplete="off" enterKeyHint="send" placeholder={zh ? "比如：我是动物吗？" : "Am I an animal?"} aria-label={zh ? "问题" : "Question"} />
          <button type="submit" className="btn btn-moon btn-sm" aria-label={zh ? "发问" : "Ask"} disabled={!text.trim()}>
            <Send size={16} />
          </button>
        </form>
      ) : (
        <div className="pi-ask-row">
          <button
            type="button"
            className="pi-tool"
            onClick={() => {
              tick();
              g("ask", { aloud: true, lang });
            }}
          >
            <Megaphone aria-hidden="true" />
            {zh ? "我自己大声问" : "I'll ask out loud"}
            <Tick />
          </button>
          <button type="button" className="pi-tool" onClick={() => (tick(), setTyping(true))}>
            <Keyboard aria-hidden="true" />
            {zh ? "打字" : "Type it"}
            <Tick />
          </button>
        </div>
      )}
      {!aloud && (
        <form
          className="field pi-ask-typed"
          onSubmit={(e) => {
            e.preventDefault();
            if (!guess.trim()) return;
            g("guess", { text: guess.trim() });
            setGuess("");
          }}
        >
          <input value={guess} onChange={(e) => setGuess(e.target.value)} maxLength={40} placeholder={zh ? "我是……" : "I am…"} aria-label={zh ? "猜一下" : "Your guess"} />
          <button type="submit" className="btn btn-moon btn-sm" disabled={!guess.trim()}>
            {zh ? "猜" : "Guess"}
          </button>
        </form>
      )}
      <div className="pi-foot">
        <button type="button" className={`btn btn-lg pi-pass ${left > 0 ? "is-going" : ""}`} onClick={() => (tick(), g("pass"))} style={left > 0 ? ({ "--left": `${left}ms` } as CSSProperties) : undefined} key={v.moveAt ?? 0}>
          {v.final ? (zh ? "放弃" : "Give up") : zh ? "换人" : "Pass"}
          <Tick />
        </button>
        {aloud && (
          <button
            type="button"
            className="btn btn-primary btn-lg pi-know"
            onClick={() => {
              g("claim");
              sfx.drum(0.8);
              buzz(BUZZ.go);
            }}
          >
            {zh ? "我要猜！" : "I know!"}
            <Tick />
          </button>
        )}
      </div>
    </>
  );
}

/** They have said it out loud, and wait. */
function Claiming({ v, zh, others, custom }: { v: PostitView; zh: boolean; others: Sitter[]; custom: boolean }) {
  const { g } = useRoom();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const c = v.claim!;
  const said = Object.fromEntries([...c.yes.map((id) => [id, "yes"]), ...c.no.map((id) => [id, "no"])]) as Record<string, PostitReply>;
  const none = !c.yes.length && !c.no.length;
  return (
    <div className="pi-claim is-mine">
      <p className="pi-claim-say">
        <Megaphone size={40} strokeWidth={2.4} aria-hidden="true" />
        {zh ? "大声说：我是……！" : "Say it out loud: I'm…!"}
      </p>
      <p className="pi-tip">{zh ? `大家来判对不对。${custom ? "错了受罚" : "错了喝一口"}` : `The others say whether it's right. ${custom ? "Wrong takes the penalty" : "Wrong is a sip"}`}</p>
      <Paddles people={others} said={said} zh={zh} size={42} />
      {typing ? (
        <form
          className="field pi-ask-typed"
          onSubmit={(e) => {
            e.preventDefault();
            const t = text.trim();
            if (!t) return;
            // (typed: the server matches it itself, once the claim is taken back)
            g("unclaim");
            g("guess", { text: t });
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} autoFocus autoComplete="off" enterKeyHint="send" placeholder={zh ? "我是……" : "I am…"} aria-label={zh ? "猜一下" : "Your guess"} />
          <button type="submit" className="btn btn-moon btn-sm" disabled={!text.trim()}>
            {zh ? "猜" : "Guess"}
          </button>
        </form>
      ) : (
        none && (
          <div className="pi-ask-row">
            <button type="button" className="pi-tool" onClick={() => (tick(), g("unclaim"))}>
              <X aria-hidden="true" />
              {zh ? "再想想" : "Not yet"}
              <Tick />
            </button>
            {!c.text && (
              <button type="button" className="pi-tool" onClick={() => (tick(), setTyping(true))}>
                <Keyboard aria-hidden="true" />
                {zh ? "不方便说话，打字猜" : "Can't talk? Type it"}
                <Tick />
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}

/** Somebody has said theirs out loud: was it right? */
function Judging({ v, zh, up, others, can }: { v: PostitView; zh: boolean; up: Sitter; others: Sitter[]; can: boolean }) {
  const { g, me } = useRoom();
  const c = v.claim!;
  const said = Object.fromEntries([...c.yes.map((id) => [id, "yes"]), ...c.no.map((id) => [id, "no"])]) as Record<string, PostitReply>;
  const say = (ok: boolean) => {
    g("judge", { ok });
    sfx.vote(ok ? 3 : 0);
    buzz(BUZZ.ok);
  };
  return (
    <div className="pi-claim">
      <p className="pi-claim-say">{c.text ? (zh ? `${up.name} 猜「${c.text}」，对吗？` : `${up.name} says "${c.text}". Right?`) : zh ? `${up.name} 要猜了，听好。说对了吗？` : `${up.name} is guessing out loud. Right?`}</p>
      {can && (
        <div className="pi-judge" role="group" aria-label={zh ? "对不对" : "Right or wrong"}>
          <button type="button" className="pi-answer is-no" aria-pressed={said[me] === "no"} onClick={() => say(false)}>
            <X size={38} strokeWidth={3.4} aria-hidden="true" />
            {zh ? "不对" : "Wrong"}
            <Tick />
          </button>
          <button type="button" className="pi-answer is-yes" aria-pressed={said[me] === "yes"} onClick={() => say(true)}>
            <Check size={38} strokeWidth={3.4} aria-hidden="true" />
            {zh ? "就是它" : "That's it"}
            <Tick />
          </button>
        </div>
      )}
      <Paddles people={others.filter((p) => p.id !== me)} said={said} zh={zh} />
    </div>
  );
}

/** The last guess, for a moment (right or wrong), over whatever comes next. */
function GuessToast({ v, zh, nameOf, me }: { v: PostitView; zh: boolean; nameOf: (id: string) => string; me: string }) {
  const at = v.guess?.at;
  const [seen, setSeen] = useState<number | undefined>(at);
  useEffect(() => {
    if (!at || at === seen) return;
    const id = window.setTimeout(() => setSeen(at), 3600);
    return () => window.clearTimeout(id);
  }, [at, seen]);
  const guess = v.guess;
  // (whoever got it has their own note in their hands, and needs no telling)
  if (!guess || guess.at === seen || !v.order.includes(guess.by) || (guess.ok && guess.by === me)) return null;
  const who = guess.by === me ? (zh ? "你" : "You") : nameOf(guess.by);
  const word = v.notes[guess.by]?.[zh ? "zh" : "en"];
  const line = guess.ok
    ? guess.spoken || !guess.text
      ? zh
        ? `${who} 猜中了${word && !v.inks?.[guess.by] ? `：${word}` : ""}`
        : `${who} got it${word && !v.inks?.[guess.by] ? `: ${word}` : ""}`
      : zh
        ? `${who} 猜中了：${guess.text}`
        : `${who} got it: ${guess.text}`
    : guess.text
      ? zh
        ? `${who} 猜「${guess.text}」，不对`
        : `${who} guessed "${guess.text}": no`
      : zh
        ? `${who} 猜错了`
        : `${who} guessed wrong`;
  return (
    <p className={`pi-toast ${guess.ok ? "is-ok" : "is-no"}`} key={guess.at} role="status">
      {guess.ok ? <Check size={20} strokeWidth={3.4} aria-hidden="true" /> : <X size={20} strokeWidth={3.4} aria-hidden="true" />}
      {line}
    </p>
  );
}

/* ---------------------------------------------------------------- everybody knows */

function TheEnd({ v, people, zh, custom }: { v: PostitView; people: Sitter[]; zh: boolean; custom: boolean }) {
  const { g, me, nameOf, isHost } = useRoom();
  const { lang } = useStore();
  const [poster, setPoster] = useState(false);
  // (the row it stands on is as tall as what's in it: 换个游戏 on the host's phone, a second line of reactions on a narrow one)
  const foot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dock = foot.current?.closest(".net-screen")?.querySelector<HTMLElement>(".react-dock");
    if (!dock) return;
    const put = () => foot.current?.style.setProperty("--dock", `${dock.offsetHeight}px`);
    put();
    const seen = new ResizeObserver(put);
    seen.observe(dock);
    return () => seen.disconnect();
  }, []);
  const place = new Map(v.solved.map((id, i) => [id, i + 1]));
  const order = [...people].sort((a, b) => (place.get(a.id) ?? 99) - (place.get(b.id) ?? 99));
  const lost = (id: string) => !place.has(id) && (v.last === undefined || v.last === id);
  return (
    <>
      <h2 className="pi-over-title">{zh ? "全部揭晓" : "Every note, revealed"}</h2>
      <ol className="pi-over" style={{ "--cols": people.length <= 4 ? 2 : 3 } as CSSProperties}>
        {order.map((p, i) => {
          const n = v.tries[p.id] ?? 0;
          const by = v.by?.[p.id];
          return (
            <li key={p.id} className={`${place.get(p.id) === 1 ? "is-first" : ""} ${lost(p.id) ? "is-lost" : ""}`} style={{ "--i": i } as CSSProperties}>
              <Forehead p={p} v={v} zh={zh} both />
              <strong>
                {place.has(p.id) && <i className="tabular">{place.get(p.id)}</i>}
                {p.id === me ? (zh ? "你" : "You") : p.name}
              </strong>
              <small>
                {lost(p.id)
                  ? custom
                    ? zh
                      ? "最后一个，受罚"
                      : "Last one: penalty"
                    : zh
                      ? "最后一个，喝一杯"
                      : "Last one: a full glass"
                  : place.has(p.id)
                    ? zh
                      ? `猜了 ${n} 次`
                      : `${n} ${n === 1 ? "guess" : "guesses"}`
                    : zh
                      ? "没猜完，大家先走了"
                      : "Still guessing when the others left"}
                {by && by !== p.id ? (zh ? `，${by === me ? "你" : nameOf(by)}写的` : `, by ${by === me ? "you" : nameOf(by)}`) : ""}
              </small>
            </li>
          );
        })}
      </ol>
      <HostRow>
        <DeckChoice v={v} />
      </HostRow>
      {/* in sight however many sat down, over the host's way to another game (online/table/NextDish.tsx) and the reactions */}
      <div className="pi-foot is-over" ref={foot}>
        <button type="button" className="btn btn-lg" onClick={() => (tick(), setPoster(true))}>
          <Share2 size={18} strokeWidth={2.4} aria-hidden="true" />
          {zh ? "发战报" : "Share it"}
          <Tick />
        </button>
        {isHost && (
          <button type="button" className="btn btn-primary btn-lg" onClick={() => (tick(), g("again"))}>
            <Crown size={18} strokeWidth={2.4} aria-hidden="true" />
            {zh ? "再来一局" : "Play again"}
            <Tick />
          </button>
        )}
      </div>
      <PosterSheet
        open={poster}
        onClose={() => setPoster(false)}
        net
        input={() => ({ lang, table: order.map((p) => ({ name: p.seat?.name ?? p.name, color: p.color, paper: p.paper, note: v.notes[p.id] ?? null, ink: v.inks?.[p.id], place: place.get(p.id) ?? null, lost: lost(p.id) })) })}
      />
    </>
  );
}
