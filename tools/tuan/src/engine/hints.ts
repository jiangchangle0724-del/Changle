/** A word to try has to fit the field: so many Chinese characters, or so many letters. */
const [SHORT, LETTERS] = [9, 22];
const CJK = /[\u3400-\u9fff]/;

/**
 * 试试搜 (T243): what there is here to look for, for the empty search field to say a word at a time. The goods' own names,
 * without what follows one (its size, what's in brackets), one a shop before any shop's second, so many at most.
 */
export function hintsOf(goods: readonly { name: string; shop: { slug: string } }[], most = 6): string[] {
  const words: string[] = [];
  const turns = new Map<string, number>();
  const ranked = goods.map((good) => {
    const turn = turns.get(good.shop.slug) ?? 0;
    turns.set(good.shop.slug, turn + 1);
    return { turn, word: plain(good.name) };
  });
  for (const { word } of ranked.sort((a, b) => a.turn - b.turn)) {
    if (word && !words.includes(word)) words.push(word);
    if (words.length === most) break;
  }
  return words;
}

/** "巴斯克芝士蛋糕 6 寸" → 巴斯克芝士蛋糕, "Sourdough loaf (900 g)" → Sourdough loaf; "" where it's too long or too short to be one. */
function plain(name: string): string {
  const [head] = name.split(/[(（【\[·|/,，]|\s[xX×*]?\d/);
  const word = (CJK.test(head) ? head.trim().split(/\s/)[0] : head.trim()).trim();
  const long = Array.from(word).length;
  return long >= 2 && long <= (CJK.test(word) ? SHORT : LETTERS) ? word : "";
}
