// 趁热打铁's announcer and its crowd, recorded with MiniMax voices (Steve, 2026-12-26: 「用minimax录制声音播报之类的也放进去」).
// Needs MINIMAX_API_KEY and MINIMAX_GROUP_ID from the environment (never in the repository or a chat).
//   node voice/record.mjs --list            how many characters, asks for nothing
//   node voice/record.mjs --take            every line in the voice chosen for each language
//   node voice/record.mjs --try             the short list: every voice says its number and five lines
//   node voice/record.mjs --crowd           the crowd's words, by many voices
//   ... --only zh|en   --names go,save   --takes 3   --slower 0.1      some of them, three times over, more slowly
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CROWD, LINES, SPOKEN } from "../lines.js";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "raw"), API = "https://api.minimax.io/v1", MODEL = "speech-2.8-hd";
const VOICE = { zh: "Chinese (Mandarin)_Humorous_Elder", en: "English_Jovialman" };
const TRY = {
  zh: ["Chinese (Mandarin)_Humorous_Elder", "Chinese (Mandarin)_Unrestrained_Young_Man", "Chinese (Mandarin)_Male_Announcer", "Chinese (Mandarin)_Stubborn_Friend", "English_PassionateWarrior"],
  en: ["English_Jovialman", "English_PassionateWarrior", "English_ManWithDeepVoice", "English_Aussie_Bloke", "English_Debator"],
};
const TRY_LINES = ["go", "gold", "save", "s3", "nian"], NUMBER = { zh: ["一号。", "二号。", "三号。", "四号。", "五号。"], en: ["Number one.", "Number two.", "Number three.", "Number four.", "Number five."] };
const PEOPLE = {
  zh: ["Chinese (Mandarin)_Humorous_Elder", "Chinese (Mandarin)_Unrestrained_Young_Man", "Chinese (Mandarin)_Stubborn_Friend", "Chinese (Mandarin)_Kind-hearted_Antie", "Chinese (Mandarin)_Crisp_Girl", "Chinese (Mandarin)_Southern_Young_Man", "Chinese (Mandarin)_Cute_Spirit", "Chinese (Mandarin)_Straightforward_Boy"],
  en: ["English_Jovialman", "English_PassionateWarrior", "English_Aussie_Bloke", "English_radiant_girl", "English_Upbeat_Woman", "English_PlayfulGirl", "English_FriendlyPerson", "English_Comedian"],
};
// how each kind of line is said
const WAY = { calm: { speed: 1.08, emotion: "happy" }, up: { speed: 1.08, emotion: "happy" }, wild: { speed: 1.02, emotion: "surprised" }, low: { speed: 1.02, emotion: "sad" }, count: { speed: 1.0, emotion: "happy" } };

const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? undefined : process.argv[i + 1]; }, has = (n) => process.argv.includes(n);
const only = arg("--only"), langs = ["zh", "en"].filter((l) => !only || only === l), names = arg("--names")?.split(","), takes = +(arg("--takes") ?? 1), slower = +(arg("--slower") ?? 0);
const counted = (s) => [...s].reduce((n, c) => n + (/\p{Script=Han}/u.test(c) ? 2 : 1), 0), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let billed = 0;

async function speak(lang, voice, text, way) {
  const key = process.env.MINIMAX_API_KEY, group = process.env.MINIMAX_GROUP_ID; if (!key || !group) throw new Error("set MINIMAX_API_KEY and MINIMAX_GROUP_ID (the workflow does)");
  for (let turn = 1; ; turn++) {
    let said; try {
      const res = await fetch(`${API}/t2a_v2?GroupId=${group}`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(60_000), body: JSON.stringify({ model: MODEL, text, stream: false, voice_setting: { voice_id: voice, speed: way.speed, vol: 1, pitch: way.pitch ?? 0, emotion: way.emotion }, audio_setting: { sample_rate: 32000, format: "wav", channel: 1 }, language_boost: lang === "zh" ? "Chinese" : "English" }) });
      said = await res.json().catch(() => ({ base_resp: { status_code: res.status } }));
    } catch (e) { said = { base_resp: { status_code: 1002, status_msg: String(e?.message ?? e) } }; }
    const code = said.base_resp?.status_code ?? 0;
    if (code === 0 && said.data?.audio) { billed += said.extra_info?.usage_characters ?? 0; return Buffer.from(said.data.audio, "hex"); }
    if (turn < 7 && (code === 0 || [1000, 1001, 1002, 1024, 1033, 1039].includes(code) || code >= 500)) { await sleep(4000 * turn); continue; }
    throw new Error(`MiniMax said ${code} ${said.base_resp?.status_msg ?? ""}`);
  }
}

const want = [];
if (has("--take")) for (const l of langs) for (const [id, [zh, en, how]] of Object.entries(LINES)) if (!names || names.includes(id)) for (let t = 0; t < takes; t++) want.push({ f: `take/${l}/${id}${takes > 1 ? "~" + t : ""}`, l, v: VOICE[l], text: SPOKEN[l][id] ?? (l === "zh" ? zh : en), way: { ...WAY[how], speed: +(WAY[how].speed - slower - 0.05 * t).toFixed(2) } });
if (has("--try")) for (const l of langs) TRY[l].forEach((v, i) => { want.push({ f: `try/${l}/${i + 1}-0`, l, v, text: NUMBER[l][i], way: WAY.calm }); TRY_LINES.forEach((id, k) => want.push({ f: `try/${l}/${i + 1}-${k + 1}`, l, v, text: LINES[id][l === "zh" ? 0 : 1], way: WAY[LINES[id][2]] })); });
if (has("--crowd")) for (const l of langs) for (const [id, pair] of Object.entries(CROWD)) PEOPLE[l].forEach((v, i) => want.push({ f: `crowd/${l}/${id}-${i}`, l, v, text: pair[l === "zh" ? 0 : 1], way: { speed: 0.95, emotion: id === "aiya" ? "sad" : id === "wa" ? "surprised" : "happy" } }));
const n = want.reduce((s, w) => s + counted(w.text), 0); console.log(`${want.length} recordings, about ${n} characters as MiniMax counts them (US$${((n / 1e6) * 100).toFixed(3)} at $100 a million)`);
if (has("--list")) process.exit(0);
const queue = [...want], failed = [], index = {};
await Promise.all(Array.from({ length: 4 }, async () => { for (let w = queue.shift(); w; w = queue.shift()) try { const wav = await speak(w.l, w.v, w.text, w.way), to = join(OUT, w.f + ".wav"); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, wav); index[w.f] = { lang: w.l, text: w.text, voice: w.v }; console.log(w.f, "|", w.v, "|", w.text); } catch (e) { failed.push(`${w.f}: ${e.message}`); if (/ (1008|1004) /.test(e.message)) queue.length = 0; } }));
writeFileSync(join(OUT, "index.json"), JSON.stringify(index, null, 1)); console.log(`billed ${billed} characters`); if (failed.length) { console.error(`${failed.length} not recorded:\n${failed.join("\n")}`); process.exitCode = 1; }
