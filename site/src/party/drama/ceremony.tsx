import { Clapperboard, Feather, ImageDown, Share2, SkipForward } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import type { T } from "../../i18n";
import { sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { AV_COLORS, colorFor, initialOf } from "../../account/Avatar";
import { useRoomIfAny } from "../../online/RoomContext";
import type { DramaView, SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { ceremonyAt, ceremonySteps, nightAwards, nightNumbers, type Award, type AwardKey, type CerStep } from "./awards";
import { art, Finale, MaskArt, TrophyArt, type Face } from "./parts";
import type { Poster } from "./poster";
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
  const steps = useMemo(() => ceremonySteps(awards, acts, montage), [awards, acts, montage]);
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

/** An award's picture: a rose, a tomato, a mask, a clapper, a quill, the trophy. */
export function AwardIcon({ k }: { k: AwardKey }) {
  if (k === "fans") return <TossArt kind="rose" />;
  if (k === "tomato") return <TossArt kind="tomato" />;
  if (k === "liar") return <MaskArt culprit />;
  if (k === "eagle" || k === "detective") return <MaskArt culprit={false} />;
  if (k === "busy") return <Clapperboard strokeWidth={2} aria-hidden="true" />;
  if (k === "writer") return <Feather strokeWidth={2} aria-hidden="true" />;
  return <TrophyArt />;
}

/** "1 / 6": which award this is. */
export const awardCount = (i: number, n: number, zh: boolean) => (zh ? `第 ${i + 1} 个奖 · 共 ${n} 个` : `Award ${i + 1} of ${n}`);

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

export type CreditBlock = { key: string; head: string; title?: string; rows: { left: string; right: string }[]; notes: string[]; cheer?: [number, number] };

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

/** What the poster of the night says, in one language. */
export function posterOf(v: DramaView, awards: Award[], seatOf: (pid: string) => SeatView | undefined, name: (pid: string) => string, ids: string[], lang: "zh" | "en"): Poster {
  const zh = lang === "zh";
  const game = GAME_BY_ID.drama;
  const n = nightNumbers(v);
  const best = awards.find((a) => a.key === "best");
  const colorOf = (pid: string) => {
    const s = seatOf(pid);
    return AV_COLORS[(s?.uid ? (s.ac ?? colorFor(s.uid)) : colorFor(pid)) % AV_COLORS.length];
  };
  const names = (pids: string[]) => pids.map(name).join(zh ? "、" : ", ");
  const icon = (k: AwardKey): Poster["awards"][number]["icon"] => (k === "fans" ? "rose" : k === "tomato" ? "tomato" : k === "liar" ? "culprit" : k === "eagle" || k === "detective" ? "innocent" : "trophy");
  const board = ids
    .map((id) => ({ id, score: v.scores[id] ?? 0 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((r, _, all) => ({ place: 1 + all.filter((x) => x.score > r.score).length, name: name(r.id), score: zh ? `${r.score} 分` : `${r.score} pts` }));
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
    star: best
      ? {
          name: names(best.winners),
          initial: initialOf(name(best.winners[0])),
          color: colorOf(best.winners[0]),
          label: tr(best.title, zh),
          note: best.stat(zh),
        }
      : null,
    awards: awards.filter((a) => a.key !== "best").map((a) => ({ icon: icon(a.key), label: tr(a.title, zh), names: names(a.winners), note: a.stat(zh) })),
    board,
    boardHead: zh ? "总分" : "Points",
    scan: zh ? "扫码一起演" : "Scan to play",
    url: `${window.location.origin}/g/${game.slug}`,
    site: window.location.host,
    art: { stage: art("stage"), curtain: art("curtain"), trophy: art("trophy"), culprit: art("mask-culprit"), innocent: art("mask-innocent") },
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
              <img className="dm-poster-img" src={made.current.src} alt={zh ? "今晚的战报：奖项、分数和扫码一起演的二维码" : "Tonight's poster: the awards, the scores and a code to come and play"} />
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}

/* ------------------------------------------------------------------ on a phone */

/** One award as a card: what it's for, who took it (once it's open), and the number. */
function AwardCard({ a, i, n, open, face, name, zh }: { a: Award; i?: number; n?: number; open: boolean; face: Face; name: (pid: string) => string; zh: boolean }) {
  return (
    <section className={`dm-award ${open ? "is-open" : ""}`} aria-live={i !== undefined ? "polite" : undefined}>
      <span className="dm-award-icon" aria-hidden="true">
        <AwardIcon k={a.key} />
      </span>
      <div className="dm-award-body">
        {i !== undefined && n !== undefined && <p className="dm-award-count">{awardCount(i, n, zh)}</p>}
        <h3 className="dm-award-title">{tr(a.title, zh)}</h3>
        <p className="dm-award-why">{tr(a.why, zh)}</p>
        {open ? (
          <>
            <p className="dm-award-who">
              {a.winners.map((pid) => (
                <span key={pid}>
                  {face(pid, 32)}
                  <strong>{name(pid)}</strong>
                </span>
              ))}
            </p>
            <p className="dm-award-stat">{a.stat(zh)}</p>
          </>
        ) : (
          <p className="dm-award-wait">{zh ? "正在揭晓……" : "And the award goes to…"}</p>
        )}
      </div>
    </section>
  );
}

/**
 * The curtain call on a phone: the ceremony as it happens (or straight to the results), then the
 * podium's scores, every award, the credits and the poster to keep.
 */
export function PhoneFinale({ v, ids, nameOf, face, me, sound, hold }: { v: DramaView; ids: string[]; nameOf: (pid: string) => string; face: Face; me?: string; sound: boolean; hold?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  // the one-phone game has no room: that phone is the host's, and it reads the ceremony out
  const net = useRoomIfAny();
  const room = net?.room ?? null;
  const isHost = net ? net.isHost : true;
  const awards = useMemo(() => nightAwards(v, ids), [v.acts, v.night, ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  // `hold` (one phone): the night's last stamp is still on its way or on screen; the ceremony starts
  // once it's been tapped away, so nobody misses an award behind it
  const [from, setFrom] = useState<number | null>(null);
  useEffect(() => {
    if (hold === false && from === null) setFrom(Date.now());
  }, [hold, from]);
  const { step, index } = useCeremony(v, awards.length, 0, hold === undefined ? undefined : from);
  // with no big screen, the host's phone reads it out
  useCeremonySounds(step, index, sound, isHost && v.voice !== false ? { zh, awards, name: nameOf } : null);
  const [skip, setSkip] = useState(false);
  const live = !skip && (step.k === "pre" || step.k === "intro" || step.k === "award");
  const seatOf = (pid: string) => room?.seats.find((s) => s.id === pid);
  const blocks = creditBlocks(v, nameOf, room?.host ?? null, ids, zh);
  return (
    <div className="dm-cer">
      {live ? (
        <>
          {step.k === "pre" ? (
            <section className="dm-playbill dm-cer-intro">
              <p className="dm-act">{zh ? "谢幕" : "Curtain call"}</p>
              <h2 className="dm-title">{zh ? "今晚的演出到此结束" : "That's the show"}</h2>
              <p className="dm-wait-note">{zh ? "颁奖典礼马上开始" : "The awards are next"}</p>
              <NightLine v={v} zh={zh} />
            </section>
          ) : step.k === "intro" ? (
            <section className="dm-playbill dm-cer-intro">
              <span className="dm-finale-trophy" aria-hidden="true">
                <TrophyArt />
              </span>
              <p className="dm-act">{zh ? "谢幕" : "Curtain call"}</p>
              <h2 className="dm-title">{zh ? "颁奖典礼" : "The Awards"}</h2>
              <NightLine v={v} zh={zh} />
            </section>
          ) : (
            <AwardCard key={`${step.i}-${step.open}`} a={awards[step.i]} i={step.i} n={awards.length} open={step.open} face={face} name={nameOf} zh={zh} />
          )}
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setSkip(true)}>
            <SkipForward size={16} aria-hidden="true" />
            {zh ? "直接看结果" : "Skip to the results"}
          </button>
        </>
      ) : (
        <>
          <Finale v={v} ids={ids} nameOf={nameOf} face={face} me={me} />
          {awards.length > 0 && (
            <div className="dm-awards">
              <h3 className="dm-awards-head">{zh ? "今晚的奖" : "Tonight's awards"}</h3>
              {awards
                .slice()
                .reverse()
                .map((a) => (
                  <AwardCard key={a.key} a={a} open face={face} name={nameOf} zh={zh} />
                ))}
            </div>
          )}
          <PosterButton poster={() => posterOf(v, awards, seatOf, nameOf, ids, lang)} />
          <details className="dm-credits-box">
            <summary>{zh ? "片尾字幕" : "The credits"}</summary>
            <CreditList blocks={blocks} zh={zh} />
          </details>
        </>
      )}
    </div>
  );
}

