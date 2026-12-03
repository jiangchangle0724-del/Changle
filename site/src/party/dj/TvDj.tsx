import { Disc3, Flame as FlameIcon, Loader2, Play, Snowflake } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { lyriaUrl } from "../../online/config";
import { useRoom, useRoomEvent, useTicker } from "../../online/RoomContext";
import { SeatFace } from "../../online/People";
import { playersOf } from "../../online/players";
import { ENERGY, heatLean } from "../../shared/dj/curve";
import { decodePiece } from "../../shared/dj/songwire";
import { SONG_SENT, type DjPhase } from "../../shared/dj/types";
import type { DjView } from "../../shared/protocol";
import { useStore } from "../../store";
import { joinLink, useQr, Wordmark } from "../../tv/parts";
import { Floor, useFloorLoop, type Flame } from "./Floor";
import { Floor3D } from "./Floor3D";
import { Countdown, DropParty, HintLine, PadChips, SongSweep, UpNext, usePadEvents } from "./deck/TvDeck";
import { LocalPanel } from "./local/LocalPanel";
import { FloorGrid, phaseName, useHeardPhase, useHeat } from "./parts";
import { RecapLines } from "./RecapLines";
import { SharedPhone } from "./SharedPhone";
import { useBooth } from "./useBooth";
import { takePrimed } from "../../lib/primeAudio";
import { primeVoice, useAnnounce } from "./announce";
import { useWakeLock } from "../sensors";
import { Coach } from "./Coach";
import { lookOf, outfitFor } from "./dancer/dances";
import { TubePlayer } from "./TubePlayer";
import { moodOf, slowSong } from "../../shared/dj/dance";
import { danceBpm } from "../../shared/dj/youtube";
import { ytBpm } from "./phone/youtube";
import { DanmuLayer } from "./DanmuLayer";
import { GiftCard } from "./GiftCard";
import { SingLayer } from "./SingLayer";
import { PhotoWall, usePhotos } from "./PhotoWall";
import { useAutoNext } from "./autonext";
import { PhoneSong } from "./PhoneSong";
import { SfxPlayer } from "./sfx/player";
import "../../styles/dj.css";
import { useDjNames } from "./names";
import { appleTouch } from "./device";
import { holdNewVersion } from "../../lib/freshness";

/**
 * 打碟 · DJ Booth on the big screen, which is also the speaker: the one device the music comes
 * out of. A tap starts the sound; from then the stand-in DJ plays the night's phase, the lights
 * follow the kick, everyone at the table dances on the beat, a dancer on the left keeps the room
 * going, and every 🔥 shows whose it was. A song's video plays in the middle, the floor to its right
 * (Steve on Nov 14).
 */

/** Where a whole song's beats fall for the dancers: beat 0 `off` ms after it starts, at `bpm`; `slow`: a slow song. */
type SongBeat = { off: number; bpm: number; slow: boolean };
export default function TvDj({ v }: { v: DjView }) {
  const { room, code, g, now } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const nameOf = useDjNames(zh);
  // at one of the owner's tables this screen may stream Lyria (the private test)
  const sid = room?.you ?? "";
  const lyria = useMemo(() => (v.lab && sid ? { url: lyriaUrl(code, sid), key: `${code}:${sid}` } : null), [v.lab, sid, code]);
  const booth = useBooth({
    phase: v.phase,
    mix: v.mix,
    muted: !sound,
    onReport: (r) => g("stats", r),
    lyria,
    deck: v.deck,
    now,
    onGrid: (grid) => g("grid", grid),
    onDecks: (decks) => g("decks", decks),
    roomSource: v.source,
    onEnding: (id) => g("ending", { id }),
  });
  // where the music should come from: the host's songs when they want them and there are some,
  // else whichever DJ plays (the stand-in, or Lyria at one of the owner's tables)
  const want = v.mine && booth.crate.length ? "local" : booth.source === "local" ? "fake" : booth.source;
  // songs a player sends from their phone (songwire.ts; anyone at the table since Nov 13): put back
  // together here, listened to like this computer's own, and the phone told how it went
  const { onBytes } = useRoom();
  const take = booth.takeSongPiece;
  // 照片墙 (Dec 2): a photo comes in pieces the same way: kept on this page, on the wall, counted
  const wall = usePhotos();
  const takePhoto = wall.take;
  useEffect(
    () =>
      onBytes((data) => {
        const piece = decodePiece(data);
        if (!piece) return;
        if (piece.h.type.startsWith("image/")) {
          const photo = takePhoto(piece);
          if (photo) g("photo", { by: photo.by });
          return;
        }
        take(piece, (by, id, r, song) => g("song", { by, id, code: SONG_SENT.indexOf(r), ...(r === "there" && song ? { local: song } : {}) }));
      }),
    [onBytes, take, takePhoto, g],
  );
  // the host's songs on this computer, by name, for the room (said again until it has them all)
  const crateN = useRef(v.crateN);
  crateN.current = v.crateN;
  const crateKey = booth.crate.map((s) => s.id).join(",");
  useEffect(() => {
    const list = booth.crate;
    // (none on this computer, the page opened again or the host cleared them: the room's names
    // for them go too, they couldn't be played, and the host's phone sees none)
    if (!list.length && crateN.current === 0) return;
    const send = () => g("crate", { songs: list.map((s) => [s.id, s.title, s.artist, Math.round(s.beat.bpm * 10) / 10, Math.round(s.seconds), s.by ?? ""]) });
    send();
    const id = window.setInterval(() => {
      if (crateN.current !== list.length) send();
    }, 3000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crateKey, g]);
  const { speaker, dj } = booth;
  // the sound board (Steve's own sounds, Nov 13): in this page's own sound, the files fetched ahead
  // once the music's on
  // (made where it's let go: one kept from a page shown again would be one already let go)
  const sfx = useRef<SfxPlayer | null>(null);
  useEffect(() => {
    if (!speaker) return;
    const p = new SfxPlayer(speaker.ctx);
    sfx.current = p;
    const t = window.setTimeout(() => void p.prefetch(), 3000);
    return () => {
      window.clearTimeout(t);
      p.dispose();
      if (sfx.current === p) sfx.current = null;
    };
  }, [speaker]);
  // every pad (an older phone's) or sound pressed at the table plays here
  const chips = usePadEvents(booth.pad, (i) => void sfx.current?.play(i));

  // opened from the game's card as the shared phone (Steve on Nov 11: "直接开始播放音乐"): the
  // card's tap woke the sound, so the music starts with no tap here
  useEffect(() => {
    const ctx = takePrimed();
    if (!ctx) return;
    if (v.phase !== "wait" || booth.speaker) {
      void ctx.close().catch(() => {});
      return;
    }
    // (no voice primed here: it's no tap, and on an iPhone a voice stops the music: announce.ts)
    booth.start(ctx);
    // (once, on the page's first look)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // its sound stopped (a phone's screen locked, a call, a song's video taking the sound): any tap on
  // the page wakes it, not only its button (the shared phone's 点歌 button, its sheet, the video's
  // corner). The tap only wakes the sound: a voice primed in it stopped an iPhone's again at once
  // (Steve on Nov 14: "点开始也没用")
  const stopped = booth.status === "on" && booth.stopped;
  const wakeSound = booth.wake;
  useEffect(() => {
    if (!stopped) return;
    const wake = () => wakeSound();
    const opts = { capture: true } as const;
    document.addEventListener("touchend", wake, opts);
    document.addEventListener("click", wake, opts);
    return () => {
      document.removeEventListener("touchend", wake, opts);
      document.removeEventListener("click", wake, opts);
    };
  }, [stopped, wakeSound]);
  // 歌单空了自动续歌 (Dec 2): this screen, playing the night's sound, picks the next song when the 歌单 runs out
  useAutoNext(v, g, booth.status === "on", zh);
  // 点歌模式 is the booth's only way (Steve on Nov 12: "不需要drop了"; the phones have no build-up
  // or DROP): a room an older page switched back gets it again from the speaker
  useEffect(() => {
    if (v.juke || booth.status !== "on") return;
    g("juke", { on: true });
    const id = window.setInterval(() => g("juke", { on: true }), 3000);
    return () => window.clearInterval(id);
  }, [v.juke, booth.status, g]);

  // the music starts here: the room's set begins when this screen says it's playing (said again
  // every few seconds until the room has heard it: a message can be lost on a dropping connection)
  useEffect(() => {
    if (booth.status !== "on" || v.phase !== "wait") return;
    g("live", { source: want });
    const id = window.setInterval(() => g("live", { source: want }), 3000);
    return () => window.clearInterval(id);
  }, [booth.status, want, v.phase, v.set, g]);
  // and when its music changes hands mid-set (Lyria took over, or the stand-in came back), said
  // again every few seconds until the room has it
  useEffect(() => {
    if (booth.status !== "on" || v.phase === "wait" || v.phase === "end" || want === v.source) return;
    g("src", { source: want });
    const id = window.setInterval(() => g("src", { source: want }), 3000);
    return () => window.clearInterval(id);
  }, [booth.status, want, v.phase, v.source, g]);
  // local runs: what the checks read (scripts/dj_lyria_check.py)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __djBooth: unknown }).__djBooth = {
      stats: () => speaker?.stats() ?? null,
      level: () => speaker?.level() ?? 0,
      source: booth.source,
      beat: () => dj.beat(),
      // the section the speakers sound now (the stand-in's: with its song's track number)
      heard: () => dj.heardSection(),
      // what the deck played, with audio times, and the audio time now: the checks line them up with the beat
      deck: () => ({ log: booth.driver?.log ?? [], now: speaker?.ctx.currentTime ?? 0, beatAt: (b: number) => (dj.beatFrame(b) === null ? null : speaker?.timeOfFrame(dj.beatFrame(b)!)) }),
    };
  }, [speaker, booth.source, booth.driver, dj]);

  const fires = useRef(new Map<string, number>());
  // the floor in 3D: trying, dancing, or the drawn floor instead
  const [floor3d, setFloor3d] = useState<"try" | "on" | "off">("try");
  const [flames, setFlames] = useState<Flame[]>([]);
  const seq = useRef(0);
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "fire" || !e.pid) return;
    fires.current.set(e.pid, performance.now());
    const id = ++seq.current;
    setFlames((list) => [...list.slice(-14), { id, pid: e.pid! }]);
    window.setTimeout(() => setFlames((list) => list.filter((f) => f.id !== id)), 1800);
  });

  const root = useRef<HTMLDivElement>(null);
  // an iPhone or iPad as the speaker: drawn lighter (device.ts)
  const [light] = useState(appleTouch);
  // (暂停 on a phone: the floor rests with the music)
  const held = useRef(false);
  held.current = !!v.deck?.paused;
  // a whole song playing (Steve on Nov 12: "机器人没有跟着音乐一起跳"): the floor dances to the
  // song's own tempo (the rooms server finds it by its title; the DJ's, until then or when it
  // can't), counted from the song's start, whether or not this page's own sound is running
  const song = booth.status === "on" && v.deck?.song ? v.deck.song : null;
  // (its video over the whole TV: the floor out of sight, the dancer over it)
  const covered = !!v.full && !!v.deck?.song?.yt;
  const yt = song?.yt ?? null;
  const [tempo, setTempo] = useState<{ yt: string; bpm: number | null } | null>(null);
  useEffect(() => {
    if (!yt) return;
    let gone = false;
    void ytBpm(yt).then((bpm) => {
      if (!gone) setTempo({ yt, bpm });
    });
    return () => {
      gone = true;
    };
  }, [yt]);
  // (a song file a phone sent: its own beat, heard when it came, from its first beat)
  const file = song?.local ? booth.crate.find((c) => c.id === song.local) : undefined;
  const own = file ? file.beat.bpm : tempo && tempo.yt === yt ? tempo.bpm : null;
  const beat: SongBeat | null = !song ? null : { off: file ? Math.round(file.beat.first * 1000) : 0, bpm: danceBpm(own ?? v.deck?.grid?.bpm ?? 120), slow: slowSong(own) };
  const songBeat = useRef<{ at: number; bpm: number } | null>(null);
  songBeat.current = song && beat ? { at: song.at + beat.off, bpm: beat.bpm } : null;
  const clock = useMemo(
    () => ({
      beat: () => {
        if (held.current) return NaN;
        const sb = songBeat.current;
        if (sb) return (now() - sb.at) / (60_000 / sb.bpm);
        return speaker && speaker.stats().state === "playing" ? dj.beat() : NaN;
      },
      energy: () => {
        if (held.current) return 0;
        const sb = songBeat.current;
        // (a song's own sound isn't heard here: a kick on each of its beats, for the lights)
        if (sb) {
          const b = (now() - sb.at) / (60_000 / sb.bpm);
          return b >= 0 ? 0.5 + 0.4 * Math.pow(1 - (b - Math.floor(b)), 4) : 0;
        }
        return speaker?.energy() ?? 0;
      },
    }),
    [speaker, dj, now],
  );
  // the lights and the dancers follow the music the speakers are playing, which reaches a new
  // stretch of the night on the phrase after the host's tap
  const heard = useHeardPhase(dj, booth.status === "on");
  const stage: DjPhase = v.phase === "end" || v.phase === "wait" ? v.phase : (heard ?? v.phase);
  // her look, and the lights while a song plays whole (Steve on Nov 18: "不同的曲风设计不同的衣服，不同的舞蹈，
  // 包括背景的灯光"): by the song's own tempo; the DJ's by the night's stretch (dancer/dances.ts)
  const mood = moodOf(v.phase, beat?.slow);
  const look = lookOf(song ? own : null, mood);
  // (her outfit: one of the look's, the same one for the same song; Steve on Nov 21: "不同的歌曲搭配不同的衣服和舞蹈")
  const outfit = outfitFor(look, song?.id ?? null);
  useFloorLoop(root, clock, ENERGY[stage].density, fires);
  // the dancer dances on the same clock, at the speaker's tempo (a song's, while one plays)
  const bpmNow = useRef(125);
  bpmNow.current = songBeat.current?.bpm ?? v.deck?.grid?.bpm ?? 125;
  const coachClock = useMemo(() => ({ ...clock, bpm: () => bpmNow.current }), [clock]);

  // the player's state, for the buffering note
  const [state, setState] = useState("waiting");
  useEffect(() => {
    if (!speaker) return;
    return speaker.onTick((t) => setState(t.state));
  }, [speaker]);

  useTicker(v.phase !== "wait" && v.phase !== "end", 5000);
  const seats = room?.seats ?? [];
  // the dance floor is the players' (a seat that just watches doesn't dance); the join card counts everyone in the room
  const dancers = playersOf(seats);
  const h = useHeat(v);
  const heat = h.minute;
  const fans = h.top
    .map((pid) => ({ seat: seats.find((s) => s.id === pid), n: h.total(pid) }))
    .filter((f) => f.seat && f.n > 0)
    .slice(0, 3);
  const live = booth.status === "on";
  // (while it's the speaker, playing: no reloading for a new version of the site; lib/freshness.ts)
  useEffect(() => {
    holdNewVersion(live);
    return () => holdNewVersion(false);
  }, [live]);
  const silent = live && (v.phase === "wait" || state !== "playing") && v.phase !== "end";
  const tonight = Object.values(v.total).reduce((a, b) => a + b, 0);
  // ❄️ this minute, and the DJ reading the floor (读场: Lyria leans its energy with it)
  const chills = v.colds.filter((c) => now() - c.at < 60_000).length;
  const lean = heatLean(v.fires, v.colds, now());
  const reads = v.source === "lyria" && Math.abs(lean) >= 0.2 ? (lean > 0 ? (zh ? "DJ 读到了：大家很嗨，加劲" : "The DJ reads the floor: hot, pushing on") : zh ? "DJ 读到了：有点冷，收一收" : "The DJ reads the floor: cold, easing off") : null;
  // a song from YouTube up next or playing: its video in the middle, the floor to its right
  const tubeUp = live && !!(v.deck?.song?.yt || v.deck?.up?.yt);
  // (真歌时间: TubePlayer tells the speaker when to give way to a whole song from YouTube, on its
  // drop's bar as this speaker plays it, and when to come back)
  const barTime = useMemo(
    () => (bar: number) => {
      const f = dj.beatFrame(bar * 4);
      return f === null || !speaker ? null : speaker.timeOfFrame(f);
    },
    [dj, speaker],
  );
  // 报幕: who the song coming in is from, as its countdown starts (said, and shown)
  const say = useAnnounce(v, speaker, nameOf, zh, live && v.voice !== false);

  // the moment the music itself reaches a new stretch of the night (not the host's tap, which can
  // come up to a phrase earlier): its name, big, on the beat it lands
  const [banner, setBanner] = useState<{ phase: DjPhase; n: number } | null>(null);
  const lastHeard = useRef<DjPhase | null>(null);
  useEffect(() => {
    if (!heard || heard === lastHeard.current) return;
    lastHeard.current = heard;
    setBanner((b) => ({ phase: heard, n: (b?.n ?? 0) + 1 }));
  }, [heard]);
  useEffect(() => {
    if (!banner) return;
    const id = window.setTimeout(() => setBanner(null), 2800);
    return () => window.clearTimeout(id);
  }, [banner]);
  useEffect(() => {
    // a new set announces its warm-up again
    if (v.phase === "wait" || v.phase === "end") lastHeard.current = null;
  }, [v.phase]);

  return (
    <div className={`dj-stage is-${stage} ${song ? `look-${look}` : ""} ${live ? "is-live" : ""} ${light ? "is-light" : ""} ${tubeUp ? "has-tube" : ""} ${covered && v.deck?.song?.sing ? "is-sing" : ""}`} ref={root}>
      <div className="dj-sky" data-lit aria-hidden="true" />
      <div className="dj-beams" data-lit aria-hidden="true">
        {[0, 1, 2, 3, 4].map((k) => (
          <span key={k} style={{ ["--k" as string]: k }} />
        ))}
      </div>
      <FloorGrid />

      <header className="dj-head">
        <Wordmark />
        <span className="dj-title">
          <Disc3 size={30} strokeWidth={2} />
          <span>{zh ? "打碟" : "DJ Booth"}</span>
          <small>{zh ? "DJ Booth" : "打碟"}</small>
        </span>
      </header>

      {/* (a rooms server a moment behind the site, mid-deploy, sends no deck yet) */}
      {v.deck && <UpNext v={v} clip={booth.clipOn} />}
      <JoinCard code={code} big={!seats.length && !tubeUp} />

      {/* the floor: the robots once they're dancing (a graphics chip that keeps up), the drawn one till then or instead */}
      {floor3d !== "on" && <Floor seats={dancers} flames={flames} host={room?.host} narrow={tubeUp} />}
      {floor3d !== "off" && (
        <Floor3D
          seats={dancers}
          flames={flames}
          host={room?.host}
          clock={clock}
          level={ENERGY[stage].density}
          singing={!!song && !v.deck?.paused}
          fires={fires}
          shown={floor3d === "on"}
          covered={covered}
          onReady={() => setFloor3d("on")}
          onFail={() => setFloor3d("off")}
        />
      )}
      {/* (all night, whole songs too: over the video when it's over the whole TV) */}
      {/* (the host can turn her off from their phone) */}
      {live && v.phase !== "end" && v.dancer !== false && <Coach clock={coachClock} mood={mood} look={look} outfit={outfit} roam={!tubeUp && seats.length > 0} light={light} over={covered} />}
      {live && v.deck && <TubePlayer v={v} zh={zh} nameOf={nameOf} now={now} speaker={speaker} barTime={barTime} done={(id) => g("songdone", { id })} nosong={(id) => g("nosong", { id })} tap={(on) => g("tap", { on })} stopped={booth.stopped} />}
      {/* a song file a phone sent, whole, in this page's own sound */}
      {live && v.deck && <PhoneSong v={v} crate={booth.crate} speaker={speaker} now={now} zh={zh} nameOf={nameOf} done={(id) => g("songdone", { id })} />}
      {!dancers.length && <p className="dj-empty">{zh ? "舞池空着，扫码上来" : "The floor's empty. Scan in."}</p>}
      {/* 弹幕 from the phones, across everything (the video too) */}
      <DanmuLayer v={v} zh={zh} />
      {/* 照片墙: the phones' photos, each big for a moment, then a little stack */}
      {live && <PhotoWall photos={wall.photos} nameOf={nameOf} covered={covered} zh={zh} />}
      {/* 唱歌模式: who sings, the cheers flying up; 唱完了 after */}
      {live && v.deck && <SingLayer v={v} zh={zh} nameOf={nameOf} />}
      {/* 点给谁: a dedicated song coming on, big over everything for a few seconds */}
      {live && v.deck && <GiftCard v={v} zh={zh} nameOf={nameOf} />}

      {banner && <DropBanner key={banner.n} phase={banner.phase} />}
      {say && !banner && (
        <div key={say.n} className="dj-drop is-say" role="status">
          <span className="dj-drop-name">{say.text}</span>
        </div>
      )}
      <PadChips chips={chips} />
      {v.deck && <Countdown v={v} />}
      {v.deck && <DropParty v={v} />}
      {live && v.deck && <SongSweep v={v} />}
      {live && v.deck && <HintLine v={v} />}

      <footer className="dj-foot">
        <div className="dj-heat">
          <span className="dj-heat-n tabular">
            <FlameIcon size={30} strokeWidth={2.4} />
            {v.phase === "end" ? tonight : heat}
          </span>
          {v.phase !== "end" && chills > 0 && (
            <span className="dj-heat-n is-cold tabular">
              <Snowflake size={26} strokeWidth={2.4} />
              {chills}
            </span>
          )}
          <span className="dj-heat-label">
            {v.phase === "end" ? (zh ? "今晚的 🔥" : "🔥 tonight") : zh ? "这一分钟" : "this minute"}
            {reads && <span className="dj-heat-read">{reads}</span>}
          </span>
          {fans.length > 0 && (
            <span className="dj-fans">
              {fans.map((f) => (
                <span key={f.seat!.id} className="dj-fan">
                  <SeatFace seat={f.seat!} size={30} />
                  <span className="tabular">{f.n}</span>
                </span>
              ))}
            </span>
          )}
        </div>
      </footer>

      <div className="dj-flash" data-lit aria-hidden="true" />
      <KeepAwake on={live && v.phase !== "end"} />

      {silent && live && v.phase !== "wait" && (
        <div className="dj-buffer" role="status">
          <Loader2 size={20} className="dj-spin" />
          {state === "buffering" ? (zh ? "缓冲中…" : "Buffering…") : zh ? "DJ 正在调音…" : "The DJ is warming up…"}
        </div>
      )}

      {v.phase === "end" && <EndCard v={v} />}

      <LocalPanel booth={booth} v={v} />
      {!live && (
        <StartCard
          status={booth.status}
          midSet={v.phase !== "wait" && v.phase !== "end"}
          onStart={() => {
            primeVoice();
            booth.start();
          }}
        />
      )}
      {/* the big screen's own 点歌 (the shared phone), and a phone held upright asked to turn sideways */}
      <SharedPhone v={v} />
      {live && booth.stopped && (
        <button type="button" className="dj-wake" onClick={() => booth.wake()}>
          <Play size={30} strokeWidth={2.6} />
          {zh ? "声音停了，点一下接着放" : "The sound stopped. Tap to carry on"}
        </button>
      )}
    </div>
  );
}

const DROP_LINES: Record<DjPhase, { zh: string; en: string }> = {
  wait: { zh: "", en: "" },
  warm: { zh: "先热热身", en: "Ease into it" },
  build: { zh: "往上走", en: "Here it comes" },
  peak: { zh: "全场跳起来", en: "Everybody up" },
  cool: { zh: "慢慢放下来", en: "Bring it home" },
  end: { zh: "", en: "" },
};

/** The name of the stretch the music has just reached, across the floor for a moment. */
function DropBanner({ phase }: { phase: DjPhase }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className={`dj-drop is-${phase}`} role="status">
      <span className="dj-drop-name">{phaseName(phase, zh)}</span>
      <span className="dj-drop-line">{zh ? DROP_LINES[phase].zh : DROP_LINES[phase].en}</span>
    </div>
  );
}

function JoinCard({ code, big }: { code: string; big: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const qr = useQr(joinLink(code), "#0e0c22");
  return (
    <div className={`dj-join ${big ? "is-big" : ""}`}>
      <span className="dj-join-qr">{qr && <span dangerouslySetInnerHTML={{ __html: qr }} />}</span>
      <span className="dj-join-text">
        <span className="dj-join-label">{big ? (zh ? "拿出手机，扫码进舞池" : "Scan to get on the floor") : zh ? "扫码加入" : "Scan to join"}</span>
        <span className="dj-join-code tabular">{code}</span>
      </span>
    </div>
  );
}

/**
 * The screen stays on while it's the speaker: a tablet or a TV that dims and goes to sleep stops the
 * music, and often reloads the page when it wakes (Steve on Nov 2: "Dj这个我经常闪退", on a TV or
 * tablet's own browser). Where the browser can't be asked to (an older tablet or TV), a tiny silent
 * video playing keeps it awake instead. An iPhone or iPad does both (Steve on Nov 21, an iPhone as the
 * speaker: "放了一首歌后自动退出了": its Safari can say yes to the ask and lock the screen anyway).
 */
function KeepAwake({ on }: { on: boolean }) {
  useWakeLock(on);
  const asks = typeof navigator !== "undefined" && "wakeLock" in navigator && !appleTouch();
  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = vid.current;
    if (!el || !on) return;
    void el.play().catch(() => {});
    return () => el.pause();
  }, [on]);
  if (asks) return null;
  return <video ref={vid} className="dj-awake" src="/media/awake.mp4" muted loop playsInline aria-hidden="true" />;
}

/** Before any sound: one tap turns this screen into the speaker. */
function StartCard({ status, midSet, onStart }: { status: string; midSet: boolean; onStart: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="dj-start">
      <div className="dj-start-card">
        <h1 className="dj-start-title">{zh ? "这台设备当音箱" : "This screen is the speaker"}</h1>
        <p className="dj-start-text">
          {zh
            ? "接上电视或音响，点下面的按钮开始放歌。手机都不出声，声音只从这里出来。放歌的时候别锁屏，也别关这个页面。"
            : "Hook it up to the TV or a sound system and press the button. The phones stay quiet: the music only comes out of here. Keep the screen on and this page open while it plays."}
        </p>
        {appleTouch() && (
          <p className="dj-start-text">
            {zh
              ? "iPhone、iPad：先到「设置 › 显示与亮度 › 自动锁定」选「永不」，不然屏幕一锁歌就停了。"
              : "On an iPhone or iPad, first set Settings › Display & Brightness › Auto-Lock to Never, or the music stops when the screen locks."}
          </p>
        )}
        <button type="button" className="tv-btn tv-btn-main dj-start-btn" onClick={onStart} disabled={status === "starting"}>
          {status === "starting" ? <Loader2 size={30} className="dj-spin" /> : <Play size={30} strokeWidth={2.6} />}
          {midSet ? (zh ? "接着放" : "Keep the music going") : zh ? "开始派对" : "Start the party"}
        </button>
        {status === "error" && <p className="dj-start-error">{zh ? "这个浏览器放不了，换 Safari 或 Chrome 试试。" : "This browser can't play it. Try Safari or Chrome."}</p>}
      </div>
    </div>
  );
}

/** The set is over: the night's recap (今晚回顾). */
function EndCard({ v }: { v: DjView }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="dj-end" role="status">
      <h2 className="dj-end-title">{phaseName("end", zh)}</h2>
      <span className="dj-end-kicker">{zh ? "今晚回顾" : "Tonight's recap"}</span>
      <RecapLines v={v} zh={zh} line="dj-end-line" note="dj-end-note" />
      <p className="dj-end-note">{zh ? "主人在手机上可以再来一场" : "The host can start another set from their phone"}</p>
    </div>
  );
}
