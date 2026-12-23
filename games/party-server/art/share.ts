// The picture a shared link shows (/party/share.jpg, 1200 × 630): the TV's own stage in the middle of
// a dance, everybody on it, and the name. Run by scripts/share.cjs.
import { lookAt } from "../src/shared/looks";
import { themeOf } from "../src/shared/themes";
import { unpack } from "../src/client/stage/pack";
import { Show } from "../src/client/stage/show";
import type { PlayerNow } from "../src/client/stage/troupe";
import { outfitOf } from "../src/client/stage/outfits";
import { Wardrobe } from "../src/client/stage/wardrobe";

/** The song on the stage, the move and its beat, and who's dancing (their looks: three in front, then behind). */
const q = new URLSearchParams(location.search);
const SONG = q.get("song") ?? "song-gong-xi-fa-cai";
const LOOKS = (q.get("looks") ?? "3,8,1,6,10,5").split(",").map(Number);

(async () => {
  const wardrobe = new Wardrobe((n) => `/coach/${n}.gz`);
  await Promise.all([null, SONG].map((s) => wardrobe.suit(outfitOf(s).suit)));
  const show = new Show(unpack(new Uint8Array(await (await fetch("/dancer.gz")).arrayBuffer())), wardrobe, false);
  // (every frame counts here, however long it takes, and all of the stage's light)
  show.patient = false;
  Object.assign(show, { pace: () => {}, timed: () => {} });
  const host = document.getElementById("stage")!;
  show.attach(host);
  const id = q.get("move") ?? "raise-arms";
  const at = Number(q.get("at") ?? 2);
  const t = themeOf(SONG);
  document.documentElement.style.setProperty("--n", t.neon);
  // (three seconds of the dance before the picture: everybody has landed and is moving with it)
  const steps = 96;
  let local = 10_000;
  for (let i = 0; i < steps; i++) {
    // (small till the last few: only those are looked at)
    host.classList.toggle("is-small", i < steps - 4);
    local += 1000 / 30;
    const b = at - (steps - 1 - i) / 30 / 0.5;
    const players: PlayerNow[] = LOOKS.map((look, k) => ({ id: `p${k}`, name: lookAt(look).en, look, e: [1, 0.85, 0.9, 1, 0.8, 0.95][k % 6]!, quiet: false, fan: false, hitAt: 0, goldAt: 0, rating: 4 }));
    show.frame({ scene: "dance", song: SONG, doing: { kind: "move", id }, p: ((b % 8) + 8) % 8, beat: 40 + b, on: 1, hype: 0.7, gold: false, lit: 13, players, star: null, lesson: true, sides: [Number(q.get("left") ?? 0.3), 0], heights: null, local });
  }
  Object.assign(window, { ready: true, level: show.world.level });
})().catch((e) => {
  document.title = String(e);
  console.error(e);
});
