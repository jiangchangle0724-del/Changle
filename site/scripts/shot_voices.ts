/**
 * 追着镜头跑, out loud: whoever carries the phone can't see its screen, and the squad's backs are turned while its poses
 * are picked, so what they have to know is said (Steve, 2026-12-30, asked for it: about sixty lines, under half a dollar).
 * This has the words, and records them with MiniMax voices: one file a line into voices-raw/shot/<zh|en>/<line>.wav.
 * scripts/shot_voice.py makes the game's own of them (one file a language, and where each line is in it).
 *
 * The two voices are the ones Steve picked himself for 戏精大赏 (「中 5 英 3」): here they are the old man of a photo studio.
 *
 * Needs a MiniMax API key and group id from the environment (never in the repository or a chat): run it with the "shot
 * voices" workflow, which has them. It costs Steve's MiniMax balance: for more than a line or two ask him first.
 *
 *   npx tsx scripts/shot_voices.ts --list               how many characters it is (asks for nothing)
 *   npx tsx scripts/shot_voices.ts --take zh,en         every line
 *   ... --names go1,fast2    only these
 *   ... --takes 3            each three times over, to choose from (go1.wav, go1~2.wav, go1~3.wav)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "voices-raw", "shot");
const API = "https://api.minimax.io/v1";
type Tongue = "zh" | "en";
type Emotion = "happy" | "angry" | "surprised";
type Line = { zh: string; en: string; speed: number; emotion: Emotion };
const line = (zh: string, en: string, speed = 1.1, emotion: Emotion = "happy"): Line => ({ zh, en, speed, emotion });
const VOICE: Record<Tongue, string> = { zh: "Chinese (Mandarin)_Humorous_Elder", en: "English_Jovialman" };

/** The squads in the order of src/party/shot/say.ts: away0 is red's. */
export const WORDS: Record<string, Line> = {
  // the others are about to pick: whoever is up looks away
  away0: line("红队，转过去！不许偷看！", "Red, turn around! No peeking!"),
  away1: line("蓝队，转过去！谁偷看，谁是小狗！", "Blue, turn around! I can see you peeking!"),
  away2: line("黄队，转过去！别让我抓到你们偷看！", "Yellow, turn around! And no looking back!"),
  away3: line("绿队，转过去！说你呢，别回头！", "Green, turn around! Yes, you too!"),
  // the phone has been turned to them
  look0: line("红队，转过来！", "Okay, Red, you can look!", 1.15),
  look1: line("蓝队，转过来！", "Okay, Blue, you can look!", 1.15),
  look2: line("黄队，转过来！", "Okay, Yellow, you can look!", 1.15),
  look3: line("绿队，转过来！", "Okay, Green, you can look!", 1.15),
  // the same moment at a table, where everybody has a phone and nobody had to turn
  ready0: line("红队，准备！", "Red, get ready!", 1.15),
  ready1: line("蓝队，准备！", "Blue, get ready!", 1.15),
  ready2: line("黄队，准备！", "Yellow, get ready!", 1.15),
  ready3: line("绿队，准备！", "Green, get ready!", 1.15),
  copy: line("照着摆！十秒钟！", "That's your pose! Ten seconds!", 1.15),
  // rolling. The first word is what whoever holds the phone waits for
  go1: line("开拍！走起来！快追！", "Action! Go, go, go!", 1.15),
  go2: line("开拍！跟上镜头，动作别散！", "Action! Keep up, and hold that pose!", 1.15),
  goStill: line("开拍！人别动，镜头转起来！", "Action! Stay put, and turn that camera!", 1.15),
  fast1: line("哎哎哎！太快了，慢一点！", "Whoa, whoa! Too fast! Slow down!", 1.2, "surprised"),
  fast2: line("慢点儿，慢点儿！都拍糊了！", "Easy, easy! It's all a blur!", 1.2, "surprised"),
  move1: line("走啊！别站着！", "Keep walking! Don't just stand there!", 1.15, "angry"),
  move2: line("动起来，动起来！", "Come on, move it, move it!", 1.2),
  turn1: line("镜头转起来！左边！右边！", "Turn the camera! Left! Right!", 1.15),
  last: line("还有最后一张！", "One photo to go!", 1.15, "surprised"),
  done1: line("停！都过来看照片！", "And, cut! Come and see the photos!"),
  done2: line("好，收工！看看谁没拍到！", "That's a wrap! Let's see who's missing!"),
  // (no camera: there are no photos to come to)
  doneEyes: line("停！大家来判！", "And, cut! You be the judges!"),
  // what the phone thinks of the three
  all: line("三张全对！一个都没少！", "Three out of three! Nobody missing!", 1.1, "surprised"),
  full: line("可以啊！全队都拍到了！", "Look at that! The whole squad's in it!"),
  some: line("哎？怎么少了个人？", "Hang on. Somebody's missing!", 1, "surprised"),
  none: line("人呢？一个都没拍到！", "Where is everybody? There's nobody in it!", 1.1, "surprised"),
  poses: line("人都在，动作呢？", "You're all in it! But where are the poses?", 1.05, "surprised"),
  win0: line("红队赢了！", "Red wins!"),
  win1: line("蓝队赢了！", "Blue wins!"),
  win2: line("黄队赢了！", "Yellow wins!"),
  win3: line("绿队赢了！", "Green wins!"),
  level: line("打平了！不服再来！", "It's a tie! Go again!"),
};

/** Words the old man's drawl bends into others (绿队 came out as 驴队, the donkeys): how they are read, tone by tone. */
const TONES = ["绿队/(lv4)(dui4)", "照着摆/(zhao4)(zhe5)(bai3)", "开拍/(kai1)(pai1)", "收工/(shou1)(gong1)"];

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};
const has = (name: string) => process.argv.includes(name);
const split = (s?: string) => (s ? s.split(",").map((x) => x.trim()) : []);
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

async function record(id: string, lang: Tongue, take: number) {
  const { speed, emotion, [lang]: text } = WORDS[id];
  const tone = lang === "zh" ? TONES.filter((t) => text.includes(t.split("/")[0])) : [];
  const said = await ask("t2a_v2", {
    model: "speech-2.8-hd",
    text,
    stream: false,
    voice_setting: { voice_id: VOICE[lang], speed, vol: 1, pitch: 0, emotion },
    audio_setting: { sample_rate: 32000, format: "wav", channel: 1 },
    ...(tone.length && { pronunciation_dict: { tone } }),
    language_boost: lang === "zh" ? "Chinese" : "English",
  });
  const sound = (said.data as { audio?: string } | undefined)?.audio;
  if (!sound) throw new Error("nothing came back");
  const extra = said.extra_info as { usage_characters?: number } | undefined;
  billed += extra?.usage_characters ?? 0;
  mkdirSync(join(OUT, lang), { recursive: true });
  const file = take > 1 ? `${id}~${take}` : id;
  writeFileSync(join(OUT, lang, `${file}.wav`), Buffer.from(sound, "hex"));
  console.log(`${lang}/${file}  ${text}  (${extra?.usage_characters ?? "?"})`);
}

async function main() {
  const ids = Object.keys(WORDS);
  const names = split(arg("--names"));
  const lost = names.filter((n) => !ids.includes(n));
  if (lost.length) throw new Error(`no such line: ${lost.join(", ")}`);
  const langs = split(arg("--take")).filter((l): l is Tongue => l === "zh" || l === "en");
  const want = (langs.length ? langs : (["zh", "en"] as const)).flatMap((lang) =>
    (names.length ? names : ids).flatMap((id) => Array.from({ length: Math.min(5, Math.max(1, Number(arg("--takes") ?? 1))) }, (_, i) => ({ id, lang, take: i + 1 }))),
  );
  const n = want.reduce((sum, w) => sum + counted(WORDS[w.id][w.lang]), 0);
  console.log(`${want.length} lines, about ${n} characters as MiniMax counts them (US$${((n / 1e6) * 100).toFixed(3)} at $100 a million)`);
  if (has("--list")) return;
  if (!langs.length) throw new Error("say --take zh,en: it costs money");
  const queue = [...want];
  const failed: string[] = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let w = queue.shift(); w; w = queue.shift()) {
        try {
          await record(w.id, w.lang, w.take);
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

// (tests/shot.test.ts reads the words)
if (process.argv[1] === fileURLToPath(import.meta.url))
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  });
