import { Check, Clapperboard, Film, RotateCcw, Shuffle, Sparkles, Star, Timer } from "lucide-react";
import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { NG_WHYS, ngClock, ngSide, ngTime } from "../../data/dramaNg";
import type { T } from "../../i18n";
import { haptic } from "../../lib/sfx";
import { NG_CHECK, NG_COUNT, NG_MOST, NG_OUT, NG_WINDOW } from "../../shared/dramaTimes";
import type { DramaNg, DramaNgEnd, DramaNgRow, DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { PuppetFace } from "./CueCard";
import { FamousHere, minutes, mmss } from "./film";
import type { Actor, Face } from "./parts";
import { Words } from "./Words";
import "./ng.css";

/*
 * 不 NG 挑战 on the phones (Dec 24, from an article Steve sent: "这个可以套进去"): 名场面 in teams. Everybody watches the original;
 * then each team does it over again exactly as it was, and the others stop them the moment it isn't: a phone is one
 * big NG button. The clock never stops; the quickest team wins. (The rules: shared/engine/games/dramaNg.ts. The big
 * screen: TvNg.tsx.)
 */

export type NgNow = NonNullable<DramaNg["act"]>;
type Send = (x: string, data?: Record<string, unknown>) => void;
/** Somebody in a part: how the parents make one of them out of a name (the one phone has no seats). */
export type ActorOf = (pid: string, role: T) => Actor;

export const inTeam = (k: number): CSSProperties => ({ ["--team" as string]: `var(${ngSide(k).gel})` }) as CSSProperties;
/** Whose go it is. */
export const teamUp = (a: NgNow) => a.order[a.turn] ?? a.order[a.order.length - 1];

/* ------------------------------------------------------------------ before the show */

/** 名场面, one way or the other, under its poster. A guest only reads which. */
export function ClassicWay({ v, onWay }: { v: DramaView; onWay?: (way: "stars" | "ng") => void }) {
  const zh = useStore().lang === "zh";
  if (v.way === undefined || v.mode !== "classic" || v.own) return null;
  const ng = v.way === "ng";
  const about = zh ? "照着原片演，台词、表情都要一样。错了从头再来，最快的队赢。" : "Do it exactly like the original: the words, the faces. One slip and it's from the top. The fastest team wins.";
  if (!onWay)
    return ng ? (
      <p className="dm-way-about">
        <strong>{zh ? "不 NG 挑战" : "One-take challenge"}</strong>
        <Words text={about} />
      </p>
    ) : null;
  const one = (on: boolean, way: "stars" | "ng", icon: ReactNode, words: string) => (
    <button type="button" role="radio" aria-checked={on} className={on ? "is-on" : ""} onClick={() => (haptic(8), onWay(way))}>
      {icon}
      {words}
    </button>
  );
  return (
    <div className="dm-way">
      <div className="dm-way-pick" role="radiogroup" aria-label={zh ? "名场面怎么玩" : "How to play it"}>
        {one(!ng, "stars", <Star size={18} strokeWidth={2.4} aria-hidden="true" />, zh ? "给演技打星" : "For stars")}
        {one(ng, "ng", <Timer size={18} strokeWidth={2.4} aria-hidden="true" />, zh ? "不 NG 挑战" : "One take")}
      </div>
      {ng && (
        <p className="dm-way-about">
          <Words text={about} />
        </p>
      )}
    </div>
  );
}

/**
 * The teams. Everyone moves themselves, the host (and the one phone) anybody: a tap, and they're in the next team; the
 * teams stay level by themselves, so there's nothing to get wrong.
 */
export function Teams({ v, me, host, nameOf, face, send }: { v: DramaView; me?: string; host: boolean; nameOf: (pid: string) => string; face: Face; send: Send }) {
  const zh = useStore().lang === "zh";
  const ng = v.ng;
  if (!ng) return null;
  const sides = ng.teams.length;
  const enough = v.next?.ok !== false;
  return (
    <section className="dm-teams" aria-labelledby="dm-teams-title">
      <header>
        <h3 id="dm-teams-title">
          {zh ? "分队" : "Teams"}
          <small>{!enough ? (zh ? "要 4 个人才能玩" : "It takes four of you") : host ? (zh ? "点名字，换到另一队" : "Tap a name to swap teams") : zh ? "点自己，换到另一队" : "Tap yourself to swap teams"}</small>
        </h3>
        {host && (
          <button type="button" className="dm-teams-again" onClick={() => (haptic(12), send("teams"))}>
            <Shuffle size={16} strokeWidth={2.4} aria-hidden="true" />
            {zh ? "重新分" : "Shuffle"}
          </button>
        )}
      </header>
      <ul className={`dm-teams-list n${sides}`}>
        {ng.teams.map((team, k) => (
          <li key={k} style={inTeam(k)}>
            <strong>{zh ? ngSide(k).name.zh : ngSide(k).name.en}</strong>
            <span>
              {team.map((pid) => {
                const may = host || pid === me;
                const inside = (
                  <>
                    {face(pid, 44)}
                    <small>{pid === me ? (zh ? "我" : "Me") : nameOf(pid)}</small>
                  </>
                );
                return may ? (
                  <button key={pid} type="button" className={pid === me ? "is-me" : ""} onClick={() => (haptic(8), send("team", pid === me ? {} : { who: pid }))} aria-label={zh ? `${nameOf(pid)}，${ngSide(k).name.zh}，点一下换队` : `${nameOf(pid)}, ${ngSide(k).name.en}: tap to swap teams`}>
                    {inside}
                  </button>
                ) : (
                  <span key={pid} className="dm-teams-one">
                    {inside}
                  </span>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      {host && ng.most > 2 && (
        <div className="seg dm-teams-n" role="group" aria-label={zh ? "分成几队" : "How many teams"}>
          {Array.from({ length: ng.most - 1 }, (_, i) => i + 2).map((n) => (
            <button key={n} type="button" aria-pressed={sides === n} onClick={() => send("config", { sides: n })}>
              {zh ? `${n} 队` : `${n} teams`}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ the original, and who plays whom */

/** 看原片, and how much of it they're doing; once that's settled, once more, or settle it again. */
function NgFilm({ v, a }: { v: DramaView; a: NgNow }) {
  const zh = useStore().lang === "zh";
  const here = useContext(FamousHere);
  const clips = v.classic?.clips;
  if (!here?.open || !clips?.length) return null;
  const first = a.to === null;
  return (
    <div className="dm-film-row">
      <button type="button" className={`dm-film-open ${first ? "is-first" : ""}`} disabled={here.on} onClick={() => here.open?.()}>
        <i aria-hidden="true">
          <Film size={17} strokeWidth={2.4} />
        </i>
        <span>{first ? (here.tv ? (zh ? "电视放原片" : "Original on TV") : zh ? "先看原片" : "Watch it first") : zh ? "再看一遍" : "Once more"}</span>
        <small>{first ? minutes(clips[0][1], zh) : zh ? `演到 ${mmss(a.to!)}` : `to ${mmss(a.to!)}`}</small>
      </button>
      {!first && !here.on && (
        <button type="button" className="dm-steps-ask" onClick={() => here.open?.(true)}>
          <RotateCcw size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>{zh ? "重新定长短" : "Choose again"}</span>
        </button>
      )}
    </div>
  );
}

/** A team's parts, and who has them. */
function TeamCast({ v, a, k, me, table, nameOf, actorOf, send }: { v: DramaView; a: NgNow; k: number; me?: string; table: boolean; nameOf: (pid: string) => string; actorOf: ActorOf; send: Send }) {
  const zh = useStore().lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  const cast = a.casts[k] ?? [];
  const team = v.ng!.teams[k] ?? [];
  const spare = team.filter((p) => !cast.includes(p));
  const mine = !!me && team.includes(me);
  const ready = a.ready.includes(k);
  const side = ngSide(k);
  return (
    <section className={`dm-ng-team ${mine ? "is-mine" : ""} ${ready ? "is-ready" : ""}`} style={inTeam(k)}>
      <header>
        <strong>{mine ? (zh ? `你们是${side.name.zh}` : `You're ${side.who.en}`) : tx(side.name)}</strong>
        {ready ? (
          <small>
            <Check size={15} strokeWidth={3.4} aria-hidden="true" />
            {zh ? "准备好了" : "Ready"}
          </small>
        ) : table ? (
          <button type="button" className="dm-ng-spin" onClick={() => (haptic(8), send("spin", { team: k }))}>
            <RotateCcw size={15} strokeWidth={2.6} aria-hidden="true" />
            {zh ? "换角色" : "Swap parts"}
          </button>
        ) : (
          !mine && <small className="is-busy">{zh ? "在对词" : "Rehearsing"}</small>
        )}
      </header>
      <ul>
        {a.parts.map((p, j) => {
          const who = cast[j];
          const inside = (
            <>
              {who ? <PuppetFace actor={actorOf(who, p.role)} size={mine ? 52 : 40} mood={ready ? "proud" : "calm"} /> : <i className="dm-ng-nobody" />}
              <span>
                <strong>{tx(p.role)}</strong>
                <small>{who ? (who === me ? (zh ? "你来演" : "That's you") : nameOf(who)) : zh ? "没人演" : "Nobody"}</small>
              </span>
            </>
          );
          return (
            <li key={j} className={who && who === me ? "is-me" : ""}>
              {mine && who !== me && !ready ? (
                <button type="button" onClick={() => (haptic(8), send("part", { to: j }))}>
                  {inside}
                  <em>{zh ? "换我演" : "I'll play it"}</em>
                </button>
              ) : (
                <div>{inside}</div>
              )}
              {who && who === me && <p>{tx(p.play)}</p>}
            </li>
          );
        })}
      </ul>
      {spare.length > 0 && (
        <p className="dm-ng-spare">
          {zh ? "场外提词：" : "Prompting from the side: "}
          {spare.map((p) => (p === me ? (zh ? "你" : "you") : nameOf(p))).join(zh ? "、" : ", ")}
        </p>
      )}
    </section>
  );
}

/** Before the curtain: the original, then a couple of minutes to go over the lines. Your own team first. */
export function NgBrief({ v, a, me, nameOf, actorOf, send }: { v: DramaView; a: NgNow; me?: string; nameOf: (pid: string) => string; actorOf: ActorOf; send: Send }) {
  const zh = useStore().lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  const c = v.classic!;
  const mine = me ? v.ng!.teams.findIndex((t) => t.includes(me)) : -1;
  const order = [...(mine >= 0 ? [mine] : []), ...a.order.filter((k) => k !== mine)];
  return (
    <div className="dm-ng-brief">
      <section className="dm-story">
        <p className="dm-act tabular">
          {zh ? `第 ${v.round} 幕 / 共 ${v.total} 幕` : `Act ${v.round} of ${v.total}`}
          {` · ${tx(c.show)}`}
        </p>
        <h2>
          <Words text={tx(c.title)} />
        </h2>
        <NgFilm v={v} a={a} />
        <p className="dm-story-text">
          <Words
            text={
              a.to === null
                ? zh
                  ? "先看原片，看够了点「就演到这里」。然后每队照着演一遍，台词和表情都要一样。"
                  : "Watch it, and tap “Stop” when you've seen enough. Then each team does that much again: same words, same faces."
                : zh
                  ? "看清楚了吗？抓紧对词，一会儿一个字都不能错。"
                  : "Got it? Go over your lines: soon every word will count."
            }
          />
        </p>
      </section>
      {order.map((k) => (
        <TeamCast key={k} v={v} a={a} k={k} me={me} table={!me} nameOf={nameOf} actorOf={actorOf} send={send} />
      ))}
      <details className="dm-fold">
        <summary>{zh ? "忘了剧情？四步提示" : "Lost the thread? The four steps"}</summary>
        <div>
          <ol className="dm-ng-beats">
            {c.beats.map((b, i) => (
              <li key={i}>
                <Words text={tx(b)} />
              </li>
            ))}
          </ol>
        </div>
      </details>
    </div>
  );
}

/* ------------------------------------------------------------------ on */

/** The team's clock: from 开拍 until they've finished, NGs and all. */
export function useNgMs(a: NgNow, now: () => number): number {
  const [, tick] = useState(0);
  const going = a.stage === "run" || a.stage === "ng";
  useEffect(() => {
    if (!going) return;
    const id = window.setInterval(() => tick((n) => n + 1), 100);
    return () => window.clearInterval(id);
  }, [going]);
  if (a.stage === "out") return a.rows[a.rows.length - 1]?.ms ?? 0;
  if (a.stage === "check") return a.done - a.from;
  return going ? Math.max(0, now() - a.from) : 0;
}

/** The quickest so far tonight's act: what this team has to beat. */
export const toBeat = (a: NgNow): DramaNgRow | null => a.rows.filter((r) => !r.out && r.team !== teamUp(a)).reduce<DramaNgRow | null>((b, r) => (!b || r.ms < b.ms ? r : b), null);

export function NgClock({ a, now }: { a: NgNow; now: () => number }) {
  const zh = useStore().lang === "zh";
  const ms = useNgMs(a, now);
  const best = toBeat(a);
  const late = !!best && a.stage !== "wait" && ms > best.ms;
  return (
    <div className={`dm-ng-time ${late ? "is-late" : ""}`}>
      <p className="tabular" role="timer">
        {ngClock(ms)}
      </p>
      {best && <small>{late ? (zh ? `比${ngSide(best.team).name.zh}慢了` : `Behind ${ngSide(best.team).who.en}`) : zh ? `要赢${ngSide(best.team).name.zh}：${ngTime(best.ms, true)}` : `To beat ${ngSide(best.team).who.en}: ${ngTime(best.ms, false)}`}</small>}
    </div>
  );
}

/** NG ●●○: how many they've had, of the three there are. */
export function NgLamps({ n }: { n: number }) {
  const zh = useStore().lang === "zh";
  return (
    <span className="dm-ng-lamps" role="img" aria-label={zh ? `NG 了 ${n} 次，最多 ${NG_MOST} 次` : `${n} of ${NG_MOST} cuts used`}>
      {zh ? "NG" : "CUT"}
      {Array.from({ length: NG_MOST }, (_, i) => (
        <i key={i} className={i < n ? "is-on" : ""} />
      ))}
    </span>
  );
}

/** Who has called it in the last few seconds: a call that nobody joins fades by itself. */
export function useCalling(a: NgNow, now: () => number): string[] {
  const [, tick] = useState(0);
  const on = a.calls.filter((c) => now() - c.at < NG_WINDOW);
  const next = on.length ? Math.min(...on.map((c) => c.at + NG_WINDOW)) - now() : 0;
  useEffect(() => {
    if (next <= 0) return;
    const id = window.setTimeout(() => tick((n) => n + 1), next + 30);
    return () => window.clearTimeout(id);
  });
  return on.map((c) => c.pid);
}

/** What a judge has under their thumb. On the touch, not the release: it's a race against the scene. */
function NgButton({ onNg, off, on, big }: { onNg: () => void; off?: boolean; on?: boolean; big: string }) {
  const zh = useStore().lang === "zh";
  return (
    <button
      type="button"
      className={`dm-ng-button ${on ? "is-on" : ""}`}
      disabled={off}
      aria-label={zh ? "NG！和原片不一样" : "Cut! That's not how it goes"}
      onPointerDown={(e) => {
        if (off || (e.pointerType === "mouse" && e.button !== 0)) return;
        haptic([30, 20, 50]);
        onNg();
      }}
      onClick={(e) => {
        // (a key, or a screen reader: a click with no pointer behind it)
        if (e.detail === 0 && !off) onNg();
      }}
    >
      <span>{big}</span>
    </button>
  );
}

/** How long is left of a stage that ends by itself, as a line that empties. */
function Fuse({ at, ms, now }: { at: number; ms: number; now: () => number }) {
  const late = useRef(Math.max(0, now() - at));
  return <i className="dm-ng-fuse" style={{ ["--ms" as string]: `${ms}ms`, ["--late" as string]: `${-late.current}ms` } as CSSProperties} aria-hidden="true" />;
}

/**
 * A team's go, on a phone. `me`: whose phone it is; none, it's the only one, and it lies with somebody from another team,
 * who is all the judges there are.
 */
export function NgPlay({ v, a, me, host, nameOf, face, actorOf, now, send, settle }: { v: DramaView; a: NgNow; me?: string; host: boolean; nameOf: (pid: string) => string; face: Face; actorOf: ActorOf; now: () => number; send: Send; settle: <A extends unknown[]>(fn: (...args: A) => void) => (...args: A) => void }) {
  const zh = useStore().lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  const k = teamUp(a);
  const side = ngSide(k);
  const table = !me;
  const ours = !!me && (v.ng!.teams[k] ?? []).includes(me);
  const judge = table || (!!me && a.judges.includes(me));
  const calling = useCalling(a, now);
  const called = !!me && calling.includes(me);
  const spent = a.ngs >= NG_MOST;
  const cast = (a.casts[k] ?? []).flatMap((pid, j) => (pid ? [{ pid, role: a.parts[j].role }] : []));
  const row = a.rows[a.rows.length - 1];
  const why = a.why === null ? null : NG_WHYS[a.why];
  const reasons = judge && (
    <div className="dm-ng-whys" role="group" aria-label={zh ? "错在哪儿" : "What went wrong"}>
      {NG_WHYS.map((w, i) => (
        <button key={i} type="button" aria-pressed={a.why === i} disabled={a.why !== null} onClick={() => (haptic(8), send("why", { k: i }))}>
          {tx(w)}
        </button>
      ))}
    </div>
  );
  return (
    <div className={`dm-ng is-${a.stage} ${ours ? "is-ours" : ""}`} style={inTeam(k)}>
      <header className="dm-ng-top">
        <strong>{tx(side.name)}</strong>
        <span className="tabular">{zh ? `第 ${a.take} 条` : `Take ${a.take}`}</span>
        <NgLamps n={a.ngs} />
      </header>
      {a.stage === "wait" ? (
        <div className="dm-ng-wait" key={`w${a.turn}`}>
          <h2>{ours ? (zh ? "轮到你们了！" : "You're on!") : zh ? `${side.name.zh}上场！` : `${side.name.en}, you're on!`}</h2>
          <ul className={`dm-ng-cast n${cast.length}`}>
            {cast.map((c) => (
              <li key={c.pid}>
                <PuppetFace actor={actorOf(c.pid, c.role)} size={76} mood="proud" />
                <strong>{tx(c.role)}</strong>
                <small>{c.pid === me ? (zh ? "你" : "You") : nameOf(c.pid)}</small>
              </li>
            ))}
          </ul>
          <p>
            <Words
              text={
                ours
                  ? zh
                    ? "站好位置就开拍。台词、表情，都照着原片来。"
                    : "Take your places, then roll. The words, the faces: just like the original."
                  : table
                    ? zh
                      ? "把手机给别队的人：TA 是裁判，和原片不一样就按 NG，从头再来。最多 NG 三次。"
                      : "Hand the phone to someone from another team. They're the judge: not like the original? Cut, and it's from the top. Three cuts at the most."
                    : zh
                      ? `你是裁判：和原片不一样就按 NG。${a.need} 个人一起按，他们就得从头再来。最多 NG 三次。`
                      : `You're a judge: not like the original? Press it. ${a.need === 1 ? "One of you is" : `${a.need} of you together are`} enough to send them back to the top. Three cuts at the most.`
              }
            />
          </p>
        </div>
      ) : a.stage === "count" ? (
        <Count a={a} now={now} />
      ) : (
        <>
          <NgClock a={a} now={now} />
          {a.stage === "ng" ? (
            <div className="dm-ng-stop" key={`n${a.ngs}`} role="status">
              <strong>{zh ? "NG！" : "CUT!"}</strong>
              <p>{why ? `${tx(why)}${zh ? "！从头再来" : "! From the top"}` : zh ? "从头再来！" : "From the top!"}</p>
              {reasons}
            </div>
          ) : a.stage === "out" ? (
            <div className={`dm-ng-out ${row?.out ? "is-lost" : ""}`} key="o">
              <strong>{row?.out ? (zh ? "没拍完" : "Not finished") : zh ? "过！" : "Got it!"}</strong>
              <p>{row && !row.out ? (row.takes === 1 ? (zh ? "一条过，一次都没 NG" : "In one take. Not a single cut") : zh ? `拍了 ${row.takes} 条，NG ${row.whys.length} 次` : `${row.takes} takes, ${row.whys.length} ${row.whys.length === 1 ? "cut" : "cuts"}`) : zh ? "这一幕，他们没演到最后" : "They never got to the end"}</p>
              <Fuse at={a.at} ms={NG_OUT} now={now} />
              <small>{a.turn + 1 < a.order.length ? (zh ? `下一队：${ngSide(a.order[a.turn + 1]).name.zh}` : `Next: ${ngSide(a.order[a.turn + 1]).name.en}`) : zh ? "马上公布成绩" : "The results are next"}</small>
            </div>
          ) : judge ? (
            <div className="dm-ng-judge">
              {a.stage === "check" && <h2>{zh ? "他们说演完了，有毛病吗？" : "They say that's it. Anything wrong?"}</h2>}
              <NgButton onNg={() => send("ng")} off={spent} on={called} big={spent ? (zh ? "用完了" : "None left") : zh ? "NG！" : "CUT!"} />
              {spent ? (
                <p>{zh ? "三次 NG 用完了，这条怎么演都算。" : "All three cuts are used up. This take counts, however it goes."}</p>
              ) : table ? (
                <p>{zh ? "台词、表情和原片不一样，就按。" : "The words or the faces aren't right? Press it."}</p>
              ) : (
                <p className="dm-ng-need" aria-live="polite">
                  <span aria-hidden="true">
                    {Array.from({ length: a.need }, (_, i) => (
                      <i key={i} className={calling[i] ? "is-on" : ""}>
                        {calling[i] ? face(calling[i], 26) : null}
                      </i>
                    ))}
                  </span>
                  {calling.length ? (zh ? `还差 ${Math.max(1, a.need - calling.length)} 个人` : `${Math.max(1, a.need - calling.length)} more`) : zh ? "和原片不一样，就按" : "Not like the original? Press it"}
                </p>
              )}
              {a.stage === "check" && <Fuse at={a.at} ms={NG_CHECK} now={now} />}
            </div>
          ) : (
            <div className="dm-ng-ours">
              {a.stage === "check" ? (
                <>
                  <h2>{zh ? "裁判在挑毛病……" : "The judges are thinking…"}</h2>
                  <Fuse at={a.at} ms={NG_CHECK} now={now} />
                </>
              ) : (
                <>
                  <h2>{ours ? (zh ? "照着原片来！" : "Just like the original!") : zh ? "正在拍" : "Rolling"}</h2>
                  <p>{ours ? (zh ? "演到最后一句，马上点「演完了」：钟不等人。" : "The moment you say the last line, tap “That's it”: the clock won't wait.") : zh ? "下一幕你就能加入一队" : "You'll be in a team from the next act"}</p>
                </>
              )}
            </div>
          )}
        </>
      )}
      {/* (somebody has to say so, if every phone in that team is in a pocket) */}
      {a.stage === "run" && host && !ours && !table && (
        <button type="button" className="dm-act-link" onClick={settle(() => send("done"))}>
          <Clapperboard size={16} aria-hidden="true" />
          {zh ? "他们演完了" : "They've finished"}
        </button>
      )}
      {(a.stage === "run" || a.stage === "wait") && (ours || host) && (
        <button type="button" className="dm-act-link dm-ng-quit" onClick={settle(() => send("cut"))}>
          {zh ? (ours ? "不演了，认输" : "跳过这一队") : ours ? "We give up" : "Skip this team"}
        </button>
      )}
    </div>
  );
}

/** 三，二，一. */
export function Count({ a, now }: { a: NgNow; now: () => number }) {
  const zh = useStore().lang === "zh";
  const [, tick] = useState(0);
  const left = a.from - now();
  const n = Math.max(1, Math.min(3, Math.ceil(left / 1000)));
  useEffect(() => {
    const id = window.setTimeout(() => tick((x) => x + 1), Math.max(40, left - (n - 1) * 1000 + 15));
    return () => window.clearTimeout(id);
  });
  return (
    <div className="dm-ng-count" role="status" aria-label={zh ? "准备开拍" : "Rolling in"}>
      <strong key={n} className="tabular">
        {n}
      </strong>
    </div>
  );
}

/** The button at the bottom, for each stage of it. (None: the caller has something else to put there.) */
export function NgDock({ v, a, me, host, now, send, settle }: { v: DramaView; a: NgNow; me?: string; host: boolean; now: () => number; send: Send; settle: <A extends unknown[]>(fn: (...args: A) => void) => (...args: A) => void }): ReactNode {
  const zh = useStore().lang === "zh";
  const table = !me;
  const ours = !!me && (v.ng!.teams[teamUp(a)] ?? []).includes(me);
  const big = (words: string, x: string, icon: ReactNode) => (
    <button type="button" className="btn btn-primary btn-lg dm-main" onClick={settle(() => (haptic(14), send(x)))}>
      {icon}
      {words}
    </button>
  );
  if (a.stage === "wait" && (ours || host || table)) return big(ours || table ? (zh ? "开拍！" : "Roll it!") : zh ? "他们准备好了，开拍！" : "They're ready. Roll it!", "roll", <Clapperboard size={20} aria-hidden="true" />);
  if (a.stage === "run" && table) return big(zh ? "演完了，过！" : "That's it. Got it!", "done", <Check size={20} strokeWidth={3} aria-hidden="true" />);
  if (a.stage === "run" && ours) return big(zh ? "演完了！" : "That's it!", "done", <Check size={20} strokeWidth={3} aria-hidden="true" />);
  if (a.stage === "check" && me && a.judges.includes(me) && !a.oks.includes(me)) return big(zh ? "没毛病，过！" : "Nothing. Got it!", "ok", <Check size={20} strokeWidth={3} aria-hidden="true" />);
  const words =
    a.stage === "wait"
      ? zh ? "等他们站好位置" : "They're getting into place"
      : a.stage === "count"
        ? zh ? "准备开拍……" : "Stand by…"
        : a.stage === "ng"
          ? zh ? "回到原位，钟还在走" : "Back to your places. The clock's running"
          : a.stage === "check"
            ? zh ? `${a.oks.length}/${a.need} 个人说没毛病` : `${a.oks.length} of ${a.need} say it's fine`
            : a.stage === "out"
              ? zh ? "先歇一会儿" : "Take a breath"
              : zh ? "他们在拍" : "They're rolling";
  void now;
  void NG_COUNT;
  return <p className="net-wait dm-ng-say">{words}</p>;
}

/* ------------------------------------------------------------------ the board */

/** What a team was stopped for: 笑场 2 次，忘词了 1 次. */
export function whysOf(whys: (number | null)[], zh: boolean): string {
  const n = NG_WHYS.map((w, i) => ({ w, n: whys.filter((x) => x === i).length })).filter((x) => x.n);
  if (!n.length) return "";
  return n.map((x) => (zh ? `${x.w.zh}${x.n > 1 ? ` ${x.n} 次` : ""}` : `${x.w.en.toLowerCase()}${x.n > 1 ? ` ×${x.n}` : ""}`)).join(zh ? "，" : ", ");
}

/** How it ended, quickest first. */
export function NgBoard({ end, losers, nameOf, me }: { end: DramaNgEnd; losers: string[]; nameOf: (pid: string) => string; me?: string }) {
  const zh = useStore().lang === "zh";
  return (
    <ol className="dm-ng-board">
      {end.rows.map((r, i) => {
        const team = end.teams[r.team] ?? [];
        const why = whysOf(r.whys, zh);
        return (
          <li key={r.team} style={{ ...inTeam(r.team), ["--i" as string]: i } as CSSProperties} className={`${r.team === end.win ? "is-win" : ""} ${team.some((p) => losers.includes(p)) ? "is-last" : ""}`}>
            <b className="tabular">{r.out ? "–" : i + 1}</b>
            <span>
              <strong>
                {zh ? ngSide(r.team).name.zh : ngSide(r.team).name.en}
                {r.team === end.win && <Sparkles size={16} strokeWidth={2.4} aria-hidden="true" />}
              </strong>
              <small>{team.map((p) => (p === me ? (zh ? "你" : "you") : nameOf(p))).join(zh ? "、" : ", ")}</small>
              <em>{r.out ? (zh ? "没演到最后" : "Never got to the end") : !r.whys.length ? (zh ? "一条过" : "One take") : `${zh ? `NG ${r.whys.length} 次` : `${r.whys.length} ${r.whys.length === 1 ? "cut" : "cuts"}`}${why ? (zh ? `：${why}` : `: ${why}`) : ""}`}</em>
            </span>
            <strong className="tabular">{r.out ? (zh ? "没拍完" : "–") : ngTime(r.ms, zh)}</strong>
          </li>
        );
      })}
    </ol>
  );
}

/** Who won, in one line. */
export function ngHeadline(end: DramaNgEnd, zh: boolean): string {
  if (end.win === null) return zh ? "谁都没拍完！" : "Nobody finished!";
  const s = ngSide(end.win);
  const one = !end.rows.find((r) => r.team === end.win)?.whys.length;
  return zh ? `${s.name.zh}${one ? "一条过，" : ""}赢了！` : `${s.name.en} wins${one ? " in one take" : ""}!`;
}
