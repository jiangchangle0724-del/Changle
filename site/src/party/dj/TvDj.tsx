import { Loader2, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { lyriaUrl } from "../../online/config";
import { useRoom, useRoomEvent, useTicker } from "../../online/RoomContext";
import { playersOf } from "../../online/players";
import { BOIL } from "../../shared/dj/boil";
import { ENERGY } from "../../shared/dj/curve";
import { decodePiece, encodeGot } from "../../shared/dj/songwire";
import { SONG_SENT, type DjPhase } from "../../shared/dj/types";
import type { DjView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Wordmark } from "../../tv/parts";
import { Floor, useFloorLoop, type Flame } from "./Floor";
import { Floor3D } from "./Floor3D";
import { Countdown, DropParty, PadChips, SongSweep, usePadEvents } from "./deck/TvDeck";
import { LocalPanel } from "./local/LocalPanel";
import { FloorGrid, useHeardPhase } from "./parts";
import { SharedPhone } from "./SharedPhone";
import { useBooth } from "./useBooth";
import { lendSound } from "../../lib/audio/core";
import { takePrimed } from "../../lib/primeAudio";
import { primeVoice, useAnnounce, usePlanLine } from "./announce";
import { useWakeLock } from "../sensors";
import { Coach } from "./Coach";
import { lookOf, numberOf, outfitFor } from "./dancer/dances";
import { wearFor } from "./film/films";
import type { Act } from "./DancerFilm";
import { loadYt } from "./tube";
import { TubePlayer } from "./TubePlayer";
import { moodOf, slowSong } from "../../shared/dj/dance";
import { danceBpm } from "../../shared/dj/youtube";
import { songTempo, type Tempo } from "./tempo/song";
import { stepFor, useStep } from "./tempo/useStep";
import { DanmuLayer } from "./DanmuLayer";
import { GiftCard } from "./GiftCard";
import { SingLayer } from "./SingLayer";
import { PhotoWall, usePhotos } from "./PhotoWall";
import { PosterCard } from "./Poster";
import { useAlone } from "./alone";
import { useAutoNext } from "./autonext";
import { useFindVideo } from "./find";
import { useOut } from "./out";
import { PhoneSong } from "./PhoneSong";
import { PhoneVideo } from "./PhoneVideo";
import { SfxPlayer } from "./sfx/player";
import "../../styles/dj.css";
import "../../styles/dj-remote.css";
import "../../styles/dj-tv.css";
import "../../styles/dj-relay.css";
import { useDjNames } from "./names";
import { useTint } from "./tint";
import { OutScreen } from "./tv/OutScreen";
import { PlanCard } from "./tv/PlanCard";
import { RelayScene } from "./tv/Relay";
import { Ambient, FileScreen, headOf, IdleScene, Line, NowStrip, OverVideo, tintStyle } from "./tv/Stage";
import { TossLayer } from "./tv/Toss";
import { useMidnight } from "./midnight/clock";
import { MidnightChip, MidnightShow } from "./midnight/TvMidnight";
import { MIDNIGHT } from "../../shared/dj/midnight";
import { appleTouch } from "./device";
import { holdNewVersion } from "../../lib/freshness";

/**
 * 打碟 · DJ Booth on the big screen, which is also the speaker: the one device the music comes
 * out of. It opens straight into the party (Steve on Dec 25: "不需要这个页面，直接开始进行"), on a song of the
 * DJ's own choosing till someone asks for one; a browser that plays no sound before a tap asks for that one tap where the
 * video is. The stand-in DJ plays the night's phase between songs, the lights follow the kick, everyone at the table dances on the beat, a dancer on the left keeps the room
 * going, and every 🔥 shows whose it was. A song's video plays in the middle, the floor to its right
 * (Steve on Nov 14).
 */

/** How long after the page draws her a screen shows it, about (a TV's picture settings: 20 to 100). */
const SHOWN_MS = 50;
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
  const { onBytes, sendBytes } = useRoom();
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
        take(
          piece,
          (by, id, r, song) => g("song", { by, id, code: SONG_SENT.indexOf(r), ...(r === "there" && song ? { local: song } : {}) }),
          // (how much of it is here, so the phone sends no faster than this line takes it)
          (by, id, got) => void sendBytes(encodeGot({ by, id, got })),
        );
      }),
    [onBytes, sendBytes, take, takePhoto, g],
  );
  // the host's songs on this computer, by name, for the room (said again until it has them all)
  const crateN = useRef(v.crateN);
  crateN.current = v.crateN;
  const crateKey = booth.crate.map((s) => s.id).join(",");
  // (the files kept from before this page opened first: till they're back nobody's told there are none,
  // or the songs from them would leave the 歌单)
  const { restore, restored } = booth;
  useEffect(() => restore(code), [restore, code]);
  useEffect(() => {
    if (!restored) return;
    const list = booth.crate;
    // (none on this computer, the page opened again or the host cleared them: the room's names
    // for them go too, they couldn't be played, and the host's phone sees none)
    if (!list.length && crateN.current === 0) return;
    const send = () => g("crate", { songs: list.map((s) => [s.id, s.title, s.artist, Math.round(s.beat.bpm * 10) / 10, Math.round(s.seconds), s.by ?? "", s.video ? 1 : 0]) });
    send();
    const id = window.setInterval(() => {
      if (crateN.current !== list.length) send();
    }, 3000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crateKey, restored, g]);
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

  // the party's on as this page opens (Steve on Dec 25: "不需要这个页面，直接开始进行"; till then a page with the code and a
  // button came first), unless its music comes out of another screen or tab already: there, a button. Opened from the game's
  // card as the shared phone (Nov 11), the card's tap woke the sound; else the browser may want one here
  const alone = useAlone(code, v.other === true, booth.status === "on");
  const startBooth = useRef(booth.start);
  startBooth.current = booth.start;
  const startable = booth.status === "idle" && v.phase !== "end";
  useEffect(() => {
    const ctx = takePrimed();
    if (!ctx) return;
    if (v.other || !startable) return void ctx.close().catch(() => {});
    // (no voice primed here: it's no tap, and on an iPhone a voice stops the music: announce.ts)
    startBooth.current(ctx);
    // (once, on the page's first look)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!startable || alone !== "yes") return;
    // (a page the browser gets ready out of sight isn't the party's yet)
    const go = () => document.visibilityState === "visible" && startBooth.current();
    go();
    document.addEventListener("visibilitychange", go);
    return () => document.removeEventListener("visibilitychange", go);
  }, [startable, alone]);
  // (the night's first song is one of YouTube's: its player got ready meanwhile)
  useEffect(() => void loadYt().catch(() => {}), []);
  // the first tap here: the voice too, where that's safe (announce.ts)
  useEffect(() => {
    const voice = () => primeVoice();
    document.addEventListener("click", voice, { once: true });
    return () => document.removeEventListener("click", voice);
  }, []);
  // (an iPhone as the TV: the sounds the rest of the site makes stay out of the songs' way; the DJ's own is TubePlayer's to lend)
  useEffect(() => {
    lendSound(true);
    return () => lendSound(false);
  }, []);
  // its sound stopped (a phone's screen locked, a call, a song's video taking the sound): any tap on
  // the page wakes it, not only its button (the shared phone's 点歌 button, its sheet, the video's
  // corner). The tap only wakes the sound: a voice primed in it stopped an iPhone's again at once
  // (Steve on Nov 14: "点开始也没用")
  const [songOn, setSongOn] = useState(false);
  /** the video asks for this browser's tap itself */
  const [asks, setAsks] = useState(false);
  const stopped = booth.status === "on" && booth.stopped;
  const wakeSound = booth.wake;
  useEffect(() => {
    if (!stopped) return;
    const wake = () => wakeSound();
    const opts = { capture: true } as const;
    document.addEventListener("touchend", wake, opts);
    document.addEventListener("click", wake, opts);
    // (a TV's remote, its OK)
    document.addEventListener("keydown", wake, opts);
    return () => {
      document.removeEventListener("touchend", wake, opts);
      document.removeEventListener("click", wake, opts);
      document.removeEventListener("keydown", wake, opts);
    };
  }, [stopped, wakeSound]);
  // 歌单空了自动续歌 (Dec 2): this screen, playing the night's sound, picks the next song when the 歌单 runs out
  useAutoNext(v, g, booth.status === "on", zh);
  // 导入歌单 from another app (Dec 2): the song up next by name only: this screen finds its video
  useFindVideo(v, g, booth.status === "on");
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
  // the night's on and this page plays nothing (2026-12-23): it was opened again, or takes the place of a
  // TV that went. The room holds the music where it stopped, so nobody's song goes by unheard (said again
  // until the room has it; another screen that plays, it isn't taken), and plays on from there once this
  // page does: at once, since Dec 25; where it can't by itself (`alone`), the phones say to press 接着放.
  // (On 暂停 already when the page went: it stays so, unless a finger pressed 接着放 here: Dec 26)
  const midSet = v.phase !== "wait" && v.phase !== "end";
  const still = !!v.deck?.still;
  const asleep = midSet && !still && (booth.status === "idle" || booth.status === "error");
  const back = midSet && still && booth.status === "on";
  const pressed = useRef(false);
  useEffect(() => {
    if (!asleep && !back) return;
    const say = () => (back ? g("play", { press: pressed.current }) : g("still"));
    say();
    const id = window.setInterval(say, back ? 2000 : 4000);
    return () => window.clearInterval(id);
  }, [asleep, back, g]);
  // and when its music changes hands mid-set (Lyria took over, or the stand-in came back), said
  // again every few seconds until the room has it
  useEffect(() => {
    if (booth.status !== "on" || v.phase === "wait" || v.phase === "end" || want === v.source) return;
    g("src", { source: want });
    const id = window.setInterval(() => g("src", { source: want }), 3000);
    return () => window.clearInterval(id);
  }, [booth.status, want, v.phase, v.source, g]);
  // local runs: what the checks read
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
  const film = !!v.deck?.song?.video;
  // (禁词接歌, Dec 24: the stage is the two teams' while they sing, the song held behind it, the floor resting)
  const relay = booth.status === "on" && v.phase !== "end" ? (v.relay ?? null) : null;
  const covered = !relay && !!v.full && ((!!v.deck?.song?.yt && !v.deck.song.out) || film);
  const yt = song?.yt ?? null;
  const [tempo, setTempo] = useState<({ yt: string } & Partial<Tempo>) | null>(null);
  useEffect(() => {
    if (!yt) return;
    let gone = false;
    void songTempo(yt).then((t) => {
      if (!gone) setTempo({ yt, ...t });
    });
    return () => {
      gone = true;
    };
  }, [yt]);
  // (the next one's asked ahead: known when it begins, not some seconds into it)
  const nextYt = v.deck?.up?.yt ?? null;
  useEffect(() => {
    if (!nextYt) return;
    void songTempo(nextYt);
    void stepFor(nextYt);
  }, [nextYt]);
  // (a song file a phone sent: its own beat, heard when it came, from its first beat)
  const file = song?.local ? booth.crate.find((c) => c.id === song.local) : undefined;
  const known = file ? file.beat.bpm : tempo && tempo.yt === yt ? (tempo.bpm ?? null) : null;
  const nearly = !file && tempo?.yt === yt && !!tempo?.near;
  // (Dec 31: and where its beats fall, once somebody has tapped along with it on a phone: 教她踩拍子)
  const began = useRef<{ id: string; at: number } | null>(null);
  const { step, beat: songAt } = useStep(song ? { id: song.id, yt, at: song.at, bpm: known, near: nearly, first: file ? Math.round(file.beat.first * 1000) : null } : null, { began, now, g });
  const own = step?.bpm ?? known;
  const ownLook = !file && song && tempo?.yt === yt ? tempo?.look : undefined;
  const beat: SongBeat | null = !song ? null : { off: step?.first ?? (file ? Math.round(file.beat.first * 1000) : 0), bpm: danceBpm(own ?? v.deck?.grid?.bpm ?? 120), slow: ownLook ? ownLook === "sweet" : slowSong(own) };
  // (the night over: they take their bow to a beat of their own)
  const over = useRef(false);
  over.current = v.phase === "end";
  const songBeat = useRef<{ bpm: number; own: number } | null>(null);
  songBeat.current = song && beat ? { bpm: beat.bpm, own: own ?? beat.bpm } : null;
  const clock = useMemo(
    () => ({
      beat: () => {
        if (over.current) return performance.now() / 640;
        if (held.current) return NaN;
        const sb = songBeat.current;
        if (sb) return songAt(sb.bpm, sb.own);
        return speaker && speaker.stats().state === "playing" ? dj.beat() : NaN;
      },
      energy: () => {
        if (held.current || over.current) return 0;
        const sb = songBeat.current;
        // (a song's own sound isn't heard here: a kick on each of its beats, for the lights)
        if (sb) {
          const b = songAt(sb.bpm, sb.own);
          return b >= 0 ? 0.5 + 0.4 * Math.pow(1 - (b - Math.floor(b)), 4) : 0;
        }
        return speaker?.energy() ?? 0;
      },
    }),
    [speaker, dj, songAt],
  );
  // the lights and the dancers follow the music the speakers are playing, which reaches a new
  // stretch of the night on the phrase after the host's tap
  const heard = useHeardPhase(dj, booth.status === "on");
  // (under a whole song the DJ's at rest, where it stood: the room's own stretch then)
  const stage: DjPhase = v.phase === "end" || v.phase === "wait" || song ? v.phase : (heard ?? v.phase);
  // her look, and the lights while a song plays whole (Steve on Nov 18: "不同的曲风设计不同的衣服，不同的舞蹈，
  // 包括背景的灯光"): by the song's own tempo; the DJ's by the night's stretch (dancer/dances.ts)
  const mood = moodOf(v.phase, beat?.slow);
  // (Dec 24: the DJ warming up, no song on: the gown and its dances, what a room sees first of her)
  const look = ownLook ?? lookOf(song ? own : null, !song && mood === "warm" ? "cool" : mood);
  // (her outfit: one of the look's, the same one for the same song; Steve on Nov 21: "不同的歌曲搭配不同的衣服和舞蹈")
  // (and another one each time somebody at the table asks her to change, Jan 1)
  const worn = import.meta.env.DEV ? (window as unknown as { __djWear?: string }).__djWear : undefined;
  const outfit = worn ?? wearFor(look, song?.id ?? null, v.wear ?? 0);
  const drawn = outfitFor(look, song?.id ?? null);
  // (and which of her dances it starts with)
  const danceFirst = song ? numberOf(song.id) >>> 8 : 0;
  // (a whole song: how much they give it follows the song, not the DJ's stretch of the night)
  const slowNow = !!song && look === "sweet";
  const levelNow = song ? (look === "club" ? 0.85 : look === "party" ? 0.6 : 0.4) : ENERGY[stage].density;
  // the dancer dances on the same clock, at the speaker's tempo; a song's, while one plays, as it is (Dec 31: the floor's is
  // folded into 70 to 140, and at half of a 149 her dances for fast songs went at half their speed)
  // (Dec 31: and drawn a little ahead of it: a TV shows a picture some fifty milliseconds after the page has made it, and the beat comes from people's ears)
  const bpmNow = useRef(125);
  bpmNow.current = songBeat.current?.own ?? v.deck?.grid?.bpm ?? 125;
  const coachClock = useMemo(
    () => ({
      ...clock,
      beat: () => {
        const sb = songBeat.current;
        return sb && !held.current && !over.current ? songAt(sb.own, sb.own) + SHOWN_MS / (60_000 / sb.own) : clock.beat();
      },
      bpm: () => bpmNow.current,
    }),
    [clock, songAt],
  );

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
  const live = booth.status === "on";
  // (while it's the speaker, playing: no reloading for a new version of the site; lib/freshness.ts)
  useEffect(() => {
    holdNewVersion(live);
    return () => holdNewVersion(false);
  }, [live]);
  // (a sound this browser hasn't let begin says nothing about the DJ: the page asks for a tap)
  const silent = live && (v.phase === "wait" || (state !== "playing" && booth.ran)) && v.phase !== "end";
  // a song from YouTube up next or playing: its video in the middle, the floor to its right
  const tubeUp = live && !!(v.deck?.song?.yt || v.deck?.up?.yt);
  // the night just opened, the DJ's first song a moment away: not the DJ's own music for those two seconds
  const [opening, setOpening] = useState(true);
  const first = live && v.autoNext !== false && !v.deck?.heard.length;
  useEffect(() => {
    if (!first) return;
    const t = window.setTimeout(() => setOpening(false), 6000);
    return () => window.clearTimeout(t);
  }, [first]);
  // (真歌时间: TubePlayer tells the speaker when to give way to a whole song from YouTube, on its
  // drop's bar as this speaker plays it, and when to come back)
  const barTime = useMemo(
    () => (bar: number) => {
      const f = dj.beatFrame(bar * 4);
      return f === null || !speaker ? null : speaker.timeOfFrame(f);
    },
    [dj, speaker],
  );
  // 报幕: who the song coming in is from, as its switch starts (said out loud; TitleCard shows it)
  // (and what the DJ has to say about a list someone had it pick; PlanCard shows that)
  const line = usePlanLine(v, speaker, zh, live && v.voice !== false, now);
  const [talking, setTalking] = useState(false);
  useAnnounce(v, speaker, nameOf, zh, live && v.voice !== false, line, now, setTalking);

  // the room in the song's colours, from its picture (tint.ts)
  // (a rooms server a moment behind the site, mid-deploy, sends no deck yet)
  const head = v.deck ? headOf(v, zh) : null;
  const tint = useTint(live && v.phase !== "end" ? head?.yt : null);
  // 全场沸腾: everyone on the floor jumps, the lights run wild for a few seconds
  const [boiling, setBoiling] = useState(false);
  const boilTimer = useRef(0);
  const onBoil = () => {
    setBoiling(true);
    const t = performance.now();
    for (const s of seats) fires.current.set(s.id, t + Math.random() * 300);
    window.clearTimeout(boilTimer.current);
    boilTimer.current = window.setTimeout(() => setBoiling(false), BOIL.showMs);
  };
  useEffect(() => () => window.clearTimeout(boilTimer.current), []);
  // 走出来 (Jan 1, Steve: "感觉人物像是能走出屏幕撩你的感觉"): she walks up to the glass once a song by herself, and when a phone calls her; the video gives
  // way to her meanwhile (YouTube's player is never covered), what's under it waits
  const [upClose, setUpClose] = useState(false);
  // (and whether she can at all on this screen: the phones offer it only then. Said again with each song: a screen that isn't the speaker yet isn't listened to)
  const [walks, setWalks] = useState<boolean | null>(null);
  const beating = !!v.deck?.grid;
  useEffect(() => {
    if (walks !== null && v.walks !== undefined && v.walks !== walks && v.phase !== "wait" && v.phase !== "end") g("walks", { can: walks });
  }, [walks, v.walks, v.phase, song?.id, beating, g]);
  const calls = useRef(0);
  useRoomEvent((e) => {
    if (e.k === "fx" && e.fx === "closer") calls.current++;
  });
  // 跨年 and 春节 (Dec 21): the last ten seconds and midnight over the stage; the room told, with a song
  // for the night in case nobody put one forward and nothing's on the 歌单
  const near = useMidnight(v.first?.on === false || v.phase === "end", v.first?.off);
  const counting = !!near && near.left <= MIDNIGHT.countS && near.left > 0;
  const midnight = () => {
    const on = near?.on;
    if (!on) return;
    void import("../../data/djSongs").then(({ DJ_SONGS }) => {
      const fit = DJ_SONGS.filter((s) => s[3].split(" ").includes(on.kind));
      const one = fit[Math.floor(Math.random() * fit.length)];
      g("newyear", { key: on.key, ...(one ? { yt: [one[0], one[1], one[2]] } : {}) });
    });
  };
  // (the DJ's own music down under the count, and its first moments of the year)
  const hush = !!near && near.left <= MIDNIGHT.countS && near.left > -3;
  useEffect(() => {
    if (!hush) return;
    speaker?.duck(true);
    return () => speaker?.duck(false);
  }, [hush, speaker]);
  // everyone on the floor jumps on each second of it
  useEffect(() => {
    if (!counting) return;
    const t = performance.now();
    for (const s of seats) fires.current.set(s.id, t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counting, near?.left]);
  useFloorLoop(root, clock, levelNow, fires, slowNow, boiling);
  // (a song whose file isn't on this computer after all: the next one comes on)
  const lost = live && booth.restored && v.deck?.song?.local && !booth.crate.some((c) => c.id === v.deck!.song!.local) ? v.deck.song.id : null;
  useEffect(() => {
    if (lost) g("songdone", { id: lost });
  }, [lost, g]);
  // a song YouTube only plays itself: a tap here opens it there
  const out = useOut(v, live && !relay, (id) => g("songdone", { id }));
  // a song on, or coming on: the screen's scene; none, the record's
  const fileOn = !!(v.deck?.song?.local || (v.deck?.up?.local && !v.deck.song));
  const scene = relay ? "relay" : live && v.phase !== "end" && (tubeUp || fileOn) ? "song" : "idle";
  // (before it starts the words beside the record take that room: a hat stood over 「自动锁定」, Dec 25)
  const roomy = scene === "idle" && v.phase !== "end" && live;
  const tools = useTools();
  // (a video whose own sound this browser wouldn't play: PhoneVideo.tsx)
  const [mutedFilm, setMutedFilm] = useState<string | null>(null);
  const says = chips.map((c) => ({ id: c.id, pid: c.pid, text: c.what, kind: c.kind, icon: c.icon }));
  // (not over a video that fills the TV, nor while somebody sings, the teams play, or the year is counted down)
  const room_ = scene === "song" && !covered && !out && !counting && !asks && !song?.sing;
  const actNow = useRef<Act>({ may: false, calls: 0, song: null, left: null });
  actNow.current = { may: room_ && !!song && !v.deck?.paused, calls: calls.current, song: song?.id ?? null, left: song?.len ? song.len - (now() - song.at) / 1000 : null };
  const [act] = useState(() => () => ({ ...actNow.current, calls: calls.current }));

  // (not while a song is heard: this page's own sound is quiet under it anyway; nor while one is on its way or its video
  // asks for the tap itself, a page nobody has touched yet: one thing to press at a time)
  const silenced = live && v.phase !== "end" && booth.stopped && !songOn && !asks && (booth.ran || (!tubeUp && !(first && opening)));

  return (
    <div
      className={`dj-stage tvx is-${stage} is-scene-${scene} ${silenced || (asks && live) ? "is-asking" : ""} ${song ? `look-${look}` : ""} ${live ? "is-live" : ""} ${light ? "is-light" : ""} ${tubeUp ? "has-tube" : ""} ${tint ? "is-tinted" : ""} ${boiling ? "is-boil" : ""} ${tools ? "is-tools" : ""} ${covered ? "is-covered" : ""} ${covered && v.deck?.song?.sing ? "is-sing" : ""} ${upClose ? "is-near" : ""}`}
      style={tintStyle(tint)}
      ref={root}
    >
      <div className="dj-sky" data-lit aria-hidden="true" />
      {scene === "song" && <Ambient yt={head?.yt ?? null} />}
      <div className="dj-beams" data-lit aria-hidden="true">
        {[0, 1, 2, 3, 4].map((k) => (
          <span key={k} style={{ ["--k" as string]: k }} />
        ))}
      </div>
      <FloorGrid />

      <header className="dj-head">
        <Wordmark />
      </header>

      {v.phase !== "end" && scene === "idle" && (
        <IdleScene
          v={v}
          code={code}
          zh={zh}
          players={dancers.length}
          nameOf={nameOf}
          start={live || (booth.status !== "error" && (alone === "yes" || alone === null)) ? null : { status: booth.status, midSet: v.phase !== "wait", there: v.other ? "screen" : alone === "tab" ? "tab" : null, go: () => { pressed.current = true; booth.start(); } }}
        />
      )}
      {/* (its record over YouTube's player getting the next one ready, unless that wants a tap) */}
      {relay && <RelayScene r={relay} zh={zh} nameOf={nameOf} speaker={speaker} sfx={sfx} voice={v.voice !== false} />}
      {scene === "song" && !film && (v.deck?.song?.local ? !v.deck.tap : fileOn && !tubeUp) && <FileScreen v={v} zh={zh} />}
      {scene === "song" && out && <OutScreen v={v} out={out} zh={zh} tap={() => g("tap", { on: false })} />}
      {v.deck && scene === "song" && <Line v={v} code={code} zh={zh} nameOf={nameOf} />}
      {v.deck && scene === "song" && <NowStrip v={v} zh={zh} nameOf={nameOf} />}

      {/* the floor: everyone at the table along the front of the stage, in 3D (a graphics chip that keeps up), drawn till then or instead */}
      {floor3d !== "on" && <Floor seats={dancers} flames={flames} says={says} host={room?.host} roomy={roomy} />}
      {floor3d !== "off" && (
        <Floor3D
          seats={dancers}
          flames={flames}
          says={says}
          host={room?.host}
          clock={clock}
          level={levelNow}
          slow={slowNow}
          boiling={boiling}
          roomy={roomy}
          tint={tint}
          fires={fires}
          shown={floor3d === "on"}
          covered={covered || !!relay}
          onReady={() => setFloor3d("on")}
          onFail={() => setFloor3d("off")}
        />
      )}
      {/* (all night, whole songs too: over the video when it's over the whole TV; the host can turn her off from their phone) */}
      {live && v.phase !== "end" && v.dancer !== false && <Coach clock={coachClock} mood={mood} look={look} outfit={outfit} drawn={drawn} first={danceFirst} light={light} over={covered} act={act} onNear={setUpClose} onWalks={setWalks} />}
      {live && v.deck && (
        <TubePlayer
          v={v}
          zh={zh}
          now={now}
          speaker={speaker}
          barTime={barTime}
          done={(id) => g("songdone", { id })}
          nosong={(id, there) => g("nosong", { id, ...(there ? { out: true } : {}) })}
          tap={(on) => g("tap", { on })}
          len={(id, s) => g("len", { id, s })}
          place={(id, at, was) => g("place", { id, at, was })}
          hand={(on) => g(on ? "play" : "pause")}
          sounds={setSongOn}
          asks={setAsks}
          quiet={first && opening}
          stopped={booth.stopped}
          low={counting || talking}
          gone={!!out?.gone}
          began={began}
        />
      )}
      {/* a song file a phone sent, whole, in this page's own sound */}
      {live && v.deck && <PhoneSong v={v} crate={booth.crate} speaker={speaker} now={now} muted={mutedFilm} low={counting || talking} done={(id) => g("songdone", { id })} len={(id, s) => g("len", { id, s })} />}
      {/* a video a phone sent, with its picture */}
      {live && v.deck && <PhoneVideo v={v} crate={booth.crate} speaker={speaker} now={now} muted={mutedFilm} onMute={setMutedFilm} low={counting || talking} done={(id) => g("songdone", { id })} len={(id, s) => g("len", { id, s })} />}
      {live && v.deck && v.phase !== "end" && covered && <OverVideo v={v} code={code} zh={zh} nameOf={nameOf} />}
      {/* (YouTube's page has the mouse all over the screen: at its top edge this page has it, for the buttons up there) */}
      {covered && <div className="tvx-reach" aria-hidden="true" />}
      {/* 甩表情 and 全场沸腾 (Dec 21) */}
      {v.phase !== "end" && <TossLayer v={v} zh={zh} nameOf={nameOf} fires={fires} light={light} covered={covered} onBoil={onBoil} />}
      {/* 弹幕 from the phones, across everything (the video too) */}
      <DanmuLayer v={v} zh={zh} />
      {/* 照片墙: the phones' photos, each big for a moment, then a little stack */}
      {live && v.phase !== "end" && <PhotoWall photos={wall.photos} nameOf={nameOf} covered={covered} zh={zh} />}
      {/* 唱歌模式: who sings, the cheers flying up; 唱完了 after */}
      {live && v.deck && <SingLayer v={v} zh={zh} nameOf={nameOf} />}
      {/* DJ 配歌: a list for tonight, its records dealt out for a few seconds */}
      {live && v.deck && v.phase !== "end" && !counting && <PlanCard v={v} zh={zh} nameOf={nameOf} />}
      {/* 点给谁: a dedicated song coming on, big over everything for a few seconds */}
      {live && v.deck && <GiftCard v={v} zh={zh} nameOf={nameOf} />}

      {near && <MidnightChip near={near} v={v} zh={zh} />}
      {near && <MidnightShow near={near} v={v} zh={zh} light={light} speaker={live ? speaker : null} sfx={sfx} boil={onBoil} tell={midnight} />}

      {covered && <PadChips chips={chips} />}
      {v.deck && <Countdown v={v} />}
      {v.deck && <DropParty v={v} />}
      {live && v.deck && <SongSweep v={v} />}

      <div className="dj-flash" data-lit aria-hidden="true" />
      <KeepAwake on={live && v.phase !== "end"} />

      {silent && live && v.phase !== "wait" && (
        <div className="dj-buffer" role="status">
          <Loader2 size={20} className="dj-spin" />
          {state === "buffering" ? (zh ? "缓冲中…" : "Buffering…") : zh ? "DJ 正在调音…" : "The DJ is warming up…"}
        </div>
      )}

      {/* 今晚回顾海报 (Dec 2): the night as a poster, the wall's photos on it */}
      {v.phase === "end" && <PosterCard v={v} photos={wall.photos} />}

      <LocalPanel booth={booth} v={v} />
      {/* the big screen's own 点歌 (the shared phone), and a phone held upright asked to turn sideways */}
      <SharedPhone v={v} shown={tools} />
      {silenced && (
        <button
          type="button"
          className="dj-wake"
          onClick={() => {
            booth.wake();
            // (the video stopped with the sound, and the room with it)
            if (v.deck?.paused) g("play");
          }}
        >
          <Play size={30} strokeWidth={2.6} />
          {booth.ran ? (zh ? "声音停了，点一下接着放" : "The sound stopped. Tap to carry on") : zh ? "点一下屏幕，打开声音" : "Tap the screen for sound"}
        </button>
      )}
    </div>
  );
}

/** how long this screen's own buttons stay after the mouse last moved */
const TOOLS_MS = 5000;

/**
 * Whether this screen's own buttons show (Dec 21: a TV nobody touches keeps them out of the picture):
 * always on a touch screen (the shared phone), elsewhere for a moment after the mouse moves.
 */
function useTools(): boolean {
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (touch) return;
    let t = 0;
    const move = () => {
      setOn(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setOn(false), TOOLS_MS);
    };
    window.addEventListener("mousemove", move);
    return () => {
      window.removeEventListener("mousemove", move);
      window.clearTimeout(t);
    };
  }, [touch]);
  return touch || on;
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
