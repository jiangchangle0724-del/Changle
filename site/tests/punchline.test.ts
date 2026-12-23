/**
 * 神回复's giant type: a line of it ends between words, never inside one (src/party/punchline/show/words.ts).
 * On the stage the answers are as large as the screen allows, and 购物｜车里 is the first thing a room reads.
 * Run from site/: npx tsx tests/punchline.test.ts
 */
import assert from "node:assert/strict";
import { glossesOf, otherTongue, PUNCH_FINAL, PUNCH_NAMED, PUNCH_PROMPTS, PUNCH_SAFETY, stockGloss, withName } from "../src/data/punchline";
import { bitsOf, glued, nudge, plain, soft, wordsOf } from "../src/party/punchline/show/words";

const cut = (text: string) => wordsOf(text).join("|");
/** whether a line could end inside this word of the text */
const splits = (text: string, word: string) => {
  const from = text.indexOf(word);
  let at = 0;
  return wordsOf(text).some((w) => {
    at += w.length;
    return at > from && at < from + word.length;
  });
};

const KEPT: [string, string[]][] = [
  ["双十一凌晨，购物车里最离谱的东西", ["双十一", "凌晨", "购物车里", "最离谱的"]],
  ["给 Alexandra 写一句五星好评", ["一句", "五星"]],
  ["直播间主播喊完「家人们」的下一句", ["直播间", "主播", "「家人们」的", "下一句"]],
  ["冰箱在开会，别打扰", ["开会，", "打扰"]],
  ["这里的人类会自己给自己拍照，还加滤镜", ["人类", "自己", "拍照，", "滤镜"]],
  ["Mia 和火锅只能留一个，你留谁，为什么", ["火锅", "一个，", "你留谁，", "为什么"]],
  ["i 人在聚会上的生存技巧", ["i 人", "生存"]],
  ["你家 Wi-Fi 的新名字", ["Wi-Fi", "新名字"]],
  ["厨房里来了一头熊，你怎么跟 911 说", ["一头熊，", "911"]],
];
for (const [text, words] of KEPT) for (const w of words) assert.ok(!splits(text, w), `${w} is cut in ${cut(text)}`);
console.log("ok   Words stay whole: 购物车, 拍照, 一句, 家人们 and the marks around them.");

const all = [...PUNCH_PROMPTS, ...PUNCH_NAMED.map((p) => withName(p, "小林")), ...PUNCH_FINAL, ...PUNCH_SAFETY].map((p) => p.zh);
for (const text of all) {
  const words = wordsOf(text);
  assert.equal(words.join(""), text);
  const marked = soft(text);
  assert.equal(plain(marked), text);
  // (Safari parts a quote from its marks unless it is told not to: every one has a mark of ours on both sides)
  if (/[「」『』《》“”]/.test(text)) {
    assert.ok(glued(marked), `${text} doesn't say where a line may not end`);
    assert.ok(!/[^\u200b\u2060\s][「『《“」』》”]|[「『《“」』》”][^\u200b\u2060\s]/.test(marked), `a mark is loose in ${JSON.stringify(marked)}`);
  }
  for (const w of words) {
    assert.ok(!/^[，。！？、：；」』）》的了吗呢吧]/.test(w), `a line could start with ${w} in ${cut(text)}`);
    assert.ok(!/[「『（《第最不]$/.test(w) || words.at(-1) === w, `a line could end with ${w} in ${cut(text)}`);
    // (longer than this and a phone has to set it small)
    assert.ok(w.replace(/[^\u3005-\u9fff]/g, "").length <= 8 || /[」』》]/.test(w), `${w} is too long to stay whole`);
    assert.equal(bitsOf(w).join(""), w);
  }
}
console.log(`ok   ${all.length} prompts and stock lines: no line starts with a comma or 的, or ends with an opening quote.`);

for (const text of ["hello world", "Wi-Fi", "6666666", "", "  ", "。。。", "😂😂😂", "哈", "啊啊啊啊啊啊啊啊啊啊啊啊", "（）", "「", "的的的的的的的的的的", "不不不不不不不不不不", "a，b，c", "12345678901234567890", "これはペンです", "안녕하세요 여러분"]) assert.equal(wordsOf(text).join(""), text || wordsOf(text).join(""));
assert.equal(soft("The worst thing to say on a first date"), "The worst thing to say on a first date");
assert.equal(soft("A new name for your Wi-Fi").replace(/\u2060/g, "|"), "A new name for your Wi|-|Fi");
// (an emoji of several pieces, an accent in two, a Korean name)
for (const text of ["「👨‍👩‍👧 一家」的晚饭", "「👍🏽」是什么意思", "「Zoe\u0301」的一天", "「민준」在哪", "Chloé 的「早八」"]) {
  assert.equal(plain(soft(text)), text);
  assert.ok(!/\u200d\u2060|\u2060\u200d|\u2060[\u0300-\u036f\u{1f3fb}-\u{1f3ff}]/u.test(soft(text)), `an emoji or a letter comes apart in ${JSON.stringify(soft(text))}`);
}
console.log("ok   Whatever people type comes out as they typed it.");

assert.equal(nudge("不好意思，"), 0.25);
assert.equal(nudge("「别偷了」"), 0);
assert.equal(nudge("「别偷了"), -0.25);
assert.equal(nudge("走错片场了"), 0);
assert.equal(nudge("Seen."), 0);
console.log("ok   A line that ends in a full-width mark moves over by its empty half.");

// what an answer is put into for the line under it (party/punchline/gloss.ts)
for (const [text, to] of [["如何呢，又能怎", "en"], ["h h", "zh"], ["LOL 笑死", "en"], ["Chloé left", "zh"], ["ラーメン", "en"], ["666", null], ["？？？", null], ["😂😂", null], ["", null], ["  ", null]] as const) assert.equal(otherTongue(text), to, `${text} goes into ${to}`);
for (const p of PUNCH_SAFETY) {
  assert.ok(stockGloss(p.zh) && stockGloss(p.en), `${p.zh} has both languages`);
  // (KTV is KTV)
  if (p.zh !== p.en) assert.ok(stockGloss(p.zh) !== p.zh && stockGloss(p.en) !== p.en, `${p.zh} isn't said twice`);
}
assert.equal(stockGloss("nobody wrote this"), undefined);
const { zh, en } = PUNCH_SAFETY[5];
assert.deepEqual(glossesOf([zh, "自己写的"]), [undefined, undefined], "on its own the line would say which one is stock");
assert.deepEqual(glossesOf([zh, "自己写的"], { 自己写的: "Wrote it myself" }), [en, "Wrote it myself"]);
assert.deepEqual(glossesOf(["自己写的", "再写一句", en], { 自己写的: "Wrote it myself" }), ["Wrote it myself", undefined, undefined], "one still to come");
assert.deepEqual(glossesOf([en, "666"]), [zh, undefined], "a number has none to wait for");
assert.deepEqual(glossesOf([zh, ""]), [en, undefined], "nor has a blank");
console.log("ok   Chinese goes into English and the rest into Chinese; a stock line brings its own, and waits for the others.");
console.log("all passed");
