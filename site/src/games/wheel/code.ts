import { cutLabel, DEFAULT_SLICES, IDEAS, OWN_TOYS, WIDTHS, widthOf, WRITTEN, type OwnToy, type Slice } from "../../data/wheel";
import type { Lang, T } from "../../i18n";
import { toyOf } from "./looks";
import { NAME_MAX, PRESETS, presetOf, SEASONS, SLICES_MAX } from "./presets";

/**
 * 命运转盘 · a whole wheel written as small as it goes, for a code to scan: the fewer dots a code has, the
 * larger they are, and the surer a camera across the table or a long press in WeChat reads them. No server
 * keeps anything: the wheel is all in there.
 *
 * It is one long number. A code to scan has it in figures (`?c=19283…`: those take the least room there), a
 * link somebody copies in letters (`?c=-kq8Zx…`, half as long to look at). Pictures with these codes are out
 * for good, so the lists below only ever grow at the end; tests/wheel.test.ts keeps some old ones.
 */

/** Ours, by what they do. */
const OURS = ["sip", "full", "pick", "neighbors", "all", "safe", "truth", "dare", "two", "again"];
const TOYS: readonly OwnToy[] = ["star", "sing", "dance", "joke", "mimic", "animal", "praise", "photo", "squat", "gift", "nye", "cny"];
/** The ready-made wheels: just which one it is. */
const READY = ["classic", "sober", "heavy", "ice", "show", "xmas", "nye", "cny"];
/** Things to do that come with the game (IDEAS and the ready-made wheels'), by their Chinese words. */
export const KNOWN =
  "唱一句歌|跳十秒舞|讲个冷笑话|模仿一个人|学动物叫|夸左边的人|和左边合影|深蹲十个|用方言说句话|讲件糗事|来段绕口令|走一圈猫步|全桌合唱|单脚站十秒|摆搞怪表情|学左边的人说话|学机器人走路|憋笑十秒|叫对面一声老板|一轮不许说「我」|学一个表情包|唱生日快乐歌|给大家倒一圈水|用屁股写名字|五个俯卧撑|大喊我最棒|假装接老板电话|学猫叫三声|说一个小秘密|和对面击掌|介绍右边的人|夸对面一句|说首本命歌|模仿在座一人|唱句圣诞歌|送左边一样东西|学圣诞老人笑|谢在座一个人|学麋鹿跑一圈|全桌合影|说出你的愿望|说句祝酒词|今年最糗的事|唱你的年度歌|明年想做的事|大喊十秒倒数|今年最后合影|说句吉祥话|发个小红包|学羊叫三声|学亲戚催婚|夸长辈一句|唱句过年的歌|拍张全家福|学春晚主持人".split(
    "|",
  );

/** What a thing to do of ours is, by its Chinese words. */
export const things = new Map<string, { toy: OwnToy; label: T }>();
for (const x of [...PRESETS, ...SEASONS].flatMap((p) => p.slices)) if (x.kind === "custom") things.set(x.label.zh, { toy: toyOf(x) as OwnToy, label: x.label });
for (const x of IDEAS) things.set(x.label.zh, x);

/* ---------- a line of bits ---------- */

const bits = (n: number, size: number) => n.toString(2).padStart(size, "0");
/** The letters most words are made of, in six bits each; a Chinese character takes seventeen. */
const SMALL = " abcdefghijklmnopqrstuvwxyz,.!?'";

function spell(text: string): string {
  const all = Array.from(text).slice(0, 31);
  const letter = (ch: string) => {
    const at = SMALL.indexOf(ch);
    const c = ch.codePointAt(0)!;
    return at >= 0 ? bits(at, 6) : c >= 0x4e00 && c < 0xce00 ? "10" + bits(c - 0x4e00, 15) : c < 128 ? "110" + bits(c, 7) : "111" + bits(c, 21);
  };
  return bits(all.length, 5) + all.map(letter).join("");
}

class Reader {
  private at = 0;
  constructor(private line: string) {}
  get done() {
    return this.at === this.line.length;
  }
  take(size: number): number {
    if (this.at + size > this.line.length) throw new Error("cut short");
    return parseInt(this.line.slice(this.at, (this.at += size)), 2);
  }
  words(): string {
    let out = "";
    for (let n = this.take(5); n > 0; n--) {
      const c = !this.take(1) ? SMALL.charCodeAt(this.take(5)) : !this.take(1) ? 0x4e00 + this.take(15) : this.take(this.take(1) ? 21 : 7);
      out += String.fromCodePoint(c);
    }
    return out;
  }
}

/* ---------- a wheel ---------- */

/** One line of plain words, no longer than `max`: what comes in a link is anybody's. */
const tidy = (x: unknown, max: number) =>
  typeof x === "string"
    ? Array.from(x.replace(/[\p{C}\p{Z}\s]+/gu, " ").trim())
        .slice(0, max)
        .join("")
        .trim()
    : "";
/** A slice's words, as long as a slice takes. */
const tidyLabel = (x: unknown) => cutLabel(tidy(x, 60));

/** `only`: a wheel in two languages is too much for one code; then in this one. */
function write(name: string, slices: readonly Slice[], only?: Lang): string {
  // (a 1 in front, for the noughts after it to count)
  const ready = presetOf(slices);
  if (ready) return "101" + bits(READY.indexOf(ready.id), 4);
  const both = (x: T) => {
    const zh = tidyLabel(only ? x[only] : x.zh);
    const en = only ? zh : tidyLabel(x.en);
    return spell(zh) + (en === zh ? "0" : "1" + spell(en));
  };
  const list = slices.slice(0, WRITTEN.most);
  // (a full table's wheel has more than the sixteen that four bits count: it says so in front)
  const long = list.length > 16;
  return (
    (long ? "110" : "100") +
    spell(tidy(name, NAME_MAX)) +
    bits(list.length - 1, long ? 5 : 4) +
    list
      .map((x) => {
        const w = widthOf(x) === WIDTHS.small ? "10" : widthOf(x) === WIDTHS.big ? "11" : "0";
        const ours = OURS.indexOf(x.id);
        const b = DEFAULT_SLICES.find((d) => d.id === x.id);
        if (b && ours >= 0) return w + (b.label.zh === x.label.zh && b.label.en === x.label.en ? "00" + bits(ours, 4) : "11" + bits(ours, 4) + both(x.label));
        const toy = toyOf(x) as OwnToy;
        const known = KNOWN.indexOf(x.label.zh);
        const same = things.get(x.label.zh);
        return w + (known >= 0 && same?.toy === toy && same.label.en === x.label.en ? "01" + bits(known, 7) : "10" + bits(Math.max(0, TOYS.indexOf(toy)), 4) + both(x.label));
      })
      .join("")
  );
}

function read(line: string): { name: string; slices: Slice[] } | null {
  const r = new Reader(line);
  if (r.take(1) !== 1) return null;
  const how = r.take(2);
  if (how === 1) {
    const id = READY[r.take(4)];
    const p = [...PRESETS, ...SEASONS].find((x) => x.id === id);
    return p && r.done ? { name: "", slices: p.slices.map((x) => ({ ...x, label: { ...x.label } })) } : null;
  }
  if (how !== 0 && how !== 2) return null;
  const both = (): T => {
    const zh = tidyLabel(r.words());
    return { zh, en: (r.take(1) ? tidyLabel(r.words()) : "") || zh };
  };
  const name = tidy(r.words(), NAME_MAX);
  const slices: Slice[] = [];
  for (let n = r.take(how === 2 ? 5 : 4) + 1, i = 0; i < n; i++) {
    if (i >= WRITTEN.most) return null;
    const w = r.take(1) ? { w: r.take(1) ? WIDTHS.big : WIDTHS.small } : {};
    const own = (toy: OwnToy, label: T): Slice => ({ id: `own-${toy}-l${i.toString(36)}`, kind: "custom", label, ...w });
    const what = r.take(2);
    if (what === 1) {
      const zh = KNOWN[r.take(7)];
      if (!zh) return null;
      // (reworded since: in the words it had)
      const x = things.get(zh) ?? { toy: "star" as const, label: { zh, en: zh } };
      slices.push(own(x.toy, { ...x.label }));
    } else if (what === 2) {
      const toy = TOYS[r.take(4)] ?? "star";
      const label = both();
      if (label.zh) slices.push(own(toy, label));
    } else {
      const id = OURS[r.take(4)];
      const b = DEFAULT_SLICES.find((d) => d.id === id);
      const label = what === 3 ? both() : null;
      if (!b) return null;
      slices.push({ id: b.id, kind: b.kind, label: label?.zh ? label : { ...b.label }, ...w });
    }
  }
  return slices.length >= 2 && r.done ? { name, slices } : null;
}

/* ---------- in figures, or in letters ---------- */

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const inLetters = (line: string) => "-" + line.padStart(Math.ceil(line.length / 6) * 6, "0").replace(/.{6}/g, (b) => ABC[parseInt(b, 2)]);
const fromLetters = (code: string) => Array.from(code, (ch) => bits(ABC.indexOf(ch), 6)).join("").replace(/^0+/, "");
const inFigures = (line: string) => BigInt("0b" + line).toString();

/** The most dots a code of ours should have to say its second language as well: past that, one is enough. */
const ROOM = 2400;

/** `scan`: in figures. */
export function packWheel(name: string, slices: readonly Slice[], lang: Lang, scan = false): string {
  let line = write(name, slices);
  if (line.length > ROOM) line = write(name, slices, lang);
  return scan ? inFigures(line) : inLetters(line);
}

export function readWheel(code: string): { name: string; slices: Slice[] } | null {
  try {
    if (/^\d+$/.test(code)) return read(BigInt(code).toString(2));
    return code.startsWith("-") ? read(fromLetters(code.slice(1))) : readFirst(code);
  } catch {
    return null;
  }
}

/** Where a wheel goes to: a friend by a link, across the table by a code, or with a picture (docs: `?from=`). */
export const wheelLink = (name: string, slices: readonly Slice[], from: "friend" | "qr" | "poster", lang: Lang) =>
  `https://changle.ca/g/wheel-of-fate/play?from=${from}&c=${packWheel(name, slices, lang, from !== "friend")}`;

/* ---------- the way it was written until 2026-12-23 ---------- */

/** `[1, name, [[id], [id, zh, en, width], …]]`, as text: a built-in slice in its own words is only its id. */
function readFirst(code: string): { name: string; slices: Slice[] } | null {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
  const got = JSON.parse(text) as [number, unknown, unknown[]];
  if (!Array.isArray(got) || got[0] !== 1 || !Array.isArray(got[2])) return null;
  const slices: Slice[] = [];
  got[2].slice(0, SLICES_MAX).forEach((raw, i) => {
    if (!Array.isArray(raw) || typeof raw[0] !== "string") return;
    const b = DEFAULT_SLICES.find((x) => x.id === raw[0]);
    const zh = tidyLabel(raw[1]);
    const en = tidyLabel(raw[2]) || zh;
    if (!b && !zh) return;
    const w = widthOf({ w: raw[3] as number });
    const toy = (/^own-([a-z]+)$/.exec(raw[0])?.[1] ?? "star") as OwnToy;
    const id = b ? b.id : /^task-[a-z]{1,12}$/.test(raw[0]) ? raw[0] : `own-${OWN_TOYS.includes(toy) ? toy : "star"}-l${i.toString(36)}`;
    slices.push({ id, kind: b ? b.kind : "custom", label: zh ? { zh, en } : { ...b!.label }, ...(w !== 1 ? { w } : {}) });
  });
  return slices.length >= 2 ? { name: tidy(got[1], NAME_MAX), slices } : null;
}
