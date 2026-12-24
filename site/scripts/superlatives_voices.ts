/**
 * 最佳称号's host, recorded with MiniMax voices (Steve, 2026-12-22): every title in the deck and what the
 * host says between them, in both languages, into public/sounds/superlatives/<zh|en>/<name>.mp3. The words
 * come from src/data/superlatives.ts and src/party/superlatives/lines.ts themselves, and so do the names.
 *
 * Needs a MiniMax API key and group id from the environment (never in the repository or a chat): run it with
 * the "superlatives voices" workflow, which has them. It costs Steve's MiniMax balance: ask him first.
 *
 *   npx tsx scripts/superlatives_voices.ts --list             what is missing, and how many characters it is (asks for nothing)
 *   npx tsx scripts/superlatives_voices.ts --try              a few lines in each voice on the short list, into voices-try/
 *   npx tsx scripts/superlatives_voices.ts                    records what is missing
 *   npx tsx scripts/superlatives_voices.ts --all              records everything again (another voice)
 *   npx tsx scripts/superlatives_voices.ts --unread           writes src/party/superlatives/unread.ts from the files that are here (after unpacking a run's)
 *   ... --only zh|en   --zh-voice ID   --en-voice ID   --names a,b,c (these recordings again)
 *
 * ffmpeg takes the silence off both ends and brings every line to the same loudness.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TITLES } from "../src/data/superlatives";
import { HOST, nameOf, type Tongue } from "../src/party/superlatives/lines";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(SITE, "public", "sounds", "superlatives");
const TRY = join(SITE, "voices-try");
const API = "https://api.minimax.io/v1/t2a_v2";
const MODEL = process.env.MINIMAX_MODEL || "speech-2.8-hd";
const VOICE: Record<Tongue, string> = { zh: "Chinese (Mandarin)_Male_Announcer", en: "English_magnetic_voiced_man" };
/** who tried out for it */
const SHORTLIST: Record<Tongue, string[]> = {
  zh: ["Chinese (Mandarin)_Male_Announcer", "Chinese (Mandarin)_Gentleman", "Chinese (Mandarin)_News_Anchor", "Chinese (Mandarin)_Unrestrained_Young_Man", "Chinese (Mandarin)_Humorous_Elder"],
  en: ["English_magnetic_voiced_man", "English_compelling_lady1", "English_Jovialman", "English_Comedian"],
};
const NUMBERS: Record<Tongue, string[]> = { zh: ["一号", "二号", "三号", "四号", "五号", "六号"], en: ["One", "Two", "Three", "Four", "Five", "Six"] };
const AUDITION: Record<Tongue, string> = {
  zh: "下一个奖！最可能把手机掉进马桶！得奖的是……",
  en: "Next award! Most Likely to Drop Their Phone in the Toilet! And the award goes to...",
};
/** the loudness every line is brought to (mean, dBFS), as limbo's voices */
const LEVEL = -15;

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const has = (name: string) => process.argv.includes(name);

/** a laugh in the voice, where the model can do one */
const laugh = (how: "laughs" | "chuckle") => (MODEL.includes("2.8") ? `(${how})` : "");

/** Lines said a little differently from how they are written: a breath before the punch line, a question asked as one. */
const SAID: Record<string, string> = {
  "群发“睡了吗”": "群发，睡了吗？",
  "从“你好”到回家只要一小时": "从你好，到回家，只要一小时！",
  "和前任再睡“最后一次”": "和前任再睡，最后一次！",
  "把炮友存成“水电师傅”": "把炮友存成……水电师傅！",
  "资深足控": "资深，足控！",
  "Wreck Beach 全裸常客": "Wreck Beach，(quan2)裸常客！",
  '"Want to Come Up for Some Water?"': "Want to come up for some water?",
  "Looks Innocent. Is Not.": "Looks innocent... Is not!",
  "Lonely When It Rains (So, Always)": "Lonely when it rains... So, always!",
  'Saved Their Fling as "Plumber"': "Saved their fling as... Plumber!",
  "Switches Languages in Bed": "Switches languages... in bed!",
};

/** What the voice is given to read: a title is called out, and spelled the way it is said. */
export function spoken(line: string, lang: Tongue): string {
  if (SAID[line]) return SAID[line];
  let s = line;
  if (/一点都不意外|No surprise there/.test(s)) return s + laugh("laughs");
  // (a syllable in brackets is how the character it stands for is said: 卷 is a noun here, a drink is mixed, not moved)
  if (lang === "zh") for (const [w, how] of [["卷王", "(juan3)王"], ["调酒", "(tiao2)酒"], ["当水喝", "(dang4)水喝"], ["全倒了", "全(dao3)了"], ["交差", "交(chai1)"], ["种草莓", "(zhong4)草莓"], ["写成长篇", "写成(chang2)篇"], ["打过分", "打过(fen1)"], ["背上", "(bei4)上"], ["十级", "十(ji2)"]]) s = s.replace(w, how);
  if (lang === "zh") s = s.replace(/\s*TA/g, "他").replace("（你懂的）", `……${laugh("chuckle")}你懂的`).replace(/[“”]/g, "");
  else
    s = s
      .replace("2 a.m.", "two in the morning")
      .replace("60-Second", "Sixty-Second")
      .replace("40 Minutes", "Forty Minutes")
      .replace("T&T", "T and T")
      .replace(" (Allegedly)", `... ${laugh("chuckle")} Allegedly`);
  return /[！？!?…]$|\.\.\.$/.test(s) ? s : s + (lang === "zh" ? "！" : "!");
}

/** characters as MiniMax bills them: a Chinese one is two */
export const counted = (s: string) => [...s].reduce((n, c) => n + (/\p{Script=Han}/u.test(c) ? 2 : 1), 0);

type Line = { lang: Tongue; line: string; name: string; file: string };
function everyLine(): Line[] {
  const all: Line[] = [];
  for (const lang of ["zh", "en"] as const) {
    const lines = [...Object.values(HOST).flat(), ...TITLES].map((t) => t[lang]);
    for (const line of new Set(lines)) all.push({ lang, line, name: nameOf(line), file: join(OUT, lang, `${nameOf(line)}.mp3`) });
  }
  const twice = all.filter((a, i) => all.findIndex((b) => b.file === a.file) !== i);
  if (twice.length) throw new Error(`two lines have one name: ${twice.map((x) => x.line).join(", ")}`);
  return all;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let billed = 0;

async function speak(text: string, voice: string, lang: Tongue, style: { speed?: number; emotion?: string } = {}): Promise<Buffer> {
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
        voice_setting: { voice_id: voice, speed: style.speed ?? 1, vol: 1, pitch: 0, emotion: style.emotion ?? "happy" },
        audio_setting: { sample_rate: 32000, bitrate: 128000, format: "mp3", channel: 1 },
        language_boost: lang === "zh" ? "Chinese" : "English",
      }),
      signal: AbortSignal.timeout(60_000),
    }).catch((e: unknown) => ({ ok: false, status: 0, json: async () => ({ base_resp: { status_code: 1002, status_msg: String(e) } }) }));
    const said = (await res.json().catch(() => ({}))) as { data?: { audio?: string }; extra_info?: { usage_characters?: number }; base_resp?: { status_code?: number; status_msg?: string } };
    const code = said.base_resp?.status_code ?? (res.ok ? 0 : res.status);
    if (code === 0 && said.data?.audio) {
      billed += said.extra_info?.usage_characters ?? 0;
      return Buffer.from(said.data.audio, "hex");
    }
    // 1002 and 1039: too many a minute; 1000, 1001 and 5xx: theirs, for now
    if (turn < 7 && ([1000, 1001, 1002, 1024, 1033, 1039].includes(code) || code >= 500)) {
      await sleep(4000 * turn);
      continue;
    }
    throw new Error(`MiniMax said ${code} ${said.base_resp?.status_msg ?? ""} for ${text}`);
  }
}

const ffmpeg = (args: string[]) => spawnSync("ffmpeg", ["-hide_banner", "-nostdin", ...args], { encoding: "utf8" });
const TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse";

/** Silence off both ends, every line as loud as the next, small enough to fetch while a sign comes down. */
function finish(mp3: Buffer, to: string) {
  const dir = mkdtempSync(join(tmpdir(), "voice-"));
  try {
    const a = join(dir, "a.mp3");
    const b = join(dir, "b.wav");
    writeFileSync(a, mp3);
    if (ffmpeg(["-v", "error", "-y", "-i", a, "-af", TRIM, b]).status !== 0) throw new Error("ffmpeg couldn't trim it");
    const mean = Number(/mean_volume:\s*(-?[\d.]+) dB/.exec(ffmpeg(["-i", b, "-af", "volumedetect", "-f", "null", "-"]).stderr)?.[1] ?? LEVEL);
    mkdirSync(dirname(to), { recursive: true });
    const r = ffmpeg(["-v", "error", "-y", "-i", b, "-af", `volume=${(LEVEL - mean).toFixed(2)}dB,alimiter=limit=0.89:level=false,apad=pad_dur=0.05`, "-ac", "1", "-ar", "32000", "-codec:a", "libmp3lame", "-b:a", "64k", to]);
    if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr.slice(0, 200)}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The titles that have no recording, for the host to know (he bleeps an 18+ one, and leaves the others to the table). */
function writeUnread() {
  const none = (lang: Tongue) =>
    everyLine()
      .filter((l) => l.lang === lang && !existsSync(l.file))
      .map((l) => JSON.stringify(l.name))
      .join(", ");
  writeFileSync(
    join(SITE, "src", "party", "superlatives", "unread.ts"),
    `/**
 * Written by scripts/superlatives_voices.ts --unread: the titles nobody has recorded, or that MiniMax wouldn't
 * say, by what the recording would be called (nameOf in lines.ts). tests/superlatives-host.test.ts keeps it true.
 */
export const UNREAD: Record<"zh" | "en", readonly string[]> = {
  zh: [${none("zh")}],
  en: [${none("en")}],
};
`,
  );
}

async function main() {
  if (has("--unread")) return writeUnread();
  const only = arg("--only") as Tongue | undefined;
  const langs = only ? [only] : (["zh", "en"] as const);
  if (has("--try")) {
    for (const lang of langs)
      for (const [i, voice] of SHORTLIST[lang].entries()) {
        finish(await speak(`${NUMBERS[lang][i]}。${AUDITION[lang]}`, voice, lang), join(TRY, `${lang}-${i + 1}.mp3`));
        console.log(`${lang} ${i + 1} ${voice}`);
      }
    console.log(`billed ${billed} characters`);
    return;
  }
  const again = arg("--names")?.split(",");
  const want = everyLine().filter((l) => langs.includes(l.lang) && (again ? again.includes(l.name) : has("--all") || !existsSync(l.file)));
  const n = want.reduce((sum, l) => sum + counted(spoken(l.line, l.lang)), 0);
  console.log(`${want.length} to record, about ${n} characters as MiniMax counts them (US$${((n / 1e6) * 100).toFixed(2)} at $100 a million)`);
  if (has("--list")) {
    for (const l of want) console.log(`${l.lang}/${l.name}  ${l.line}${spoken(l.line, l.lang) === l.line ? "" : `   (said: ${spoken(l.line, l.lang)})`}`);
    return;
  }
  const voices: Record<Tongue, string> = { zh: arg("--zh-voice") || VOICE.zh, en: arg("--en-voice") || VOICE.en };
  const queue = [...want];
  const failed: string[] = [];
  // (three at a time: about as many a minute as the account may ask for)
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let l = queue.shift(); l; l = queue.shift()) {
        try {
          finish(await speak(spoken(l.line, l.lang), voices[l.lang], l.lang), l.file);
          console.log(`${l.lang}/${l.name}  ${l.line}`);
        } catch (e) {
          failed.push(`${l.lang}/${l.name} ${l.line}: ${e instanceof Error ? e.message : String(e)}`);
          // (no balance, or no such voice: the rest would say the same)
          if (/ (1008|2013|2054|1004) /.test(String(e))) queue.length = 0;
        }
      }
    }),
  );
  mkdirSync(OUT, { recursive: true });
  const readme = join(OUT, "README.md");
  const before = existsSync(readme) ? readFileSync(readme, "utf8") : "";
  const by = (lang: Tongue) => (langs.includes(lang) ? voices[lang] : (new RegExp(`${lang}: \`([^\`]+)\``).exec(before)?.[1] ?? "?"));
  writeFileSync(readme, `# 最佳称号的主持人 / The awards night's host\n\nMade by \`site/scripts/superlatives_voices.ts\` with MiniMax \`${MODEL}\` (zh: \`${by("zh")}\`, en: \`${by("en")}\`). Each file is named by its words (\`nameOf\` in \`site/src/party/superlatives/lines.ts\`). A new title has no recording until the script has run again; until then it isn't read out.\n`);
  console.log(`billed ${billed} characters`);
  if (failed.length) {
    console.error(`${failed.length} not recorded:\n${failed.join("\n")}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  });
