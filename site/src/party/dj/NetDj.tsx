import { Play } from "lucide-react";
import { useEffect, useLayoutEffect } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { holdBackground } from "../../lib/music";
import { NetFrame } from "../../online/NetFrame";
import { track } from "../../lib/track";
import { useRoom } from "../../online/RoomContext";
import type { DjView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { DeckPad } from "./phone/DeckPad";
import { PosterSave } from "./phone/PosterSave";
import { RecapSongs } from "./RecapLines";
import "../../styles/dj.css";
import "../../styles/tokens.css";
import "../../styles/dj-deck.css";
import "../../styles/dj-remote.css";
import "../../styles/dj-phone.css";

/**
 * 打碟 · DJ Booth on a phone: no sound here (it all comes out of the big screen). While the night's on,
 * the page of phone/DeckPad.tsx (three tabs and the player, Dec 21); once it's over, the night's poster
 * (今晚这张唱片) and its songs, and for the host another set.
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
  const mine = (v.deck?.heard ?? []).filter((r) => r.by === me && !r.auto).length;
  const thrown = v.total[me] ?? 0;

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
      <p>禁词接歌：在「气氛」里开。分两队轮流唱，每句都要带上主题字；每队有个词不能唱，只有对面知道。唱到了、接不上，整队受罚。玩的时候歌先停着，玩完接着放。</p>
      <p>最下面的播放键、歌单里的「随机」和「设置」，谁都能按。一首放完，下一首马上接上。散场时主人在「设置」里点一下，出今晚的海报。</p>
    </>
  ) : (
    <>
      <p>A TV (or a computer, or one shared phone) opens changle.ca/dj and it's the speaker. Everyone scans in, and the phones are the remotes.</p>
      <p>Songs: one tap and it's on its way. Search, say it, or paste a link or a whole playlist. Then sing it yourself (lyrics on the TV) or dedicate it.</p>
      <p>Playlist: whose songs come next. Swipe yours left to take it off.</p>
      <p>Vibe: flick a face up and it flies onto the TV; throw together until the room's on fire. Lines, photos and sounds too.</p>
      <p>Don't Sing It, in Vibe: two teams take turns singing a line with the round's word in it. Each team has a word it mustn't sing, and only the other team knows it. Sing it, or run out of songs, and the whole team pays. The music waits, then carries on.</p>
      <p>The player at the bottom, and Shuffle and Settings in the playlist, are for everyone. One song ends and the next is straight on. The host ends the night in Settings, with a poster.</p>
    </>
  );

  return (
    <NetFrame title={GAME_BY_ID.dj.name} rules={rules} onLeave={onLeave} dock={false} follow={false} tv>
      {v.phase === "end" ? (
        <div className="djr is-end">
          <PosterSave v={v} zh={zh} />
          {isHost && (
            <Button
              tone="quiet"
              size="lg"
              block
              icon={Play}
              onClick={() => {
                g("again");
                track("again", "dj", "net");
              }}
            >
              {zh ? "再来一场" : "Another set"}
            </Button>
          )}
          <p className="djr-end-you tabular">{zh ? `你点的歌放了 ${mine} 首，甩了 ${thrown} 个表情` : `${mine} of your songs played, and you threw ${thrown} ${thrown === 1 ? "face" : "faces"}`}</p>
          <RecapSongs v={v} me={me} zh={zh} />
        </div>
      ) : (
        // (a rooms server a moment behind the site, mid-deploy, sends no deck yet)
        v.deck && <DeckPad v={v} />
      )}
    </NetFrame>
  );
}
