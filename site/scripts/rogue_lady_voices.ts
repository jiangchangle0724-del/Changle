/**
 * 流氓十三张's 小姐, recorded with MiniMax voices (Steve, 2026-12-24: "用", for about US$0.2 of his balance):
 * the lines of src/games/rogueLadyLines.ts, each said the way DIRECTED says, one file a line into
 * voices-raw/rogue-lady/<voice>/<id>.wav. scripts/rogue_lady.py --from puts them on her tapes.
 *
 * Needs a MiniMax API key and group id from the environment (never in the repository or a chat): run it with
 * the "rogue lady voices" workflow, which has them. It costs Steve's MiniMax balance: ask him first.
 *
 *   npx tsx scripts/rogue_lady_voices.ts --list                      how many characters it is (asks for nothing)
 *   npx tsx scripts/rogue_lady_voices.ts --voices                    the women this account has, with what they are like (free)
 *   npx tsx scripts/rogue_lady_voices.ts --try                       two lines in each voice of CAST
 *   npx tsx scripts/rogue_lady_voices.ts --take zhA,en1              every line in these voices
 *   ... --names blush,slow     --skip hi1,blush (lines there already)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LADY_HI, LADY_MORE } from "../src/games/rogueLadyLines";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "voices-raw", "rogue-lady");
const API = "https://api.minimax.io/v1";
type Tongue = "zh" | "en";
type Part = { lang: Tongue; id: string; model?: string; speed?: number; pitch?: number; emotion?: string; modify?: { pitch?: number; intensity?: number; timbre?: number } };

/** who tried out for it (12-24): zhA and en1 are on her tapes */
const CAST: Record<string, Part> = {
  zhA: { lang: "zh", id: "wumei_yujie", speed: 0.88 },
  zhB: { lang: "zh", id: "wumei_yujie", model: "speech-2.6-hd", emotion: "whisper", speed: 0.92 },
  zhC: { lang: "zh", id: "Chinese (Mandarin)_Mature_Woman", speed: 0.88, modify: { intensity: 30 } },
  en1: { lang: "en", id: "English_AttractiveGirl", speed: 0.9 },
  en2: { lang: "en", id: "English_CharmingQueen", speed: 0.9 },
  en3: { lang: "en", id: "whisper_woman_1", speed: 0.95 },
};
const AUDITION = ["hi1", "blush"];

/** The same words as on the screen, with where she lingers, laughs and sighs. */
const DIRECTED: Record<string, Record<Tongue, string>> = {
  hi1: { zh: "嗨……今晚，我陪你喝。(chuckle)", en: "Hi there... Tonight, I'm drinking with you. (chuckle)" },
  hi2: { zh: "老板……想我了没有？", en: "Did you miss me... boss?" },
  hi3: { zh: "(sighs)哎呀……终于轮到我了。", en: "(sighs) Finally... It's my turn." },
  hi4: { zh: "来嘛……坐近一点。", en: "Come on... Sit a little closer." },
  hi5: { zh: "谁受罚……我就陪谁。", en: "Whoever pays... I'm right beside them." },
  come1: { zh: "老板……我来啦。", en: "Right here... boss." },
  come2: { zh: "(chuckle)叫我呀？", en: "(chuckle) You called?" },
  come3: { zh: "我来陪你了。", en: "On my way, darling." },
  blush: { zh: "脸红了？是酒……还是我呀？(chuckle)", en: "Are you blushing? Is it the drink... or is it me? (chuckle)" },
  slow: { zh: "慢慢喝嘛……我又不走。", en: "Take it slow, honey... I'm not going anywhere." },
  strong: { zh: "老板好酒量……我好喜欢。", en: "Somebody can drink... I like that." },
  feed: { zh: "来……张嘴，我喂你。", en: "Open up... I'll hold the glass." },
  pretty: { zh: "你喝酒的样子……真好看。", en: "You look good... with a drink in your hand." },
  sips: { zh: "小口小口喝……我心疼。", en: "Little sips... I worry about you." },
  drunk: { zh: "酒不醉人……人自醉嘛。", en: "It isn't the wine, darling... It's the company." },
  dance: { zh: "喝完这口……我给你跳支舞。", en: "Finish that, and I'll dance for you." },
  look: { zh: "看着我喝……酒就不苦了。", en: "Look at me... not the glass." },
  kiss: { zh: "来……亲一个。(lip-smacking)哎呀，是喝一个。(chuckle)", en: "Come here, give me a kiss. (lip-smacking) Oh... I meant, take a sip. (chuckle)" },
  heart: { zh: "输了牌不要紧……你赢了我的心。", en: "You lost the card... You won my heart." },
  here: { zh: "别怕……有我陪着你呢。", en: "Don't worry... I've got you." },
  boss: { zh: "老板大气……老板，威武。(chuckle)", en: "So generous, boss... So brave. (chuckle)" },
  charm: { zh: "你认罚的样子……真迷人。", en: "You make losing look good." },
  stare: { zh: "再看我……我可要脸红了。(chuckle)", en: "Keep staring... and I'll be the one blushing. (chuckle)" },
  only: { zh: "今晚全场……我只看你一个。", en: "A whole room full of people... and I only see you." },
};

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const has = (name: string) => process.argv.includes(name);
const split = (s?: string) => (s ? s.split(",").map((x) => x.trim()) : []);

/** what a voice is given to read: only the 2.8 models laugh and sigh when told to */
const read = (id: string, p: Part) => {
  const s = DIRECTED[id][p.lang];
  return (p.model ?? "speech-2.8-hd").includes("2.8") ? s : s.replace(/\s*\([a-z-]+\)\s*/g, " ").trim();
};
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

async function record(key: string, id: string) {
  const p = CAST[key];
  const said = await ask("t2a_v2", {
    model: p.model ?? "speech-2.8-hd",
    text: read(id, p),
    stream: false,
    voice_setting: { voice_id: p.id, speed: p.speed ?? 1, vol: 1, pitch: p.pitch ?? 0, ...(p.emotion ? { emotion: p.emotion } : {}) },
    ...(p.modify ? { voice_modify: p.modify } : {}),
    audio_setting: { sample_rate: 32000, format: "wav", channel: 1 },
    language_boost: p.lang === "zh" ? "Chinese" : "English",
  });
  const sound = (said.data as { audio?: string } | undefined)?.audio;
  if (!sound) throw new Error("nothing came back");
  const extra = said.extra_info as { usage_characters?: number; usage_voice_count?: number } | undefined;
  billed += extra?.usage_characters ?? 0;
  mkdirSync(join(OUT, key), { recursive: true });
  writeFileSync(join(OUT, key, `${id}.wav`), Buffer.from(sound, "hex"));
  console.log(`${key}/${id}  ${read(id, p)}  (${extra?.usage_characters ?? "?"}${extra?.usage_voice_count ? `, and a voice fee: ${extra.usage_voice_count}` : ""})`);
}

async function main() {
  const lines = { ...LADY_HI, ...LADY_MORE };
  const ids = Object.keys(lines);
  const lost = [...ids.filter((id) => !DIRECTED[id]), ...Object.keys(DIRECTED).filter((id) => !lines[id])];
  if (lost.length) throw new Error(`not the same lines as on the screen: ${lost.join(", ")}`);
  if (has("--voices")) {
    const all = await ask("get_voice", { voice_type: "system" });
    for (const v of (all.system_voice ?? []) as { voice_id: string; voice_name?: string; description?: string[] }[]) {
      const about = (v.description ?? []).join(" ");
      if (/female|woman|girl|lady|queen|yujie|chengshu|xuemei|xuejie|tianmei|shaonv/i.test(`${v.voice_id} ${v.voice_name} ${about}`) && /chinese|mandarin|english|^(female|wumei|diadia|danya|tianxin|qiaopi|whisper)/i.test(`${v.voice_id} ${about}`)) console.log(`${v.voice_id} | ${v.voice_name ?? ""} | ${about}`);
    }
    return;
  }
  const keys = has("--take") ? split(arg("--take")) : Object.keys(CAST);
  const names = split(arg("--names"));
  const skip = split(arg("--skip"));
  const want = keys.flatMap((key) => (has("--try") ? AUDITION : names.length ? names : ids).filter((id) => !skip.includes(id)).map((id) => ({ key, id })));
  const n = (list: typeof want) => list.reduce((sum, w) => sum + counted(read(w.id, CAST[w.key])), 0);
  for (const key of keys) console.log(`${key} ${CAST[key].id}: ${want.filter((w) => w.key === key).length} lines, about ${n(want.filter((w) => w.key === key))} characters`);
  console.log(`about ${n(want)} characters as MiniMax counts them (US$${((n(want) / 1e6) * 100).toFixed(3)} at $100 a million)`);
  if (has("--list")) return;
  if (!has("--try") && !has("--take")) throw new Error("say --try or --take: it costs money");
  const queue = [...want];
  const failed: string[] = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let w = queue.shift(); w; w = queue.shift()) {
        try {
          await record(w.key, w.id);
        } catch (e) {
          failed.push(`${w.key}/${w.id}: ${e instanceof Error ? e.message : String(e)}`);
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
