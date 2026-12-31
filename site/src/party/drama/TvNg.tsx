import { Check, Film, Shuffle } from "lucide-react";
import { type CSSProperties } from "react";
import { NG_WHYS, ngClock, ngSide, ngTime } from "../../data/dramaNg";
import type { T } from "../../i18n";
import { SeatFace } from "../../online/People";
import { useRoom } from "../../online/RoomContext";
import { NG_CHECK, NG_MOST } from "../../shared/dramaTimes";
import type { DramaView } from "../../shared/protocol";
import { Bi, useArrivals, useLang, useSeats } from "../../tv/show";
import { lasting, wholeOf } from "./film";
import { Spill } from "./living";
import { Count, teamUp, toBeat, useCalling, useNgMs, type NgNow } from "./Ng";
import { RecLight } from "./TvReplay";
import { inTeam } from "./NgBoard";
import { Backdrop, Cast, Curtain, stageOf, type Actor } from "./parts";
import type { Mood } from "./puppetArt";
import type { Look } from "./scape";
import { TossLayer } from "./toss";
import "./tv-ng.css";

/*
 * 不 NG 挑战 on the big screen: who's in which team before the show; who plays whom while they learn it; then the stage
 * itself with a clock under it, and NG！ slammed across it when the judges have had enough. (The phones: Ng.tsx.)
 */

const secsOf = (ms: number, zh: boolean) => ngTime(ms, zh);

/** Before the show, beside the poster: the teams. */
export function TvTeams({ v }: { v: DramaView }) {
  const { zh, tr } = useLang();
  const { seat } = useSeats();
  if (!v.ng) return null;
  return (
    <>
      <ul className={`tvd-ng-sides n${v.ng.teams.length}`}>
        {v.ng.teams.map((team, k) => (
          <li key={k} style={inTeam(k)}>
            <strong>{tr(ngSide(k).name)}</strong>
            <span className={team.length > 4 ? "is-many" : ""}>
              {team.map((pid) => (
                <SeatFace key={pid} seat={seat(pid)} size={56} />
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="tvd-note">
        <Shuffle size={26} strokeWidth={2.4} aria-hidden="true" /> {v.next?.ok === false ? (zh ? "要 4 个人才能玩，扫码加入" : "It takes four of you. Scan to join") : zh ? "想换队？手机上点自己" : "Swap teams: tap yourself"}
      </p>
    </>
  );
}

/** While they learn it: every team's parts, and which of them are ready. */
export function TvNgBrief({ v, a, sound }: { v: DramaView; a: NgNow; sound: boolean }) {
  const { zh, tr } = useLang();
  const { seat, name } = useSeats();
  const c = v.classic!;
  useArrivals(a.ready.map(String), sound);
  const actor = (pid: string, role: T): Actor => ({ pid, role, name: name(pid), face: () => null, seat: seat(pid) ?? { id: pid, name: name(pid), on: false } });
  return (
    <section className="tvd-ng-brief">
      <header>
        <p className="tvd-credit">
          <Film size={26} strokeWidth={2.4} aria-hidden="true" />
          <span>{`${tr(c.show)} · ${c.year}`}</span>
        </p>
        <h1 className="tvd-title">
          <Bi t={c.title} />
        </h1>
        <p className="tvd-ng-tip">
          {a.to === null
            ? zh ? "手机上点「先看原片」，看够了就停。看到哪儿，就演到哪儿。" : "Watch the original on your phones, and stop when you've seen enough. That's the scene."
            : zh ? `${wholeOf(v.classic?.clips, a.to) ? "整段原片都要演" : `演原片开头的 ${lasting(a.to, zh)}`}。抓紧对词，哪队准备好了，在手机上点一下。` : `${wholeOf(v.classic?.clips, a.to) ? "All" : `The first ${lasting(a.to, zh)}`} of the original. Run your lines, and tap your phone when your team's ready.`}
        </p>
      </header>
      <ul className={`tvd-ng-teams n${v.ng!.teams.length}`}>
        {a.order.map((k) => {
          const team = v.ng!.teams[k] ?? [];
          const cast = a.casts[k] ?? [];
          const spare = team.filter((p) => !cast.includes(p));
          const ready = a.ready.includes(k);
          return (
            <li key={k} style={inTeam(k)} className={ready ? "is-ready" : ""}>
              <h2>
                {tr(ngSide(k).name)}
                {ready && (
                  <i>
                    <Check size={26} strokeWidth={4} aria-hidden="true" />
                    {zh ? "准备好了" : "Ready"}
                  </i>
                )}
              </h2>
              <div className="tvd-ng-cast">
                <Cast actors={cast.flatMap((pid, j) => (pid ? [actor(pid, a.parts[j].role)] : []))} moods={Object.fromEntries(cast.flatMap((pid) => (pid ? [[pid, ready ? "proud" : "calm"]] : [])))} />
              </div>
              <p>{spare.length > 0 ? `${zh ? "场外提词：" : "Prompting: "}${spare.map(name).join(zh ? "、" : ", ")}` : ready ? "" : zh ? "正在对词……" : "Running their lines…"}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** How a team looks at each stage of its go. */
const MOOD: Record<NgNow["stage"], Mood> = { wait: "proud", count: "calm", run: "calm", ng: "scared", check: "shy", out: "laugh" };

/** A team's go: the stage, the clock, the judges. */
export function TvNgAct({ v, a, actors, sound, look, filming }: { v: DramaView; a: NgNow; actors: Actor[]; sound: boolean; look: Look | null; /** this screen's camera is on (TvReplay.tsx) */ filming?: boolean }) {
  const { zh, tr } = useLang();
  const { now } = useRoom();
  const { seat, name } = useSeats();
  const k = teamUp(a);
  const side = ngSide(k);
  const ms = useNgMs(a, now);
  const best = toBeat(a);
  const late = !!best && ms > best.ms;
  const calling = useCalling(a, now);
  const row = a.rows[a.rows.length - 1];
  const why = a.why === null ? null : NG_WHYS[a.why];
  const mood: Mood = a.stage === "out" && row?.out ? "sad" : MOOD[a.stage];
  const open = a.stage !== "wait";
  const c = v.classic!;
  // (a big table's judges: as many as the strip holds)
  const judges = a.judges.slice(0, 9);
  return (
    <div className={`tvd-ng is-${a.stage}`} style={inTeam(k)}>
      <div className="tvd-now">
        <p className="tvd-script-head">
          <span>{tr(c.title)}</span>
        </p>
        <p className="tvd-now-hunt">
          <small>{`${tr(c.show)} · ${c.year}`}</small>
        </p>
      </div>
      <div className="tvd-theatre is-act">
        <Spill look={open ? look : null} />
        <Backdrop {...stageOf(v)} live={open} look={look}>
          <Cast actors={actors} moods={Object.fromEntries(actors.map((x) => [x.pid, mood]))} />
          <TossLayer v={v} sound={sound} zh={zh} big />
          <Curtain open={open} sound={sound} />
        </Backdrop>
        {filming && <RecLight />}
        {a.stage === "wait" && (
          <div className="tvd-ng-up" key={`w${a.turn}`}>
            <strong>{zh ? `${side.name.zh}上场！` : `${side.name.en}, you're on!`}</strong>
            <span>{zh ? "站好位置，在手机上点「开拍」" : "Take your places, then tap “Roll it”"}</span>
          </div>
        )}
        {a.stage === "count" && <Count a={a} now={now} />}
        {a.stage === "ng" && (
          <div className="tvd-ng-stamp" key={`n${a.turn}-${a.ngs}`}>
            <strong>{zh ? "NG!" : "CUT!"}</strong>
            <span>{why ? `${tr(why)}${zh ? "！从头再来" : "! From the top"}` : zh ? "从头再来！" : "From the top!"}</span>
          </div>
        )}
        {a.stage === "out" && row && (
          <div className={`tvd-ng-stamp is-done ${row.out ? "is-lost" : ""}`} key={`o${a.turn}`}>
            <strong>{row.out ? (zh ? "没拍完" : "Not finished") : secsOf(row.ms, zh)}</strong>
            <span>{row.out ? (zh ? "时间到，下一队" : "Time's up. Next team") : row.whys.length ? (zh ? `过！NG ${row.whys.length} 次` : `Got it, with ${row.whys.length} ${row.whys.length === 1 ? "cut" : "cuts"}`) : zh ? "一条过！" : "In one take!"}</span>
          </div>
        )}
      </div>
      {a.stage === "ng" && <i className="tvd-ng-red" key={`r${a.turn}-${a.ngs}`} aria-hidden="true" />}
      <div className="tvd-ng-bar">
        <div className="tvd-ng-who">
          <strong>{tr(side.name)}</strong>
          <span className="tabular">{zh ? `第 ${a.take} 条` : `Take ${a.take}`}</span>
          <span className="tvd-ng-lamps" role="img" aria-label={zh ? `NG 了 ${a.ngs} 次` : `${a.ngs} cuts`}>
            {zh ? "NG" : "CUT"}
            {Array.from({ length: NG_MOST }, (_, i) => (
              <i key={i} className={i < a.ngs ? "is-on" : ""} />
            ))}
          </span>
        </div>
        <div className={`tvd-ng-clock ${late ? "is-late" : ""}`}>
          <b className="tabular" role="timer">
            {ngClock(ms)}
          </b>
          {best && <span>{late ? (zh ? `比${ngSide(best.team).name.zh}慢了` : `Behind ${ngSide(best.team).who.en}`) : zh ? `要赢${ngSide(best.team).name.zh}：${secsOf(best.ms, true)}` : `To beat ${ngSide(best.team).who.en}: ${secsOf(best.ms, false)}`}</span>}
        </div>
        <div className="tvd-ng-judges">
          <p>
            {a.stage === "check"
              ? zh ? "演完了！有毛病现在按" : "That's it! Any objections?"
              : a.ngs >= NG_MOST
                ? zh ? "NG 用完了，这条算数" : "No cuts left: this one counts"
                : zh ? `裁判：${a.need} 个人一起按就 NG` : `Judges: ${a.need} together make a cut`}
          </p>
          <ul>
            {judges.map((pid) => (
              <li key={pid} className={calling.includes(pid) ? "is-calling" : a.oks.includes(pid) ? "is-ok" : ""}>
                <SeatFace seat={seat(pid)} size={64} />
                <span className="ui-visually-hidden">{name(pid)}</span>
              </li>
            ))}
          </ul>
          {a.stage === "check" && <i className="dm-ng-fuse" key={a.at} style={{ ["--ms" as string]: `${NG_CHECK}ms`, ["--late" as string]: `${-Math.max(0, now() - a.at)}ms` } as CSSProperties} aria-hidden="true" />}
        </div>
      </div>
    </div>
  );
}
