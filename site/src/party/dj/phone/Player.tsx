import { FastForward, Hand, Maximize2, Mic, Minimize2, Pause, Play, Rewind, SkipBack, SkipForward } from "lucide-react";
import { useRef, useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import { onAir, reqOrder } from "../../../shared/dj/deck";
import { DECK } from "../../../shared/dj/types";
import type { DjView, ReqView } from "../../../shared/protocol";
import { haptic } from "../../../lib/sfx";
import { AUTO_BY, CHEERS, songName } from "../deck/words";
import { mixLine } from "../parts";
import { useBeat, useBeatStyle } from "./beat";

/** What a phone tells the room: the game action `{ x, ...data }`. */
export type G = (x: string, data?: Record<string, unknown>) => void;

/**
 * The player on every phone (Steve on Nov 12: "手机上点完歌后可以直接在玩家手机上一键播放，切歌，暂停，
 * 上一曲"): what the TV plays now and what comes next, then 上一曲, 暂停 or 播放, and 切歌, for anyone at
 * the table; the video over the whole TV; and a word when the TV wants a tap (its video: an iPhone's
 * YouTube player, the night's first song; or its sound, stopped). The shared phone has it too
 * (SharedSongs.tsx, `me` its SHARED_BY): the room takes those from the speaker only. 切歌 and 上一曲
 * work while a song is coming on too (another goes in on its bar). Under them, 快退 and 快进 30 秒 (Steve
 * on Nov 18) for a song playing whole.
 */
export function Player({ v, me, g, zh, nameOf }: { v: DjView; me: string; g: G; zh: boolean; nameOf: (pid: string) => string }) {
  const { now } = useRoom();
  const d = v.deck;
  const live = v.phase !== "wait" && v.phase !== "end";
  const paused = !!d.paused;
  const song = d.song;
  // the song playing whole (the night's list has it last), or the one the switch is going into
  const cur: ReqView | null = song && d.heard.at(-1)?.id === song.id ? d.heard.at(-1)! : null;
  const coming = !song && d.drop && d.up ? d.up : null;
  // 点给谁 (Dec 2): who the song on the air is for and the line to them; a birthday song lights every phone
  const aired: ReqView | null = cur ?? (live && !song ? d.now : null);
  const gift = aired && (aired.to || aired.note) ? aired : null;
  const giftLine = gift ? (zh ? `${gift.to ? `点给 ${gift.to}` : ""}${gift.to && gift.note ? "：" : ""}${gift.note ?? ""}` : `${gift.to ? `For ${gift.to}` : ""}${gift.to && gift.note ? ": " : ""}${gift.note ?? ""}`) : null;
  const bday = live && aired?.bday ? aired : null;
  // 唱歌模式 (Dec 2): someone sings the song on now: the table cheers them on (the singer sees the count)
  const singing = live && song?.sing ? song : null;
  // the look (Dec 2): a record turning while the music plays, and the card and its bars lit on the
  // music's beat, every phone at the table with the TV
  const beat = useBeat(v);
  const { key: beatKey, style: beatStyle } = useBeatStyle(beat, song?.id ?? "dj");
  const turning = live && !paused;
  const [pops, setPops] = useState<{ id: number; k: number }[]>([]);
  const popN = useRef(0);
  const cheer = (k: number) => {
    haptic(8);
    g("cheer", { k });
    const id = ++popN.current;
    setPops((list) => [...list.slice(-11), { id, k }]);
    window.setTimeout(() => setPops((list) => list.filter((p) => p.id !== id)), 800);
  };
  const by = song?.by ?? coming?.by ?? null;
  const nameIn = (r: ReqView | null) => (r ? (songName(r, zh) ?? (r.yt ? (zh ? "一首 YouTube 上的歌" : "A song from YouTube") : zh ? "一首歌" : "A song")) : null);
  const whose = (pid: string, r?: ReqView | null) => (r?.auto ? (zh ? AUTO_BY.zh : AUTO_BY.en) : pid === me ? (zh ? "你点的" : "Yours") : zh ? `${nameOf(pid)} 点的` : `${nameOf(pid)}'s`);
  const kicker = !live ? (v.phase === "end" ? (zh ? "这一场结束了" : "The set is over") : zh ? "还没开始" : "Not started") : paused ? (zh ? "暂停了" : "Paused") : song ? (zh ? "电视上在放" : "On the TV") : coming ? (zh ? "马上开始" : "Coming on") : zh ? "DJ 在放" : "The DJ plays";
  // (the DJ playing: the host's song on the air, or its styles and tempo)
  const onDeck = d.local ? v.onDecks?.[onAir(d)] : null;
  const djPlays = onDeck ? `${onDeck.a ? `${onDeck.a} · ` : ""}${onDeck.t}` : mixLine(v.mix, zh);
  const title = song ? (nameIn(cur) ?? (song.yt ? (zh ? "一首 YouTube 上的歌" : "A song from YouTube") : zh ? "一首手机传的歌" : "A song from a phone")) : coming ? nameIn(coming) : live ? djPlays : v.phase === "end" ? (zh ? "主人可以再来一场" : "The host can start another set") : zh ? "电视上点「开始派对」就开场" : "Press Start the party on the TV";
  // a song before the one playing (none playing: the last one) to go back to
  const before = d.heard.length - (cur ? 1 : 0) > 0;
  // (a switch with a countdown on its way can't be taken back; 点歌模式's quiet one takes another song)
  const moving = !!d.drop && !d.drop.quiet;
  // what comes after: the song up next, or (that one coming on now) the first one waiting
  const line = reqOrder(d.reqs, d.reqOn, now());
  const next = d.up && d.up.id !== coming?.id ? d.up : (line[0] ?? null);
  const more = d.reqs.length - (next && next.id !== d.up?.id ? 1 : 0);
  const press = (x: "play" | "pause" | "next" | "prev") => {
    haptic(12);
    g(x);
  };
  const jump = (by: number) => {
    haptic(12);
    g("seek", { by });
  };
  return (
    <section className={`djk-player${paused ? " is-paused" : ""}`} style={beatStyle} aria-label={zh ? "播放" : "Player"}>
      {beat && <span key={beatKey} className="djk-player-glow" aria-hidden="true" />}
      {bday && (
        <p className="djk-bday" role="status">
          <span aria-hidden="true">🎂</span>
          {zh ? `祝 ${bday.to ?? "寿星"} 生日快乐！` : `Happy birthday${bday.to ? `, ${bday.to}` : ""}!`}
        </p>
      )}
      <div className="djk-player-now" aria-live="polite">
        <span className={`djk-disc${turning ? " is-on" : ""}`} aria-hidden="true">
          <i />
        </span>
        <span className="djk-player-text">
          <span className="djk-player-kicker">{kicker}</span>
          <span key={title} className="djk-player-title">
            {title}
          </span>
          {by && <span className="djk-player-by">{whose(by, cur ?? coming)}</span>}
        </span>
        {beat && (
          <span key={beatKey} className="djk-eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
      {giftLine && (
        <span className="djk-player-gift">
          <span aria-hidden="true">🎁</span>
          {giftLine}
        </span>
      )}
      {singing &&
        (singing.by === me ? (
          <p className="djk-sing-you" role="status">
            <Mic size={20} aria-hidden="true" />
            <span>{zh ? "你在唱！歌词在电视上" : "You're singing! The lyrics are on the TV"}</span>
            {(singing.cheers ?? 0) > 0 && <b className="tabular">{`${CHEERS[0].face} ${singing.cheers}`}</b>}
          </p>
        ) : (
          <div className="djk-cheer" role="group" aria-label={zh ? `给 ${nameOf(singing.by)} 喝彩` : `Cheer ${nameOf(singing.by)} on`}>
            <span className="djk-cheer-head">
              <Mic size={18} aria-hidden="true" />
              <span>{zh ? `${nameOf(singing.by)} 在唱，给 TA 喝彩` : `${nameOf(singing.by)} is singing. Cheer them on`}</span>
              {(singing.cheers ?? 0) > 0 && <b className="tabular">{`${CHEERS[0].face} ${singing.cheers}`}</b>}
            </span>
            <span className="djk-cheer-keys">
              {CHEERS.map((c, k) => (
                <button key={c.face} type="button" className="djk-cheer-key" onClick={() => cheer(k)}>
                  <span className="djk-cheer-face" aria-hidden="true">
                    {c.face}
                  </span>
                  {zh ? c.zh : c.en}
                  {pops
                    .filter((p) => p.k === k)
                    .map((p) => (
                      <span key={p.id} className="djk-cheer-pop" aria-hidden="true">
                        {c.face}
                      </span>
                    ))}
                </button>
              ))}
            </span>
          </div>
        ))}
      <div className="djk-player-keys" role="group" aria-label={zh ? "播放控制" : "Playback"}>
        <button type="button" className="djk-key" disabled={!live || moving || !before} onClick={() => press("prev")}>
          <SkipBack size={24} aria-hidden="true" />
          <span>{zh ? "上一曲" : "Previous"}</span>
        </button>
        <button type="button" className="djk-key is-main" disabled={!live} onClick={() => press(paused ? "play" : "pause")}>
          {paused ? <Play size={30} aria-hidden="true" /> : <Pause size={30} aria-hidden="true" />}
          <span>{paused ? (zh ? "播放" : "Play") : zh ? "暂停" : "Pause"}</span>
        </button>
        <button type="button" className="djk-key" disabled={!live || moving || (!song && !d.up)} onClick={() => press("next")}>
          <SkipForward size={24} aria-hidden="true" />
          <span>{zh ? "切歌" : "Next"}</span>
        </button>
      </div>
      {/* (a song playing whole: the DJ's own music has no place in it to jump to) */}
      <div className="djk-player-seek" role="group" aria-label={zh ? "快退快进" : "Jump back or ahead"}>
        <button type="button" className="djk-key is-seek" disabled={!live || !song} onClick={() => jump(-DECK.seekS)}>
          <Rewind size={20} aria-hidden="true" />
          <span>{zh ? `快退 ${DECK.seekS} 秒` : `Back ${DECK.seekS}s`}</span>
        </button>
        <button type="button" className="djk-key is-seek" disabled={!live || !song} onClick={() => jump(DECK.seekS)}>
          <FastForward size={20} aria-hidden="true" />
          <span>{zh ? `快进 ${DECK.seekS} 秒` : `Ahead ${DECK.seekS}s`}</span>
        </button>
      </div>
      {live && d.tap && (
        <p className="djk-player-tap" role="status">
          <Hand size={18} aria-hidden="true" />
          {zh ? "电视要点一下才出声：点电视上的视频，或者「声音停了」那个按钮" : "The TV needs a tap for sound: its video, or its The sound stopped button"}
        </p>
      )}
      {live && (
        <p className="djk-player-next">
          {next
            ? zh
              ? `下一首：${nameIn(next)} · ${whose(next.by, next)}${more ? ` · 歌单里还有 ${more} 首` : ""}`
              : `Up next: ${nameIn(next)} · ${whose(next.by, next)}${more ? ` · ${more} more on the playlist` : ""}`
            : zh
              ? "歌单空着：在下面点歌，点的歌一首接一首放"
              : "The playlist is empty: ask for songs below, they play one after another"}
        </p>
      )}
      {/* the video over the whole TV, or back in its corner (anyone at the table; a song file from a phone has none) */}
      {song?.yt && (
        <button type="button" className="btn btn-ghost btn-block" aria-pressed={!!v.full} onClick={() => g("full", { on: !v.full })}>
          {v.full ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
          {v.full ? (zh ? "电视上回到小窗" : "Back to the corner on the TV") : zh ? "电视上全屏看视频" : "Video over the whole TV"}
        </button>
      )}
    </section>
  );
}
