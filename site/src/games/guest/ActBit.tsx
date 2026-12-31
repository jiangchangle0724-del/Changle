import { ChevronLeft, ChevronRight, Pause, Play as PlayIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Clauses } from "../../home/wish/Clauses";
import { haptic, sfx } from "../../lib/sfx";
import { useRoomIfAny } from "../../online/RoomContext";
import { Ktv } from "../../party/drama/Ktv";
import { ActorFigure, colorOfSeat } from "../../party/drama/Puppet";
import { Words } from "../../party/drama/Words";
import { useWakeLock } from "../../party/sensors";
import type { T } from "../../i18n";
import { Button } from "../../ui";
import { Dumpling } from "../TruthDumpling";
import { BitTop, type BitProps, type GuestPerson } from "./GuestStage";
import { BOW_MS, byItself, lineMs, PlayStage, playOf, usePlay, useScript, useSince, whoColor, type Onstage, type PlayAt } from "./acting";

const TIPS: Record<"solo" | "duo" | "faces" | "duel", T> = {
  solo: { zh: "字亮到哪，你就念到哪。看到括号，就照着做动作！", en: "Read the words as they light up. What's in brackets, you do!" },
  duo: { zh: "面对面站好。看到括号，就照着做动作！", en: "Stand face to face. What's in brackets, you do!" },
  faces: { zh: "一遍比一遍夸张！", en: "Make each one bigger than the last!" },
  duel: { zh: "同一句话，一人演一种。演完了，全桌投票！", en: "The same line, each in your own way. Then everybody votes!" },
};

/**
 * 戏精大赏 for a dare, on the phone of whoever was picked: a short piece, a line at a time, the way karaoke goes. The set is over the words,
 * with both of them on it as puppets in their costumes; the words of whoever has the line light up as they are said, what to do comes in
 * brackets, and the next line is under it, in the other one's colour.
 *
 * With two parts a tap hands the word over; a piece one person has to themselves goes on by itself (Steve, 2026-12-22, of the readings: "不需要
 * 一个一个点下一句"), and can be held. At a table the other part's phone shows the same (`part`), either of them moves it on, and the big screen
 * has the stage and the words too (ActWatch.tsx).
 */
export default function ActBit({ guest, lang, heat, people, who, sound, seed, onOver, tell, live, partner, aside, part = 0 }: BitProps & { /** whose phone this is: 1, whoever has the other part */ part?: 0 | 1 }) {
  const zh = lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  useWakeLock(true);
  const room = useRoomIfAny();
  const now = room?.now ?? Date.now;
  const play = playOf(guest);
  const script = useScript(guest, heat, seed);
  const n = script.lines.length;
  const auto = byItself(guest);
  const table = !!tell;
  const [me, ...others] = people;

  // the other part: whom the card means, where the table knows how it sits, or whoever is tapped here
  const [mate, setMate] = useState<GuestPerson | null>(partner ?? null);
  const with_ = live?.with ? (people.find((p) => p.id === live.with) ?? mate) : mate;
  const cast: Onstage[] = script.roles.map((_, k) => (k === 0 ? (me ?? { id: "", name: who }) : (with_ ?? { id: "", name: aside ? tx(aside) : zh ? "TA" : "Them" })));

  // where it is: this phone's own word, or the table's
  const [mine, setMine] = useState<PlayAt>({ step: "title", line: 0, at: 0 });
  const theirs: PlayAt | null = live && (live.step === "play" || live.step === "bow") ? { step: live.step, line: live.line ?? 0, at: live.at } : null;
  // (a tap shows at once; the table's answer comes a moment later, and says the same)
  const ahead = useRef<{ line: number; till: number } | null>(null);
  if (ahead.current && (!theirs || theirs.line === ahead.current.line || performance.now() > ahead.current.till)) if (theirs) ahead.current = null;
  const where = table && theirs && !ahead.current ? theirs : mine;
  const { step } = where;
  const i = Math.min(where.line, n - 1);
  const line = script.lines[i];
  const last = i === n - 1;

  const p = usePlay({ guest, script, cast, seats: room?.room?.seats, where, seed, lang, plays: sound, now });
  const color = (k: number) => colorOfSeat(p.actors[k].seat);
  const called = (k: number) => (k === part ? (zh ? "你" : "You") : cast[k].name);

  const to = (step: PlayAt["step"], line: number) => {
    setMine({ step, line, at: now() });
    if (table && theirs) ahead.current = { line, till: performance.now() + 1500 };
    if (step === "bow") tell?.({ step: "bow" });
    else tell?.({ step: "play", line, ...(with_ && !theirs ? { with: with_.id } : {}) });
  };
  const go = (by: 1 | -1) => {
    haptic(8);
    if (by > 0 && last) return to("bow", i);
    to("play", Math.max(0, i + by));
  };
  const over = useRef(onOver);
  over.current = onOver;
  // the applause, and back to the card
  useEffect(() => {
    if (step !== "bow") return;
    const id = window.setTimeout(() => over.current("done"), BOW_MS);
    return () => window.clearTimeout(id);
  }, [step]);
  // your turn: the phone says so in your hand
  useEffect(() => {
    if (step !== "play" || i === 0 || auto) return;
    if (line.by !== part && table) return;
    haptic([18, 40, 18]);
    sfx.tap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, step]);

  // on by itself
  const [held, setHeld] = useState(false);
  const starts = p.cue?.starts ?? 0;
  const runs = auto && step === "play" && !held && part === 0;
  useEffect(() => {
    if (!runs) return;
    const id = window.setTimeout(() => go(1), Math.max(0, starts - now()) + lineMs(line.say, zh));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs, i]);
  /** the words have all been lit: their button says so */
  const [due, setDue] = useState(false);
  useEffect(() => {
    setDue(false);
    if (step !== "play" || auto) return;
    const id = window.setTimeout(() => setDue(true), Math.max(0, starts - now()) + lineMs(line.say, zh) - 900);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, step]);

  const since = useSince(`${step}|${i}`, () => now() - starts);
  const words = tx(line.say);
  const size = zh ? Array.from(words).length : words.length / 2.3;
  const before = i > 0 ? script.lines[i - 1] : null;
  const after = script.lines[i + 1];
  const ways = script.lines[0].how;

  const names = (k: number) => (
    <span className="tg-act-who" style={whoColor(color(k))}>
      <b>{called(k)}</b>
      {tx(script.roles[k].name) !== called(k) && <small>{tx(script.roles[k].name)}</small>}
    </span>
  );
  const next = last ? (zh ? "演完了" : "That's all") : script.lines[i + 1].by === line.by ? (zh ? "下一句" : "Next line") : zh ? `轮到${spaced(called(after.by))}` : `${after.by === part ? "Your" : after.by === 1 && !with_ ? "Their" : `${called(after.by)}'s`} turn`;

  return (
    <div className="tg-act" data-step={step} data-auto={auto || undefined}>
      <BitTop lang={lang} onQuit={() => onOver("done")}>
        {step === "play" && (
          <span className="tg-act-bar" role="img" aria-label={zh ? `第 ${i + 1} 句，一共 ${n} 句` : `Line ${i + 1} of ${n}`}>
            {script.lines.map((l, k) => (
              <i key={k} style={whoColor(color(l.by))} data-had={k < i || undefined} data-now={k === i || undefined} />
            ))}
          </span>
        )}
      </BitTop>
      <div className="tg-act-set">
        <PlayStage p={p} step={step} line={i} sound={sound} title={<strong>{zh ? <Clauses>{`《${play.name.zh}》`}</Clauses> : play.name.en}</strong>} />
      </div>

      {step === "title" && (
        <section className="tg-act-cast">
          <ul>
            {script.roles.map((r, k) => (
              <li key={k} style={whoColor(color(k))}>
                <ActorFigure seat={p.actors[k].seat} role={p.actors[k].dress ?? r.name} palace={play.set.startsWith("palace")} />
                <b>{k === 0 ? (zh ? "你" : "You") : cast[1].name}</b>
                <span>{ways && k === 0 ? (script.roles.length === 1 ? (zh ? "一个人演三遍" : "All three times") : zh ? "先来" : "You go first") : ways ? (zh ? "后来" : "Goes second") : tx(r.name)}</span>
              </li>
            ))}
          </ul>
          {ways && <p className="tg-act-line">{zh ? `「${line.say.zh}」` : `“${line.say.en}”`}</p>}
          {table && script.roles.length > 1 && others.length > 1 && !partner && (
            <div className="tg-act-mates" role="radiogroup" aria-label={tx(script.roles[1].name)}>
              <p>{ways ? (zh ? "跟谁比？" : "Who are you up against?") : zh ? `谁来演「${script.roles[1].name.zh}」？` : `Who plays ${script.roles[1].name.en.replace(/^The /, "the ")}?`}</p>
              <div>
                {others.map((q) => (
                  <button key={q.id} type="button" role="radio" aria-checked={mate?.id === q.id} onClick={() => (haptic(8), sfx.tap(), setMate(q))}>
                    <Dumpling color={q.color} wear={{ hat: q.hat }} face="idle" />
                    <span>{q.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="tg-act-tip">
            <Words text={tx(ways ? (script.roles.length > 1 ? TIPS.duel : TIPS.faces) : auto ? TIPS.solo : TIPS.duo)} />
          </p>
        </section>
      )}

      {step === "play" && (
        <section className="tg-act-words" aria-live="polite">
          <p className="tg-act-was">{before && !line.how && <Words text={tx(before.say)} />}</p>
          <div className="tg-act-now" key={i} style={whoColor(color(line.by))} data-mine={line.by === part || undefined}>
            {names(line.by)}
            {line.how && (
              <p className="tg-act-how">
                <b>{tx(line.how.name)}</b>
                <span>
                  <Words text={tx(line.how.tip)} />
                </span>
              </p>
            )}
            <p className="tg-act-say" data-size={size > 40 ? "s" : size > 24 ? "m" : "l"}>
              <Ktv text={line.how ? (zh ? `「${words}」` : `“${words}”`) : words} zh={zh} mode="fill" since={since} />
            </p>
          </div>
          {after && !line.how && (
            <p className="tg-act-next">
              {names(after.by)}
              <Words text={tx(after.say)} />
            </p>
          )}
        </section>
      )}
      {step === "bow" && (
        <section className="tg-act-end">
          <strong role="status">{zh ? "演完了！" : "Bravo!"}</strong>
          <span>{tx(play.done ?? { zh: "谁笑了？认罚！", en: "Who laughed? Take the penalty!" })}</span>
        </section>
      )}

      <div className="tg-foot">
        {step === "title" ? (
          <Button size="lg" icon={PlayIcon} disabled={table && script.roles.length > 1 && !with_ && others.length > 1} onClick={() => to("play", 0)}>
            {zh ? "拉开幕布" : "Raise the curtain"}
          </Button>
        ) : step === "bow" ? (
          <Button size="lg" onClick={() => over.current("done")}>
            {zh ? "回到牌上" : "Back to the card"}
          </Button>
        ) : (
          <>
            <button type="button" className="tg-act-back" disabled={!i} onClick={() => go(-1)} aria-label={zh ? "回到上一句" : "Back a line"}>
              <ChevronLeft aria-hidden="true" />
            </button>
            {auto && part === 0 ? (
              <Button tone={held ? "primary" : "quiet"} size="lg" icon={held ? PlayIcon : Pause} onClick={() => setHeld(!held)}>
                {held ? (zh ? "接着演" : "Go on") : zh ? "停一下" : "Pause"}
              </Button>
            ) : (
              <span className="tg-act-go" data-due={due || undefined}>
                <Button size="lg" onClick={() => go(1)}>
                  {next}
                </Button>
              </span>
            )}
            {auto && part === 0 && (
              <button type="button" className="tg-act-back" onClick={() => go(1)} aria-label={next}>
                <ChevronRight aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
const spaced = (name: string) => (/^[\u4e00-\u9fff]/.test(name) ? name : ` ${name}`);
