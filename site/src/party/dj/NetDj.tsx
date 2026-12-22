import { Play } from "lucide-react";
import { useEffect, useLayoutEffect } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { holdBackground } from "../../lib/music";
import { NetFrame } from "../../online/NetFrame";
import { useRoom } from "../../online/RoomContext";
import type { DjView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { useHeat } from "./parts";
import { DeckPad } from "./phone/DeckPad";
import { PosterSave } from "./phone/PosterSave";
import { RecapLines } from "./RecapLines";
import "../../styles/dj.css";
import "../../styles/dj-phone.css";

/**
 * 打碟 · DJ Booth on a phone: no sound here (it all comes out of the big screen). While the night's on,
 * the page of phone/DeckPad.tsx (three tabs and the player, Dec 21); once it's over, 今晚回顾 and its
 * poster, and for the host another set.
 */
export function NetDj({ v, onLeave }: { v: DjView; onLeave: () => void }) {
  // the speaker is the only music: the lounge loop stays off on this phone
  useEffect(() => holdBackground(), []);
  // the frame doesn't follow new controls here (`follow={false}`, like the lobby: Steve on Nov 14, the
  // page slid down by itself as he picked a song), so the page starts at its top itself
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const { me, isHost, g } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const h = useHeat(v);

  // (the browser checks move the night along themselves)
  useEffect(() => {
    if (!import.meta.env.DEV || !isHost) return;
    const w = window as unknown as { __djHost?: { phase: (p: string) => void } };
    w.__djHost = { phase: (p) => g("phase", { phase: p }) };
    return () => {
      delete w.__djHost;
    };
  }, [isHost, g]);

  const rules = zh ? (
    <>
      <p>电视（或者电脑、一台公用手机）打开 changle.ca/dj 就是音箱，大家扫码进来，手机当遥控器。</p>
      <p>点歌：一点就放，也能搜、能说、能贴链接和整个歌单。点上以后可以选「我来唱」（电视出歌词）或者「点给谁」。</p>
      <p>歌单：后面排着谁的歌。自己的歌往左滑就拿掉。</p>
      <p>气氛：表情往上一甩就飞到电视上，大家一起甩满，全场沸腾。还能发弹幕、照片和音效。</p>
      <p>最下面的播放键谁都能按。主人在歌单里有「派对设置」，散场时出今晚的海报。</p>
    </>
  ) : (
    <>
      <p>A TV (or a computer, or one shared phone) opens changle.ca/dj and it's the speaker. Everyone scans in, and the phones are the remotes.</p>
      <p>Songs: one tap and it's on its way. Search, say it, or paste a link or a whole playlist. Then sing it yourself (lyrics on the TV) or dedicate it.</p>
      <p>Playlist: whose songs come next. Swipe yours left to take it off.</p>
      <p>Vibe: flick a face up and it flies onto the TV; throw together until the room's on fire. Lines, photos and sounds too.</p>
      <p>Anyone can use the player at the bottom. The host has Settings in the playlist, and ends the night with a poster.</p>
    </>
  );

  return (
    <NetFrame title={GAME_BY_ID.dj.name} rules={rules} onLeave={onLeave} dock={false} follow={false}>
      {v.phase === "end" ? (
        <div className="djp is-end">
          <section className="djp-recap" aria-label={zh ? "今晚回顾" : "Tonight's recap"}>
            <span className="djp-recap-title">{zh ? "今晚回顾" : "Tonight's recap"}</span>
            <p className="djp-recap-you tabular">
              {zh ? `你甩了 ${h.total(me)} 个表情，点的歌放了 ${(v.deck?.heard ?? []).filter((r) => r.by === me).length} 首` : `You threw ${h.total(me)} faces, and ${(v.deck?.heard ?? []).filter((r) => r.by === me).length} of your songs played`}
            </p>
            {/* 今晚回顾海报 (Dec 2): the night's poster as a picture to keep */}
            <PosterSave v={v} zh={zh} />
            <RecapLines v={v} zh={zh} line="djp-recap-line" note="djp-recap-note" />
          </section>
          {isHost && (
            <Button tone="primary" size="lg" block icon={Play} onClick={() => g("again")}>
              {zh ? "再来一场" : "Another set"}
            </Button>
          )}
        </div>
      ) : (
        // (a rooms server a moment behind the site, mid-deploy, sends no deck yet)
        v.deck && <DeckPad v={v} />
      )}
    </NetFrame>
  );
}
