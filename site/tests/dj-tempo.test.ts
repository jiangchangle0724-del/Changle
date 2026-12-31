/*
 * 打碟: how fast each of our songs goes (src/shared/dj/tempos.ts), for the TV's dancer, its lights and the phones' pulse: nearly every one has a number
 * that can be; a slow song is danced to slowly, a party's isn't, a children's isn't a club's; the rooms server answers with them, asking nobody. Another
 * song's, from a catalogue: a very fast one is taken for the slow song it mostly is (src/party/dj/tempo/song.ts).
 * Run with `npx tsx tests/dj-tempo.test.ts`
 */
import { DJ_SONGS } from "../src/data/djSongs";
import { tempoOf } from "../src/shared/dj/tempos";
import { youtube } from "../worker/youtube";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

{
  const has = DJ_SONGS.map((s) => ({ s, t: tempoOf(s[0]) }));
  const none = has.filter((x) => !x.t);
  ok(none.length <= DJ_SONGS.length * 0.03, `${has.length - none.length} of our ${has.length} songs have their tempo (not: ${none.map((x) => x.s[1]).join(", ") || "none"}; a new one's is counted and added there)`);
  const odd = has.filter((x) => x.t && !(x.t.bpm >= 50 && x.t.bpm <= 176 && ["sweet", "party", "club"].includes(x.t.look)));
  ok(!odd.length, `each one that can be, with what it is to dance to (${odd.map((x) => `${x.s[1]} ${x.t!.bpm}`).join(", ") || "all"})`);
  const kinds = (x: (typeof has)[number]) => x.s[3].split(" ");
  ok(has.every((x) => !x.t || !kinds(x).includes("slow") || x.t.look === "sweet"), "a slow song is danced to slowly");
  ok(has.every((x) => !x.t || kinds(x).includes("slow") || !(kinds(x).includes("party") || kinds(x).includes("kpop")) || x.t.look !== "sweet"), "a party's isn't");
  ok(has.every((x) => !x.t || !kinds(x).includes("kids") || x.t.look !== "club"), "and a children's song isn't a club's");
  ok(tempoOf("notOneOfUrs") === null, "one that isn't ours: none");
  const apt = DJ_SONGS.find((s) => s[1] === "APT.")!;
  const was = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = (() => {
    asked++;
    throw new Error("no");
  }) as unknown as typeof fetch;
  const res = await youtube("/yt/bpm", new URL(`https://rooms.changle.ca/api/yt/bpm?id=${apt[0]}`), {}, { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext);
  globalThis.fetch = was;
  const said = (await res!.json()) as { bpm: number; look: string };
  ok(said.bpm === 149 && said.look === "club" && !asked && /max-age=86400/.test(res!.headers.get("Cache-Control") ?? ""), `the rooms server answers for one of ours, asking nobody (APT.: ${JSON.stringify(said)})`);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
