import { Disc3, Drum, ListMusic, Maximize2, Minimize2, Music4, Pause, PartyPopper, PersonStanding, Play, SkipBack, SkipForward, UserRoundX, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import { DECK } from "../../../shared/dj/types";
import type { DjView } from "../../../shared/protocol";
import { haptic } from "../../../lib/sfx";
import { useStore } from "../../../store";
import { Sheet } from "../../../ui/Sheet";
import { Record } from "../art";
import { giftTag } from "../deck/words";
import { djBy } from "../deck/words";
import { clockOf, nowOf, useBar, usePlace } from "../now";
import type { G } from "./ask";
import { canTeach } from "./StepPad";

export type { G } from "./ask";
export type Tab = "songs" | "queue" | "vibe";

/** Whose it is, for the line under a song's name. */
function whose(v: DjView, zh: boolean, me: string, nameOf: (pid: string) => string): string {
  const n = nowOf(v, zh);
  if (n.kind === "dj") return n.artist;
  if (n.kind === "wait" || n.kind === "end") return zh ? "电视上点「开始」就开场" : "Press Start on the TV";
  const by = n.r?.auto ? djBy(n.r, zh) : n.by === me ? (zh ? "你点的" : "Yours") : n.by ? (zh ? `${nameOf(n.by)} 点的` : `${nameOf(n.by)}'s`) : "";
  // (a song on YouTube itself: the TV says it too, tv/OutScreen.tsx)
  return [v.deck.song?.out ? (zh ? "在 YouTube 里放" : "On YouTube") : n.artist, by].filter(Boolean).join(" · ");
}

/** 上一曲, 暂停 or 播放, 切歌 (Steve on Nov 12: "手机上点完歌后可以直接在玩家手机上一键播放，切歌，暂停，上一曲"): what each can do now. */
function useKeys(v: DjView, g: G) {
  const d = v.deck;
  // (no screen to play it, its page opened again: nothing to press till 接着放 is, there)
  const live = v.phase !== "wait" && v.phase !== "end" && !d.still;
  const cur = d.song && d.heard.at(-1)?.id === d.song.id;
  const moving = !!d.drop && !d.drop.quiet;
  const press = (x: "play" | "pause" | "next" | "prev") => {
    haptic(12);
    g(x);
  };
  return { live, paused: !!d.paused, holds: live && (!d.song?.out || !!d.paused), back: live && !moving && d.heard.length - (cur ? 1 : 0) > 0, skip: live && !moving && (!!d.song || !!d.up), press };
}

function Keys({ v, g, zh, big = false }: { v: DjView; g: G; zh: boolean; big?: boolean }) {
  const k = useKeys(v, g);
  const s = big ? 30 : 24;
  return (
    <>
      <button type="button" className="djr-key" disabled={!k.back} onClick={() => k.press("prev")} aria-label={zh ? "上一曲" : "Previous"}>
        <SkipBack size={s} fill="currentColor" aria-hidden="true" />
      </button>
      <button type="button" className="djr-key is-main" disabled={!k.holds} onClick={() => k.press(k.paused ? "play" : "pause")} aria-label={k.paused ? (zh ? "播放" : "Play") : zh ? "暂停" : "Pause"}>
        {k.paused ? <Play size={big ? 36 : 26} fill="currentColor" aria-hidden="true" /> : <Pause size={big ? 36 : 26} fill="currentColor" aria-hidden="true" />}
      </button>
      <button type="button" className="djr-key" disabled={!k.skip} onClick={() => k.press("next")} aria-label={zh ? "切歌" : "Next"}>
        <SkipForward size={s} fill="currentColor" aria-hidden="true" />
      </button>
    </>
  );
}

/**
 * The bottom of every phone's page (Dec 21): what plays, 上一曲, 暂停 and 切歌 always in reach, and the
 * three tabs under it. A tap on the song opens the whole player (NowSheet).
 */
export function Dock({ v, me, g, zh, nameOf, tab, go, count, open }: { v: DjView; me: string; g: G; zh: boolean; nameOf: (pid: string) => string; tab: Tab; go: (t: Tab) => void; count: number; open: () => void }) {
  const { now } = useRoom();
  const n = nowOf(v, zh);
  const bar = useRef<HTMLSpanElement>(null);
  useBar(bar, v, now);
  const live = v.phase !== "wait" && v.phase !== "end";
  const at = tab === "songs" ? 0 : tab === "queue" ? 1 : 2;
  const tabs: { id: Tab; zh: string; en: string; icon: LucideIcon }[] = [
    { id: "songs", zh: "点歌", en: "Songs", icon: Music4 },
    { id: "queue", zh: "歌单", en: "Playlist", icon: ListMusic },
    { id: "vibe", zh: "气氛", en: "Vibe", icon: PartyPopper },
  ];
  return (
    <div className="djr-dock">
      <section className="djr-mini" aria-label={zh ? "正在放" : "Now playing"}>
        <button type="button" className="djr-now" onClick={open} aria-haspopup="dialog">
          <Record yt={n.yt} name={n.title} spin={live && !v.deck.paused} blank={!n.r && !n.yt} />
          <span className="djr-now-text">
            <span key={n.title} className="djr-now-t">
              {n.title}
            </span>
            <span className="djr-now-a">{v.deck.still ? (zh ? "等电视接着放" : "Waiting for the TV") : v.deck.paused ? (zh ? "暂停了" : "Paused") : n.kind === "coming" ? (zh ? "马上开始" : "Coming on") : whose(v, zh, me, nameOf)}</span>
          </span>
        </button>
        <span className="djr-keys">
          <Keys v={v} g={g} zh={zh} />
        </span>
        <span className="djr-bar" aria-hidden="true">
          <span ref={bar} />
        </span>
      </section>
      <nav className="djr-tabs" role="tablist" style={{ ["--at" as string]: at }}>
        <span className="djr-tabs-on" aria-hidden="true" />
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`djr-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`djr-panel-${t.id}`}
            onClick={() => {
              if (tab !== t.id) haptic(8);
              go(t.id);
            }}
          >
            <span className="djr-tab-icon" {...(t.id === "queue" ? { "data-fly-to": "" } : {})}>
              <t.icon size={24} strokeWidth={2.2} aria-hidden="true" />
              {t.id === "queue" && count > 0 && (
                <span key={count} className="djr-tab-n tabular">
                  {count}
                </span>
              )}
            </span>
            {zh ? t.zh : t.en}
          </button>
        ))}
      </nav>
    </div>
  );
}

/** The song's bar, dragged to a place in it; the room jumps when it's let go. */
function Scrub({ v, g, zh }: { v: DjView; g: G; zh: boolean }) {
  const { now } = useRoom();
  const place = usePlace(v, now);
  const [pull, setPull] = useState<number | null>(null);
  // (let go: held there till the room has jumped, so the bar doesn't fall back for a moment)
  const song = v.deck.song;
  useEffect(() => setPull(null), [song?.at, song?.id]);
  if (!place) return <div className="djr-scrub is-off" aria-hidden="true" />;
  const len = place.len;
  if (!len)
    return (
      <div className="djr-scrub is-bare tabular">
        <span>{clockOf(place.at)}</span>
      </div>
    );
  const at = pull ?? place.at;
  return (
    <div className="djr-scrub">
      <input
        type="range"
        min={0}
        max={len}
        step={1}
        value={Math.round(at)}
        style={{ ["--p" as string]: `${(100 * at) / len}%` }}
        aria-label={zh ? "拖到歌里的一处" : "Drag to a place in the song"}
        aria-valuetext={`${clockOf(at)} / ${clockOf(len)}`}
        onChange={(e) => setPull(Number(e.target.value))}
        onPointerUp={() => {
          if (pull === null) return;
          haptic(10);
          g("seek", { to: pull });
          window.setTimeout(() => setPull(null), 1500);
        }}
        onKeyUp={(e) => {
          if (pull !== null && /Arrow|Home|End|Page/.test(e.key)) g("seek", { to: pull });
        }}
      />
      <span className="djr-scrub-times tabular">
        <span>{clockOf(at)}</span>
        <span>{`-${clockOf(len - at)}`}</span>
      </span>
    </div>
  );
}

/** A 30 with a turning arrow round it: back or on (Steve on Nov 18: "一个快进和快退30秒的功能"). */
function Jump({ back, zh, on, press }: { back: boolean; zh: boolean; on: boolean; press: () => void }) {
  return (
    <button type="button" className="djr-key is-jump" disabled={!on} onClick={press} aria-label={back ? (zh ? "快退 30 秒" : "Back 30 seconds") : zh ? "快进 30 秒" : "Ahead 30 seconds"}>
      <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" style={back ? undefined : { transform: "scaleX(-1)" }}>
        <path d="M13.2 8.6A14 14 0 1 1 6.6 16.4" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M14.6 2.8 12.4 9l6.4 1.7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <b className="tabular">30</b>
    </button>
  );
}

/** The whole player: the record, the song, its bar, every key, and the video over the whole TV. */
export function NowSheet({ v, me, g, zh, nameOf, gel, on, close, teach }: { v: DjView; me: string; g: G; zh: boolean; nameOf: (pid: string) => string; gel?: string; on: boolean; close: () => void; teach?: () => void }) {
  const { lang } = useStore();
  return (
    <Sheet open={on} onClose={close} lang={lang} title={zh ? "正在放" : "Now playing"} gel={gel}>
      {on && <NowBody v={v} me={me} g={g} zh={zh} nameOf={nameOf} teach={teach} />}
    </Sheet>
  );
}

export function NowBody({ v, me, g, zh, nameOf, teach }: { v: DjView; me: string; g: G; zh: boolean; nameOf: (pid: string) => string; /** 教她踩拍子's sheet, where there's one (StepPad.tsx) */ teach?: () => void }) {
  const n = nowOf(v, zh);
  const d = v.deck;
  const live = v.phase !== "wait" && v.phase !== "end";
  const jump = (by: number) => {
    haptic(12);
    g("seek", { by });
  };
  const next = d.up && d.up.id !== n.r?.id ? d.up : (d.reqs[0] ?? null);
  const tag = n.r && (n.r.to || n.r.bday || n.r.note) ? [giftTag(n.r, zh), n.r.note].filter(Boolean).join(zh ? "：" : ": ") : null;
  return (
    <div className="djr-full">
      <Record className="is-big" yt={n.yt} name={n.title} spin={live && !d.paused} blank={!n.r && !n.yt} large />
      <div className="djr-full-text">
        <b>{n.title}</b>
        <span>{whose(v, zh, me, nameOf)}</span>
        {tag && <em>{tag}</em>}
      </div>
      <Scrub v={v} g={g} zh={zh} />
      <div className="djr-full-keys" role="group" aria-label={zh ? "播放控制" : "Playback"}>
        <Jump back zh={zh} on={live && !!d.song && !d.song.out} press={() => jump(-DECK.seekS)} />
        <Keys v={v} g={g} zh={zh} big />
        <Jump back={false} zh={zh} on={live && !!d.song && !d.song.out} press={() => jump(DECK.seekS)} />
      </div>
      {/* what the TV shows: the video over all of it, the dancer or not (Steve on Dec 24, her switch here) */}
      <div className="djr-wides">
        {((d.song?.yt && !d.song.out) || d.song?.video) && (
          <button type="button" className="djr-wide is-video" aria-pressed={v.full} onClick={() => g("full", { on: !v.full })}>
            {v.full ? <Minimize2 size={20} aria-hidden="true" /> : <Maximize2 size={20} aria-hidden="true" />}
            {v.full ? (zh ? "缩回小窗" : "Smaller video") : zh ? "视频铺满电视" : "Full-screen video"}
          </button>
        )}
        <button
          type="button"
          className="djr-wide is-dancer"
          aria-pressed={v.dancer === false}
          onClick={() => {
            haptic(8);
            g("dancer", { on: v.dancer === false });
          }}
        >
          {v.dancer === false ? <PersonStanding size={20} aria-hidden="true" /> : <UserRoundX size={20} aria-hidden="true" />}
          {v.dancer === false ? (zh ? "请舞者回来" : "Dancer back on") : zh ? "关掉舞者" : "Hide the dancer"}
        </button>
      </div>
      {teach && canTeach(v) && (
        <button
          type="button"
          className="djr-wide is-step"
          onClick={() => {
            haptic(8);
            teach();
          }}
        >
          <Drum size={20} aria-hidden="true" />
          {d.song?.step ? (zh ? "她没踩准？再教一遍" : "Off the beat? Teach her again") : zh ? "教她踩拍子" : "Teach her the beat"}
        </button>
      )}
      <p className="djr-full-next">
        <Disc3 size={18} aria-hidden="true" />
        {next ? (zh ? `下一首：${next.text ?? "一首歌"}` : `Up next: ${next.text ?? "a song"}`) : zh ? "后面还没有歌" : "Nothing after this yet"}
      </p>
    </div>
  );
}
