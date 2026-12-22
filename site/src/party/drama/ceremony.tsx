import { ImageDown, Share2 } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GAME_BY_ID } from "../../games/registry";
import type { T } from "../../i18n";
import { sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { useRoomIfAny } from "../../online/RoomContext";
import { GALA_AFTER_PAY, GALA_NOW } from "../../shared/dramaTimes";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { ceremonyAt, ceremonySteps, nightAwards, nightNumbers, partIn, ranking, type Award, type AwardKey, type CerStep, type Part } from "./awards";
import { AwardScene, Bows, named, useGuests } from "./Gala";
import { art, MaskArt, TrophyArt, type Actor, type Face } from "./parts";
import type { Poster } from "./poster";
import { CLAPPER, EAGLE_EYE, LENS, QUILL, ROSE, standalone, TOMATO } from "./props";
import { colorOfSeat } from "./Puppet";
import { lookFor, puppetSvg, svgUrl } from "./puppetArt";
import { speak } from "./narrator";
import { TossArt } from "./toss";

/*
 * 谢幕颁奖典礼 (Steve on Dec 2: "我要这是你见过最惊艳的"). At the curtain call the night's awards are
 * handed out one by one (awards.ts works out who), then the scores on the podium, then the night's
 * credits roll like a film's, and last a poster of the night to keep. Every screen and phone runs
 * the ceremony on the room's clock, from when the curtain call began, so each award opens
 * everywhere at once. The big screen's own stage is TvCeremony.tsx; a phone's is here.
 */

const tr = (x: T, zh: boolean) => (zh ? x.zh : x.en);

/**
 * The ceremony's moment now, kept up on the room's clock (a screen that comes in late joins it where it
 * is). The one-phone game has no room: its clock is the phone's, which is also the one its game ran on.
 */
export function useCeremony(v: DramaView, awards: number, montage = 0, startAt?: number | null) {
  const now = useRoomIfAny()?.now ?? Date.now;
  const acts = v.acts?.length ?? 0;
  // how long the goodbye stays: the room says when the awards open (last place may have to pay first);
  // on one phone they wait for that stamp to be tapped away instead
  const pre = startAt !== undefined ? GALA_NOW : v.galaAt ? v.galaAt - v.endsAt : GALA_AFTER_PAY;
  const steps = useMemo(() => ceremonySteps(awards, acts, montage, pre), [awards, acts, montage, pre]);
  // `startAt` (one phone): when it starts instead of the curtain call; null holds it on its first moment
  const start = useRef(startAt ?? (v.endsAt || now()));
  start.current = startAt ?? (v.endsAt || start.current);
  const at = () => (startAt === null ? 0 : (now() - start.current) / 1000);
  const [i, setI] = useState(() => ceremonyAt(steps, at()));
  useEffect(() => {
    if (startAt === null) {
      setI(0);
      return;
    }
    let id = 0;
    const tick = () => {
      const sec = at();
      const k = ceremonyAt(steps, sec);
      setI(k);
      const next = steps[k + 1];
      if (next) id = window.setTimeout(tick, Math.max(40, (next.from - sec) * 1000 + 30));
    };
    tick();
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps, v.endsAt, startAt]);
  const step = steps[Math.min(i, steps.length - 1)];
  return { step: step.s, index: i, steps, into: () => at() - step.from };
}

/**
 * The ceremony's sounds, on whichever screen plays the show; and with `voice`, the narrator reading
 * it out: the curtain, the welcome, each award's name, and who takes it.
 */
export function useCeremonySounds(step: CerStep, index: number, on: boolean, voice?: { zh: boolean; awards: Award[]; name: (pid: string) => string } | null) {
  const last = useRef(-1);
  useEffect(() => {
    if (!on || index === last.current) return;
    const first = last.current < 0 && step.k !== "pre";
    last.current = index;
    // joining part-way: no fanfare for a moment already under way
    if (first) return;
    if (voice) {
      const zh = voice.zh;
      const lang = zh ? "zh" : "en";
      const a = step.k === "award" ? voice.awards[step.i] : null;
      const names = (pids: string[]) => pids.map(voice.name).join(zh ? "、" : " and ");
      if (step.k === "pre") speak(zh ? "今晚的演出到此结束。" : "That's the show.", lang);
      else if (step.k === "intro") speak(zh ? "欢迎来到，戏精大赏颁奖典礼！" : "Welcome to the Drama Queens Awards!", lang);
      else if (step.k === "award" && a && !step.open) speak(zh ? `下一个奖：${a.title.zh}！` : `Next: ${a.title.en}!`, lang);
      else if (step.k === "award" && a && step.open) window.setTimeout(() => speak(zh ? `获奖的是，${names(a.winners)}！` : `And the award goes to ${names(a.winners)}!`, lang), 350);
      else if (step.k === "credits") speak(zh ? "谢谢今晚的每一位戏精！" : "Thank you, every actor tonight!", lang);
    }
    // the curtain call's own fanfare is the room's (useTableSounds); the opening's is the voice
    if (step.k === "award" && !step.open) sfx.drumroll(2, 0.8);
    else if (step.k === "award" && step.open) {
      sfx.crown();
      sfx.applause(2.2, 0.8);
    }
  }, [index, on]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** What each award hands out: the drawn ones (props.ts); the culprit's mask and the trophy are pictures. */
const PRIZE: Record<Exclude<AwardKey, "liar" | "best">, string> = { fans: ROSE, tomato: TOMATO, busy: CLAPPER, writer: QUILL, detective: LENS, eagle: EAGLE_EYE };

/** An award's picture. */
export function AwardIcon({ k }: { k: AwardKey }) {
  if (k === "liar") return <MaskArt culprit />;
  if (k === "best") return <TrophyArt />;
  return <span className="dm-toss-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PRIZE[k] }} />;
}

/** The night in a line: acts, players, roses, tomatoes. */
export function NightLine({ v, zh }: { v: DramaView; zh: boolean }) {
  const n = nightNumbers(v);
  return (
    <span className="dm-night-line">
      <span>{zh ? `${n.acts} 幕` : `${n.acts} ${n.acts === 1 ? "act" : "acts"}`}</span>
      <span>{zh ? `${n.actors} 位戏精` : `${n.actors} ${n.actors === 1 ? "actor" : "actors"}`}</span>
      {n.roses > 0 && (
        <span>
          <TossArt kind="rose" />
          {n.roses}
        </span>
      )}
      {n.tomatoes > 0 && (
        <span>
          <TossArt kind="tomato" />
          {n.tomatoes}
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ the credits */

export type CreditBlock = { key: string; head: string; title?: string; rows: { left: string; right: string }[]; notes: string[]; cheer?: [number, number]; cast?: ({ pid: string } & Part)[] };

/**
 * The night's credits, like a film's: each act with who played whom, the culprit and how it went
 * for them, the best actor, who wrote it, what the house threw; then the house, the host, and
 * who made it.
 */
export function creditBlocks(v: DramaView, name: (pid: string) => string, host: string | null, ids: string[], zh: boolean): CreditBlock[] {
  const acts = v.acts ?? [];
  const list = (pids: string[]) => pids.map(name).join(zh ? "、" : ", ");
  const out: CreditBlock[] = [{ key: "top", head: zh ? "戏精大赏" : "Drama Queens", title: zh ? "今晚的演出" : "Tonight's show", rows: [], notes: [] }];
  acts.forEach((a, i) => {
    const notes: string[] = [];
    if (a.culprit && !a.quiet) notes.push(zh ? `坏人 ${name(a.culprit)}，${a.caught ? "被识破了" : `骗过了 ${a.fooled} 个人`}` : `Culprit: ${name(a.culprit)}, ${a.caught ? "caught" : `fooled ${a.fooled}`}`);
    if (a.best.length) notes.push(zh ? `最佳演员 ${list(a.best)}` : `Best actor: ${list(a.best)}`);
    if (a.early.length) notes.push(zh ? `当场识破 ${list(a.early)}` : `Called it early: ${list(a.early)}`);
    if (a.by) notes.push(zh ? `编剧 ${name(a.by)}` : `Written by ${name(a.by)}`);
    else if (a.credit) notes.push(zh ? `编剧 ${a.credit}` : `Written by ${a.credit}`);
    let roses = 0;
    let tomatoes = 0;
    for (const [r, t] of Object.values(a.cheer ?? {})) {
      roses += r;
      tomatoes += t;
    }
    out.push({
      key: `act${i}`,
      head: zh ? `第 ${i + 1} 幕` : `Act ${i + 1}`,
      title: zh ? `《${a.title.zh}》` : `“${a.title.en}”`,
      rows: a.cast.map((c) => ({ left: tr(c.role, zh) || (zh ? "演员" : "Actor"), right: name(c.pid) })),
      cast: a.cast.map((c) => ({ pid: c.pid, ...partIn(a, c) })),
      notes,
      ...(roses || tomatoes ? { cheer: [roses, tomatoes] as [number, number] } : {}),
    });
  });
  const acted = new Set(acts.flatMap((a) => a.cast.map((c) => c.pid)));
  const house = ids.filter((id) => !acted.has(id));
  if (house.length) out.push({ key: "house", head: zh ? "台下观众" : "In the house", rows: [], notes: [list(house)] });
  if (host) out.push({ key: "host", head: zh ? "主持" : "Hosted by", rows: [], notes: [name(host)] });
  out.push({ key: "made", head: zh ? "出品" : "A production of", rows: [], notes: ["changle.ca"] });
  return out;
}

/** The credits, as a list (a phone; the big screen rolls them). */
export function CreditList({ blocks, zh }: { blocks: CreditBlock[]; zh: boolean }) {
  return (
    <div className="dm-credits">
      {blocks.map((b) => (
        <section key={b.key} className="dm-credit">
          <h3>
            {b.head}
            {b.title && <span>{b.title}</span>}
          </h3>
          {b.rows.length > 0 && (
            <dl>
              {b.rows.map((r, i) => (
                <div key={i}>
                  <dt>{r.left}</dt>
                  <dd>{r.right}</dd>
                </div>
              ))}
            </dl>
          )}
          {b.notes.map((n, i) => (
            <p key={i}>{n}</p>
          ))}
          {b.cheer && (
            <p className="dm-credit-cheer" aria-label={zh ? `玫瑰 ${b.cheer[0]}，番茄 ${b.cheer[1]}` : `${b.cheer[0]} roses, ${b.cheer[1]} tomatoes`}>
              <span>
                <TossArt kind="rose" />
                {b.cheer[0]}
              </span>
              <span>
                <TossArt kind="tomato" />
                {b.cheer[1]}
              </span>
            </p>
          )}
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ the poster */

const pad = (n: number) => String(n).padStart(2, "0");

/** How everyone stands for the picture: the winner's arms up; the others', one after another. */
const POSES: [number, number][] = [
  [118, 118],
  [26, 112],
  [40, 40],
  [116, 18],
  [30, 104],
  [14, 48],
  [96, 30],
];

/** What the poster of the night shows, in one language: everyone in the costume they came to the curtain call in. */
export function posterOf(v: DramaView, awards: Award[], guest: (pid: string) => Actor, name: (pid: string) => string, ids: string[], lang: "zh" | "en"): Poster {
  const zh = lang === "zh";
  const game = GAME_BY_ID.drama;
  const n = nightNumbers(v);
  const best = awards.find((a) => a.key === "best");
  const { ranked, place, score } = ranking(v, ids);
  const names = (pids: string[]) => pids.map(name).join(zh ? "、" : ", ");
  const cast = ranked.map((pid, i) => {
    const a = guest(pid);
    const look = lookFor(a.dress ?? a.role, a.seat.uid ?? a.seat.id, colorOfSeat(a.seat), a.palace);
    const first = place(pid) === 1;
    return { name: name(pid), place: place(pid), score: zh ? `${score(pid)} 分` : `${score(pid)} pts`, puppet: puppetSvg(look, first ? "proud" : i % 2 ? "laugh" : "love", i % 3 === 1, first ? POSES[0] : POSES[1 + ((i - 1) % (POSES.length - 1))]) };
  });
  const parts = [zh ? `${n.acts} 幕` : `${n.acts} ${n.acts === 1 ? "act" : "acts"}`, zh ? `${n.actors} 位戏精` : `${n.actors} ${n.actors === 1 ? "actor" : "actors"}`];
  if (n.roses) parts.push(zh ? `${n.roses} 朵玫瑰` : `${n.roses} ${n.roses === 1 ? "rose" : "roses"}`);
  if (n.tomatoes) parts.push(zh ? `${n.tomatoes} 个番茄` : `${n.tomatoes} ${n.tomatoes === 1 ? "tomato" : "tomatoes"}`);
  const day = new Date();
  return {
    lang,
    title: game.name[lang],
    subtitle: zh ? "今晚战报" : "Tonight's playbill",
    date: day.toLocaleDateString(zh ? "zh-CN" : "en-CA", { year: "numeric", month: "long", day: "numeric" }),
    numbers: parts.join(zh ? " · " : " · "),
    cast,
    star: best ? { name: names(best.winners), label: tr(best.title, zh), note: best.stat(zh) } : null,
    awards: awards.filter((a) => a.key !== "best").map((a) => ({ prize: a.key === "liar" || a.key === "best" ? art("mask-culprit") : svgUrl(standalone(PRIZE[a.key])), label: tr(a.title, zh), names: names(a.winners), note: a.stat(zh) })),
    scan: zh ? "扫码一起演" : "Scan to play",
    url: `${window.location.origin}/g/${game.slug}?from=poster`,
    site: window.location.host,
    art: { stage: art("stage"), curtain: art("curtain"), trophy: art("trophy") },
    gel: game.gel,
    file: `changle-${game.slug}-${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}.png`,
  };
}

/** The poster, drawn (poster.ts, loaded then): a picture's address to show, and the file to share or save. */
export async function makePoster(p: Poster): Promise<{ src: string; file: File }> {
  const { drawPoster } = await import("./poster");
  const canvas = await drawPoster(p);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("poster: no image");
  return { src: URL.createObjectURL(blob), file: new File([blob], p.file, { type: "image/png" }) };
}

/** "Save the night's poster": drawn when asked for, shared or saved from a sheet; on WeChat, a long press saves it. */
function PosterButton({ poster }: { poster: () => Poster }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"drawing" | "ready" | "failed">("drawing");
  const made = useRef<{ lang: string; src: string; file: File } | null>(null);
  useEffect(
    () => () => {
      if (made.current) URL.revokeObjectURL(made.current.src);
    },
    [],
  );
  const make = async () => {
    setOpen(true);
    if (made.current?.lang === lang) return;
    setState("drawing");
    try {
      const m = await makePoster(poster());
      if (made.current) URL.revokeObjectURL(made.current.src);
      made.current = { lang, ...m };
      setState("ready");
    } catch {
      made.current = null;
      setState("failed");
    }
  };
  const file = made.current?.file ?? null;
  const canShare = !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: GAME_BY_ID.drama.name[lang] });
      trackShare("drama");
    } catch {
      /* the share sheet was closed */
    }
  };
  return (
    <>
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void make()}>
        <ImageDown size={18} aria-hidden="true" /> {zh ? "保存今晚的战报" : "Save tonight's poster"}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        lang={lang}
        gel={GAME_BY_ID.drama.gel}
        title={zh ? "今晚的战报" : "Tonight's poster"}
        footer={
          state === "ready" && file ? (
            <div className="row dm-poster-actions">
              {canShare && (
                <button type="button" className="btn btn-primary btn-lg" onClick={() => void share()}>
                  <Share2 size={18} aria-hidden="true" /> {zh ? "发给朋友" : "Send it"}
                </button>
              )}
              <a className={`btn btn-lg ${canShare ? "btn-ghost" : "btn-primary"}`} href={made.current!.src} download={file.name} onClick={() => trackShare("drama")}>
                <ImageDown size={18} aria-hidden="true" /> {zh ? "存到手机" : "Save it"}
              </a>
            </div>
          ) : undefined
        }
      >
        <div className="stack dm-poster">
          {state === "drawing" && <Skeleton lang={lang} lines={4} height="var(--tap)" />}
          {state === "failed" && (
            <>
              <p className="hint" role="alert">
                {zh ? "战报没画出来，再试一次。" : "The poster didn't come out. Try again."}
              </p>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void make()}>
                {zh ? "再画一次" : "Draw it again"}
              </button>
            </>
          )}
          {state === "ready" && made.current && (
            <>
              <p className="hint">{zh ? "在微信里，长按图片就能保存。" : "In WeChat, press and hold the picture to save it."}</p>
              <img className="dm-poster-img" src={made.current.src} alt={zh ? "今晚的战报：全体演员的大合影、分数、奖项和扫码一起演的二维码" : "Tonight's poster: the whole cast on stage, the scores, the awards and a code to come and play"} />
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}

/* ------------------------------------------------------------------ on a phone */

/**
 * The curtain call on a phone: the ceremony as it happens, then the bows, everyone's points, the poster
 * to keep, every award and the credits; `children`, what comes next, is only asked once it's over.
 * `onLive`: how to skip it, while it's on (the button at the bottom of the screen), null after.
 */
export function PhoneFinale({ v, ids, nameOf, face, me, sound, hold, onLive, children }: { v: DramaView; ids: string[]; nameOf: (pid: string) => string; face: Face; me?: string; sound: boolean; hold?: boolean; onLive: (skip: (() => void) | null) => void; children?: ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  // the one-phone game has no room: that phone is the host's, and it reads the ceremony out
  const net = useRoomIfAny();
  const room = net?.room ?? null;
  const isHost = net ? net.isHost : true;
  const awards = useMemo(() => nightAwards(v, ids), [v.acts, v.night, ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  // `hold` (one phone): the night's last stamp is still on its way or on screen; the ceremony starts
  // once it's been tapped away, so nobody misses an award behind it
  const came = useRef(Date.now());
  const [from, setFrom] = useState<number | null>(null);
  useEffect(() => {
    // (the goodbye has had its time behind the stamp: the awards open as soon as that's gone)
    if (hold === false && from === null) setFrom(Math.max(came.current, Date.now() - GALA_NOW + 300));
  }, [hold, from]);
  const { step, index } = useCeremony(v, awards.length, 0, hold === undefined ? undefined : from);
  // with no big screen, the host's phone reads it out
  useCeremonySounds(step, index, sound, isHost && v.voice !== false ? { zh, awards, name: nameOf } : null);
  const [skip, setSkip] = useState(false);
  const live = !skip && (step.k === "pre" || step.k === "intro" || step.k === "award");
  useLayoutEffect(() => {
    onLive(live ? () => setSkip(true) : null);
    return () => onLive(null);
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  const guest = useGuests(v, ids, nameOf, (pid) => room?.seats.find((s) => s.id === pid), face);
  const order = ranking(v, ids);
  const blocks = creditBlocks(v, nameOf, room?.host ?? null, ids, zh);
  if (step.k === "award" && live) {
    const a = awards[step.i];
    const mine = !!me && a.winners.includes(me);
    const you = (pid: string) => (pid === me ? (zh ? "你" : "You") : nameOf(pid));
    return (
      <div className="dm-cer is-live">
        <AwardScene key={step.i} a={a} i={step.i} n={awards.length} open={step.open} guest={guest} icon={<AwardIcon k={a.key} />} cheer={mine ? "mine" : "table"} />
        {step.open ? (
          <p className={`dm-gala-say ${mine ? "is-mine" : ""}`} role="status" key="won">
            <strong>{mine && a.winners.length === 1 ? (zh ? "是你！" : "It's you!") : named(mine ? [me, ...a.winners.filter((pid) => pid !== me)] : a.winners, you, zh)}</strong>
            <span>{a.stat(zh)}</span>
          </p>
        ) : (
          <p className="dm-gala-say is-waiting">{tr(a.ask, zh)}</p>
        )}
      </div>
    );
  }
  if (live)
    return (
      <div className="dm-cer is-live">
        <section className="dm-playbill dm-cer-intro">
          {step.k === "intro" && (
            <span className="dm-finale-trophy" aria-hidden="true">
              <TrophyArt />
            </span>
          )}
          <p className="dm-act">{zh ? "谢幕" : "Curtain call"}</p>
          <h2 className="dm-title">{step.k === "intro" ? (zh ? "颁奖典礼" : "The Awards") : zh ? "今晚的演出到此结束" : "That's the show"}</h2>
          {step.k === "pre" && <p className="dm-wait-note">{zh ? "颁奖典礼马上开始" : "The awards are next"}</p>}
          <NightLine v={v} zh={zh} />
        </section>
      </div>
    );
  return (
    <div className="dm-cer">
      <Bows v={v} ids={ids} guest={guest} beside={0} sound={sound && isHost} title={zh ? "今晚的影帝影后" : "Tonight's stars"} />
      {order.ranked.length > 3 && (
        <ol className="dm-gala-rest">
          {order.ranked.slice(3).map((pid) => (
            <li key={pid}>
              <b className="tabular">{order.place(pid)}</b>
              {face(pid, 32)}
              <strong>{pid === me ? (zh ? `${nameOf(pid)}（你）` : `${nameOf(pid)} (you)`) : nameOf(pid)}</strong>
              <span className="tabular">{zh ? `${order.score(pid)} 分` : `${order.score(pid)} pts`}</span>
            </li>
          ))}
        </ol>
      )}
      <PosterButton poster={() => posterOf(v, awards, guest, nameOf, ids, lang)} />
      {awards.length > 0 && (
        <ul className="dm-prizes" aria-label={zh ? "今晚的奖" : "Tonight's awards"}>
          {awards
            .slice()
            .reverse()
            .map((a) => (
              <li key={a.key}>
                <i className="dm-prize-icon" aria-hidden="true">
                  <AwardIcon k={a.key} />
                </i>
                <span>{tr(a.title, zh)}</span>
                <strong>{named(a.winners, nameOf, zh)}</strong>
                <small>{a.stat(zh)}</small>
              </li>
            ))}
        </ul>
      )}
      <details className="dm-credits-box">
        <summary>{zh ? "片尾字幕" : "The credits"}</summary>
        <CreditList blocks={blocks} zh={zh} />
      </details>
      {children}
    </div>
  );
}

/** The one button while the ceremony's on: straight to the results. */
export function SkipCeremony({ onSkip }: { onSkip: () => void }) {
  const { lang } = useStore();
  return (
    <button type="button" className="btn btn-lg btn-ghost" onClick={onSkip}>
      {lang === "zh" ? "直接看结果" : "Skip to the results"}
    </button>
  );
}
