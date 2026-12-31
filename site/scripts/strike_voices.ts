/*
 * 趁热打铁's caller and the people round its table, recorded with MiniMax voices (Steve, 2026-12-26: 「用minimax录制声音播报之类的也放进去」).
 * What they say is in src/party/strike/lines.ts. It needs MINIMAX_API_KEY and MINIMAX_GROUP_ID from the environment, which
 * only GitHub has: the workflow "strike voices" runs this and keeps the recordings for scripts/strike_voice.py.
 *   npx tsx scripts/strike_voices.ts --list             how many characters, asks for nothing
 *   npx tsx scripts/strike_voices.ts --take             every line, in the voice chosen for each language
 *   npx tsx scripts/strike_voices.ts --try              the short list: every voice says its number and five lines
 *   npx tsx scripts/strike_voices.ts --crowd            the crowd's words, by many voices
 *   ... --only zh|en   --names go,save   --takes 3   --slower 0.1      some of them, three times over, more slowly
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CROWD, LINES, SPOKEN } from "../src/party/strike/lines";

type Lang = "zh" | "en";
type Way = { speed: number; emotion: string };
const OUT = "voices-raw/strike";
const API = "https://api.minimax.io/v1";
const MODEL = "speech-2.8-hd";
const VOICE: Record<Lang, string> = { zh: "Chinese (Mandarin)_Humorous_Elder", en: "English_Jovialman" };
const TRY: Record<Lang, string[]> = {
  zh: ["Chinese (Mandarin)_Humorous_Elder", "Chinese (Mandarin)_Unrestrained_Young_Man", "Chinese (Mandarin)_Male_Announcer", "Chinese (Mandarin)_Stubborn_Friend", "English_PassionateWarrior"],
  en: ["English_Jovialman", "English_PassionateWarrior", "English_ManWithDeepVoice", "English_Aussie_Bloke", "English_Debator"],
};
const TRY_LINES = ["go", "gold", "save", "s3", "nian"];
const NUMBER: Record<Lang, string[]> = { zh: ["一号。", "二号。", "三号。", "四号。", "五号。"], en: ["Number one.", "Number two.", "Number three.", "Number four.", "Number five."] };
const PEOPLE: Record<Lang, string[]> = {
  zh: ["Humorous_Elder", "Unrestrained_Young_Man", "Stubborn_Friend", "Kind-hearted_Antie", "Crisp_Girl", "Southern_Young_Man", "Cute_Spirit", "Straightforward_Boy"].map((v) => `Chinese (Mandarin)_${v}`),
  en: ["Jovialman", "PassionateWarrior", "Aussie_Bloke", "radiant_girl", "Upbeat_Woman", "PlayfulGirl", "FriendlyPerson", "Comedian"].map((v) => `English_${v}`),
};
/** How each kind of line is said. */
const WAY: Record<string, Way> = {
  calm: { speed: 1.08, emotion: "happy" },
  up: { speed: 1.08, emotion: "happy" },
  wild: { speed: 1.02, emotion: "surprised" },
  low: { speed: 1.02, emotion: "sad" },
  count: { speed: 1.0, emotion: "happy" },
};

const arg = (n: string) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined);
const has = (n: string) => process.argv.includes(n);
const langs = (["zh", "en"] as const).filter((l) => !arg("--only") || arg("--only") === l);
const names = arg("--names")?.split(",");
const takes = Number(arg("--takes") ?? 1);
const slower = Number(arg("--slower") ?? 0);
const counted = (s: string) => [...s].reduce((n, c) => n + (/\p{Script=Han}/u.test(c) ? 2 : 1), 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let billed = 0;

async function speak(lang: Lang, voice: string, text: string, way: Way): Promise<Buffer> {
  const { MINIMAX_API_KEY: key, MINIMAX_GROUP_ID: group } = process.env;
  if (!key || !group) throw new Error("MINIMAX_API_KEY and MINIMAX_GROUP_ID are missing (the workflow has them)");
  for (let turn = 1; ; turn++) {
    let said: { base_resp?: { status_code?: number; status_msg?: string }; data?: { audio?: string }; extra_info?: { usage_characters?: number } };
    try {
      const res = await fetch(`${API}/t2a_v2?GroupId=${group}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(60_000),
        body: JSON.stringify({
          model: MODEL,
          text,
          stream: false,
          voice_setting: { voice_id: voice, speed: way.speed, vol: 1, pitch: 0, emotion: way.emotion },
          audio_setting: { sample_rate: 32_000, format: "wav", channel: 1 },
          language_boost: lang === "zh" ? "Chinese" : "English",
        }),
      });
      said = await res.json().catch(() => ({ base_resp: { status_code: res.status } }));
    } catch (e) {
      said = { base_resp: { status_code: 1002, status_msg: String(e) } };
    }
    const code = said.base_resp?.status_code ?? 0;
    if (code === 0 && said.data?.audio) {
      billed += said.extra_info?.usage_characters ?? 0;
      return Buffer.from(said.data.audio, "hex");
    }
    // (busy, or too many at once: again a little later)
    if (turn < 7 && (code === 0 || code >= 500 || [1000, 1001, 1002, 1024, 1033, 1039].includes(code))) {
      await sleep(4000 * turn);
      continue;
    }
    throw new Error(`MiniMax said ${code} ${said.base_resp?.status_msg ?? ""}`);
  }
}

async function main() {
  const want: { file: string; lang: Lang; voice: string; text: string; way: Way }[] = [];
  const says = (id: string, l: Lang) => LINES[id][l === "zh" ? 0 : 1];
  for (const l of langs) {
    if (has("--take"))
      for (const [id, [, , how]] of Object.entries(LINES)) {
        if (names && !names.includes(id)) continue;
        for (let t = 0; t < takes; t++)
          want.push({ file: `take/${l}/${id}${takes > 1 ? `~${t}` : ""}`, lang: l, voice: VOICE[l], text: (SPOKEN[l] as Record<string, string>)[id] ?? says(id, l), way: { ...WAY[how], speed: Number((WAY[how].speed - slower - 0.05 * t).toFixed(2)) } });
      }
    if (has("--try"))
      TRY[l].forEach((voice, i) => {
        want.push({ file: `try/${l}/${i + 1}-0`, lang: l, voice, text: NUMBER[l][i], way: WAY.calm });
        TRY_LINES.forEach((id, k) => want.push({ file: `try/${l}/${i + 1}-${k + 1}`, lang: l, voice, text: says(id, l), way: WAY[LINES[id][2]] }));
      });
    if (has("--crowd"))
      for (const [id, pair] of Object.entries(CROWD))
        PEOPLE[l].forEach((voice, i) => want.push({ file: `crowd/${l}/${id}-${i}`, lang: l, voice, text: pair[l === "zh" ? 0 : 1], way: { speed: 0.95, emotion: id === "aiya" ? "sad" : id === "wa" ? "surprised" : "happy" } }));
  }
  const n = want.reduce((s, w) => s + counted(w.text), 0);
  console.log(`${want.length} recordings, about ${n} characters as MiniMax counts them (US$${((n / 1e6) * 100).toFixed(3)} at $100 a million)`);
  if (has("--list")) return;
  const failed: string[] = [];
  const index: Record<string, { lang: Lang; text: string; voice: string }> = {};
  const queue = [...want];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let w = queue.shift(); w; w = queue.shift())
        try {
          const wav = await speak(w.lang, w.voice, w.text, w.way);
          const to = join(OUT, `${w.file}.wav`);
          mkdirSync(dirname(to), { recursive: true });
          writeFileSync(to, wav);
          index[w.file] = { lang: w.lang, text: w.text, voice: w.voice };
          console.log(w.file, "|", w.voice, "|", w.text);
        } catch (e) {
          failed.push(`${w.file}: ${(e as Error).message}`);
          if (/ (1008|1004) /.test((e as Error).message)) queue.length = 0; // (no money, or no key: the rest won't do better)
        }
    }),
  );
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "index.json"), JSON.stringify(index, null, 1));
  console.log(`billed ${billed} characters`);
  if (failed.length) {
    console.error(`${failed.length} not recorded:\n${failed.join("\n")}`);
    process.exitCode = 1;
  }
}
void main();
