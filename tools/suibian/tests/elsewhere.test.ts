// Looking a place up on other sites: which name each is asked for, and where.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ELSEWHERE, chineseName } from "../src/client/elsewhere";

const site = (id: string) => ELSEWHERE.find((s) => s.id === id)!;
const place = { name: "Golden Paramount Seafood Restaurant 金閣海鮮酒家", address: "8071 Park Rd, Richmond" };

test("elsewhere: each site by the name people know it by there, in its own city", () => {
  assert.equal(site("yelp").href(place), "https://www.yelp.ca/search?find_desc=Golden%20Paramount%20Seafood%20Restaurant&find_loc=Richmond%2C%20BC");
  assert.equal(site("tripadvisor").href(place), "https://www.tripadvisor.ca/Search?q=Golden%20Paramount%20Seafood%20Restaurant%20Richmond");
  assert.equal(decodeURIComponent(site("xhs").href(place)), "https://www.xiaohongshu.com/search_result?keyword=金閣海鮮酒家 温哥华");
  assert.equal(site("xhs").copy!(place), "金閣海鮮酒家 温哥华", "its page may send you to its app, where it can be pasted");
  // Without an address, the whole region answers to Vancouver.
  assert.match(site("yelp").href({ name: "Kintaro Ramen" }), /find_loc=Vancouver%2C%20BC$/);
  for (const s of ELSEWHERE) assert.ok(s.label.zh && s.label.en && new URL(s.href(place)).protocol === "https:");
});

test("elsewhere: the Chinese name when there is one, without its branch", () => {
  assert.equal(chineseName("Chef Hung 鴻師傅台灣牛肉麵"), "鴻師傅台灣牛肉麵");
  assert.equal(chineseName("鼎泰豐 (Richmond)"), "鼎泰豐");
  assert.equal(chineseName("Kintaro Ramen (Robson 店)"), "Kintaro Ramen");
});
