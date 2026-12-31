/**
 * The 弹幕 with a voice (src/shared/loud.ts, VOICED), recorded with MiniMax voices: Steve asked for them himself, 2026-12-25:
 * 「也设计一系列有趣的带声音有趣搞怪的弹幕，用minimax去录音」. One file a line into voices-raw/loud/<zh|en>/<id>.wav;
 * scripts/loud_voice.py makes the site's own of them.
 *
 * Needs a MiniMax API key and group id from the environment (never in the repository or a chat): run it with the "loud
 * voices" workflow, which has them. It costs Steve's MiniMax balance: for more than these lines ask him first.
 *
 *   npx tsx scripts/loud_voices.ts --list                   how many characters it is (asks for nothing)
 *   npx tsx scripts/loud_voices.ts --voices                 every voice this account has (free)
 *   npx tsx scripts/loud_voices.ts --take zh,en             every line in its own voice
 *   ... --names case,rat    only these
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { VOICED } from "../src/shared/loud";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "voices-raw", "loud");
const API = "https://api.minimax.io/v1";
type Tongue = "zh" | "en";
type Emotion = "happy" | "sad" | "angry" | "fearful" | "disgusted" | "surprised" | "calm";
/** who says it, and how; `say`: the words as they are to be read, where that isn't how they're written */
type Take = { id: string; speed?: number; pitch?: number; emotion?: Emotion; say?: string };

const ZH = {
  uncle: "Chinese (Mandarin)_Humorous_Elder",
  announcer: "Chinese (Mandarin)_Male_Announcer",
  lad: "Chinese (Mandarin)_Unrestrained_Young_Man",
  gent: "Chinese (Mandarin)_Gentleman",
  auntie: "Chinese (Mandarin)_Kind-hearted_Antie",
  friend: "Chinese (Mandarin)_Stubborn_Friend",
  miss: "Arrogant_Miss",
  girl: "Chinese (Mandarin)_Crisp_Girl",
  lady: "Chinese (Mandarin)_Sweet_Lady",
  bashful: "Chinese (Mandarin)_BashfulGirl",
  imp: "Chinese (Mandarin)_Cute_Spirit",
  robot: "Robot_Armor",
};
const EN = {
  jovial: "English_Jovialman",
  comic: "English_Comedian",
  host: "English_magnetic_voiced_man",
  aussie: "English_Aussie_Bloke",
  boss: "English_MatureBoss",
  queen: "English_ImposingManner",
  bright: "English_radiant_girl",
  playful: "English_PlayfulGirl",
  whim: "English_WhimsicalGirl",
  upset: "English_UpsetGirl",
  stressed: "English_StressedLady",
  teen: "English_SadTeen",
  warrior: "English_PassionateWarrior",
  deep: "English_ManWithDeepVoice",
  gentleman: "English_Deep-VoicedGentleman",
  teller: "English_CaptivatingStoryteller",
  robot: "Robot_Armor",
};

const CAST: Record<string, Record<Tongue, Take>> = {
  case: { zh: { id: ZH.uncle, speed: 1.12, emotion: "happy" }, en: { id: EN.jovial, speed: 1.1, emotion: "happy" } },
  thatsall: { zh: { id: ZH.friend, speed: 0.95, say: "就这？……就这？(chuckle)" }, en: { id: EN.comic, speed: 0.95, say: "That's it? ... That's all? (chuckle)" } },
  lalala: { zh: { id: ZH.girl, speed: 1.3, emotion: "angry" }, en: { id: EN.playful, speed: 1.25, emotion: "angry" } },
  forreal: { zh: { id: ZH.imp, speed: 1.1, emotion: "surprised" }, en: { id: EN.whim, speed: 1.1, emotion: "surprised" } },
  rat: { zh: { id: ZH.gent, speed: 1.2, emotion: "fearful" }, en: { id: EN.host, speed: 1.2, emotion: "fearful" } },
  excuse: { zh: { id: ZH.miss, speed: 0.92, emotion: "disgusted" }, en: { id: EN.queen, speed: 0.92, emotion: "disgusted" } },
  backoff: { zh: { id: ZH.auntie, speed: 1.25, emotion: "angry" }, en: { id: EN.boss, speed: 1.2, emotion: "angry" } },
  guys: { zh: { id: ZH.girl, speed: 1.05, emotion: "surprised" }, en: { id: EN.bright, speed: 1.0, emotion: "surprised" } },
  melon: { zh: { id: ZH.uncle, speed: 0.95, say: "这瓜……保熟吗？" }, en: { id: EN.aussie, speed: 0.98 } },
  spare: { zh: { id: ZH.lad, speed: 1.2, emotion: "fearful" }, en: { id: EN.teen, speed: 1.15, emotion: "fearful" } },
  takeoff: { zh: { id: ZH.lad, speed: 1.08, emotion: "happy" }, en: { id: EN.aussie, speed: 1.1, emotion: "happy" } },
  first: { zh: { id: ZH.uncle, speed: 1.05, emotion: "happy", say: "我先干了……你们，随意！(laughs)" }, en: { id: EN.jovial, speed: 1.02, emotion: "happy", say: "I drink first... You do whatever! (laughs)" } },
  luck: { zh: { id: ZH.robot, speed: 1.0 }, en: { id: EN.robot, speed: 1.0 } },
  danger: { zh: { id: ZH.announcer, speed: 1.12 }, en: { id: EN.host, speed: 1.1 } },
  granted: { zh: { id: ZH.gent, speed: 0.8, pitch: -2, say: "朕……准了。" }, en: { id: EN.gentleman, speed: 0.85 } },
  brothers: { zh: { id: ZH.uncle, speed: 1.2, emotion: "angry" }, en: { id: EN.deep, speed: 1.12, emotion: "angry" } },
  teacher: { zh: { id: ZH.friend, speed: 1.15, emotion: "fearful" }, en: { id: EN.teen, speed: 1.12, emotion: "fearful" } },
  innocent: { zh: { id: ZH.lady, speed: 0.95, emotion: "sad", say: "冤枉啊……大人！" }, en: { id: EN.stressed, speed: 1.0, emotion: "sad" } },
  wrong: { zh: { id: ZH.announcer, speed: 1.05, emotion: "happy", say: "恭喜你！……答错了！" }, en: { id: EN.host, speed: 1.05, emotion: "happy", say: "Congratulations! ... Wrong answer!" } },
  pens: { zh: { id: ZH.auntie, speed: 1.15, emotion: "angry" }, en: { id: EN.boss, speed: 1.1, emotion: "angry" } },
  steady: { zh: { id: ZH.lad, speed: 1.0, say: "稳住……稳住……我们能赢！" }, en: { id: EN.warrior, speed: 1.0 } },
  run: { zh: { id: ZH.imp, speed: 1.3, emotion: "fearful" }, en: { id: EN.playful, speed: 1.28, emotion: "fearful" } },
  hehe: { zh: { id: ZH.uncle, speed: 0.9, say: "嘿嘿嘿……(laughs)" }, en: { id: EN.teller, speed: 0.9, say: "Heh heh heh... (laughs)" } },
  quit: { zh: { id: ZH.bashful, speed: 1.05, emotion: "sad", say: "呜呜呜……我不玩了！" }, en: { id: EN.upset, speed: 1.05, emotion: "sad" } },
};

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const has = (name: string) => process.argv.includes(name);
const split = (s?: string) => (s ? s.split(",").map((x) => x.trim()) : []);
const read = (id: string, lang: Tongue) => CAST[id][lang].say ?? VOICED.find((v) => v.id === id)![lang];
/** characters as MiniMax bills them: a Chinese one is two */
const counted = (s: string) => [...s].reduce((n, c) => n + (/\p{Script=Han}/u.test(c) ? 2 : 1), 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let billed = 0;

async function ask(path: string, body: unknown): Promise<Record<string, unknown>> {
  const key = process.env.MINIMAX_API_KEY;
  const group = process.env.MINIMAX_GROUP_ID;
  if (!key || !group) throw new Error("set MINIMAX_API_KEY and MINIMAX_GROUP_ID (the workflow does)");
  for (let turn = 1; ; turn++) {
    const res = await fetch(`${API}/${path}?GroupId=${group}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    }).catch((e: unknown) => ({ ok: false, status: 0, json: async () => ({ base_resp: { status_code: 1002, status_msg: String(e) } }) }));
    const said = (await res.json().catch(() => ({}))) as Record<string, unknown> & { base_resp?: { status_code?: number; status_msg?: string } };
    const code = said.base_resp?.status_code ?? (res.ok ? 0 : res.status);
    if (code === 0) return said;
    // 1002 and 1039: too many a minute; 1000, 1001 and 5xx: theirs, for now
    if (turn < 6 && ([1000, 1001, 1002, 1024, 1033, 1039].includes(code) || code >= 5000 || (code >= 500 && code < 600))) {
      await sleep(4000 * turn);
      continue;
    }
    throw new Error(`MiniMax said ${code} ${said.base_resp?.status_msg ?? ""}`);
  }
}

async function record(id: string, lang: Tongue) {
  const p = CAST[id][lang];
  const said = await ask("t2a_v2", {
    model: "speech-2.8-hd",
    text: read(id, lang),
    stream: false,
    voice_setting: { voice_id: p.id, speed: p.speed ?? 1, vol: 1, pitch: p.pitch ?? 0, ...(p.emotion ? { emotion: p.emotion } : {}) },
    audio_setting: { sample_rate: 32000, format: "wav", channel: 1 },
    language_boost: lang === "zh" ? "Chinese" : "English",
  });
  const sound = (said.data as { audio?: string } | undefined)?.audio;
  if (!sound) throw new Error("nothing came back");
  const extra = said.extra_info as { usage_characters?: number } | undefined;
  billed += extra?.usage_characters ?? 0;
  mkdirSync(join(OUT, lang), { recursive: true });
  writeFileSync(join(OUT, lang, `${id}.wav`), Buffer.from(sound, "hex"));
  console.log(`${lang}/${id}  ${p.id}  ${read(id, lang)}  (${extra?.usage_characters ?? "?"})`);
}

async function main() {
  const ids = VOICED.map((v) => v.id);
  const lost = [...ids.filter((id) => !CAST[id]), ...Object.keys(CAST).filter((id) => !ids.includes(id))];
  if (lost.length) throw new Error(`not the same lines as on the screen: ${lost.join(", ")}`);
  if (has("--voices")) {
    const all = await ask("get_voice", { voice_type: "system" });
    const mine = new Set(Object.values(CAST).flatMap((c) => [c.zh.id, c.en.id]));
    for (const v of (all.system_voice ?? []) as { voice_id: string; voice_name?: string; description?: string[] }[])
      if (mine.delete(v.voice_id) || !/^(Japanese|Korean|Spanish|Portuguese|French|German|Russian|Italian|Arabic|Turkish|Dutch|Vietnamese|Indonesian|Thai|Polish|Romanian|greek|czech|finnish|hindi)/i.test(v.voice_id)) console.log(`${v.voice_id} | ${v.voice_name ?? ""} | ${(v.description ?? []).join(" ")}`);
    console.log(mine.size ? `NOT THERE: ${[...mine].join(", ")}` : "every voice in the cast is there");
    return;
  }
  const langs = split(arg("--take")).filter((l): l is Tongue => l === "zh" || l === "en");
  const names = split(arg("--names"));
  const want = (langs.length ? langs : (["zh", "en"] as const)).flatMap((lang) => (names.length ? names : ids).map((id) => ({ id, lang })));
  const n = want.reduce((sum, w) => sum + counted(read(w.id, w.lang)), 0);
  console.log(`${want.length} lines, about ${n} characters as MiniMax counts them (US$${((n / 1e6) * 100).toFixed(3)} at $100 a million)`);
  if (has("--list")) return;
  if (!langs.length) throw new Error("say --take zh,en: it costs money");
  const queue = [...want];
  const failed: string[] = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let w = queue.shift(); w; w = queue.shift()) {
        try {
          await record(w.id, w.lang);
        } catch (e) {
          failed.push(`${w.lang}/${w.id}: ${e instanceof Error ? e.message : String(e)}`);
          // (no balance: the rest would say the same)
          if (/ (1008|1004) /.test(String(e))) queue.length = 0;
        }
      }
    }),
  );
  console.log(`billed ${billed} characters`);
  if (failed.length) {
    console.error(`${failed.length} not recorded:\n${failed.join("\n")}`);
    process.exitCode = 1;
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
