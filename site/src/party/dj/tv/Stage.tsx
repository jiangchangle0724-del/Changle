/**
 * 打碟 on the big screen, made over (Dec 21). Two scenes: with no song on, a record as big as the
 * stage, the code to scan on its label (from the first second: before, the start card stood over it);
 * with one, the stage's LED screen, lit all round by the song's own picture, its name and its place in
 * it underneath, and whose songs come next down the right. What's said is said once.
 */
import { ListMusic, Loader2, Mic, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SeatFace } from "../../../online/People";
import { useRoom } from "../../../online/RoomContext";
import { reqOrder } from "../../../shared/dj/deck";
import { firstName } from "../../../shared/dj/midnight";
import { SHARED_BY } from "../../../shared/dj/types";
import type { DjView, ReqView } from "../../../shared/protocol";
import { joinLink, useQr } from "../../../tv/parts";
import { Cover, Record } from "../art";
import { djBy, giftTag, singTag } from "../deck/words";
import { Toy } from "../toys";
import { appleTouch } from "../device";
import { clockOf, nowOf, useBar, usePlace } from "../now";
import { coverOf } from "../tint";
import { RowName, SongName } from "./fit";

const L = (zh: boolean, a: string, b: string) => (zh ? a : b);
/** how long a song just come on stands out, its name bigger, who asked for it beside it */
const FRESH_MS = 7000;
/** (a new year's first song longer: the fireworks are over its start) */
const FIRST_MS = 26_000;
/** the rows of what's next */
const ROWS = 4;

function Qr({ code }: { code: string }) {
  const qr = useQr(`${joinLink(code)}?from=qr`);
  return <span className="tvx-qr">{qr && <span dangerouslySetInnerHTML={{ __html: qr }} />}</span>;
}

/* ------------------------------------------------------------------ no song on: the record */

/** The turntable's arm: beside the record till the sound starts, then its needle on the groove. */
function Arm({ down }: { down: boolean }) {
  return (
    <svg className={`tvx-arm${down ? " is-down" : ""}`} viewBox="0 0 800 720" aria-hidden="true">
      <defs>
        <linearGradient id="tvx-metal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8f8ba6" />
          <stop offset="0.45" stopColor="#f3f1fb" />
          <stop offset="1" stopColor="#77738f" />
        </linearGradient>
        <radialGradient id="tvx-base" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#4a4666" />
          <stop offset="1" stopColor="#16142a" />
        </radialGradient>
      </defs>
      <circle cx="690" cy="92" r="46" fill="url(#tvx-base)" stroke="rgba(255,255,255,.16)" strokeWidth="2" />
      <g className="tvx-arm-turn">
        <rect x="683" y="24" width="14" height="60" rx="7" fill="url(#tvx-metal)" />
        <rect x="672" y="10" width="36" height="34" rx="9" fill="#2b2840" stroke="rgba(255,255,255,.2)" strokeWidth="2" />
        <rect x="684.5" y="92" width="11" height="286" rx="5.5" fill="url(#tvx-metal)" />
        <g transform="translate(690 372) rotate(16)">
          <rect x="-15" y="-6" width="30" height="62" rx="8" fill="#2b2840" stroke="rgba(255,255,255,.22)" strokeWidth="2" />
          <rect x="-5" y="52" width="10" height="13" rx="3" fill="var(--gel)" />
        </g>
      </g>
      <circle cx="690" cy="92" r="20" fill="url(#tvx-metal)" />
    </svg>
  );
}

/**
 * No song on: the record. `start`: this screen didn't start by itself (since Dec 25 it does), because the music
 * comes out of another one, or another tab plays (`there`), or this browser wouldn't: its button stands beside
 * the code, the first thing a TV's remote lands on.
 */
export function IdleScene({ v, code, zh, start, players, nameOf }: { v: DjView; code: string; zh: boolean; start: { status: string; midSet: boolean; there: "screen" | "tab" | null; go: () => void } | null; players: number; nameOf: (pid: string) => string }) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    go.current?.focus({ preventScroll: true });
  }, [!!start]);
  const round = L(zh, "扫码点歌 · 一点就放 · CHANGLE.CA/DJ · ", "SCAN · PICK A SONG · IT PLAYS · CHANGLE.CA/DJ · ");
  // (asked for by name only: this screen is finding its video, find.ts)
  const up = !start ? v.deck?.up : null;
  // (2026-12-23) its page opened again in the middle of the night: the music waits for a press
  const held = !!start && !!v.deck?.still;
  const on = held && v.deck?.song ? nowOf(v, zh).title : null;
  return (
    <section className={`tvx-idle${start ? " is-before" : ""}`} aria-label={L(zh, "扫码点歌", "Scan to pick a song")}>
      <div className={`tvx-disc${start ? "" : " is-on"}`} data-lit>
        <div className="tvx-disc-turn" aria-hidden="true">
          <svg viewBox="0 0 660 660">
            <defs>
              <path id="tvx-round" d="M330 330m-268 0a268 268 0 1 1 536 0a268 268 0 1 1-536 0" />
            </defs>
            <text>
              <textPath href="#tvx-round" textLength="1676">
                {round + round}
              </textPath>
            </text>
          </svg>
        </div>
        <span className="tvx-disc-shine" aria-hidden="true" />
        <div className="tvx-disc-label">
          <Qr code={code} />
        </div>
        <Arm down={!start} />
      </div>
      <div className="tvx-idle-side">
        <h1 className={start?.there || (!zh && !up && players) ? "is-lines" : undefined}>{held ? L(zh, "歌停在这儿了", "The music\nstopped") : start?.there ? (start.there === "tab" ? L(zh, "另一个页面\n在放歌", "Another tab\nis playing") : L(zh, "歌在另一块\n屏上放", "It's playing on\nanother screen")) : up ? (up.text ?? L(zh, "一首歌", "A song")) : players ? L(zh, "点一首，马上放", "Pick a song.\nIt plays") : L(zh, "扫码点歌", "Scan to pick songs")}</h1>
        <p>
          {held
            ? on
              ? L(zh, `《${on}》放到一半，歌单都还在`, `Halfway through ${on}. Your playlist is still here`)
              : L(zh, "歌单都还在", "Your playlist is still here")
            : start?.there
            ? start.there === "tab"
              ? L(zh, "先把它关掉，再按这里", "Close it, then press here")
              : L(zh, "要换到这里放，先把那边关掉", "To move it here, close it there first")
            : up
            ? L(zh, `${up.auto ? djBy(up, true) : `${nameOf(up.by)} 点的`}，${up.find ? "正在找视频" : "马上开始"}`, `${up.auto ? djBy(up, false) : `${nameOf(up.by)}'s pick`}, ${up.find ? "finding the video" : "coming right up"}`)
            : start || !players
              ? L(zh, "手机当遥控器，不用下载", "Your phone is the remote. No app")
              : L(zh, "歌单空着，DJ 先热场", "Nothing lined up yet: the DJ warms up")}
        </p>
        <span className="tvx-code">
          <small>{L(zh, "桌号", "Table")}</small>
          <b className="tabular">{code}</b>
        </span>
        {start && (
          <>
            <button ref={go} type="button" className="tvx-start" onClick={start.go} disabled={start.status === "starting"}>
              {start.status === "starting" ? <Loader2 size={40} className="dj-spin" aria-hidden="true" /> : <Play size={40} fill="currentColor" aria-hidden="true" />}
              {start.there === "screen" && !held ? L(zh, "在这里放", "Play it here") : start.midSet ? L(zh, "接着放", "Keep the music going") : L(zh, "开始派对", "Start the party")}
            </button>
            <p className="tvx-hint">
              {start.status === "error"
                ? L(zh, "这个浏览器放不了，换 Safari 或 Chrome 试试", "This browser can't play it. Try Safari or Chrome")
                : appleTouch()
                  ? L(zh, "声音从这台出来。先到「设置 › 显示与亮度 › 自动锁定」选「永不」", "The sound comes out of here. First set Display & Brightness › Auto-Lock to Never")
                  : L(zh, "声音从这台出来，放歌时别关这个页面", "The sound comes out of here: keep this page open")}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ a song on */

/** Whose it is, with their face: "Mia 点的". */
function By({ r, zh, nameOf, size }: { r: Pick<ReqView, "by" | "auto" | "plan">; zh: boolean; nameOf: (pid: string) => string; size: number }) {
  const { room } = useRoom();
  const seat = room?.seats.find((s) => s.id === r.by);
  return (
    <span className="tvx-by">
      {seat && !r.auto && <SeatFace seat={seat} size={size} />}
      <span>{r.auto ? djBy(r, zh) : zh ? `${nameOf(r.by)} 点的` : nameOf(r.by)}</span>
    </span>
  );
}

/** Whether the song on came on in the last few seconds (not for one on already when this screen opened). */
function useFresh(v: DjView): boolean {
  const { now } = useRoom();
  const song = v.deck.song;
  const [fresh, setFresh] = useState<string | null>(null);
  useEffect(() => {
    if (!song) return;
    const left = (v.deck.heard.at(-1)?.first ? FIRST_MS : FRESH_MS) - (now() - song.at);
    if (left < 1500) return;
    setFresh(song.id);
    const t = window.setTimeout(() => setFresh(null), left);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song?.id]);
  return !!song && fresh === song.id;
}

/** The song the screen is about: the one on, the one coming on, or (the DJ still playing) the one up next. */
export function headOf(v: DjView, zh: boolean): { on: boolean; r: ReqView | null; yt: string | null; title: string; artist: string } {
  const n = nowOf(v, zh);
  const up = v.deck?.up;
  if (n.kind !== "song" && n.kind !== "coming" && up) return { on: false, r: up, yt: up.yt ?? null, title: up.text ?? L(zh, "一首歌", "A song"), artist: up.artist ?? "" };
  return { on: n.kind === "song", r: n.r, yt: n.yt, title: n.title, artist: n.artist };
}

/** Who sings, or whose it is, said big as it comes on. */
const callOf = (r: ReqView | null, zh: boolean, nameOf: (pid: string) => string) =>
  !r ? "" : r.first ? (zh && !r.auto ? `${firstName(r.first, zh)} · ${nameOf(r.by)} 点的` : firstName(r.first, zh)) : r.plan ? L(zh, "DJ 给今晚配的", "From the DJ's list for tonight") : r.auto ? L(zh, "DJ 猜你们会喜欢", "The DJ thinks you'll like") : r.sing ? L(zh, `有请 ${nameOf(r.by)} 演唱`, `Next up, ${nameOf(r.by)} sings`) : L(zh, `${nameOf(r.by)} 点的`, `Picked by ${nameOf(r.by)}`);

/** Under the screen: the song's record, its name (bigger as it comes on), whose it is and its place in it. */
export function NowStrip({ v, zh, nameOf }: { v: DjView; zh: boolean; nameOf: (pid: string) => string }) {
  const { now } = useRoom();
  const h = headOf(v, zh);
  const fresh = useFresh(v);
  const place = usePlace(v, now, 1000);
  const bar = useRef<HTMLSpanElement>(null);
  useBar(bar, v, now);
  const held = !!v.deck.paused;
  const big = fresh || !h.on;
  return (
    <section className={`tvx-now${big ? " is-fresh" : ""}${held ? " is-held" : ""}`} aria-label={h.on ? L(zh, "正在放", "Now playing") : L(zh, "马上放", "Coming up")}>
      <span className="tvx-now-bar" aria-hidden="true">
        <span ref={bar} />
      </span>
      <Record key={h.r?.id ?? h.title} yt={h.yt} name={h.title} spin={h.on && !held} />
      <SongName key={`t${h.r?.id ?? h.title}`} title={h.title} artist={h.artist} />
      {/* (one row: the front row's hats jump up to just under it. Its first seconds the name has the
          room, no clock: the bar over it says where it is) */}
      <span className="tvx-now-side">
        {held ? (
          <span className="tvx-now-time is-held">
            <Pause size={22} fill="currentColor" aria-hidden="true" />
            {L(zh, "暂停了，手机上点播放", "Paused. Press play on a phone")}
          </span>
        ) : h.on && v.deck.song?.out ? (
          <span className="tvx-now-time">{L(zh, "在 YouTube 里放", "On YouTube")}</span>
        ) : !h.on || !place ? (
          <span className="tvx-now-time">{L(zh, "马上放", "Coming up")}</span>
        ) : fresh ? null : (
          <span className="tvx-now-time tabular">
            {clockOf(place.at)}
            {place.len ? ` / ${clockOf(place.len)}` : ""}
          </span>
        )}
        {h.r && !held && (big ? <strong className="tvx-now-call">{h.r.sing && <Mic size={26} aria-hidden="true" />}<RowName text={callOf(h.r, zh, nameOf)} room={h.r.sing ? 306 : 340} /></strong> : <By r={h.r} zh={zh} nameOf={nameOf} size={34} />)}
      </span>
    </section>
  );
}

/** The light round the screen, and on the floor under it: the song's own picture, out of focus. */
export function Ambient({ yt }: { yt: string | null }) {
  if (!yt) return null;
  return (
    <div key={yt} className="tvx-ambi" aria-hidden="true">
      <img src={coverOf(yt)} alt="" />
      <img src={coverOf(yt)} alt="" className="is-floor" />
    </div>
  );
}

/** A song from someone's phone has no video: its record, as big as the screen, in the screen's place. */
export function FileScreen({ v, zh }: { v: DjView; zh: boolean }) {
  const h = headOf(v, zh);
  return (
    <div className="tvx-file" aria-hidden="true">
      <Record yt={null} name={h.title} spin={h.on && !v.deck.paused} large />
    </div>
  );
}

/** Down the right: the code, small, and whose songs come next. */
export function Line({ v, code, zh, nameOf }: { v: DjView; code: string; zh: boolean; nameOf: (pid: string) => string }) {
  const { now } = useRoom();
  const d = v.deck;
  const h = headOf(v, zh);
  // (the songs asked for, then the DJ's list for tonight: what plays while nobody asks)
  const line: Pick<ReqView, "id" | "by" | "yt" | "text" | "sing" | "to" | "bday" | "auto" | "plan">[] = [
    ...[...(d.up ? [d.up] : []), ...(v.shuffle ? d.reqs : reqOrder(d.reqs, d.reqOn ?? {}, now()))].filter((r) => r.id !== h.r?.id),
    ...(d.local ? [] : (v.plan?.songs ?? []).map(([yt, text]) => ({ id: `plan-${yt}`, by: SHARED_BY, yt, text, auto: true as const, plan: true as const }))),
  ];
  const rest = line.length - ROWS;
  return (
    <aside className="djx-line">
      <div className="tvx-join">
        <Qr code={code} />
        <span>
          <small>{L(zh, "扫码点歌", "Scan to pick")}</small>
          <b className="tabular">{code}</b>
        </span>
      </div>
      <h2>{L(zh, "接下来", "Up next")}</h2>
      {line.length > 0 ? (
        <>
          <ol>
            {line.slice(0, ROWS).map((r) => (
              <li key={r.id}>
                <Cover yt={r.yt} name={r.text ?? "♪"} />
                <span>
                  <RowName text={r.text ?? L(zh, "一首歌", "A song")} room={170} wrap />
                  {r.sing || r.to || r.bday ? (
                    <em>
                      <Toy name={r.sing ? "mic" : r.bday ? "cake" : "gift"} />
                      {r.sing ? singTag(nameOf(r.by), zh) : giftTag(r, zh)}
                    </em>
                  ) : (
                    <By r={r} zh={zh} nameOf={nameOf} size={24} />
                  )}
                </span>
              </li>
            ))}
          </ol>
          {rest > 0 && <p className="djx-line-rest">{zh ? `后面还有 ${rest} 首${v.shuffle ? "，随机放" : ""}` : `${rest} more${v.shuffle ? ", shuffled" : ""}`}</p>}
        </>
      ) : (
        <p className="djx-line-empty">
          <ListMusic size={34} aria-hidden="true" />
          <b>{L(zh, "还空着", "Empty so far")}</b>
          {L(zh, "扫码点一首", "Scan and pick one")}
        </p>
      )}
    </aside>
  );
}

/** the video over the whole TV: how long before a song ends the next one is shown */
const NEXT_S = 22;

/**
 * The video over the whole TV (唱歌模式, or asked for): a song coming on says its name and whose it is at
 * the bottom left for a few seconds, as a music channel does; near its end, whose comes next at the
 * bottom right, so whoever sings it is ready. The code to scan is up in the corner for both: someone who
 * came late has it a few times a song. One dedicated has its own card as it comes on (GiftCard.tsx).
 */
export function OverVideo({ v, code, zh, nameOf }: { v: DjView; code: string; zh: boolean; nameOf: (pid: string) => string }) {
  const { now } = useRoom();
  const h = headOf(v, zh);
  const fresh = useFresh(v) || !h.on;
  const place = usePlace(v, now, 1000);
  const d = v.deck;
  const next = d.up && d.up.id !== h.r?.id ? d.up : (reqOrder(d.reqs, d.reqOn ?? {}, now())[0] ?? null);
  const ending = h.on && !d.paused && !!place?.len && place.len - place.at < NEXT_S;
  const r = h.r;
  const own = h.on && !!r && !!(r.to || r.note || r.bday);
  return (
    <>
      {(fresh || ending) && (
        <div className="tvx-corner">
          <Qr code={code} />
          <span>
            <small>{L(zh, "扫码点歌", "Scan to pick")}</small>
            <b className="tabular">{code}</b>
          </span>
        </div>
      )}
      {fresh && r && !own && (
        <div key={r.id} className="tvx-card" role="status">
          <Record yt={h.yt} name={h.title} spin large />
          <span>
            <small>{callOf(r, zh, nameOf)}</small>
            <RowName text={h.title} room={824} />
            {h.artist && <span>{h.artist}</span>}
          </span>
        </div>
      )}
      {ending && next && (
        <div key={next.id} className="tvx-card is-next" role="status">
          <Cover yt={next.yt} name={next.text ?? "♪"} />
          <span>
            <small>{next.sing ? L(zh, "下一位准备", "Get ready") : L(zh, "下一首", "Up next")}</small>
            <RowName text={next.sing ? nameOf(next.by) : (next.text ?? L(zh, "一首歌", "A song"))} room={560} />
            <span>{next.sing ? (next.text ?? "") : callOf(next, zh, nameOf)}</span>
          </span>
        </div>
      )}
    </>
  );
}

/** The song's colours, for the whole stage. */
export const tintStyle = (tint: { main: string; second: string } | null): CSSProperties | undefined => (tint ? ({ "--tint": tint.main, "--tint-2": tint.second } as CSSProperties) : undefined);
