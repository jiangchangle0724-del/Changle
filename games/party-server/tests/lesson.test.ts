// The lesson (src/shared/lesson.ts): a move a part at a time, how long it all takes, the host's 再来一遍
// and 会了，下一个; the words called on the counts against what the coach's feet do on them; and what the
// teacher says out loud, never one line over another (src/client/speech.ts). Run: npm test
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";
import { feetOf, moveAnim, poseOf, sheetOf } from "../src/client/coach/moves";
import { exaggerate } from "../src/client/coach/pose";
import { styleOf } from "../src/client/coach/style";
import { manTeaches, sayLate, sayOn, callsOf, type Said, type Times } from "../src/client/speech";
import { OUTFITS } from "../src/client/stage/outfits";
import { VOICE_TIMES } from "../src/client/voice-times";
import { ROUTINES } from "../src/shared/catalog";
import { HALVES } from "../src/shared/halves";
import { READY_BEATS, againAt, onAt, partStart, partsRound, quick, twoHalves } from "../src/shared/lesson";
import { CUES } from "../src/shared/realsteps";
import { buildShow, planRun, type RunBeat, type Show } from "../src/shared/show";
import { SONGS, songById } from "../src/shared/songs";
import { STEPS } from "../src/shared/steps";

const DANCES = [...SONGS.map((s) => s.id), ...ROUTINES.map((r) => r.id)];
const lessonOf = (id: string) => buildShow(id, "learn")!.lead.filter((b) => b.part);

describe("a lesson", () => {
  it("every dance has one, one to four and a half minutes long, of two moves or more", () => {
    for (const id of DANCES) {
      const l = lessonOf(id);
      const ms = l.at(-1)!.at + l.at(-1)!.ms - l[0]!.at;
      assert.ok(ms > 55_000 && ms <= 275_000, `${id}: ${Math.round(ms / 1000)} s`);
      assert.ok(l.at(-1)!.of! >= 2, id);
    }
  });

  it("each part is counted in on 5, 6, 7, 8, then danced from 1; end to end", () => {
    for (const id of DANCES) {
      const l = lessonOf(id);
      l.forEach((b, i) => {
        const p = l[i - 1];
        if (p) assert.ok(Math.abs(p.at + p.ms - b.at) < 1e-6, `${id} beat ${i}`);
        if (partStart(l, i) !== i) return;
        const len = b.part === "link" ? 16 : 8;
        const part = l.slice(i, i + READY_BEATS + len);
        assert.deepEqual(part.map((x) => x.count), [5, 6, 7, 8, ...Array.from({ length: len }, (_, k) => (k % 8) + 1)], `${id} ${b.part}`);
        assert.deepEqual(part.map((x) => !!x.ready), part.map((_, k) => k < READY_BEATS));
      });
    }
  });

  it("a move with feet and hands is watched, then its feet, its hands, both slowly, then at the song's own speed", () => {
    const l = lessonOf("song-gangnam-style");
    const at = l.findIndex((b) => b.move!.id === "horse-ride" && b.part === "look");
    assert.deepEqual(partsRound(l, at), ["look", "feet", "hands", "slow", "full"]);
    // (the rope over the same horse: those feet are known; and after every second move the two of them run together)
    const rope = l.findIndex((b) => b.move!.id === "horse-lasso" && b.part === "look");
    assert.deepEqual(partsRound(l, rope), ["look", "hands", "slow", "full", "link"]);
    const show = buildShow("song-gangnam-style", "learn")!;
    const ms = (part: string) => l.find((b) => b.part === part)!.ms;
    assert.ok(Math.abs(ms("full") - show.beatMs) < 1e-6);
    assert.ok(ms("feet") > ms("slow") * 0.99 && ms("slow") > ms("full") * 1.2);
    // (a move over in a count or two: seen, then danced)
    assert.ok(quick("cha-left") && !quick("horse-ride"));
    const cha = lessonOf("song-cha-cha-slide");
    assert.deepEqual(partsRound(cha, cha.findIndex((b) => b.move!.id === "cha-left")).slice(0, 2), ["look", "full"]);
  });

  it("再来一遍: this part again, from its count-in; the full speed goes back to slowly; a move only just begun, to the one before", () => {
    const l = lessonOf("song-gangnam-style");
    const start = (n: number, part: string) => l.findIndex((b) => b.n === n && b.part === part);
    assert.equal(againAt(l, start(2, "hands") + 7), start(2, "hands"));
    assert.equal(againAt(l, start(2, "full") + 6), start(2, "slow"));
    assert.equal(againAt(l, start(2, "look") + 9), start(2, "look"));
    assert.equal(againAt(l, start(3, "look") + 1), start(2, "link"));
    assert.equal(againAt(l, 0), 0);
  });

  it("会了，下一个: the next move, or the two run together; after the last one, on with the dance", () => {
    const l = lessonOf("song-gangnam-style");
    const start = (n: number, part: string) => l.findIndex((b) => b.n === n && b.part === part);
    assert.equal(onAt(l, start(1, "look") + 3), start(2, "look"));
    assert.equal(onAt(l, start(2, "hands") + 3), start(2, "link"));
    assert.equal(onAt(l, start(2, "link") + 3), start(3, "look"));
    assert.equal(onAt(l, l.length - 1), null);
    // from a warm-up: to the lesson
    const lead = buildShow("square-easy", "learn")!.lead;
    assert.equal(onAt(lead, 2), lead.findIndex((b) => b.part));
  });
});

/** Every move of its own that a song has, and every step in the library, with its words. */
const MOVES = Object.keys(STEPS).filter((id) => STEPS[id]!.cue);
const falls = (id: string, k: number) => {
  const F = sheetOf(id)!;
  const q = k % F.len;
  return { F, q, now: F.list.filter((f) => f.at >= q - 0.01 && f.at < q + 0.7) };
};

describe("the words called on the counts", () => {
  it("every word is one the teachers know, as many as go evenly into the eight counts", () => {
    for (const id of MOVES)
      for (const cue of [STEPS[id]!.cue!, ...(HALVES[id] ? [HALVES[id]!.feet, HALVES[id]!.hands] : [])]) {
        assert.ok([1, 2, 4, 8].includes(cue.length), `${id}: ${cue.length}`);
        for (const c of cue) if (c) assert.ok(CUES[c], `${id}: ${c}`);
      }
  });
  it("a move taught in halves has words for each, and no other move does", () => {
    assert.deepEqual(Object.keys(HALVES).sort(), Object.keys(STEPS).filter(twoHalves).sort());
  });
  it("right is the right foot, left the left, a tap a tap, a kick a kick: what's called for the feet is what the coach does", () => {
    const wrong: string[] = [];
    for (const [id, h] of Object.entries(HALVES)) {
      if (!sheetOf(id)) continue;
      for (let k = 0; k < 8; k++) {
        const word = h.feet[k % h.feet.length];
        const { F, q, now } = falls(id, k);
        const any = (t: (f: (typeof now)[number]) => boolean) => now.some(t);
        // (or, in a gallop, it's the knee that comes up as the other foot lands)
        const lands = (foot: 1 | -1) => any((f) => f.foot === foot && ["step", "lean", "stomp", "touch"].includes(f.does)) || (any((f) => f.foot === foot && f.does === "knee") && any((f) => f.foot === -foot && f.does === "step"));
        const was = (foot: 1 | -1) => F.placeAt(foot, q - 0.2);
        const ok =
          // (a knee may be on its way up already for the next count's step)
          !word ? now.every((f) => f.does === "lean" || (f.does === "knee" && f.at >= q + 0.5))
          : word === "right" ? lands(1)
          : word === "left" ? lands(-1)
          : word === "tap" ? any((f) => f.does === "touch" || f.does === "toe")
          : word === "kick" || word === "heel" ? any((f) => f.does === word)
          : word === "knee" ? any((f) => f.does === "knee" || f.does === "touch")
          : word === "curl" ? any((f) => f.does === "flick")
          : word === "stamp" ? any((f) => f.does === "stomp")
          // (or the weight rocks back onto a foot that's there already)
          : word === "forward" ? any((f) => f.does === "lean" || f.z > was(f.foot).z + 0.05 || f.z > 0.1)
          : word === "back" ? any((f) => f.does === "lean" || f.z < was(f.foot).z - 0.05)
          : true;
        if (!ok) wrong.push(`${id} ${k + 1}: ${word ?? "-"} but ${now.map((f) => (f.foot > 0 ? "right " : "left ") + f.does).join(", ") || "nothing"}`);
      }
    }
    assert.deepEqual(wrong, []);
  });
  it("a standing foot stays where it stands (each song's moves danced as big as the song dances them)", () => {
    const slides: string[] = [];
    for (const song of SONGS) {
      const big = styleOf(song.id).big;
      for (const id of new Set(buildShow(song.id, "dance")!.dance.map((b) => b.move!.id))) {
        const F = moveAnim(id)?.feet;
        if (!F || feetOf({ kind: "move", id }) !== F) continue;
        for (const side of [1, -1] as const) {
          // (between two of its falls it carries weight: it's in one place all the while)
          const own = F.list.filter((f) => f.foot === side);
          for (const [i, f] of own.entries()) {
            const next = own[i + 1];
            if (!next || !["step", "stomp"].includes(f.does) || next.at - f.at < 1.4) continue;
            const spot = (q: number) => {
              const o = exaggerate(poseOf({ kind: "move", id }, q, 0), big);
              const g = side > 0 ? o.fR : o.fL;
              const c = Math.cos(o.turn), s = Math.sin(o.turn);
              return { x: o.rx + g.x * c + g.z * s, z: o.rz - g.x * s + g.z * c };
            };
            const a = spot(f.at + 0.1), b = spot(next.at - 0.95);
            const far = Math.hypot(a.x - b.x, a.z - b.z);
            if (far > 0.045) slides.push(`${song.id} ${id} ${side > 0 ? "right" : "left"} from ${f.at + 1}: ${(far * 100).toFixed(0)} cm`);
          }
        }
      }
    }
    assert.deepEqual(slides, []);
  });
});

describe("the teacher's voice", () => {
  const voices = { zh: { f: "zh-f", m: "zh-m" }, en: { f: "en-f", m: "en-m" } } as const;
  const timesFor = (lang: "zh" | "en", id: string): Times => VOICE_TIMES[voices[lang][manTeaches(id) ? "m" : "f"]]!;
  const plan = (id: string, mode: "learn" | "dance" = "learn"): { show: Show; run: RunBeat[] } => {
    const show = buildShow(id, mode)!;
    return { show, run: planRun(show, { leadStartAt: 10_000, danceStartAt: null, fromBeat: 0, ...(show.kind === "song" ? { introMs: show.introMs } : {}) }) };
  };
  const long = (s: Said, t: Times) => Math.min((s.move ? t.moves[s.move]![s.name ? 0 : 1]! : t.words[s.line!]![1]!) * 1000, s.most ?? Infinity);

  it("a man's voice for the dances a man teaches (whose clothes are a man's)", () => {
    for (const id of DANCES) assert.equal(manTeaches(id), OUTFITS[id]!.suit.endsWith("-b"), id);
  });

  it("every line there is has been recorded, in both languages: each move a lesson teaches, by whoever teaches it", () => {
    for (const lang of ["zh", "en"] as const)
      for (const id of DANCES) {
        const t = timesFor(lang, id);
        const file = `assets/voice/${voices[lang][manTeaches(id) ? "m" : "f"]}`;
        assert.ok(existsSync(`${file}.mp3`), file);
        for (const b of lessonOf(id)) {
          assert.ok(t.moves[b.move!.id], `${lang} ${id}: ${b.move!.id}`);
          for (const c of callsOf(b.move!.id, b.part)) if (c) assert.ok(t.words[c], `${lang}: ${c}`);
        }
        for (const m of Object.keys(t.moves)) assert.ok(existsSync(`${file}/${m}.mp3`), `${file}/${m}`);
      }
    // (and nothing recorded that nobody says any more, but for the old moves of APT., Gee, 爱你, Dynamite, 極楽浄土 and Gentleman: gone from the dances on
    // 2026-12-31, and of 好运来 the day after; the files to be deleted when Steve says so)
    const old = ["apt-climb", "apt-drum", "apt-headphones", "apt-rlr-clap", "gee-groove", "gee-shy", "aini-wings", "aini-skip-turn", "dyn-head", "gj-sway", "gj-step", "gm-snap", "hc-look", "hc-float", "hc-bounce", "hc-dream", "hc-where", "hc-hero", "zx-swing", "zx-travel-clap", "zx-flower", "zx-reach-pull", "ny-ribbon", "ny-crane", "gj-bloom"];
    for (const v of Object.keys(VOICE_TIMES)) for (const f of readdirSync(`assets/voice/${v}`)) assert.ok(VOICE_TIMES[v]!.moves[f.replace(".mp3", "")] || old.includes(f.replace(".mp3", "")), `${v}/${f}`);
  });

  it("never talks over itself, and a called word starts on its beat", () => {
    for (const lang of ["zh", "en"] as const)
      for (const id of DANCES) {
        const { show, run } = plan(id);
        const t = timesFor(lang, id);
        const own = show.kind === "routine";
        let end = -1, was = "";
        run.forEach((b, i) => {
          for (const s of sayOn(run, i, t, { own })) {
            const what = `${lang} ${id} beat ${i} (${b.part ?? b.stage} ${b.count}): ${s.line ?? s.move} at ${Math.round(s.t)}, after ${was} until ${Math.round(end)}`;
            // (a word may start while the last one dies away)
            assert.ok(s.t >= end - 90, what);
            assert.ok(s.t >= b.t - 60, what);
            end = s.t + long(s, t);
            was = s.line ?? s.move!;
          }
        });
      }
  });

  it("江南Style's second move, as it's taught", () => {
    const { run } = plan("song-gangnam-style");
    const t = timesFor("zh", "song-gangnam-style");
    const at = (part: string, count: number, ready = false, n = 2) => run.findIndex((b) => b.n === n && b.part === part && b.count === count && !!b.ready === ready);
    const said = (i: number, again = false) => sayOn(run, i, t, { again }).map((s) => s.line ?? `${s.move}${s.name ? " (name)" : ""}`);
    // (a word of praise for the last one, "the second" when there's time for it, the move and how it goes)
    const second = said(at("look", 5, true));
    assert.equal(second[0], "p2");
    assert.equal(second.at(-1), "horse-lasso");
    assert.deepEqual(said(at("look", 5, true), true), ["again", "horse-lasso"]);
    assert.deepEqual(said(at("look", 3)), []);
    // (its feet are the first one's, so they're only drilled there)
    assert.equal(at("feet", 5, true), -1);
    assert.deepEqual([5, 6, 7, 8].flatMap((c) => said(at("feet", c, true, 1))), ["feet", "c7", "c8"]);
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].flatMap((c) => said(at("feet", c, false, 1))), ["right", "left", "right", "right", "left", "right", "left", "left"]);
    assert.deepEqual([1, 2, 3, 4].flatMap((c) => said(at("hands", c))), ["turn", "turn", "turn", "turn"]);
    // (its feet known already: "now with the feet")
    assert.deepEqual(said(at("slow", 5, true)), ["with"]);
    assert.deepEqual(said(at("slow", 5, true), true), ["again"]);
    assert.deepEqual(said(at("full", 5, true)), ["full"]);
    // over the video only the count-in: five, six, seven, eight
    const count = run.findIndex((b) => b.stage === "countdown");
    assert.deepEqual([0, 1, 2, 3].flatMap((k) => said(count + k)), ["c5", "c6", "c7", "c8"]);
    assert.ok(run.every((b, i) => b.stage !== "dance" || !sayOn(run, i, t).length));
  });

  it("a recording that only comes while they watch: all of it if there's time, or the name, or nothing", () => {
    const { run } = plan("square-easy");
    const t = timesFor("zh", "square-easy");
    const first = run.findIndex((b) => b.n === 2 && b.part === "look");
    const looks = run.filter((b) => b.n === 2 && b.part === "look").length;
    const late = Array.from({ length: looks }, (_, k) => sayLate(run, first + k, t).map((s) => (s.name ? "name" : "all"))[0] ?? "nothing");
    assert.equal(late[0], "all");
    assert.equal(late.at(-1), "nothing");
    // (never back to more once there's less time)
    const order = ["all", "name", "nothing"];
    assert.deepEqual([...late].sort((a, b) => order.indexOf(a) - order.indexOf(b)), late);
    assert.deepEqual(sayLate(run, first + looks, t), [], "they're practising by then");
  });

  it("in a dance to our own tune, the next move is named just before it", () => {
    const { run } = plan("square-easy", "dance");
    const t = timesFor("zh", "square-easy");
    const named = run.flatMap((b, i) => sayOn(run, i, t, { own: true }).filter((s) => s.move).map((s) => ({ b, s, next: run.slice(i).find((x) => x.move?.id !== b.move?.id)! })));
    assert.ok(named.length >= 8);
    for (const { s, next } of named) {
      assert.equal(s.move, next.move!.id);
      assert.ok(s.name && next.t - s.t < 2500 && s.t + long(s, t) <= next.t, `${s.move}`);
    }
  });
});

it("a song's own words: the Cha-Cha Slide's steps come as they're called, no more", () => {
  assert.deepEqual([...new Set(lessonOf("song-cha-cha-slide").map((b) => b.move!.id))], songById("song-cha-cha-slide")!.teach);
});
