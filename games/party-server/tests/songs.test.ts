// The songs: a song as a show (its teaching, the video's intro, the count-in, the dance on its
// beats), every one's beat measured in its video and its dance over before the video is, the
// fifteen with their own dance laid along their parts, a room playing one (straight from a phone's
// pick, on its measured beat; the speaker moving the beat to where the video really is), and the
// coach's look for each. Run: npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LEAD_IN_MS, SONG_SYNC_MS, Session, type From } from "../src/server/session";
import { anchorsOf, beatAt, buildShow, danceStart, msAt, phraseStart, planRun } from "../src/shared/show";
import { moveAnim } from "../src/client/coach/moves";
import { BASE, exaggerate, over } from "../src/client/coach/pose";
import { PLAIN, faceMoves, faceOf, songOfMove, styleOf } from "../src/client/coach/style";
import { inLibrary, moveById } from "../src/shared/catalog";
import { SONGS, festiveSeason, songBeat, songById, songDrift, songMoves, songTimes } from "../src/shared/songs";
import { STEPS } from "../src/shared/steps";

const SPEAKER: From = { role: "speaker", playerId: null };
const ANN: From = { role: "player", playerId: "ann-000001" };
/** any song will do: a party anthem */
const SONG = songById("song-dynamite")!;
const GANGNAM = songById("song-gangnam-style")!;
/**
 * the videos' lengths (ms), as their players gave them (2026-11-11 and 12): each dance is over before
 * its video (江南Style's: where its song ends in the video, 218.6 s; the video goes on to 252 s off the beat)
 */
const VIDEO_MS: Record<string, number> = {
  "song-gangnam-style": 218_700,
  "song-apt": 173_401,
  "song-ai-ni": 220_081,
  "song-zui-xuan-min-zu-feng": 284_001,
  "song-yi-xiao-jiang-hu": 230_861,
  "song-macarena": 222_101,
  // (2026-11-12)
  "song-cupid-shuffle": 232_000,
  "song-cha-cha-slide": 253_981,
  "song-ymca": 241_200,
  "song-watch-me": 202_400,
  "song-ketchup": 210_900,
  "song-gee": 240_100,
  "song-hai-cao-wu": 300_200,
  "song-gokuraku-jodo": 216_000,
  // (the six party anthems, 2026-11-12)
  "song-dynamite": 223_381,
  "song-gentleman": 233_081,
  "song-levitating": 230_121,
  "song-waka-waka": 210_701,
  "song-uptown-funk": 270_421,
  "song-cant-stop-the-feeling": 285_861,
  // (the New Year songs, 2026-12-12)
  "song-gong-xi-fa-cai": 202_621,
  "song-hao-yun-lai": 212_581,
  "song-bai-xin-nian": 218_861,
  "song-huan-le-zhong-guo-nian": 259_621,
  "song-celebration": 257_401,
  // (the school exercises, 2026-12-30 and 31)
  "song-qi-cai-yang-guang": 278_781,
  "song-wu-dong-qing-chun": 278_741,
  "song-fang-fei-li-xiang": 282_261,
};

/** A room with its speaker and Ann (the host) in. */
function ready() {
  let now = 1_000_000;
  const s = new Session(Session.create("ABCD", now, 5_000), () => now);
  s.connect(SPEAKER);
  s.handle(SPEAKER, { t: "clock", offsetMs: -995_000, rttMs: 20 });
  s.connect(ANN, "Ann");
  s.flush();
  return { s, advance: (ms: number) => (now += ms) };
}

describe("a song as a show", () => {
  it("every song is in order: its moves are known and the coach dances them, its dance whole 8-counts and halves (a caller's as long as its calls)", () => {
    for (const song of SONGS) {
      const show = buildShow(song.id, "dance")!;
      assert.equal(show.kind, "song", song.id);
      if (!song.calls) assert.equal(song.beats % 4, 0, song.id);
      assert.equal(show.dance.length, song.beats);
      assert.ok(show.dance.every((b) => b.move !== null && b.score && b.count >= 1 && b.count <= 8), song.id);
      assert.ok(show.dance.every((b) => moveAnim(b.move!.id) !== null), `${song.id}: every move animated`);
      assert.ok(song.bpm >= 60 && song.bpm <= 200);
      assert.equal(songById(song.id), song);
    }
  });

  it("every song's beat is measured in its video: its dance over before the video is, a count-in's room before it", () => {
    assert.deepEqual(SONGS.map((s) => s.id).sort(), Object.keys(VIDEO_MS).sort());
    for (const song of SONGS) {
      const beatMs = 60000 / song.bpm;
      // (a song that drifts ends that much later)
      assert.ok(song.firstBeatMs + songTimes(song)[song.beats]! + songDrift(song, song.beats) < VIDEO_MS[song.id]!, `${song.id} ends in time`);
      // (the count-in plays over the video's intro: it starts once the video has)
      assert.ok(song.firstBeatMs >= 4 * beatMs, `${song.id}: a count-in before its first beat`);
    }
  });

  it("a song whose parts go at speeds of their own: every beat where its part puts it, from the first to the last, and back again", () => {
    const drills = ["song-qi-cai-yang-guang", "song-wu-dong-qing-chun", "song-fang-fei-li-xiang"].map((id) => songById(id)!);
    for (const song of drills) {
      const at = songTimes(song);
      assert.equal(at.length, song.beats + 1);
      assert.equal(at[0], 0);
      // (the films are cut short where the jumps end, and one in the middle of a section)
      for (let b = 0; b < song.beats; b++) assert.ok(at[b + 1]! - at[b]! > 300 && at[b + 1]! - at[b]! < 550, `${song.id} beat ${b}: ${Math.round(at[b + 1]! - at[b]!)} ms`);
      for (const [b, bpm, ms] of song.tempos!) {
        assert.ok(Math.abs(at[b]! + song.firstBeatMs - ms) < 1e-6, `${song.id}: the part at ${b} starts where it does in the video`);
        assert.ok(Math.abs(at[b + 9]! - at[b + 8]! - 60000 / bpm) < 1e-6, `${song.id} at ${bpm}`);
      }
    }
    const song = drills[0]!, at = songTimes(song);
    // a steady song's are all alike
    const steady = songTimes(SONG);
    for (const b of [0, 1, 100, SONG.beats]) assert.ok(Math.abs(steady[b]! - (b * 60000) / SONG.bpm) < 1e-6);
    // the show, the room and the pages go by the same times: a beat to its time and back
    const show = buildShow(song.id, "dance")!;
    assert.ok(Math.abs(show.danceMs - at[song.beats]!) < 1e-6);
    for (const b of [-3, 0, 0.5, 63.25, 160, 415.5, 480, 543.9, 546]) assert.ok(Math.abs(beatAt(show, b >= 0 && b < song.beats ? msAt(show, Math.floor(b)) + (b % 1) * show.dance[Math.floor(b)]!.ms : b < 0 ? b * show.beatMs : show.danceMs + (b - song.beats) * show.beatMs) - b) < 1e-6, `beat ${b}`);
    // from an eight in the middle: that beat is where the room put it, the last one as far on as in the film
    const run = planRun(show, { leadStartAt: null, danceStartAt: 50_000, fromBeat: 416 }).filter((x) => x.stage === "dance");
    assert.deepEqual([run[0]!.t, run[0]!.danceBeat], [50_000, 416]);
    assert.ok(Math.abs(run.at(-1)!.t + run.at(-1)!.ms - (50_000 + at[544]! - at[416]!)) < 1e-6);
    // 这一段再来, heard in the jumps: their eight, by the jumps' own tempo
    const a = { leadStartAt: null, danceStartAt: 50_000, fromBeat: 0 };
    assert.equal(phraseStart(show, a, 50_000 + at[437]! + 3), 432);
    assert.equal(phraseStart(show, a, 50_000 + at[440]!), 440);
  });

  it("every song's dance is laid along the song: its parts add up to it, whole 8-counts of moves there are", () => {
    assert.equal(SONGS.length, 28);
    for (const song of SONGS) {
      const steps = song.dance;
      assert.equal(steps.reduce((n, [, k]) => n + k, 0), song.beats, song.id);
      for (const [move, n, from = 1] of steps) {
        assert.ok(moveById(move), `${song.id}: ${move}`);
        // whole 8-counts, or half of one counted 5 to 8; a caller's song (or one with 12-beat lines) as long as each part needs
        if (song.calls) assert.ok(n >= 1 && (from === 1 || (n === 4 && from === 5)), `${song.id}: ${move} ${n} from ${from}`);
        else assert.ok((n % 8 === 0 && from === 1) || (n === 4 && from === 5), `${song.id}: ${move} ${n} from ${from}`);
      }
      for (const id of song.teach ?? []) assert.ok(songMoves(song).includes(id), `${song.id} teaches ${id}`);
    }
  });

  it("each of a song's own moves is taught step by step: how to stand, counts 1 to 8 each once, in both languages", () => {
    for (const song of SONGS) {
      for (const id of songMoves(song)) {
        const st = STEPS[id];
        assert.ok(st, `${song.id}: ${id} has its steps`);
        assert.ok(st.ready[0] && st.ready[1], `${id}: how to stand`);
        // (a move only ever danced as a half phrase, 5 to 8, starts at 5)
        const halves = song.dance.filter(([m]) => m === id);
        let next = halves.every(([, n, from]) => n === 4 && from === 5) ? 5 : 1;
        for (const [from, to, zh, en] of st.counts) {
          assert.equal(from, next, `${id}: count ${next} next`);
          assert.ok(to >= from && zh.length > 0 && en.length > 0, `${id}: ${from}-${to}`);
          next = to + 1;
        }
        assert.equal(next, 9, `${id}: up to 8`);
        if (st.tip) assert.ok(st.tip[0] && st.tip[1]);
      }
    }
  });

  it("the new songs' parts start where their songs do (in each video's beats, from the timed lyrics)", () => {
    /** the move and count on a beat of the video's grid */
    const onVideo = (id: string, videoBeat: number, firstVideoBeat: number) => songBeat(songById(id)!, videoBeat - firstVideoBeat);
    // Cupid Shuffle: "to the right…" on a round's first count
    for (const b of [128, 224, 256, 384, 416]) assert.deepEqual(onVideo("song-cupid-shuffle", b, 32), { move: "cupid-right", count: 1 });
    assert.deepEqual(onVideo("song-cupid-shuffle", 152, 32), { move: "cupid-walk", count: 1 });
    // the Cha-Cha Slide: its calls, each counted from its own first beat
    assert.deepEqual(onVideo("song-cha-cha-slide", 114, 64), { move: "cha-left", count: 1 });
    assert.deepEqual(onVideo("song-cha-cha-slide", 117, 64), { move: "cha-back", count: 2 });
    assert.deepEqual(onVideo("song-cha-cha-slide", 326, 64), { move: "cha-freeze", count: 3 });
    assert.deepEqual(onVideo("song-cha-cha-slide", 346, 64), { move: "cha-low", count: 1 });
    // Y.M.C.A.: the letters on an 8-count's first four beats
    for (const b of [96, 104, 128, 232, 400, 464]) assert.deepEqual(onVideo("song-ymca", b, 8), { move: "ymca-letters", count: 1 });
    // Watch Me: "now watch me whip" on 64, 224, 384; the stanky leg on 128
    for (const b of [64, 224, 384]) assert.deepEqual(onVideo("song-watch-me", b, 32), { move: "wm-whip", count: 1 });
    assert.deepEqual(onVideo("song-watch-me", 128, 32), { move: "wm-stanky", count: 1 });
    // the Ketchup Song: each 12-beat line, the hands 1-8, the forehead 5-8
    for (const b of [54, 66, 78, 145, 157, 169, 215, 299]) assert.deepEqual(onVideo("song-ketchup", b, 14), { move: "ketchup-hands", count: 1 });
    assert.deepEqual(onVideo("song-ketchup", 62, 14), { move: "ketchup-head", count: 5 });
    // Gee: the crab on "Gee gee gee", the chorus' sparkle; the second half half a phrase on
    // (the second time they do it with their hands over their mouths, then with a hand behind the head)
    for (const b of [72, 172]) assert.deepEqual(onVideo("song-gee", b, 40), { move: "gee-crab", count: 1 });
    assert.deepEqual([88, 188].map((b) => onVideo("song-gee", b, 40)), [{ move: "gee-shy", count: 1 }, { move: "gee-tick", count: 1 }]);
    for (const b of [128, 228, 292, 324]) assert.deepEqual(onVideo("song-gee", b, 40), { move: "gee-sparkle", count: 1 });
    // 極楽浄土: "歌えや歌え" on 136, 264, 396 (its subtitles)
    for (const b of [136, 264, 396]) assert.deepEqual(onVideo("song-gokuraku-jodo", b, 40), { move: "gj-sing", count: 1 });
    // Dynamite's first chorus and the two after it (the song starts on the video's beat 45); Uptown Funk's horns
    for (const b of [125, 221, 349]) assert.deepEqual(onVideo("song-dynamite", b, 45), { move: "dyn-stars", count: 1 });
    for (const b of [128, 272, 400]) assert.deepEqual(onVideo("song-uptown-funk", b, 16), { move: "uf-walk", count: 1 });
    // 海草舞: "人海啊 茫茫啊" on 48, 240, 464
    // (海草舞's video: its first line on 36, each chorus where its subtitles have it; the rap, and the four beats held)
    for (const b of [36, 328]) assert.deepEqual(onVideo("song-hai-cao-wu", b, 20), { move: "hc-seaweed", count: 1 });
    for (const b of [68, 264, 492]) assert.deepEqual(onVideo("song-hai-cao-wu", b, 20), { move: "hc-crowd", count: 1 });
    for (const b of [132, 360]) assert.deepEqual(onVideo("song-hai-cao-wu", b, 20), { move: "hc-elbow", count: 1 });
  });

  it("the New Year songs' parts start where their lines do (in each video's beats)", () => {
    const onVideo = (id: string, videoBeat: number, firstVideoBeat: number) => songBeat(songById(id)!, videoBeat - firstVideoBeat);
    // 恭喜发财: "我恭喜你发财" on 56, 196, 352, 388; the half phrase after a chorus counted 5 to 8; "再来" shouted on 384
    for (const b of [56, 196, 352, 388]) assert.deepEqual(onVideo("song-gong-xi-fa-cai", b, 8), { move: "ny-gongxi", count: 1 });
    for (const b of [72, 212, 368, 404]) assert.deepEqual(onVideo("song-gong-xi-fa-cai", b, 8), { move: "ny-come-go", count: 1 });
    for (const b of [88, 228]) assert.deepEqual(onVideo("song-gong-xi-fa-cai", b, 8), { move: "ny-gongxi", count: 5 });
    assert.deepEqual(onVideo("song-gong-xi-fa-cai", 384, 8), { move: "ny-shout", count: 5 });
    assert.deepEqual(onVideo("song-gong-xi-fa-cai", 124, 8), { move: "ny-mahjong", count: 1 });
    // 好运来: "好运来 祝你好运来" on 13, 121, 241, 333; 千纸鹤 on 53, 173; each verse's two-beat bar inside a 10-beat line
    for (const b of [13, 121, 241, 273, 333]) assert.deepEqual(onVideo("song-hao-yun-lai", b, 13), { move: "hy-fling", count: 1 });
    // Can't Stop the Feeling: a chorus's first line on 112, 256 and (half a phrase after the eights before it) 356 of its video's beats
    for (const [b, move] of [[112, "cs-donut"], [256, "cs-roll"], [356, "cs-everybody"]] as const) assert.deepEqual(onVideo("song-cant-stop-the-feeling", b, 16), { move, count: 1 });
    assert.deepEqual(onVideo("song-cant-stop-the-feeling", 352, 16), { move: "cs-tube", count: 5 });
    // 最炫民族风: the chorus four times over (the last two after the slow bridge and after the rap), and the stop after the first
    for (const b of [104, 296, 404, 504]) assert.deepEqual(onVideo("song-zui-xuan-min-zu-feng", b, 0), { move: "zx-reach", count: 1 });
    for (const [b, move] of [[32, "zx-run"], [168, "zx-shake"], [360, "zx-cloud"], [472, "zx-heel"], [568, "zx-finish"]] as const) assert.deepEqual(onVideo("song-zui-xuan-min-zu-feng", b, 0), { move, count: 1 });
    for (const b of [53, 173]) assert.deepEqual(onVideo("song-hao-yun-lai", b, 13), { move: "hy-cross", count: 1 });
    for (const b of [87, 207]) assert.deepEqual(onVideo("song-hao-yun-lai", b, 13), { move: "hy-cross-l", count: 1 });
    // 拜新年: "拜新年呀" on 114, 226, 290, 322; 敲敲门 on 58, 举起杯 on 170
    for (const b of [114, 226, 290, 322]) assert.deepEqual(onVideo("song-bai-xin-nian", b, 10), { move: "bx-greet", count: 1 });
    assert.deepEqual(onVideo("song-bai-xin-nian", 58, 10), { move: "ny-knock", count: 1 });
    assert.deepEqual(onVideo("song-bai-xin-nian", 170, 10), { move: "ny-toast", count: 1 });
    // 欢乐中国年: the chorus after the stops on 84 and 276, and on 341 and 437
    for (const b of [85, 277, 341, 437]) assert.deepEqual(onVideo("song-huan-le-zhong-guo-nian", b, 13), { move: "hn-salute", count: 1 });
    // Celebration: its choruses on 136 and 376, the cheer before them on 48 and 200
    for (const b of [136, 376]) assert.deepEqual(onVideo("song-celebration", b, 32), { move: "ny-firework", count: 1 });
    for (const b of [48, 200]) assert.deepEqual(onVideo("song-celebration", b, 32), { move: "cb-yahoo", count: 1 });
  });

  it("a song played by hand drifts from its grid: straight lines between its points, level beyond, none for a steady song", () => {
    const celebration = songById("song-celebration")!;
    assert.equal(songDrift(celebration, -10), 0);
    assert.equal(songDrift(celebration, 0), 0);
    assert.equal(songDrift(celebration, 18), 5);
    assert.equal(songDrift(celebration, 300), 150);
    assert.equal(songDrift(celebration, 472), 492);
    assert.equal(songDrift(celebration, 1000), 492);
    assert.equal(songDrift(GANGNAM, 200), 0);
    // (its points in order, inside its dance)
    const d = celebration.drift!;
    assert.ok(d.every(([b], i) => b >= 0 && b <= celebration.beats && (i === 0 || b > d[i - 1]![0])));
  });

  it("the New Year songs come first from December to February", () => {
    assert.deepEqual([0, 1, 2, 3, 10, 11].map(festiveSeason), [true, true, false, false, false, true]);
    assert.deepEqual(SONGS.filter((s) => s.festive).map((s) => s.id), ["song-gong-xi-fa-cai", "song-hao-yun-lai", "song-bai-xin-nian", "song-huan-le-zhong-guo-nian", "song-celebration"]);
  });

  it("the Cha-Cha Slide teaches its basic steps (the song calls the rest as it goes)", () => {
    const song = songById("song-cha-cha-slide")!;
    const show = buildShow(song.id, "learn")!;
    assert.deepEqual([...new Set(show.lead.map((b) => b.move!.id))], song.teach);
    // (nothing apart: most are over in a count or two, watched once and then danced)
    assert.ok(show.lead.every((b) => b.part !== "feet" && b.part !== "hands"));
  });

  it("江南Style: \"Oppan\" is half a phrase counted 5 to 8, then the chorus from 1 on the song's beat 156", () => {
    assert.deepEqual(songBeat(GANGNAM, 143), { move: "gs-boom", count: 8 });
    assert.deepEqual(songBeat(GANGNAM, 144), { move: "gs-ready", count: 5 });
    assert.deepEqual(songBeat(GANGNAM, 147), { move: "gs-ready", count: 8 });
    assert.deepEqual(songBeat(GANGNAM, 148), { move: "horse-lasso", count: 1 });
    assert.deepEqual(songBeat(GANGNAM, 156), { move: "horse-ride", count: 1 });
    // the dance starts on the video's beat 8 (its grid: beat 0 at 373 ms, 132 BPM)
    assert.ok(Math.abs(GANGNAM.firstBeatMs + 148 * (60000 / 132) - (373 + 156 * (60000 / 132))) < 1);
    // the choruses as the video dances them: the horse and the rope, "Eh~ Sexy Lady" the hips, the line after it the bus
    for (const at of [180, 360]) assert.deepEqual([0, 8, 16, 24].map((b) => songBeat(GANGNAM, at + b).move), ["sexy-lady", "disco-point", "sexy-lady", "gs-low"]);
    const show = buildShow(GANGNAM.id, "dance")!;
    assert.equal(show.dance[148]!.move!.id, "horse-lasso");
    assert.equal(show.dance[148]!.count, 1);
  });

  it("the songs danced as their videos dance them: move after move, not a few round and round, at the song's own speed", () => {
    for (const [id, most, bpm] of [["song-gangnam-style", 25, 132], ["song-apt", 25, 149], ["song-gee", 20, 100], ["song-ai-ni", 25, 100], ["song-uptown-funk", 17, 115], ["song-dynamite", 23, 114], ["song-gokuraku-jodo", 17, 131], ["song-gentleman", 15, 126], ["song-waka-waka", 14, 127], ["song-levitating", 23, 103], ["song-ymca", 11, 127], ["song-hai-cao-wu", 23, 128], ["song-zui-xuan-min-zu-feng", 18, 127], ["song-ketchup", 8, 93], ["song-cant-stop-the-feeling", 26, 113], ["song-celebration", 15, 121], ["song-huan-le-zhong-guo-nian", 15, 129], ["song-watch-me", 14, 140], ["song-hao-yun-lai", 17, 112], ["song-bai-xin-nian", 17, 106], ["song-gong-xi-fa-cai", 15, 132]] as const) {
      const song = SONGS.find((s) => s.id === id)!;
      assert.ok(songMoves(song).length >= most, `${id}: ${songMoves(song).length} moves`);
      assert.equal(Math.round(song.bpm), bpm, `${id}: every beat of it`);
      // (nothing more than two eights running; the man in the lift may)
      for (const [i, [m]] of song.dance.entries()) assert.ok(!(song.dance[i + 1]?.[0] === m && song.dance[i + 2]?.[0] === m), `${id}: ${m} three times over`);
    }
  });

  it("just dance: no teaching; the video's intro, a count-in on its last 4 beats, the dance on its beats", () => {
    const show = buildShow(SONG.id, "dance")!;
    assert.equal(show.lead.length, 0);
    assert.equal(show.introMs, SONG.firstBeatMs);
    assert.equal(show.tail.length, 0);
    // its dance, part by part, each counted from 1
    show.dance.forEach((b, i) => assert.equal(b.move!.id, songBeat(SONG, i).move));
    assert.ok(show.dance.every((b, i) => b.count === (i % 8) + 1));
    const lead = 10_000;
    const a = anchorsOf("learning", null, { routineId: SONG.id, bpm: SONG.bpm, beatsPerBar: 4, totalBeats: SONG.beats, mode: "dance", leadStartAt: lead, fromBeat: 0, introMs: SONG.firstBeatMs })!;
    const start = danceStart(show, a)!;
    assert.equal(start, lead + SONG.firstBeatMs, "the first beat: the intro after the video starts");
    const run = planRun(show, a);
    const intro = run.filter((b) => b.stage === "intro");
    const count = run.filter((b) => b.stage === "countdown");
    assert.ok(intro.length > 0 && intro.every((b) => b.t >= lead - 0.5 && !b.score));
    assert.deepEqual(count.map((b) => b.count), [4, 3, 2, 1]);
    assert.ok(Math.abs(count[3]!.t + show.beatMs - start) < 1e-6);
    // the intro's counts lead into the dance's 1 (…, 3, 4 before the count-in's 4, 3, 2, 1)
    assert.equal(intro.at(-1)!.count, 4);
    assert.equal(run.find((b) => b.stage === "dance")!.t, start);
  });

  it("learn first: the moves danced most, a part at a time, in the order they come; watching unscored", () => {
    for (const song of SONGS) {
      const show = buildShow(song.id, "learn")!;
      const taught = [...new Set(show.lead.map((b) => b.move!.id))];
      const order = song.teach ?? songMoves(song);
      assert.deepEqual(taught, order.filter((id) => taught.includes(id)), song.id);
      assert.ok(show.lead.every((b) => b.danceBeat === null && b.stage === (b.part === "look" ? "watch" : "follow") && b.score === (!b.ready && ["slow", "full", "link"].includes(b.part!))), song.id);
    }
  });

  it("a room's own intro moves the dance", () => {
    const show = buildShow(SONG.id, "dance")!;
    const a = { leadStartAt: 10_000, danceStartAt: null, fromBeat: 0, introMs: SONG.firstBeatMs + 120 };
    assert.equal(danceStart(show, a), 10_000 + SONG.firstBeatMs + 120);
  });
});

describe("a room playing a song", () => {
  it("waits for the speaker to have the video ready, then starts it after the lead-in; the dance by itself after the intro", () => {
    const { s, advance } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: SONG.id, mode: "dance" } });
    assert.equal(s.d.routine!.introMs, SONG.firstBeatMs);
    assert.equal(s.d.routine!.leadStartAt, null, "waiting for the video");
    assert.equal(s.d.state.phase, "learning");
    s.handle(ANN, { t: "songReady" });
    assert.equal(s.d.routine!.leadStartAt, null, "only the speaker says so");
    advance(2_000);
    s.flush();
    s.handle(SPEAKER, { t: "songReady" });
    assert.equal(s.d.routine!.leadStartAt, 7_000 + LEAD_IN_MS);
    assert.ok(s.flush().out.some((o) => "msg" in o && o.msg.t === "state"), "every page hears of it");
    advance(LEAD_IN_MS);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    assert.equal(s.d.state.routineStartAt, 7_000 + LEAD_IN_MS + SONG.firstBeatMs);
  });

  it("every song starts straight from the host's pick, on the beat measured in its video: nobody taps along first", () => {
    for (const song of SONGS) {
      const { s, advance } = ready();
      s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: song.id, mode: "dance" } });
      assert.equal(s.d.state.phase, "learning", song.id);
      assert.deepEqual(Object.keys(s.d.routine!).sort(), ["beatsPerBar", "bpm", "fromBeat", "introMs", "leadStartAt", "mode", "routineId", "totalBeats"], `${song.id}: nothing to find first`);
      assert.equal(s.d.routine!.introMs, song.firstBeatMs);
      s.flush();
      // (a phone's taps go nowhere: there's no beat to find)
      s.handle(ANN, { t: "tap", at: 9_000 });
      assert.ok(!s.flush().out.some((o) => "msg" in o && o.msg.t === "tap"), song.id);
      s.handle(SPEAKER, { t: "songReady" });
      advance(LEAD_IN_MS);
      s.tick();
      assert.equal(s.d.state.phase, "dancing", song.id);
      assert.equal(s.d.state.routineStartAt, s.d.routine!.leadStartAt! + song.firstBeatMs, song.id);
    }
  });

  it("the host can start the dance at once, without waiting for the teaching", () => {
    const { s } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: GANGNAM.id, mode: "learn" } });
    s.handle(SPEAKER, { t: "songReady" });
    s.flush();
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    assert.equal(s.d.state.phase, "dancing");
  });

  it("YouTube won't play it here: back to the lobby, and everyone is told", () => {
    const { s } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: SONG.id, mode: "learn" } });
    s.flush();
    s.handle(SPEAKER, { t: "songFailed", why: "bad" });
    assert.equal(s.d.state.phase, "lobby");
    const err = s.flush().out.find((o) => "msg" in o && o.msg.t === "error");
    assert.ok(err && "msg" in err && err.msg.t === "error" && err.msg.code === "song_blocked");
  });

  it("the speaker moves the beat to where the video really is: off by more than a little, from the speaker only", () => {
    const { s, advance } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: SONG.id, mode: "dance" } });
    s.handle(SPEAKER, { t: "songReady" });
    advance(LEAD_IN_MS);
    s.tick();
    s.flush();
    const was = s.d.state.routineStartAt!;
    s.handle(SPEAKER, { t: "songAt", startAt: was + SONG_SYNC_MS - 5 });
    assert.equal(s.d.state.routineStartAt, was, "close enough");
    s.handle(ANN, { t: "songAt", startAt: was + 300 });
    assert.equal(s.d.state.routineStartAt, was, "not from a phone");
    s.handle(SPEAKER, { t: "songAt", startAt: was + 180.4 });
    assert.equal(s.d.state.routineStartAt, was + 180);
    const st = s.flush().out.find((o) => "msg" in o && o.msg.t === "state");
    assert.ok(st, "every page hears of it");
    // (a video a minute and more late, an ad or stopped till someone tapped it: the dance follows it)
    s.handle(SPEAKER, { t: "songAt", startAt: was + 90_000 });
    assert.equal(s.d.state.routineStartAt, was + 90_000, "however late");
  });

  it("the video stops: the dance waits for it (the coach and the phones too), then picks up where the video is", () => {
    const { s, advance } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: GANGNAM.id, mode: "dance" } });
    s.handle(SPEAKER, { t: "songReady" });
    advance(LEAD_IN_MS);
    s.tick();
    s.flush();
    const was = s.d.state.routineStartAt!;
    const r = s.d.routine!;
    assert.ok(anchorsOf(s.d.state.phase, was, r), "playing");
    // only the speaker says the video stopped
    s.handle(ANN, { t: "songStall" });
    assert.equal(s.d.routine!.heldAt, undefined);
    advance(20_000);
    s.handle(SPEAKER, { t: "songStall" });
    const heldAt = s.d.routine!.heldAt!;
    assert.ok(heldAt > 0);
    assert.ok(s.flush().out.some((o) => "msg" in o && o.msg.t === "state" && o.msg.routine?.heldAt === heldAt), "every page hears of it");
    assert.equal(anchorsOf(s.d.state.phase, s.d.state.routineStartAt, s.d.routine), null, "nothing plays while held");
    s.handle(SPEAKER, { t: "songStall" });
    assert.equal(s.d.routine!.heldAt, heldAt, "held once");
    // the dance's end waits: long past where it would have been over, it isn't
    advance(GANGNAM.beats * (60000 / GANGNAM.bpm) + 60_000);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    // the video plays again, a long way behind: the dance picks up from where the video is
    const late = s.d.state.routineStartAt! + 70_000;
    s.handle(SPEAKER, { t: "songAt", startAt: late });
    assert.equal(s.d.routine!.heldAt, undefined);
    assert.equal(s.d.state.routineStartAt, late);
    assert.ok(anchorsOf(s.d.state.phase, s.d.state.routineStartAt, s.d.routine), "playing again");
    assert.ok(s.flush().out.some((o) => "msg" in o && o.msg.t === "state" && o.msg.routine?.heldAt === undefined));
    // and it ends with the song
    advance(late - was + GANGNAM.beats * (60000 / GANGNAM.bpm) + 5_000);
    s.tick();
    assert.equal(s.d.state.phase, "results");
  });

  it("the school exercises, whose sections each have a tempo: the room knows which beat it's on, takes the beats it has heard, and ends when they end", () => {
    const song = songById("song-qi-cai-yang-guang")!;
    const at = songTimes(song);
    const { s, advance } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: song.id, mode: "dance" } });
    s.handle(SPEAKER, { t: "songReady" });
    advance(LEAD_IN_MS);
    s.tick();
    const start = s.d.state.routineStartAt!;
    // speaker time is the room's clock less 995 s; to 10 ms after the last section's first beat (by the first section's tempo the room would think it six beats back)
    let now = 5_000 + LEAD_IN_MS;
    const to = (t: number) => (advance(t - now), (now = t));
    to(start + at[480]! + s.d.state.audioOffsetMs + 10);
    s.handle(ANN, { t: "beats", from: 476, offs: [0, 10, 20, 30] });
    s.handle(ANN, { t: "beats", from: 484, offs: [0, 0, 0, 0] });
    assert.equal(s.scores.offs[ANN.playerId!]![479], 30, "danced");
    assert.equal(s.scores.offs[ANN.playerId!]![484], 9999, "not heard yet");
    to(start + at[544]! - 500);
    s.tick();
    assert.equal(s.d.state.phase, "dancing", "to the last beat");
    to(start + at[544]! + 5_000);
    s.tick();
    assert.equal(s.d.state.phase, "results");
  });

  it("paused while the video was stuck: 继续 tells the video to play again (and a phone can't hold a dance)", () => {
    const { s, advance } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: GANGNAM.id, mode: "dance" } });
    s.handle(SPEAKER, { t: "songReady" });
    advance(LEAD_IN_MS);
    s.tick();
    advance(10_000);
    s.handle(SPEAKER, { t: "songStall" });
    s.handle(ANN, { t: "act", action: { type: "PAUSE" } });
    assert.ok(s.d.routine!.pausedAt !== undefined && s.d.routine!.heldAt !== undefined);
    // (paused: what the video says waits for 继续)
    s.handle(SPEAKER, { t: "songAt", startAt: s.d.state.routineStartAt! + 5_000 });
    assert.ok(s.d.routine!.heldAt !== undefined);
    advance(3_000);
    s.handle(ANN, { t: "act", action: { type: "RESUME" } });
    assert.equal(s.d.routine!.pausedAt, undefined);
    assert.equal(s.d.routine!.heldAt, undefined);
  });

  it("no going back a phrase in a song; the library's dances ignore the speaker's song clock", () => {
    const { s, advance } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: SONG.id, mode: "dance" } });
    s.handle(SPEAKER, { t: "songReady" });
    advance(LEAD_IN_MS);
    s.tick();
    s.flush();
    s.handle(ANN, { t: "act", action: { type: "RESTART_SECTION" } });
    const err = s.flush().out.find((o) => "msg" in o && o.msg.t === "error");
    assert.ok(err && "msg" in err && err.msg.t === "error" && err.msg.code === "not_for_songs");
    s.handle(ANN, { t: "act", action: { type: "BACK_TO_LOBBY" } });
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy", mode: "dance" } });
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    const at = s.d.state.routineStartAt;
    s.handle(SPEAKER, { t: "songAt", startAt: at! + 500 });
    assert.equal(s.d.state.routineStartAt, at);
  });
});

describe("the coach's look", () => {
  it("each song dresses the coach its own way, and its moves' faces are its own", () => {
    for (const song of SONGS) {
      const style = styleOf(song.id);
      assert.notEqual(style, PLAIN, `${song.id} has an outfit`);
      assert.ok(style.big >= 1 && style.big <= 1.5, `${song.id}: big ${style.big}`);
      // (a move two songs share, like the New Year songs' salute, looks like the first song that dances it)
      const at = SONGS.indexOf(song);
      // (a real step is nobody's own: it looks like whichever song it's danced in)
      for (const id of songMoves(song)) if (!inLibrary(id)) assert.ok(SONGS.findIndex((s) => s.id === songOfMove(id)) <= at, `${id} belongs to ${song.id} or a song before it`);
    }
    assert.equal(styleOf(null), PLAIN);
    for (const id of faceMoves()) {
      assert.ok(moveById(id), `${id}'s face: a move there is`);
      for (let p = 0; p < 8; p++) assert.ok(faceOf(id, p), `${id} at ${p}`);
    }
  });

  it("dancing bigger keeps the pose a pose: the rest stays put, a clap still meets, an arm reaches no further than straight", () => {
    const rest = exaggerate(BASE, 1.4);
    assert.deepEqual(rest.hR, BASE.hR);
    assert.deepEqual(rest.fL, BASE.fL);
    assert.equal(rest.py, 0);
    const clap = exaggerate(over(BASE, { hR: [0.03, -0.05, 0.3], hL: [-0.03, -0.05, 0.3] }), 1.4);
    assert.ok(clap.hR[0] >= 0 && clap.hL[0] <= 0, `hands met at ${clap.hR[0]}, ${clap.hL[0]}`);
    const up = exaggerate(over(BASE, { hR: [0.4, 0.5, 0.1] }), 1.4);
    assert.ok(Math.hypot(up.hR[0] - 0.19, up.hR[1], up.hR[2]) <= 0.5501);
    const bounce = exaggerate(over(BASE, { py: -0.1, roll: 0.1 }), 1.4);
    assert.ok(Math.abs(bounce.py + 0.14) < 1e-9 && Math.abs(bounce.roll - 0.14) < 1e-9);
  });
});
