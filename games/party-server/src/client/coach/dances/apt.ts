// APT. as its video dances it, at its own speed (looked at half a beat at a time, 2026-12-31): sixties party dancing,
// a hit on every beat of 149 a minute (until then it was danced at half that, five moves round and round, and looked
// slow). The chant is the drinking game it comes from, fists piling up floor by floor; the chorus the monkey, hair
// flying, hands by the head and claps at the shoulder; then Bruno's loose arm, the glasses of 건배, the bow and arrow,
// the megaphone, head-banging, the guitar, the shimmy down and up, the walk in profile, the twist. The verses, where
// she only sings, say the words: a kiss, a phone, a red heart. Sides are the screen's.
import { L, R } from "../footwork";
import { P, TAU, both, clapAt, ease, elbows, fingers, hand, palms } from "../kit";
import { BASE, type Part, type Pose, type V3 } from "../pose";
import { during, from, rock, routine, thump, wrap, type Hit } from "../routine";

const { D, move } = routine();
type Side = 1 | -1;
const flip = (s: Side) => -s as Side;

const PARTY = { bounce: 0.06, hip: 1, sink: 0.03 };
const HIPHAND = (s: Side): Part => hand(s, [0.2, -0.375, 0.0], [-1, 0, -0.1], [1, 0, -0.35], [-0.2, -0.5, 0.84]);
/** a microphone at the mouth */
const MIC = (s: Side): Part => hand(s, [0.045, 0.075, 0.215], [-0.8, 0, -0.4], [0.9, -0.9, 0.1]);

// ---------- the chant

/** fists piling up, a floor a beat: the bottom one goes on top. 7: thrown down; 8: ready again */
move("apt-stack", rock(0.2), PARTY, () => ({ ...BASE }), {
  extra: (p, o) => {
    const q = wrap(p);
    const level = (k: number) => -0.34 + 0.075 * Math.max(-1, k);
    // (it's on top on its beat: it goes there in the half beat before)
    const u = q + 0.42;
    const n = Math.floor(u);
    const t = ease(Math.min(1, (u - n) / 0.42));
    const put = (side: Side, y: number, z: number): void => {
      const h: V3 = [0.018 * side, y, z];
      if (side > 0) o.hR = h;
      else o.hL = h;
    };
    if (q >= 5.7) {
      const down = from(q, 5.9, 6.2) * (1 - from(q, 7.5, 8));
      const up = 1 - from(q, 6.35, 6.9);
      put(1, level(5) * (1 - down) * up + (level(-1) - 0.03 * down) * (1 - (1 - down) * up), 0.3 + 0.05 * down);
      put(-1, level(4) * (1 - down) * up + (level(-1) - 0.03 * down) * (1 - (1 - down) * up), 0.3 + 0.05 * down);
      o.hR[0] += 0.05 * down;
      o.hL[0] -= 0.05 * down;
      o.cPitch += 0.16 * down;
      o.hPitch += 0.1 * down;
    } else {
      const k = Math.min(5, n);
      const mover: Side = k % 2 === 0 ? 1 : -1;
      const y = level(k - 2) + (level(k) - level(k - 2)) * t;
      // (round the outside of the one that stays)
      put(mover, y, 0.3 + 0.075 * Math.sin(Math.PI * t));
      put(flip(mover), level(k - 1), 0.3);
      const m = mover > 0 ? o.hR : o.hL;
      m[0] += mover * 0.085 * Math.sin(Math.PI * t);
      o.hPitch = 0.12 - 0.045 * Math.min(5, u);
    }
    Object.assign(o, palms(0, -1, 0.3), elbows(1, -0.25, -0.2));
    o.cPitch += 0.05 * thump(q);
  },
});
/** "uh, uh-huh, uh-huh": the hips right, left, right, left, then both fists up to one side, twice */
const POP = (s: Side): Part => P(both(0.26, -0.27, 0.15), palms(-1, 0, 0.1), elbows(0.9, 0.1, -0.9), { px: 0.06 * s, roll: 0.17 * s, cRoll: -0.22 * s, hRoll: 0.1 * s, hPitch: -0.1, cPitch: -0.05 });
const UPSIDE = (s: Side): Part => P({ hR: [0.24 + 0.15 * s, 0.42, 0.14], hL: [-0.24 + 0.15 * s, 0.42, 0.14] }, palms(-0.2, 0, 1), elbows(1, -0.3, 0), { px: -0.05 * s, cRoll: -0.18 * s, hPitch: -0.16, hYaw: 0.14 * s });
move("apt-uh", rock(0.23, 0.35), { bounce: 0.03, hip: 1.8, sink: 0.05 }, [[1, POP(1)], [2, POP(-1)], [3, POP(1)], [3.5, POP(-1), 0.4], [4, POP(1), 0.4], [5, UPSIDE(1), 0.5], [5.5, POP(1), 0.42], [6, UPSIDE(1), 0.42], [7, UPSIDE(-1), 0.6], [7.5, POP(-1), 0.42], [8, UPSIDE(-1), 0.42]]);

// ---------- the verse, word by word

const TOUCH_SIDE = [R(0, "step", 0.22, 0, 0.25), L(1, "touch", 0.02, 0.04), L(2, "step", -0.22, 0, -0.25), R(3, "touch", -0.02, 0.04)];
const KISS = (s: Side): Part => P(hand(s, [0.055, 0.045, 0.205], [-0.35, -0.2, -1], [0.9, -0.8, 0.2], [-0.4, 0.85, -0.15]), HIPHAND(flip(s)), { hRoll: 0.1 * s, cRoll: -0.05 * s, hPitch: 0.03, cYaw: 0.1 * s });
const BLOWN = (s: Side): Part => P(hand(s, [0.37, 0.10, 0.44], [-0.2, 1, 0.25], [0.8, -0.8, -0.2]), HIPHAND(flip(s)), { hRoll: -0.14 * s, cRoll: -0.1 * s, hPitch: -0.1, hYaw: 0.16 * s, cYaw: -0.12 * s });
move("apt-kiss", TOUCH_SIDE, { bounce: 0.045, hip: 1.1, sink: 0.01 }, [[1, KISS(1)], [2, BLOWN(1)], [3, KISS(-1)], [4, BLOWN(-1)]], { len: 4 });
const CALL: Part = P(hand(1, [0.155, 0.13, 0.05], [-0.95, 0, 0.1], [0.9, -0.9, 0.1], [-0.1, 0.9, 0.1]), HIPHAND(-1), { hRoll: -0.16, cRoll: -0.05 });
const CUPPED = P(...([1, -1] as const).map((s) => hand(s, [0.115, 0.07, 0.16], [-0.8, 0.2, -0.6], [0.7, -1, 0.1], [0.05, 1, 0])), { hPitch: 0.04 });
const GIVEN: Part = P(both(0.34, 0.06, 0.42), palms(-0.2, 1, 0.2), elbows(0.7, -0.9, -0.2), { hPitch: -0.14, cPitch: -0.06 });
move("apt-phone", [R(0, "step", 0.2, 0, 0.25), L(1, "touch", 0.0, 0.04), L(2, "step", -0.2, 0, -0.25), R(3, "touch", 0.0, 0.04), R(4, "step", 0.2, 0, 0.25), L(5, "touch", 0.0, 0.04), L(6, "step", -0.2, 0, -0.25), R(7, "touch", 0.0, 0.04)], { bounce: 0.045, hip: 1.1, sink: 0.01 }, [[1, CALL], [2, P(CALL, { hRoll: -0.06, hPitch: 0.08 })], [3, P(CALL, { hRoll: -0.2 })], [4, P(CALL, { hRoll: -0.06, hPitch: 0.08 })], [5, CUPPED, 0.5], [6, P(CUPPED, { hRoll: 0.12 })], [7, GIVEN, 0.4], [8, P(GIVEN, { hRoll: -0.1 })]]);
const HEART = (x: number, z: number): Part => ({ ...P(...([1, -1] as const).map((s) => hand(s, [0.082, -0.075, z], [-1, -0.1, 0.12], [0.9, -0.8, 0], [-0.12, 1, 0.16]))), hR: [0.082 + x, -0.075, z], hL: [-0.082 + x, -0.075, z] });
const TO_ME: Part = P(both(0.10, -0.07, 0.165), palms(-0.2, 0.2, -1), elbows(1, -0.2, 0.1), { cPitch: -0.12, hPitch: -0.12 });
move("apt-hearts", rock(0.2), { bounce: 0.05, hip: 1.3, sink: 0.02 }, [[1, P(HEART(0.09, 0.25), { cYaw: 0.12, hRoll: -0.12 })], [2, P(HEART(0.09, 0.32), { cYaw: 0.12, hRoll: -0.18 }), 0.4], [3, P(HEART(-0.09, 0.25), { cYaw: -0.12, hRoll: 0.12 })], [4, P(HEART(-0.09, 0.32), { cYaw: -0.12, hRoll: 0.18 }), 0.4], [5, P(HEART(0, 0.27), {}), 0.4], [6, P(HEART(0, 0.42), { hPitch: -0.12 }), 0.34], [7, TO_ME, 0.4], [7.5, P(TO_ME, both(0.13, -0.02, 0.2)), 0.36], [8, TO_ME, 0.36]]);
const COME = (s: Side, k: 0 | 1): Part => P(k ? hand(s, [0.17, 0.02, 0.27], [-0.2, 0.4, -1], [0.7, -1, 0], [0, 0.95, -0.3]) : hand(s, [0.23, -0.08, 0.48], [0, 1, 0.1], [0.7, -0.9, -0.3]), HIPHAND(flip(s)), { hPitch: k ? -0.12 : 0.03, cYaw: -0.12 * s, cPitch: k ? -0.05 : 0.08 });
const FLOW = (y: number): Part => P(both(0.17, y, 0.22), palms(-0.7, 0, -0.7), elbows(1, -0.2, -0.3));
move("apt-beckon", rock(0.2), { bounce: 0.045, hip: 1.2, sink: 0.03 }, [[1, COME(1, 0), 0.36], [1.5, COME(1, 1), 0.4], [2, COME(1, 0), 0.4], [2.5, COME(1, 1), 0.4], [3, COME(-1, 0), 0.4], [3.5, COME(-1, 1), 0.4], [4, COME(-1, 0), 0.4], [4.5, COME(-1, 1), 0.4], [5, P(FLOW(0.05), { cPitch: -0.16, hPitch: -0.2 }), 0.45], [6, P(FLOW(-0.14), { cPitch: 0.10, pz: 0.06, hPitch: 0.02 }), 0.9], [7, P(FLOW(-0.34), { cPitch: 0.04, pz: -0.05, pitch: 0.12, hPitch: 0.10 }), 0.9], [8, P(FLOW(-0.2), { cPitch: -0.12, pz: 0.05, hPitch: -0.14 }), 0.9]]);

// ---------- "Don't you want me like I want you"

/** drumsticks: right, left, right, left, twice a beat, then both on the cymbal */
const STICKS = (s: Side): Part => P(hand(s, [0.15, -0.31, 0.31], [-0.2, -1, 0.1], [0.9, -0.3, -0.7]), hand(flip(s), [0.19, 0.02, 0.27], [-0.3, -0.6, 0.6], [0.9, -0.9, -0.2]), { cYaw: 0.08 * s, hPitch: 0.10, cRoll: 0.03 * s });
const CRASH = (s: Side, k: 0 | 1): Part => P({ hR: [0.18 + 0.2 * s, k ? 0.06 : 0.38, 0.3], hL: [-0.18 + 0.2 * s, k ? 0.06 : 0.38, 0.3] }, palms(-0.2, -0.8, 0.5), elbows(1, -0.5, -0.1), { cYaw: 0.2 * s, hYaw: 0.1 * s, hPitch: k ? 0.12 : -0.18, cPitch: k ? 0.1 : -0.08 });
move("apt-drum", [R(0, "step", 0.24, 0, 0.35), L(0, "step", -0.24, 0, -0.35)], { bounce: 0.065, hip: 0.3, sink: 0.06 }, [0, 4].flatMap((b): Hit[] => {
  const s: Side = b ? -1 : 1;
  return [[1 + b, STICKS(s), 0.36], [1.5 + b, STICKS(flip(s)), 0.42], [2 + b, STICKS(s), 0.42], [2.5 + b, STICKS(flip(s)), 0.42], [3 + b, STICKS(s), 0.42], [3.5 + b, CRASH(s, 0), 0.42], [4 + b, CRASH(s, 1), 0.36]];
}));
/** down low and the hair thrown over from one side to the other, up again with it */
const DOWN_TO = (s: Side): Part => P(both(0.26, -0.42, 0.2), palms(-0.4, -0.2, -0.9), elbows(1, 0.1, -0.4), { cPitch: 0.46, pitch: 0.2, py: -0.07, cYaw: 0.3 * s, hYaw: 0.22 * s, hRoll: -0.24 * s, hPitch: 0.2, px: 0.04 * s });
const THROWN = (s: Side): Part => P(both(0.36, -0.30, 0.12), palms(-0.6, 0, 0.6), elbows(1, -0.2, -0.6), { cPitch: -0.12, cYaw: 0.16 * s, hYaw: 0.2 * s, hRoll: 0.12 * s, hPitch: -0.3 });
move("apt-hair", [R(0, "lean", 0.27, 0, 0.4), L(2, "lean", -0.27, 0, -0.4)], { bounce: 0.02, hip: 1, sink: 0.05 }, [[1, DOWN_TO(1), 0.6], [2, THROWN(1), 0.5], [3, DOWN_TO(-1), 0.6], [4, THROWN(-1), 0.5]], { len: 4 });
/** arms floating up and crossed over the head, swept open; twice, then shaken out up there */
const OVERHEAD: Part = P({ hR: [-0.05, 0.53, 0.13], hL: [0.05, 0.5, 0.16], pR: [0, 0, 1], pL: [0, 0, 1], eR: [1, 0.1, 0.1], eL: [-1, 0.1, 0.1] }, { hPitch: -0.18 });
const SWEPT = (s: Side): Part => P(both(0.58, 0.2, 0.05), palms(0, 0.1, 1), elbows(1, -0.3, -0.4), { cRoll: -0.12 * s, hPitch: -0.2, cPitch: -0.12, hRoll: -0.06 * s });
move("apt-crazy", rock(0.24, 0.3), { bounce: 0.05, hip: 1.7, sink: 0.03 }, [[1, OVERHEAD, 0.7], [2, SWEPT(1), 0.6], [3, OVERHEAD, 0.7], [4, SWEPT(-1), 0.6], [5, P(both(0.30, 0.48, 0.1), palms(0, 0, 1), elbows(1, -0.2, -0.1), { cRoll: -0.12, hRoll: -0.12 }), 0.5], [6, P(both(0.30, 0.48, 0.1), palms(0, 0, 1), elbows(1, -0.2, -0.1), { cRoll: 0.12, hRoll: 0.12 })], [7, P(both(0.30, 0.48, 0.1), palms(0, 0, 1), elbows(1, -0.2, -0.1), { cRoll: -0.12, hRoll: -0.12 })], [7.9, P(both(0.30, 0.44, 0.12), palms(0, 0, 1), elbows(1, -0.3, -0.1), { cRoll: 0.12, hRoll: 0.12 }), 0.4], [8.5, P(both(0.30, 0.16, 0.2), palms(0, 0, 1), elbows(1, -0.8, -0.1)), 0.5]], {
  extra: (p, o) => {
    const w = during(wrap(p), 4.1, 7.3) * Math.sin(TAU * 2 * p);
    o.hR = [o.hR[0] + 0.05 * w, o.hR[1], o.hR[2]];
    o.hL = [o.hL[0] + 0.05 * w, o.hL[1], o.hL[2]];
    o.cYaw += 0.12 * w;
  },
});
/** "all you gotta do is just meet me at the": you, me, you, me; a roof over us; and jump into it */
const YOU: Part = P(hand(1, [0.27, 0.0, 0.53], [0, -0.8, 0.3], [1, -0.3, -0.3]), HIPHAND(-1), { cYaw: -0.18, hPitch: -0.08 });
const ME: Part = P(hand(1, [0.03, -0.09, 0.185], [0, 0, -1], [1, -0.2, 0.1]), HIPHAND(-1), { cYaw: 0.06, hPitch: -0.14, cPitch: -0.06 });
const ROOF = (y: number): Part => P({ hR: [0.085, y, 0.12], hL: [-0.085, y, 0.12], pR: [-0.5, -0.8, 0.1], pL: [0.5, -0.8, 0.1] }, fingers(-0.75, 0.62, 0.05), elbows(1, -0.1, 0), { hPitch: -0.2 });
move("apt-meet", [R(0, "lean", 0.2, 0, 0.25), L(1, "lean", -0.2, 0, -0.25), R(2, "lean", 0.2, 0, 0.25), L(3, "lean", -0.2, 0, -0.25), R(4, "lean", 0.2, 0, 0.25), L(5, "lean", -0.2, 0, -0.25), R(6, "step", 0.27, 0, 0.4), L(7, "step", -0.27, 0, -0.4)], { bounce: 0.045, hip: 1.1, sink: 0.02 }, [[1, YOU, 0.62], [2, ME, 0.4], [3, YOU, 0.4], [4, ME, 0.4], [5, ROOF(0.36), 0.6], [6, ROOF(0.41), 0.4], [7, P(both(0.24, 0.28, 0.16), palms(-0.3, 0, 1), elbows(1, -0.8, 0), { hPitch: -0.18, py: 0.03 }), 0.5], [8, P(both(0.22, -0.36, 0.26), palms(-1, 0, 0), elbows(0.9, -0.2, -0.8), { cPitch: 0.2, hPitch: 0.1, py: -0.1 }), 0.4]]);

// ---------- the chorus

/** the monkey: one fist up by the head, the other flung down, changing on every beat, the whole body bobbing under it */
const MONKEY = (s: Side): Part => P(hand(s, [0.31, 0.24, 0.20], [-0.5, 0, 1], [1, -0.7, 0]), hand(flip(s), [0.35, -0.30, 0.12], [-1, 0, 0.3], [0.8, 0, -0.8]), { cPitch: 0.14, cYaw: -0.18 * s, cRoll: 0.07 * s, hYaw: 0.10 * s, hPitch: 0.03 });
/** hands by the head, fingers spread and shaking */
const JAZZ = (s: Side): Part => P(both(0.31, 0.27, 0.14), palms(0, 0, 1), elbows(1, -0.9, -0.1), { cRoll: -0.12 * s, hRoll: 0.08 * s, hPitch: -0.12 });
move("apt-monkey", [R(0, "lean", 0.26, 0, 0.4), L(1, "lean", -0.26, 0, -0.4), R(2, "lean", 0.26, 0, 0.4), L(3, "lean", -0.26, 0, -0.4), R(4, "lean", 0.26, 0, 0.4), L(5, "lean", -0.26, 0, -0.4), R(6, "lean", 0.26, 0, 0.4), L(7, "lean", -0.26, 0, -0.4)], { bounce: 0.085, hip: 0.7, sink: 0.04 }, [[1, MONKEY(1), 0.6], [2, MONKEY(-1), 0.6], [3, MONKEY(1), 0.6], [4, MONKEY(-1), 0.6], [5, DOWN_TO(1), 0.6], [6, DOWN_TO(-1), 0.7], [7, JAZZ(1), 0.5], [8, JAZZ(-1), 0.5]], {
  extra: (p, o) => {
    const w = during(wrap(p), 6, 7.8, 0.15) * Math.sin(TAU * 3 * p);
    o.hR = [o.hR[0] + 0.025 * w, o.hR[1] + 0.02 * w, o.hR[2]];
    o.hL = [o.hL[0] + 0.025 * w, o.hL[1] - 0.02 * w, o.hL[2]];
  },
});
const SHOULDER_CLAP = (s: Side): Part => P(clapAt(0.2 * s, 0.12, 0.25), { cYaw: 0.18 * s, cRoll: -0.1 * s, hYaw: 0.06 * s, hPitch: -0.06 });
const PARTED = (s: Side): Part => P({ hR: [0.17 + 0.2 * s, 0.08, 0.27], hL: [-0.17 + 0.2 * s, 0.08, 0.27] }, palms(-1, 0, 0.2), fingers(0.1, 0.62, 0.78), elbows(0.8, -0.8, -0.2), { cYaw: 0.12 * s, py: -0.02 });
move("apt-claps", [R(0, "step", 0.24, 0, 0.25), L(1, "touch", 0.04, 0.03), L(2, "step", -0.24, 0, -0.25), R(3, "touch", -0.04, 0.03)], { bounce: 0.06, hip: 1.1, sink: 0.02 }, [[1, SHOULDER_CLAP(1), 0.26], [1.5, PARTED(1), 0.24], [2, SHOULDER_CLAP(1), 0.26], [2.5, PARTED(-1), 0.3], [3, SHOULDER_CLAP(-1), 0.2], [3.5, PARTED(-1), 0.24], [4, SHOULDER_CLAP(-1), 0.26], [4.5, PARTED(1), 0.3]], { len: 4 });
/** star glasses: rings of finger and thumb round the eyes, the head rocking */
const GLASSES = (s: Side): Part => P(...([1, -1] as const).map((k) => hand(k, [0.17, 0.165, 0.13], [-0.25, 0, 1], [1, -0.7, 0.1], [-0.35, 0.95, 0.05])), { hRoll: -0.18 * s, cRoll: -0.09 * s, px: 0.03 * s });
move("apt-glasses", rock(0.2), { bounce: 0.055, hip: 1.3, sink: 0.03 }, [[1, GLASSES(1)], [2, GLASSES(-1)], [3, GLASSES(1)], [4, GLASSES(-1)], [5, GLASSES(1), 0.4], [5.5, GLASSES(-1), 0.4], [6, GLASSES(1), 0.4], [6.5, GLASSES(-1), 0.4], [7, P(GLASSES(1), both(0.30, 0.22, 0.24), palms(0, 0, 1), { hPitch: -0.16, hRoll: 0 }), 0.34], [8, P(GLASSES(1), both(0.33, 0.24, 0.26), palms(0, 0, 1), { hPitch: -0.2, hRoll: 0 }), 0.34]]);

// ---------- Bruno's verse

const LOOSE = (s: Side, k: 0 | 1 | 2): Part => P(MIC(flip(s)), k === 0 ? hand(s, [0.52, 0.34, 0.08], [0, 0.3, 1], [1, -0.2, -0.4]) : k === 1 ? hand(s, [0.13, -0.12, 0.25], [-0.6, -0.4, -0.6], [1, -0.2, -0.1]) : hand(s, [0.56, -0.12, 0.05], [0, 0.2, 1], [1, -0.4, -0.5]), { cRoll: (k === 1 ? 0.03 : -0.13) * s, cYaw: (k === 1 ? 0.14 : -0.12) * s, cPitch: k === 1 ? 0.06 : -0.1, hPitch: -0.12, hYaw: 0.1 * s, px: (k === 1 ? -0.02 : 0.05) * s });
const UP_THERE = (k: 0 | 1): Part => P(MIC(-1), hand(1, [0.37, k ? 0.5 : 0.32, 0.16], [0, 0.2, 1], [1, 0, -0.3]), { cRoll: -0.13, hPitch: -0.16, hYaw: 0.14 });
move("apt-bruno", [R(0, "step", 0.27, 0, 0.35), L(1, "touch", 0.0, 0.05), L(2, "step", -0.2, 0, -0.25), R(3, "touch", 0.0, 0.05), R(4, "step", 0.27, 0, 0.35), L(5, "lean", -0.2, 0, -0.25), R(6, "lean", 0.27, 0, 0.35), L(7, "lean", -0.2, 0, -0.25)], { bounce: 0.055, hip: 1.1, sink: 0.03 }, [[1, LOOSE(1, 0), 0.5], [2, LOOSE(1, 1), 0.5], [3, LOOSE(1, 2), 0.5], [4, LOOSE(1, 1), 0.5], [5, UP_THERE(1), 0.5], [5.5, UP_THERE(0), 0.36], [6, UP_THERE(1), 0.36], [6.5, UP_THERE(0), 0.36], [7, UP_THERE(1), 0.36], [7.5, UP_THERE(0), 0.36], [8, UP_THERE(1), 0.36]]);
/** "drink, dance… party all night": a glass tipped back, the shoulders, and the roof raised */
const GLASS_AT = (s: Side, k: 0 | 1 | 2): Part => P(k === 0 ? hand(s, [0.25, -0.08, 0.34], [-1, 0.1, 0.1], [0.8, -0.9, -0.3]) : k === 1 ? hand(s, [0.36, 0.40, 0.22], [-0.9, 0.1, 0.3], [1, -0.3, 0]) : hand(s, [0.045, 0.115, 0.205], [-0.7, -0.3, -0.5], [0.9, 0.35, 0.2]), HIPHAND(flip(s)), { hPitch: k === 2 ? -0.34 : k ? -0.14 : 0, cPitch: k === 2 ? -0.12 : 0, cRoll: k === 1 ? -0.1 * s : 0 });
const ROOFTOP = (k: 0 | 1): Part => P(both(0.29, k ? 0.5 : 0.24, 0.12), palms(0, 1, 0.2), elbows(1, -0.6, 0), { hPitch: -0.16 });
move("apt-club", rock(0.22, 0.3), { bounce: 0.065, hip: 1.1, sink: 0.03 }, [[1, GLASS_AT(1, 0), 0.4], [2, GLASS_AT(1, 2), 0.6], [3, P(both(0.24, -0.16, 0.24), palms(-1, 0, 0), elbows(1, 0, -0.6), { cYaw: 0.24, cRoll: -0.06 }), 0.4], [3.5, P(both(0.24, -0.16, 0.24), palms(-1, 0, 0), elbows(1, 0, -0.6), { cYaw: -0.24, cRoll: 0.06 }), 0.4], [4, P(both(0.24, -0.16, 0.24), palms(-1, 0, 0), elbows(1, 0, -0.6), { cYaw: 0.24, cRoll: -0.06 }), 0.4], [4.5, ROOFTOP(0), 0.4], [5, ROOFTOP(1), 0.32], [5.5, ROOFTOP(0), 0.36], [6, ROOFTOP(1), 0.32], [6.5, ROOFTOP(0), 0.36], [7, ROOFTOP(1), 0.32], [7.5, ROOFTOP(0), 0.36], [8, ROOFTOP(1), 0.32]]);
/** 건배, 건배: a toast to one side, a toast to the other; bottoms up, and the glass banged down */
move("apt-cheers", [R(0, "step", 0.24, 0.04, 0.3), L(1, "touch", 0.02, 0.03), L(2, "step", -0.24, 0.04, -0.3), R(3, "touch", -0.02, 0.03), R(4, "step", 0.2, 0, 0.25), L(5, "lean", -0.2, 0, -0.25), R(6, "lean", 0.2, 0, 0.25), L(7, "lean", -0.2, 0, -0.25)], { bounce: 0.05, hip: 1, sink: 0.02 }, [[1, GLASS_AT(1, 1), 0.5], [2, P(GLASS_AT(1, 1), hand(1, [0.30, 0.44, 0.27], [-0.9, 0.1, 0.3], [1, -0.3, 0])), 0.34], [3, GLASS_AT(-1, 1), 0.6], [4, P(GLASS_AT(-1, 1), hand(-1, [0.30, 0.44, 0.27], [-0.9, 0.1, 0.3], [1, -0.3, 0])), 0.34], [5, GLASS_AT(1, 2), 0.6], [6, P(GLASS_AT(1, 2), { hPitch: -0.42 }), 0.5], [7, P(hand(1, [0.22, -0.28, 0.36], [-1, 0, 0.1], [0.9, -0.3, -0.7]), HIPHAND(-1), { cPitch: 0.16, hPitch: 0.12 }), 0.34], [8, P(hand(1, [0.06, 0.09, 0.2], [0, 0, -1], [1, 0, 0.2]), HIPHAND(-1), { hPitch: -0.12, hYaw: 0.14 }), 0.5]]);
/** the bow and arrow: drawn slowly to the cheek, let go on 4; and a dance for having hit */
const ARROW = (k: number): Part => P(hand(1, [0.73, 0.03, 0.09], [-0.2, 0, 1], [0.2, -0.5, -1], [1, 0.5, 0.1]), { hL: [0.42 - 0.63 * k, 0.03 + 0.03 * k, 0.27 - 0.1 * k], pL: [0.4, -0.2, -0.8], eL: [-1, 0.12, -0.1] }, { cYaw: -0.32 * k + 0.05, hYaw: 0.42 + 0.22 * k, px: -0.05 * k, cPitch: -0.04 });
const LET_GO: Part = P(ARROW(1), { hL: [-0.5, 0.18, 0.02], pL: [0, 0, 1], eL: [-1, -0.2, -0.3] }, { hPitch: -0.08 });
const HOORAY = (s: Side): Part => P(both(0.30, s > 0 ? 0.42 : 0.3, 0.14), palms(-0.4, 0, 1), elbows(1, -0.7, 0), { cRoll: -0.08 * s, hPitch: -0.18 });
move("apt-bow", [R(0, "step", 0.32, 0.02, 0.6), L(0.02, "lean", -0.22, 0, -0.3), R(4, "step", 0.22, 0, 0.3), L(5, "step", -0.22, 0, -0.3), R(6, "step", 0.22, 0, 0.3), L(7, "step", -0.22, 0, -0.3)], { bounce: 0.03, hip: 0.7, sink: 0.03 }, [[1, ARROW(0), 0.6], [3, ARROW(1), 1.6], [4, LET_GO, 0.22], [5, HOORAY(1), 0.5], [5.5, HOORAY(-1), 0.4], [6, HOORAY(1), 0.4], [6.5, HOORAY(-1), 0.4], [7, HOORAY(1), 0.4], [7.5, HOORAY(-1), 0.4], [8, HOORAY(1), 0.4]]);

// ---------- "Hold on, hold on… I'm on my way"

/** the megaphone: both hands at the mouth, the trunk thrown back and forward with every shout */
const SHOUT = (k: 0 | 1, s: Side = 1): Part => P(hand(s, [0.13, 0.055, 0.42], [-0.9, 0, 0.3], [0.8, -0.9, 0.1], [0, 0.4, 0.9]), hand(flip(s), [0.09, 0.03, 0.235], [-0.9, 0, 0.2], [0.9, -0.9, 0]), k ? { cPitch: 0.3, pitch: 0.12, hPitch: -0.22, py: -0.08, cYaw: -0.2 * s } : { cPitch: -0.2, hPitch: -0.16, cYaw: -0.14 * s, py: 0.01 });
move("apt-holdon", rock(0.24, 0.3).map((f) => ({ ...f, z: f.foot > 0 ? 0.06 : -0.04 })), { bounce: 0.05, hip: 0.6, sink: 0.05 }, [[1, SHOUT(0), 0.44], [1.5, SHOUT(1), 0.44], [2, SHOUT(0), 0.44], [2.5, SHOUT(1), 0.44], [3, SHOUT(0), 0.44], [3.5, SHOUT(1), 0.44], [4, SHOUT(0), 0.44], [4.5, SHOUT(1), 0.44], [5, SHOUT(0, -1), 0.44], [5.5, SHOUT(1, -1), 0.44], [6, SHOUT(0, -1), 0.44], [6.5, SHOUT(1, -1), 0.44], [7, SHOUT(0, -1), 0.44], [7.5, SHOUT(1, -1), 0.44], [8, SHOUT(0, -1), 0.44], [8.5, SHOUT(1, -1), 0.44]]);
/** head-banging: up on the beat, all the way down between; then an arm flung out to a side on every beat */
const BANG = (k: 0 | 1): Part => P(MIC(1), hand(-1, k ? [0.42, -0.2, 0.2] : [0.36, 0.2, 0.2], [0, 0, 1], [1, -0.4, -0.3]), k ? { cPitch: 0.5, pitch: 0.24, hPitch: 0.42, py: -0.1 } : { cPitch: -0.12, hPitch: -0.3, py: 0.02 });
const FLUNG = (s: Side): Part => P(MIC(flip(s)), hand(s, [0.6, 0.06, 0.1], [0, -0.3, 1], [1, -0.3, -0.5]), { cYaw: 0.26 * s, hYaw: 0.12 * s, cRoll: -0.08 * s, hPitch: -0.1 });
move("apt-headbang", [R(0, "lean", 0.24, 0, 0.35), L(1, "lean", -0.24, 0, -0.35), R(2, "lean", 0.24, 0, 0.35), L(3, "lean", -0.24, 0, -0.35), R(4, "step", 0.28, 0, 0.45), L(5, "step", -0.28, 0, -0.45), R(6, "step", 0.28, 0, 0.45), L(7, "step", -0.28, 0, -0.45)], { bounce: 0.04, hip: 0.5, sink: 0.04 }, [...[1, 2, 3, 4].flatMap((c): Hit[] => [[c, BANG(0), 0.46], [c + 0.5, BANG(1), 0.46]]), [5, FLUNG(1), 0.46], [6, FLUNG(-1), 0.6], [7, FLUNG(1), 0.6], [8, FLUNG(-1), 0.6]]);
/** the guitar: the arm all the way up and round, a chord; twice; then strumming for all it's worth, leaning back */
const NECK: Part = hand(-1, [0.50, 0.06, 0.27], [0.2, 0.3, -0.9], [0.7, -0.9, 0]);
const STRUM = (k: 0 | 1): Part => P(NECK, hand(1, k ? [0.09, -0.36, 0.24] : [0.13, -0.18, 0.25], [-0.5, -0.2, -0.8], [1, 0.05, -0.2]), { cRoll: 0.08, hPitch: k ? 0.06 : -0.02, hYaw: -0.1 });
const WINDMILL: Part = P(NECK, hand(1, [0.30, 0.52, 0.08], [0, 0.2, 1], [1, 0, -0.3]), { cRoll: 0.14, hPitch: -0.2, cPitch: -0.1 });
move("apt-guitar", [R(0, "step", 0.30, 0, 0.5), L(0, "step", -0.26, 0, -0.35)], { bounce: 0.055, hip: 0.4, sink: 0.06 }, [[1, WINDMILL, 0.5], [2, STRUM(1), 0.36], [3, WINDMILL, 0.6], [4, STRUM(1), 0.36], ...[5, 6, 7, 8].flatMap((c): Hit[] => [[c, P(STRUM(1), { cPitch: -0.16, hPitch: -0.12, pz: 0.05 }), 0.3], [c + 0.5, P(STRUM(0), { cPitch: -0.16, hPitch: -0.2, pz: 0.05 }), 0.3]])]);

// ---------- the last chorus

/** the shimmy, down to the knees and leaning back up from it */
const SHIMMY = (k: 0 | 1): Part => P(both(0.30, -0.16, 0.2), palms(-0.3, 0, 1), elbows(1, -0.3, -0.7), k ? { cPitch: 0.42, pitch: 0.18, py: -0.1, hPitch: -0.2, pz: -0.06 } : { cPitch: -0.24, pitch: -0.08, py: -0.02, hPitch: -0.06, pz: 0.09 });
move("apt-shimmy", [R(0, "lean", 0.23, 0.05, 0.3), L(2, "lean", -0.23, -0.03, -0.3)], { bounce: 0.03, hip: 0.8, sink: 0.05 }, [[1, SHIMMY(1), 0.6], [2, P(SHIMMY(1), { py: -0.13 }), 0.5], [3, SHIMMY(0), 0.6], [4, P(SHIMMY(0), { cPitch: -0.28 }), 0.5]], {
  len: 4,
  extra: (p, o) => {
    const w = Math.sin(TAU * 2 * p);
    o.sR = [o.sR[0], o.sR[1] + 0.085 * w];
    o.sL = [o.sL[0], o.sL[1] - 0.085 * w];
    o.cYaw += 0.13 * w;
  },
});
/** walking in profile: a knee up, an arm reaching up ahead like climbing a rope, then the other; half way, turn round */
const CLIMB = (s: Side): Part => P(hand(s, [0.20, 0.44, 0.34], [-0.2, -0.3, 0.9], [1, -0.3, 0]), hand(flip(s), [0.24, -0.14, 0.26], [-0.6, -0.4, 0.5], [0.9, -0.7, -0.5]), { cPitch: -0.08, hPitch: -0.12, cRoll: -0.07 * s });
const CLIMB_FEET = [R(0.0, "knee", 0.11, 0.16, 0.1, 0.24), R(1, "step", 0.11, 0.17), L(2, "knee", -0.11, 0.18, -0.1, 0.24), L(3, "step", -0.11, 0.17), R(4, "knee", 0.11, 0.18, 0.1, 0.24), R(5, "step", 0.11, 0.02), L(6, "knee", -0.11, 0.14, -0.1, 0.24), L(7, "step", -0.11, 0.0)];
move("apt-swim", CLIMB_FEET, { bounce: 0.05, hip: 0.4, turn: 0.3, sink: 0.02 }, [[1, CLIMB(-1), 0.5], [2, P(CLIMB(-1), { py: -0.05 }), 0.4], [3, CLIMB(1), 0.6], [4, P(CLIMB(1), { py: -0.05 }), 0.4], [5, CLIMB(-1), 0.6], [6, P(CLIMB(-1), { py: -0.05 }), 0.4], [7, CLIMB(1), 0.6], [8, P(CLIMB(1), { py: -0.05 }), 0.4]], {
  face: (p) => {
    const q = wrap(p);
    return 0.85 - 1.7 * (from(q, 3.3, 4.1) - from(q, 7.3, 8.1));
  },
});
/** the twist: on the balls of the feet, a turn on every beat, the arms the other way; down on 5 and 6, up on 7 and 8 */
move("apt-twist", [R(0, "step", 0.16), L(0, "step", -0.16)], { bounce: 0.02, every: 0.5, hip: 0, turn: 0, sink: 0.05 }, (p) => {
  const a = Math.tanh(1.9 * Math.sin(Math.PI * (p + 0.5))) / Math.tanh(1.9);
  const o: Pose = { ...BASE, ...P(elbows(1, -0.3, -0.5), palms(-0.7, -0.5, 0)) } as Pose;
  o.hR = [0.31 - 0.14 * a, -0.15 - 0.03 * a, 0.2 + 0.14 * a];
  o.hL = [-0.31 - 0.14 * a, -0.15 + 0.03 * a, 0.2 - 0.14 * a];
  o.cYaw = -0.42 * a;
  o.yaw = 0.5 * a;
  o.hYaw = -0.05 * a;
  o.hRoll = 0.07 * a;
  o.hPitch = -0.06;
  return o;
}, {
  legs: (p, o) => {
    const q = wrap(p);
    const a = Math.tanh(1.9 * Math.sin(Math.PI * (p + 0.5))) / Math.tanh(1.9);
    const low = from(q, 3.6, 5.4) * (1 - from(q, 5.7, 7.6));
    o.py -= 0.17 * low;
    o.pitch += 0.12 * low;
    for (const [f, side] of [[o.fR, 1], [o.fL, -1]] as const) {
      f.yaw = side * 0.05 + 0.66 * a;
      f.pitch = -0.32;
      f.lift = 0;
    }
  },
});
/** an arm pumped up over the head on every beat, the hip out under it */
const PUMPED = (s: Side, k: 0 | 1): Part => P(MIC(flip(s)), hand(s, k ? [0.30, 0.52, 0.1] : [0.29, 0.26, 0.17], [0, 0.1, 1], [1, -0.4, 0]), { cRoll: -0.15 * s, hPitch: -0.2, px: -0.03 * s, hYaw: 0.1 * s, sR: s > 0 ? [0.04 * k, 0] : [0, 0], sL: s < 0 ? [0.04 * k, 0] : [0, 0] });
move("apt-pump", rock(0.22, 0.3), { bounce: 0.065, hip: 1.2, sink: 0.03 }, ([1, -1] as const).flatMap((s, i) => [1, 2, 3, 4].flatMap((c): Hit[] => [[c + 4 * i, PUMPED(s, 1), 0.34], [c + 4 * i + 0.5, PUMPED(s, 0), 0.32]])));
const AND_POSE: Part = P(hand(1, [0.36, 0.5, 0.1], [0, 0.2, 1], [1, 0, -0.3]), HIPHAND(-1), { px: -0.05, roll: -0.12, cRoll: -0.12, hRoll: -0.06, hPitch: -0.2, hYaw: 0.12, cYaw: -0.14, cPitch: -0.08 });
move("apt-finale", [R(0, "lean", 0.24, 0, 0.35), L(1, "lean", -0.24, 0, -0.35), R(2, "lean", 0.24, 0, 0.35), L(3, "lean", -0.24, 0, -0.35), R(4, "step", 0.34, 0.02, 0.5), L(5, "lean", -0.2, 0, -0.25)], { bounce: 0.02, hip: 1, sink: 0.03 }, [[1, BANG(0), 0.46], [1.5, BANG(1), 0.46], [2, BANG(0), 0.46], [2.5, BANG(1), 0.46], [3, BANG(0), 0.46], [3.5, BANG(1), 0.46], [4, BANG(0), 0.46], [5, UPSIDE(1), 0.5], [6, AND_POSE, 0.4], [8.4, AND_POSE, 0.1]]);

export const APT_ANIMS = D;
