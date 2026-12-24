/**
 * 戏精大赏's narrator, recorded with MiniMax voices (Steve, 2026-12-22, choosing by ear among 最佳称号's:
 * 「中 5 英 3」). This asks for each line once and keeps it as it comes, in voices-raw/<zh|en>/<file>--<line>.mp3;
 * scripts/drama_voice.py makes the game's files from those. The words come from scripts/drama_voice_words.ts.
 *
 * Needs a MiniMax API key and group id from the environment (never in the repository or a chat): run it with
 * the "drama voices" workflow, which has them. It costs Steve's MiniMax balance: ask him first.
 *
 *   npx tsx scripts/drama_voices.ts --list              what has no recording that says its words, and what it would cost
 *   npx tsx scripts/drama_voices.ts                     records those (whole files: a scene's lines share one)
 *   npx tsx scripts/drama_voices.ts --all               records everything again (another voice)
 *   ... --only zh|en   --files a,b,c (show, gala, a scene's id, classic-<id>)   --clips a,b,c (single lines)
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { VOICE } from "../src/data/dramaVoice";
import { stamp } from "../src/data/dramaVoiceWords";
import { BOOK, clipOf, OLD_VOICE, spoken, type Tongue, type VoiceFile } from "./drama_voice_words";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const RAW = join(SITE, "voices-raw");
const API = "https://api.minimax.io/v1/t2a_v2";
const MODEL = process.env.MINIMAX_MODEL || "speech-2.8-hd";

type Voice = { id: string; speed: number; emotion?: string; pitch?: number };
/** the narrator: an old storyteller, and a big jolly host */
const NARRATOR: Record<Tongue, Voice> = { zh: { id: "Chinese (Mandarin)_Humorous_Elder", speed: 1.12 }, en: { id: "English_Jovialman", speed: 1.12 } };
/** the newsboy has a voice of his own (「号外！号外！」) */
const NEWSBOY: Record<Tongue, Voice> = { zh: { id: "Chinese (Mandarin)_Unrestrained_Young_Man", speed: 1.05, emotion: "happy" }, en: { id: "English_Comedian", speed: 1.1, emotion: "happy", pitch: 2 } };
/** Between the acts he's enjoying himself; a story he tells the way it goes (the model hears which). */
const voiceOf = (f: VoiceFile, key: string, lang: Tongue): Voice => (key === "extra" ? NEWSBOY[lang] : f.part === "scenes" ? NARRATOR[lang] : { ...NARRATOR[lang], speed: 1.05, emotion: "happy" });

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const has = (name: string) => process.argv.includes(name);
/** characters as MiniMax bills them: a Chinese one is two */
const counted = (s: string) => [...s.replace(/<#[\d.]+#>/g, "")].reduce((n, c) => n + (/\p{Script=Han}/u.test(c) ? 2 : 1), 0);

/** Whether the game's file already says these words. */
function recorded(f: VoiceFile, lang: Tongue): boolean {
  const t = VOICE[lang];
  if (OLD_VOICE[lang].includes(f.file)) return false;
  if (f.part !== "scenes") return f.lines.every((l) => t[f.part as "show" | "gala"][l.key]);
  const had = t.scenes[f.file];
  return !!had && f.lines.every((l) => had.includes(stamp(l.words[lang])));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let billed = 0;

async function speak(text: string, v: Voice, lang: Tongue): Promise<Buffer> {
  const key = process.env.MINIMAX_API_KEY;
  const group = process.env.MINIMAX_GROUP_ID;
  if (!key || !group) throw new Error("set MINIMAX_API_KEY and MINIMAX_GROUP_ID (the workflow does)");
  for (let turn = 1; ; turn++) {
    const res = await fetch(`${API}?GroupId=${group}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        text,
        stream: false,
        voice_setting: { voice_id: v.id, speed: v.speed, vol: 1, pitch: v.pitch ?? 0, ...(v.emotion ? { emotion: v.emotion } : {}) },
        audio_setting: { sample_rate: 32000, bitrate: 128000, format: "mp3", channel: 1 },
        language_boost: lang === "zh" ? "Chinese" : "English",
      }),
      signal: AbortSignal.timeout(90_000),
    }).catch((e: unknown) => ({ ok: false, status: 0, json: async () => ({ base_resp: { status_code: 1002, status_msg: String(e) } }) }));
    const said = (await res.json().catch(() => ({}))) as { data?: { audio?: string }; extra_info?: { usage_characters?: number }; base_resp?: { status_code?: number; status_msg?: string } };
    const code = said.base_resp?.status_code ?? (res.ok ? 0 : res.status);
    if (code === 0 && said.data?.audio) {
      billed += said.extra_info?.usage_characters ?? 0;
      return Buffer.from(said.data.audio, "hex");
    }
    // 1002 and 1039: too many a minute; 1000, 1001 and 5xx: theirs, for now
    if (turn < 9 && ([1000, 1001, 1002, 1024, 1033, 1039].includes(code) || code >= 500)) {
      await sleep(4000 * turn);
      continue;
    }
    throw new Error(`MiniMax said ${code} ${said.base_resp?.status_msg ?? ""}`);
  }
}

async function main() {
  const only = arg("--only") as Tongue | undefined;
  const files = arg("--files")?.split(",");
  const clips = arg("--clips")?.split(",");
  const want = (only ? [only] : (["zh", "en"] as const)).flatMap((lang) =>
    // (不 NG 挑战's director isn't MiniMax's: drama_voice_words.ts)
    BOOK.filter((f) => f.part !== "ng" && (clips ? true : files ? files.includes(f.file) : has("--all") || !recorded(f, lang))).flatMap((f) =>
      f.lines
        .map((l) => ({ lang, name: clipOf(f.file, l.key), text: spoken(l, lang), v: voiceOf(f, l.key, lang) }))
        .filter((l) => (clips ? clips.includes(l.name) : true)),
    ),
  );
  const n = want.reduce((sum, l) => sum + counted(l.text), 0);
  console.log(`${want.length} lines to record, about ${n} characters as MiniMax counts them (US$${((n / 1e6) * 100).toFixed(2)} at $100 a million)`);
  if (has("--list")) {
    for (const l of want) console.log(`${l.lang}/${l.name}  ${l.text}`);
    return;
  }
  const queue = want.map((l) => ({ ...l, to: join(RAW, l.lang, `${l.name}.mp3`) })).filter((l) => !existsSync(l.to));
  const failed: string[] = [];
  let done = 0;
  // (three at a time: about as many a minute as the account may ask for)
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let l = queue.shift(); l; l = queue.shift()) {
        try {
          const mp3 = await speak(l.text, l.v, l.lang);
          mkdirSync(dirname(l.to), { recursive: true });
          writeFileSync(l.to, mp3);
          if (++done % 50 === 0) console.log(`${done} done, ${queue.length} to go, ${billed} characters`);
        } catch (e) {
          failed.push(`${l.lang}/${l.name}: ${e instanceof Error ? e.message : String(e)}`);
          // (no balance, or no such voice: the rest would say the same)
          if (/ (1008|2013|2054|1004) /.test(String(e))) queue.length = 0;
        }
      }
    }),
  );
  console.log(`${done} recorded, billed ${billed} characters`);
  if (failed.length) {
    console.error(`${failed.length} not recorded:\n${failed.join("\n")}`);
    process.exitCode = 1;
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
