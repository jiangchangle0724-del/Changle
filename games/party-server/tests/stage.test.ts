// The TV's stage: the dancers' files open (the teachers' suits, the players' 团子), everything anybody
// wears is in them and has its colour, every song has its colours, its moves for the lobby and its
// cover, and everyone's place on the stage. Run: npm test
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";
import { Group } from "three";
import { moveAnim, poseOf } from "../src/client/coach/moves";
import { over } from "../src/client/coach/pose";
import { Bones } from "../src/client/stage/bones";
import { everyLook, playerDress } from "../src/client/stage/dress";
import { GRIPS } from "../src/client/stage/fingers";
import { HAND_SHAPES, gripsOf, handedMoves, handsOf } from "../src/client/stage/hands";
import { OUTFITS, TRACKSUIT, outfitOf, suits } from "../src/client/stage/outfits";
import { unpack } from "../src/client/stage/pack";
import { bow, rows, wings } from "../src/client/stage/places";
import { unpackSuit } from "../src/client/stage/suit";
import { LOBBY_BEAT_MS, demoAt, demoOrder } from "../src/client/tv/demo";
import { LOOKS } from "../src/shared/looks";
import { COVERED, signatureOf } from "../src/shared/signature";
import { ROUTINES } from "../src/shared/catalog";
import { HOT, SONGS, songMoves } from "../src/shared/songs";
import { HOUSE, themeOf, themed } from "../src/shared/themes";

const file = (p: string) => new URL(`../${p}`, import.meta.url);
const pack = unpack(new Uint8Array(readFileSync(file("assets/dancer/dancer.gz"))));

describe("the dancer's file", () => {
  it("opens: bones, colours, and every piece's points on real bones", () => {
    assert.ok(pack.bones.length >= 15 && pack.slots.length === 24);
    let points = 0;
    for (const [name, pieces] of pack.groups)
      for (const p of pieces) {
        const n = p.pos.length / 3;
        points += n;
        assert.equal(p.nrm.length, n * 3, name);
        assert.ok(p.bones.every((b) => b < pack.bones.length), `${name}: a bone that isn't there`);
        assert.ok(p.index.every((i) => i < n), `${name}: a corner that isn't there`);
        assert.ok(p.pos.every((x) => Math.abs(x) < 3), `${name}: a point far away`);
      }
    assert.ok(points > 20_000 && points < 60_000, `${points} points`);
  });

  it("holds everything the players wear", () => {
    const has = (piece: string) => pack.groups.has(piece.split("@")[0]!);
    for (const d of everyLook()) for (const w of d.wear) assert.ok(has(w), w);
    for (const h of HAND_SHAPES) assert.ok([...pack.groups.keys()].some((g) => g.includes(h)), `a ${h} hand`);
  });
});

describe("the teachers' suits", () => {
  const open = new Map(suits().map((n) => [n, unpackSuit(new Uint8Array(readFileSync(file(`assets/coach/${n}.gz`))))]));
  it("are all there, open, and none are left over", () => {
    assert.deepEqual(readdirSync(file("assets/coach")).sort(), ["head-boy", "head-girl", ...suits()].map((n) => `${n}.gz`).sort());
    for (const [n, s] of open) {
      const points = s.position.length / 3;
      assert.ok(points > 20_000 && points < 61_000, `${n}: ${points} points`);
      assert.ok(s.index.length % 3 === 0 && s.index.every((i) => i < points), `${n}: a corner that isn't there`);
      assert.ok(s.joints.length >= 50 && s.bones.every((b) => b < s.joints.length), `${n}: a bone that isn't there`);
    }
  });

  it("stand in their shoes the same way left and right", () => {
    // (the left foot stood 8 mm beside its shoe, and its sock came out of the side)
    for (const [n, s] of open) {
      const P = s.position, side: number[][] = [[], []];
      for (let i = 0; i < P.length / 3; i++) if (P[i * 3 + 1]! < 0.055 && ["skin", "sock"].includes(s.slots[s.tag[i * 4]!]!)) side[P[i * 3]! > 0 ? 0 : 1]!.push(Math.abs(P[i * 3]!));
      assert.ok(Math.abs(side[0]!.length - side[1]!.length) < 9, `${n}: ${side[0]!.length} points right, ${side[1]!.length} left`);
      if (side[0]!.length) for (const most of [Math.min, Math.max]) assert.ok(Math.abs(most(...side[0]!) - most(...side[1]!)) < 0.001, `${n}: one foot further out than the other`);
    }
  });
  it("and every song has a colour for each thing its suit is made of", () => {
    for (const [song, o] of [[null, TRACKSUIT], ...Object.entries(OUTFITS)] as const)
      for (const slot of open.get(o.suit)!.slots) assert.ok(o.dye[slot], `${song ?? "practice"} (${o.suit}): no colour for ${slot}`);
  });
});

describe("the dancer's bones", () => {
  /** How far each bone is from where it was, turned within its own body (radians). */
  const apart = (a: Bones, b: Bones) => Math.max(...a.list.filter((x) => x.name !== "root").map((x, i) => x.quaternion.angleTo(b.list.filter((y) => y.name !== "root")[i]!.quaternion)));
  const posed = (turn: number, stand = 0, id = "march-clap", p = 1.5) => {
    const bones = new Bones(pack);
    const mesh = new Group();
    mesh.add(bones.root);
    const pose = poseOf({ kind: "move", id }, p, 0);
    // (posed once as the turntable stood a moment ago, then as it stands now)
    mesh.rotation.y = stand / 2;
    bones.apply(over(pose, { turn }), 0);
    mesh.rotation.y = stand;
    bones.apply(over(pose, { turn }), 0);
    return bones;
  };
  it("turned round, sleeves and trouser legs turn with the body", () => {
    for (const id of ["march-clap", "side-wave", "horse-lasso"]) for (const turn of [0.7, Math.PI / 2, Math.PI, -2]) assert.ok(apart(posed(0, 0, id), posed(turn, 0, id)) < 0.01, `${id} turned ${turn.toFixed(1)}: ${apart(posed(0, 0, id), posed(turn, 0, id)).toFixed(2)}`);
  });
  it("and on a turning turntable too", () => {
    for (const stand of [0.6, 2, Math.PI]) assert.ok(apart(posed(0), posed(0, stand)) < 0.01, `the turntable at ${stand}: ${apart(posed(0), posed(0, stand)).toFixed(2)}`);
  });
});

describe("each dance's own look", () => {
  const DANCES = [...SONGS, ...ROUTINES].map((d) => d.id).sort();
  it("has a costume and colours", () => {
    assert.deepEqual(Object.keys(OUTFITS).sort(), DANCES);
    assert.equal(outfitOf(null), TRACKSUIT);
    assert.deepEqual([...themed()].sort(), DANCES);
    assert.equal(themeOf(null), HOUSE);
  });

  it("no two dances share all their colours", () => {
    assert.equal(new Set(DANCES.map((id) => { const t = themeOf(id); return `${t.a}${t.b}${t.neon}`; })).size, DANCES.length);
  });

  it("shows its own moves in the lobby, and has a cover", () => {
    for (const s of SONGS) {
      const sig = signatureOf(s.id)!;
      assert.ok(sig, s.id);
      for (const m of sig.moves) assert.ok(songMoves(s).includes(m) || m === "kemusan-hand-twirl", `${s.id} doesn't dance ${m}`);
    }
    for (const id of COVERED) {
      const sig = signatureOf(id)!;
      assert.ok(moveAnim(sig.pose[0]), `${id}: ${sig.pose[0]}`);
      assert.ok(existsSync(file(`assets/covers/${id}.webp`)), `${id} has no cover: node scripts/covers.cjs`);
    }
    for (let k = 0; k < LOOKS.length; k++) for (const x of ["", "-a", "-b"]) assert.ok(existsSync(file(`assets/people/${k}${x}.webp`)), `团子 ${k}${x}`);
  });

  it("the hands are given for moves there are", () => {
    for (const m of handedMoves()) {
      assert.ok(moveAnim(m), m);
      for (let p = 0; p < 8; p++) for (const g of gripsOf({ kind: "move", id: m }, p)) assert.ok(GRIPS[g], `${m}: ${g}`);
    }
    assert.deepEqual(handsOf({ kind: "invite" }, 0), ["point", "fist"]);
  });
});

describe("players", () => {
  it("wear their 团子's colour, or their team's", () => {
    for (const [k, l] of LOOKS.entries()) assert.equal(playerDress(k).dye.skin?.toLowerCase(), l.color.toLowerCase());
    assert.notEqual(playerDress(0, 0).dye.top, playerDress(0, 1).dye.top);
  });

  const apart = (spots: { x: number; z: number }[], least: number) => {
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > least, `${JSON.stringify(a)} ${JSON.stringify(b)}`);
  };

  it("each has a place in the picture beside the coach, whatever the screen", () => {
    for (const wide of [1.9, 2.4, 2.74, 3.3])
      for (let n = 1; n <= 20; n++) {
        const w = wings(Array.from({ length: n }, (_, k) => (k % 2 ? -1 : 1)), wide);
        assert.ok(w.every((s) => Math.abs(s.x) > 0.8 && Math.abs(s.x) < wide * 1.35), `${n} at ${wide}`);
        apart(w, 0.25);
      }
    const teams = wings([-1, -1, -1, 1], 2.74);
    assert.deepEqual(teams.map((s) => Math.sign(s.x)), [-1, -1, -1, 1]);
  });

  it("stand on the coach's right in a lesson, and in a row round the star at the end", () => {
    for (let n = 1; n <= 20; n++) {
      const r = rows(n, 2.74);
      assert.ok(r.every((s) => s.x > 1.2 && s.x < 3.2));
      apart(r, 0.25);
      const b = bow(n, 3.2, true);
      assert.ok(b.every((s) => Math.abs(s.x) > 0.95 && Math.abs(s.x) < 3.4), `${n}`);
    }
  });
});

describe("the lobby's show", () => {
  it("asks people in first, then goes round the songs, those asked for before the rest", () => {
    const order = demoOrder(false, ["song-dynamite", "square-easy", "nothing"]);
    assert.deepEqual(order.slice(0, 2), ["song-dynamite", "square-easy"]);
    assert.equal(new Set(order).size, order.length);
    assert.equal(demoAt(0, order).song, null);
    assert.equal(demoAt(LOBBY_BEAT_MS * 9, order).song, "song-dynamite");
    assert.equal(demoAt(LOBBY_BEAT_MS * 30, order).song, "square-easy");
    assert.equal(demoAt(LOBBY_BEAT_MS * 49, order).song, null);
  });

  it("starts the New Year's songs in their season", () => {
    assert.equal(demoOrder(true, [])[0], "song-gong-xi-fa-cai");
    assert.deepEqual(demoOrder(false, []).slice(0, 4), [...HOT, "song-qi-cai-yang-guang", "song-gangnam-style"]);
    // (each of them once, every one with something to show)
    for (const season of [true, false]) assert.equal(new Set(demoOrder(season, [])).size, demoOrder(season, []).length);
    for (const id of HOT) assert.ok(signatureOf(id) && (SONGS.some((s) => s.id === id) || ROUTINES.some((r) => r.id === id)), id);
    assert.ok(!demoOrder(false, []).some((id) => SONGS.find((s) => s.id === id)?.festive));
  });

  it("every moment of it is a move the coach knows", () => {
    const order = demoOrder(true, []);
    for (let b = 0; b < 600; b += 0.5) {
      const d = demoAt(b * LOBBY_BEAT_MS, order);
      assert.ok(d.p >= 0 && d.p < 8);
      if (d.doing.kind === "move") assert.ok(moveAnim(d.doing.id), d.doing.id);
    }
  });
});
