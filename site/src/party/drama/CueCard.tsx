import { ChevronLeft, ChevronRight, Clapperboard, Hand, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MOODS, PK_DEMO, pkStyle } from "../../data/dramaKit";
import { reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import type { T } from "../../i18n";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import type { DramaCall } from "./calls";
import { ASK_GAP_MS, extraAt, nextTurn, opener, type LiveCue } from "./cues";
import { Words } from "./Words";
import { Ktv, ktvMs } from "./Ktv";
import { canSpeak, speak, tongueOf } from "./narrator";
import { useOneLook } from "./oneLook";
import { clockText, dressOf, MiniMask, type Actor } from "./parts";
import { colorOfSeat, Puppet } from "./Puppet";
import { lookFor, type Mood } from "./puppetArt";
import { dramaSfx } from "./sound";
import "./act.css";

/*
 * 跟读 on a phone (Dec 21). One thing on the screen at a time: your line, big, when it's your turn; who
 * is talking and what they're saying when it isn't, with your next line to glance at. Nothing to
 * learn beforehand and nothing to look for.
 */

/** Someone's puppet, from the shoulders up, in a round window. */
export function PuppetFace({ actor, dress, palace, size = 44, mood = "calm", talking = false }: { actor: Actor; dress?: T; palace?: boolean; size?: number; mood?: Mood; talking?: boolean }) {
  const color = colorOfSeat(actor.seat);
  const look = lookFor(dress ?? actor.dress ?? actor.role, actor.seat.uid ?? actor.seat.id, color, palace);
  return (
    <span className="dm-pface" style={{ ["--fig-h" as string]: `${Math.round(size * 1.62)}px`, ["--who" as string]: color, width: size, height: size } as CSSProperties} aria-hidden="true">
      <Puppet look={look} mood={mood} talking={talking} seed={actor.pid} />
    </span>
  );
}

/** Where the act has got to: the story's four steps, the one on now filling turn by turn. */
function Progress({ c }: { c: LiveCue }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const parts = c.kind === "read" || c.kind === "turn" ? c.n : 4;
  const each = c.kind === "line" ? c.n / 4 : 1;
  const done = c.free ? parts : c.kind === "line" ? c.i / each : c.i;
  const label = c.free ? (zh ? "台词念完了" : "All lines read") : zh ? `第 ${c.i + 1} 句，共 ${c.n} 句` : `Line ${c.i + 1} of ${c.n}`;
  return (
    <span className="dm-cue-prog" role="img" aria-label={label}>
      {Array.from({ length: parts }, (_, k) => (
        <i key={k} style={{ ["--fill" as string]: Math.max(0, Math.min(1, done - k + (c.free ? 0 : 1 / each))) }} />
      ))}
    </span>
  );
}

/** Hear a line read out first, for anyone who can't read it (or wants the tune of it). */
function Hear({ text, zh }: { text: string; zh: boolean }) {
  if (!canSpeak()) return null;
  return (
    <button type="button" className="dm-cue-hear" onClick={() => speak(text.replace(/（[^）]*）|\([^)]*\)/g, " "), zh ? "zh" : "en")} aria-label={zh ? "先听一遍这句怎么念" : "Hear this line first"}>
      <Volume2 size={20} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}

/** How big the line can be: short ones fill the card, long ones still fit it. (By its own letters: a scene may be in one language only.) */
const sizeOf = (text: string, zh: boolean) => {
  const n = tongueOf(text, zh ? "zh" : "en") === "zh" ? Array.from(text).length : text.length / 2.4;
  return n <= 18 ? "xl" : n <= 34 ? "lg" : "md";
};

/**
 * The card under the stage while an act plays. `me`: whose phone this is (none on the one phone,
 * lying on the table, which always shows whoever has the line). `mood`: what the house has just
 * called for from whoever is talking. `hold`: 剧情反转 has the card for now (Act.tsx, `useTwistHold`).
 * `onTap`: on to the next line, for a reader's tap on the words.
 */
export function CueCard({ v, c, actors, me, now, culprit = false, mood, hold, onTap }: { v: DramaView; c: LiveCue; actors: Actor[]; me?: string; now: () => number; culprit?: boolean; mood?: DramaCall | null; hold?: { holding: boolean; skippedAt: number }; onTap?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  const table = me === undefined;
  const who = actors.find((a) => a.pid === c.who);
  const acting = !table && actors.some((a) => a.pid === me);
  const mine = c.kind === "beat" ? table || acting : table || c.who === me;
  const palace = v.scene?.kind === "palace";
  const dress = dressOf(v);
  const holding = !!hold?.holding;
  const key = `${v.round}|${c.i}${holding ? "|twist" : ""}`;
  // how long the words had been going when this phone got them (less than nothing: they start in a
  // moment): a late phone joins in step, and one that cut the twist short starts there and then
  const since = useSince(`${key}|${c.at}`, () => now() - (hold?.skippedAt || c.starts));
  const called = mood && mood.kind === "mood" ? MOODS[mood.mood] : null;
  const look = useRef<HTMLElement>(null);
  useOneLook(look, `${key}|${lang}|${c.free}|${called?.zh ?? ""}|${actors.length}`);
  // your turn: the phone says so, in your hand
  const said = useRef("");
  useEffect(() => {
    if (said.current === key || holding) return;
    const first = said.current === "";
    said.current = key;
    if (c.free || c.kind === "beat") return;
    if (!table && c.who === me) {
      haptic([18, 40, 18]);
      sfx.yourTurn();
    } else if (table && !first) dramaSfx.swish(0.7);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (holding && v.twist) return <TwistCard twist={v.twist} since={now() - c.at} />;
  if (c.free) return <FreeCard v={v} now={now} acting={mine || acting} />;
  if (c.kind === "read") return <Prompt v={v} c={c} reading={mine} since={since} who={who} onTap={onTap} />;
  const progress = <Progress c={c} />;

  // a scene in the actors' own words: the story's next step, the same for everyone
  if (c.kind === "beat") {
    const mineCast = acting ? v.cast.find((x) => x.pid === me) : null;
    const first = mineCast && c.i === 0 ? (mineCast.first ?? opener(v, mineCast.role)) : null;
    return (
      <section ref={look} className={`dm-cue ${mine ? "is-mine" : "is-listening"} is-beat`} key={key} aria-live="polite">
        <header className="dm-cue-top">
          <span className="dm-cue-tag">{zh ? `剧情第 ${c.i + 1} 步` : `Step ${c.i + 1} of the story`}</span>
          {progress}
        </header>
        {c.beat && <p className="dm-cue-say" data-size={sizeOf(tx(c.beat), zh)}><Words text={tx(c.beat)} /></p>}
        {v.twist && c.i === 2 && (
          <p className="dm-cue-ask">
            <span className="dm-cue-to">{zh ? "剧情反转" : "Twist"}</span>
            <Words text={tx(v.twist)} />
          </p>
        )}
        {first && (
          <p className="dm-cue-ask">
            <span className="dm-cue-to">{zh ? "你开口第一句" : "You open with"}</span>
            <Words text={tx(first)} />
          </p>
        )}
        {mine && !first && <p className="dm-cue-note">{zh ? "用自己的话演，演到差不多了点「下一步」" : "Play it in your own words, then tap Next step"}</p>}
      </section>
    );
  }

  const say = c.say ? tx(c.say) : "";
  const ask = c.ask ? tx(c.ask) : "";
  const to = actors.find((a) => a.pid === c.to);
  const sayMs = say ? ktvMs(say, zh) : 0;
  const toName = c.kind === "line" && ask ? (to ? (to.pid === me ? (zh ? "问你" : "To you") : zh ? `问 ${to.name}` : `To ${to.name}`) : zh ? "问大家" : "To everyone") : "";

  if (!mine) {
    const mineNext = acting && me ? nextTurn(v, me) : null;
    const upNext = mineNext && c.next === me;
    // (the stage above shows who has the line, in the light: here only their name goes before it)
    return (
      <section ref={look} className={`dm-cue is-listening ${upNext ? "is-next" : ""}`}>
        {progress}
        <p className="dm-cue-sub" key={key} aria-live="polite">
          {who && <span className="dm-cue-by">{who.name}</span>}
          <Ktv text={say} zh={zh} mode="reveal" since={since} />
          {ask && (
            <span className="dm-cue-sub-ask">
              <span className="dm-cue-to" style={{ animationDelay: `${Math.round(sayMs + ASK_GAP_MS - since)}ms` }}>
                {toName}
              </span>
              <Ktv text={ask} zh={zh} mode="reveal" since={since} wait={sayMs + ASK_GAP_MS} />
            </span>
          )}
        </p>
        {mineNext && (mineNext.say || mineNext.trait) && (
          <div className="dm-cue-mine-next">
            <span>{upNext ? (zh ? "下一个就是你，先看一眼" : "You're next. Have a look") : zh ? "你下一句是" : "Your next line"}</span>
            {/* (a duel's line is the same for both: what's theirs is the state they say it in) */}
            <p>{c.kind === "turn" ? `${tx(v.cast.find((x) => x.pid === me)!.role)}${zh ? "：" : ": "}${mineNext.trait ? tx(mineNext.trait) : ""}` : tx(mineNext.say ?? mineNext.trait!)}</p>
          </div>
        )}
      </section>
    );
  }

  const st = c.kind === "turn" && who ? pkStyle(who.role) : undefined;
  const extra = !table && c.kind === "line" ? extraAt(v, c.step, culprit) : null;
  return (
    <section ref={look} className="dm-cue is-mine" key={key} style={who ? ({ ["--who" as string]: colorOfSeat(who.seat) } as CSSProperties) : undefined} aria-live="polite">
      <header className="dm-cue-top">
        {table && who && <PuppetFace actor={who} palace={palace} dress={dress} size={44} talking />}
        <span className="dm-cue-tag">{table ? (who ? (zh ? `${who.name} 念` : `${who.name}'s line`) : "") : zh ? "轮到你！" : "Your line!"}</span>
        {progress}
        <Hear text={`${say} ${ask}`} zh={zh} />
      </header>
      {c.kind === "turn" && who && (
        <p className="dm-cue-style">
          {zh ? "用这个状态说：" : "Say it like this:"}
          <strong>{tx(who.role)}</strong>
        </p>
      )}
      <p className="dm-cue-say" data-size={sizeOf(say, zh)}>
        <Ktv text={say} zh={zh} mode="fill" since={since} />
      </p>
      {ask && (
        <p className="dm-cue-ask">
          <span className="dm-cue-to">{toName}</span>
          <Ktv text={ask} zh={zh} mode="fill" since={since} wait={sayMs + ASK_GAP_MS} />
        </p>
      )}
      {called && <p className="dm-cue-call">{zh ? `台下点的：${called.zh}！` : `The house wants it: ${called.en}!`}</p>}
      {extra && (
        <p className="dm-cue-extra">
          <MiniMask culprit={culprit} />
          <span>
            <Words text={tx(extra)} />
          </span>
        </p>
      )}
      {/* a duel is all in the how: always there; a role's habit, where there's room (it's on their card too) */}
      {st ? (
        <div className="dm-cue-how">
          <p>{tx(st.how)}</p>
          <p>{zh ? `比如把「${PK_DEMO.zh}」说成：${st.demo.zh}` : `“${PK_DEMO.en}” becomes: ${st.demo.en}`}</p>
        </div>
      ) : (
        c.trait && <p className="dm-cue-trait">{tx(c.trait)}</p>
      )}
    </section>
  );
}

/** Ms since the words started, worked out once for each line. */
function useSince(key: string, read: () => number): number {
  const kept = useRef<{ key: string; ms: number }>({ key: "", ms: 0 });
  if (kept.current.key !== key) kept.current = { key, ms: read() };
  return kept.current.ms;
}

/** 剧情反转！ It has the card to itself while it's read out; then whoever is next has their line. */
function TwistCard({ twist, since }: { twist: T; since: number }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (since > 2500) return;
    dramaSfx.sting();
    const gasp = window.setTimeout(() => dramaSfx.gasp(), 900);
    haptic([30, 60, 30]);
    if (ref.current && !reduced())
      ref.current.animate(
        [
          // (from small: from big it would run off the sides of the phone)
          { transform: "scale(0.6) rotate(7deg)", opacity: 0 },
          { transform: "scale(1.03) rotate(-2.4deg)", opacity: 1, offset: 0.55 },
          { transform: "scale(1) rotate(-1deg)", opacity: 1 },
        ],
        { duration: 420, easing: "ease-out" },
      );
    return () => window.clearTimeout(gasp);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="dm-cue is-twist" ref={ref} role="status">
      <p className="dm-cue-twist-label">{zh ? "剧情反转！" : "Plot twist!"}</p>
      <p className="dm-cue-say" data-size={sizeOf(zh ? twist.zh : twist.en, zh)}>
        <Words text={zh ? twist.zh : twist.en} />
      </p>
    </section>
  );
}

/** 自由发挥: the lines are done, and the last minute is the actors' own. */
function FreeCard({ v, now, acting }: { v: DramaView; now: () => number; acting: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 500);
    return () => window.clearInterval(id);
  }, []);
  const secs = Math.max(0, Math.ceil((v.endsAt - now()) / 1000));
  return (
    <section className={`dm-cue is-free ${acting ? "is-mine" : "is-listening"}`} aria-live="polite">
      <header className="dm-cue-top">
        <span className="dm-cue-tag">{zh ? "自由发挥！" : "Your own words!"}</span>
        <span className="dm-cue-secs tabular">{clockText(secs)}</span>
      </header>
      <p className="dm-cue-say" data-size="lg">
        {acting ? (zh ? "台词念完了。想吵的接着吵，想认罪的快认。" : "That's the script. Keep arguing, or confess while you can.") : zh ? "台词念完了，看他们怎么收场。想好谁是坏人了吗？" : "The script's done. Watch them talk their way out. Got your suspect?"}
      </p>
    </section>
  );
}

/**
 * A reading's words. The reader has all of it, the line they're on lit and brought to the middle, and a
 * tap anywhere on it (or the button) goes to the next; everyone else sees each line as it's read.
 */
function Prompt({ v, c, reading, since, who, onTap }: { v: DramaView; c: LiveCue; reading: boolean; since: number; who?: Actor; onTap?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const box = useRef<HTMLDivElement>(null);
  const lines = v.read?.lines ?? [];
  useEffect(() => {
    const el = box.current;
    const on = el?.querySelector<HTMLElement>("[data-on]");
    if (!el || !on) return;
    const top = on.offsetTop - (el.clientHeight - on.offsetHeight) * (reading ? 0.38 : 0.7);
    el.scrollTo({ top, behavior: reduced() ? "auto" : "smooth" });
  }, [c.i, reading]);
  return (
    <section className={`dm-cue is-read ${reading ? "is-mine" : "is-listening"}`}>
      <header className="dm-cue-top">
        {who && <PuppetFace actor={who} dress={dressOf(v)} size={40} talking />}
        <span className="dm-cue-tag">{reading ? (zh ? (v.read?.title.zh ?? "") : (v.read?.title.en ?? "")) : who ? (zh ? `${who.name} 在读` : `${who.name} is reading`) : ""}</span>
        <Progress c={c} />
      </header>
      {/* (the button under it does the same: a tap anywhere on the words is for a reader who doesn't look down) */}
      <div className="dm-tele" ref={box} onClick={reading ? onTap : undefined}>
        {lines.map((l, i) => {
          const text = zh ? l.zh : l.en;
          if (!reading && i > c.i) return null;
          return (
            <p key={i} className={i < c.i ? "is-done" : i === c.i ? "is-on" : ""} data-on={i === c.i || undefined}>
              {i === c.i ? <Ktv key={`${v.round}|${i}`} text={text} zh={zh} mode={reading ? "fill" : "reveal"} since={since} /> : <Words text={text} />}
            </p>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ the buttons */

/**
 * What this phone presses while an act plays: on to the next line, by whoever has it, by whoever is next
 * (接戏: the last speaker forgot to tap) or by the host. One big button under the thumb, which says who
 * is next (`nextName`), and a small way back beside it. While the twist is up (`onSkip`), on to the scene.
 */
export function CueButtons({ c, role, crowd, nextName, talking, onNext, onBack, onCut, onSkip }: { c: LiveCue; role: "mine" | "next" | "table"; crowd?: boolean; nextName?: string; talking?: boolean; onNext: () => void; onBack: () => void; onCut: () => void; onSkip?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  if (c.free)
    return (
      <button type="button" className="btn btn-primary btn-lg" onClick={onCut}>
        <Clapperboard size={18} aria-hidden="true" />
        {zh ? (crowd ? "演完了，让大家猜" : "演完了，去投票") : crowd ? "That's a wrap: let them guess" : "That's a wrap: vote"}
      </button>
    );
  if (onSkip)
    return (
      <button type="button" className="btn btn-primary btn-lg" onClick={onSkip}>
        {zh ? "接着演" : "On with it"}
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    );
  const last = c.i === c.n - 1;
  // (a long name would push the rest of the button off it)
  const name = nextName && Array.from(nextName).length <= (zh ? 6 : 10) ? nextName : "";
  // (on a narrow phone it breaks between the two, never inside a name)
  const both = (one: string, two: string) => (
    <span className="dm-both">
      <span>{one}</span>
      {zh ? "" : " "}
      <span>{two}</span>
    </span>
  );
  let label: ReactNode;
  if (c.kind === "read") label = last ? (zh ? "读完了" : "Done reading") : zh ? "下一句" : "Next line";
  else if (c.kind === "beat") label = zh ? (last ? "演完这一步了" : "下一步") : last ? "Done with this step" : "Next step";
  else if (role === "next") label = zh ? both(c.kind === "turn" ? "TA 演完了，" : "TA 说完了，", "轮到我") : both("They're done.", "My turn");
  else if (c.kind === "turn") label = last ? (zh ? both("演完了，", "去打星") : both("Done:", "on to the stars")) : name ? (zh ? both("演完了，", `轮到 ${name}`) : both("Done.", `${name} next`)) : zh ? both("演完了，", "换下一个") : both("Done.", "Next one");
  else if (last) label = zh ? "说完了" : "Said it";
  else if (c.next === c.who) label = zh ? "下一句" : "Next line";
  else label = name ? (zh ? both("说完了，", `轮到 ${name}`) : both("Done.", `${name} next`)) : zh ? both("说完了，", "下一句") : both("Said it.", "Next");
  return (
    <>
      {role !== "next" && c.i > 0 && (
        <button type="button" className="btn btn-ghost btn-lg dm-cue-back" onClick={onBack} aria-label={zh ? "回到上一句" : "Back a line"}>
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
      )}
      {/* (whoever is next waits their turn: their button lights up once the words are said; the
          speaker's own nudges them then) */}
      <button type="button" className={`btn btn-lg ${role === "next" && talking ? "btn-ghost" : "btn-primary"} ${talking === false && c.kind !== "beat" ? "is-due" : ""}`} onClick={onNext}>
        {role === "next" ? <Hand size={18} aria-hidden="true" /> : null}
        {label}
        {role !== "next" ? <ChevronRight size={20} aria-hidden="true" /> : null}
      </button>
    </>
  );
}
