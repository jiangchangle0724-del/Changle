/** Chinese names and words filed by themselves (src/core/han.ts). Shops' names, and invented lines only (SEC-12). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, classify } from "../src/core/classify";
import { hanOf } from "../src/core/han";

const of = (text: string, amount?: number): string | undefined => hanOf(text, amount)?.category;

test("a word is found anywhere in a name, and the longest one decides", () => {
  assert.equal(of("海底捞火锅"), "dining");
  assert.equal(of("瑞幸咖啡"), "dining");
  assert.equal(of("美团"), "dining");
  assert.equal(of("美团买菜"), "groceries");
  assert.equal(of("美团单车"), "transport");
  assert.equal(of("京东商城"), "shopping");
  assert.equal(of("京东到家"), "groceries");
  assert.equal(of("手机"), "shopping");
  assert.equal(of("手机充值"), "utilities");
  assert.equal(of("山姆会员店"), "groceries");
});

test("of two as long the later one: a name says at its end what it is; and what comes after the name is only which one, or where", () => {
  assert.equal(of("超市停车场"), "transport");
  assert.equal(of("医院食堂"), "dining");
  assert.equal(of("沙县小吃 人民大学店"), "dining");
  assert.equal(of("INVENTED 12 号 打车"), "transport");
});

test("what a person writes down themselves is filed; what people file apart is not", () => {
  for (const [words, category] of [["菜场", "groceries"], ["午饭", "dining"], ["奶茶", "dining"], ["停车", "transport"], ["房租", "housing"], ["话费", "utilities"], ["红包", "gifts"], ["学费", "education"], ["看牙", "health"]] as const) assert.equal(of(words), category, words);
  for (const words of ["理发", "转账", "宠物", "张三", "杂", "INVENTED LUNCH", ""]) assert.equal(hanOf(words), null, words);
});

test("money that comes in is pay, interest or another income by its words, and a refund of what it is when spent", () => {
  assert.equal(of("十二月工资", 1), "pay");
  assert.equal(of("过年红包", 1), "other-income");
  assert.equal(of("淘宝退款", 1), "shopping");
  assert.equal(of("美团外卖退款", 1), "dining");
  assert.equal(of("十二月工资", -1), undefined);
});

test("every category named is one of the app's own, and a bank's Chinese kind files a line before its name does", () => {
  const known = new Set(CATEGORIES.map((c) => c.id)), book = { categories: CATEGORIES, rules: [], aliases: [] };
  for (const words of ["火锅", "超市", "滴滴", "酒店", "淘宝", "水费", "房租", "医院", "电影", "会员", "培训", "母婴", "鲜花", "保险", "罚款", "个税"]) assert.ok(known.has(of(words)!), words);
  assert.deepEqual(classify({ account: "a", amount: -1250, description: "编造的小店", trade: "餐饮美食" }, book), { category: "dining", source: "kind", by: "餐饮美食" });
  assert.deepEqual(classify({ account: "a", amount: -1250, description: "编造的面馆" }, book), { category: "dining", source: "kind", by: "面馆" });
  assert.equal(classify({ account: "a", amount: -1250, description: "编造的面馆", trade: "日用百货" }, book).category, "shopping");
});

test("a payment app's kinds for money that only moves are moves; a bank card paid back is left to the card's own rule", () => {
  const book = { categories: CATEGORIES, rules: [], aliases: [] }, of = (description: string, trade?: string) => classify({ account: "a", amount: -10000, description, ...(trade ? { trade } : {}) }, book).category;
  assert.deepEqual([of("零钱提现", "账户存取"), of("花呗主动还款", "信用借还"), of("编造的基金", "投资理财"), of("花呗还款")], ["transfer", "card-payment", "investing", "card-payment"]);
  assert.equal(of("信用卡还款"), null);
});
