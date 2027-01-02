// The pages follow changle.ca's design rules (docs/DESIGN.md in the repository): the same tokens
// as the site (this tool maps them to a bright page, the owner's call), and no color, type size,
// shadow or timing written out in the stylesheet. Plain Node (`node --test`): the other tests run inside the Workers runtime, which
// has no files to read.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { motionFor, stylesFor, wordsIn } from "../scripts/styles.mjs";

const here = (path) => new URL(path, import.meta.url);
const read = (path) => readFileSync(here(path), "utf8");
const styles = read("../src/client/styles.css").replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = read("../src/client/tokens.css");
const siteTokens = here("../../../site/src/styles/tokens.css");

test("the tokens are the site's own, unchanged", { skip: !existsSync(siteTokens) && "the site isn't beside this tool" }, () => {
  assert.equal(tokens, readFileSync(siteTokens, "utf8"), "copy site/src/styles/tokens.css over src/client/tokens.css");
});

test("no color is written out: every one comes from a token", () => {
  const raw = styles.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\boklab\(/gi) ?? [];
  assert.deepEqual(raw, [], "use var(--…) from tokens.css (color-mix of two tokens is fine)");
});

test("type sizes come from the tokens", () => {
  const sizes = [...styles.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1].trim()).filter((value) => !/^var\(--text-[a-z0-9]+\)$/.test(value));
  assert.deepEqual(sizes, [], "font sizes use --text-*");
  const fonts = [...styles.matchAll(/\bfont:\s*([^;]+);/g)].map((m) => m[1].trim()).filter((value) => value !== "inherit");
  assert.deepEqual(fonts, [], "no font shorthand but inherit");
});

test("this is a tool: its light is the tools' amber", () => {
  assert.match(styles, /--gel:\s*var\(--type-tool\)/);
});

test("corners, shadows and timings come from the tokens", () => {
  const shadows = [...styles.matchAll(/box-shadow:\s*([^;]+);/g)].map((m) => m[1].trim()).filter((value) => value !== "none" && !/^var\(--(shadow-[a-z]+|glow)\)$/.test(value) && !/^inset 0 0 0 [12]px var\(--[a-z0-9-]+\)$/.test(value));
  assert.deepEqual(shadows, [], "shadows use --shadow-* (an inset ring of a token color is fine)");
  const corners = [...styles.matchAll(/border-radius:\s*([^;]+);/g)].map((m) => m[1].trim()).filter((value) => !/^(0|inherit|(var\(--r-[a-z]+\)( 0| var\(--r-[a-z]+\))*))$/.test(value));
  assert.deepEqual(corners, [], "corners use --r-*");
  const times = styles.match(/\b\d+(\.\d+)?m?s\b/g) ?? [];
  assert.deepEqual(times, [], "durations use --dur-*");
});

test("a script reads a duration through ms() (common.tsx): the built stylesheet writes 400ms as .4s", () => {
  const read = readdirSync(here("../src/client"), { recursive: true }).map(String).filter((file) => /\.tsx?$/.test(file) && !file.endsWith("common.tsx"));
  const bare = read.flatMap((file) => readFileSync(here(`../src/client/${file}`), "utf8").split("\n").filter((line) => line.includes('"--dur-') && !/\bms\([^)]*"--dur-/.test(line)).map((line) => `${file}: ${line.trim()}`));
  assert.deepEqual(bare, []);
});

test("a row that slides holds everything in it, what's only read out too", () => {
  const rules = [...styles.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , inside]) => /overflow(-x)?:\s*(auto|scroll)/.test(inside) && /overflow-x|display:\s*flex/.test(inside));
  assert.ok(rules.length > 10, "found the sliding rows");
  const loose = rules.filter(([, , inside]) => !/position:\s*(relative|absolute|fixed|sticky)/.test(inside)).map(([, name]) => name.trim());
  assert.deepEqual(loose, [], "without a position of its own, .hidden-words in it stays out past the page's edge and the page slides sideways");
});

test("every token the styles use is one the site has", () => {
  const known = new Set([...tokens.matchAll(/(--[a-z0-9-]+)\s*:/g), ...styles.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const unknown = [...new Set([...styles.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]))].filter((name) => !known.has(name));
  assert.deepEqual(unknown, [], "not in tokens.css");
});

/**
 * The words inside the strings of a piece of code that starts at `from` with a quote or a brace:
 * "a b" → a, b; {`a${on ? " b" : ""}`} → a, b. A string being compared (=== "x") isn't one of them.
 * Returns the words and where the piece ends.
 */
function stringWords(code, from) {
  const words = [];
  const stack = [];
  let text = "";
  let compared = false;
  const keep = () => {
    if (!compared) words.push(...text.split(/\s+/).filter(Boolean));
    text = "";
    compared = false;
  };
  let i = from;
  do {
    const ch = code[i];
    const mode = stack[stack.length - 1] ?? "code";
    if (mode === "quote") {
      if (ch === '"') (keep(), stack.pop());
      else text += ch;
    } else if (mode === "template") {
      if (ch === "`") (keep(), stack.pop());
      else if (ch === "$" && code[i + 1] === "{") (keep(), stack.push("code"), i++);
      else text += ch;
    } else if (ch === '"') {
      compared = /[=!]==\s*$/.test(code.slice(Math.max(0, i - 8), i));
      stack.push("quote");
    } else if (ch === "`") stack.push("template");
    else if (ch === "{") stack.push("code");
    else if (ch === "}") stack.pop();
    i++;
  } while (stack.length && i < code.length);
  return { words, end: i };
}

test("every class a page uses has its styles, and no styles are left over", () => {
  const dir = here("../src/client/ui/");
  const pages = readdirSync(dir).map((name) => readFileSync(new URL(name, dir), "utf8")).join("\n") + read("../src/client/api.ts");
  // class="…", class={…}, and .className = "…": class names are always written out whole in a
  // string (never built from parts), so they can be found here
  const used = new Set();
  for (const m of pages.matchAll(/\bclass(?:Name)?\s*=\s*(?=["{])/g)) for (const word of stringWords(pages, m.index + m[0].length).words) used.add(word);
  const styled = new Set([...styles.matchAll(/\.([a-z][a-z0-9-]*)/g)].map((m) => m[1]));
  assert.ok(used.size > 60);
  assert.deepEqual([...used].filter((name) => !styled.has(name)).sort(), [], "used in a page, missing from styles.css");
  // (has-sheet is put on <html> while a sheet is open: src/client/ui/common.tsx)
  assert.deepEqual([...styled].filter((name) => !used.has(name) && name !== "has-sheet").sort(), [], "in styles.css, used by no page");
});

test("a class is said once: two things that share a name take on each other's look", () => {
  // (its own rule, on its own: what @media and @supports add, and what it is beside or inside another, are theirs to say)
  const times = new Map();
  let depth = 0;
  for (const [piece, selector] of styles.matchAll(/([^{};]*)\{|\}/g)) {
    if (piece === "}") depth--;
    else if (depth++ === 0 && /^\.[a-z][a-z0-9-]*$/.test(selector.trim())) times.set(selector.trim(), (times.get(selector.trim()) ?? 0) + 1);
  }
  assert.ok(times.size > 1000);
  assert.deepEqual([...times].filter(([, n]) => n > 1).map(([name]) => name), [], "put its rules together, or give one of the two its own name");
});

// The words: the ones a buyer's pages use in src/client/i18n.ts, the ones only the merchant's pages
// use in src/client/i18n-my.ts (they come with the merchant's own script), the 开店 page's in
// src/client/i18n-sell.ts, 在线预约's in src/client/i18n-book.ts, 排队等位's in src/client/i18n-line.ts and 定制's in src/client/i18n-custom.ts (they
// come with those pages' own), the shop's side of 定制 in src/client/i18n-make.ts, 店里的大屏's in src/client/i18n-screen.ts, and
// 桌码's in src/client/i18n-table.ts, the halls' page's in src/client/i18n-hall.ts, 放到手机桌面's in src/client/i18n-install.ts, 送货路线's in
// src/client/i18n-run.ts, 把接龙搬过来's in src/client/i18n-paste.ts, 帮人开店's in src/client/i18n-give.ts, 袋子标签's in
// src/client/i18n-labels.ts, 记一单's in src/client/i18n-write.ts, 贴名单's in
// src/client/i18n-chain.ts, 催付款's in src/client/i18n-owe.ts, an order's as a picture (T149) in src/client/i18n-bill.ts, 成本's (T151) in
// src/client/i18n-cost.ts, 要备的货's (T152) in src/client/i18n-prep.ts, 每周都开's (T154) in src/client/i18n-week.ts, 送礼物's (T158) in src/client/i18n-present.ts, 一起点's (T169) in src/client/i18n-party.ts, 发给开店的朋友's (T180) in src/client/i18n-refer.ts, 价目表文件's (T190) in src/client/i18n-file.ts, and 发朋友圈's (T181) in src/client/i18n-moments.ts.
const wordFiles = {
  buyer: ["../src/client/i18n.ts", "STRINGS"],
  merchant: ["../src/client/i18n-my.ts", "MY_STRINGS"],
  sell: ["../src/client/i18n-sell.ts", "SELL_STRINGS"],
  book: ["../src/client/i18n-book.ts", "BOOK_STRINGS"],
  line: ["../src/client/i18n-line.ts", "LINE_STRINGS"],
  custom: ["../src/client/i18n-custom.ts", "CUSTOM_STRINGS"],
  make: ["../src/client/i18n-make.ts", "MAKE_STRINGS"],
  screen: ["../src/client/i18n-screen.ts", "SCREEN_STRINGS"],
  table: ["../src/client/i18n-table.ts", "TABLE_STRINGS"],
  hall: ["../src/client/i18n-hall.ts", "HALL_STRINGS"],
  run: ["../src/client/i18n-run.ts", "RUN_STRINGS"],
  install: ["../src/client/i18n-install.ts", "INSTALL_STRINGS"],
  talk: ["../src/client/i18n-talk.ts", "TALK_STRINGS"],
  paste: ["../src/client/i18n-paste.ts", "PASTE_STRINGS"],
  give: ["../src/client/i18n-give.ts", "GIVE_STRINGS"],
  labels: ["../src/client/i18n-labels.ts", "LABEL_STRINGS"],
  write: ["../src/client/i18n-write.ts", "WRITE_STRINGS"],
  chain: ["../src/client/i18n-chain.ts", "CHAIN_STRINGS"],
  owe: ["../src/client/i18n-owe.ts", "OWE_STRINGS"],
  bill: ["../src/client/i18n-bill.ts", "BILL_STRINGS"],
  cost: ["../src/client/i18n-cost.ts", "COST_STRINGS"],
  prep: ["../src/client/i18n-prep.ts", "PREP_STRINGS"],
  week: ["../src/client/i18n-week.ts", "WEEK_STRINGS"],
  present: ["../src/client/i18n-present.ts", "PRESENT_STRINGS"],
  party: ["../src/client/i18n-party.ts", "PARTY_STRINGS"],
  refer: ["../src/client/i18n-refer.ts", "REFER_STRINGS"],
  file: ["../src/client/i18n-file.ts", "FILE_STRINGS"],
  moments: ["../src/client/i18n-moments.ts", "MOMENT_STRINGS"],
  short: ["../src/client/i18n-short.ts", "SHORT_STRINGS"],
  report: ["../src/client/i18n-report.ts", "REPORT_STRINGS"],
};
const words = Object.fromEntries(
  Object.entries(wordFiles).map(([who, [path, name]]) => {
    const source = read(path);
    const start = source.indexOf(`const ${name} = {`);
    const end = source.indexOf("} as const;", start);
    const lines = source.slice(start, end).split("\n").filter((line) => /^\s+\w+: \{/.test(line));
    return [who, { lines, keys: lines.map((line) => /^\s+(\w+):/.exec(line)[1]), rest: source.slice(end) }];
  }),
);
const client = (path) => read(`../src/client/${path}`);
const uiFiles = readdirSync(here("../src/client/ui/"));
/** The files of a buyer's pages: what src/client/main.tsx brings in. The build checks the same from the other side (scripts/build.mjs). */
/** The 开店 page: a script of its own, with its own words (and the buyer's it shares, which every page has). */
const sellFiles = ["ui/Sell.tsx", "ui/TryList.tsx"];
/** The halls' page (T94): the same way. */
const hallFiles = ["ui/Hall.tsx"];
/** 在线预约 (T80): booking, and a booking's own page, a script of their own; the shop's side of it comes with the merchant's pages and these words. */
const bookFiles = ["ui/Book.tsx", "ui/Times.tsx", "ui/SeatWait.tsx"];
const boardFiles = ["ui/Board.tsx", "ui/BoardLine.tsx", "ui/BoardParts.tsx", "ui/BoardWants.tsx", "ui/BookSetup.tsx", "ui/TableSetup.tsx"];
/** 排队等位 (T85): taking a number, and one's own page, a script of their own. (LineWatch.tsx says 到你了 on the tool's other pages, in the words those have.) */
const lineFiles = ["ui/Line.tsx"];
/** 定制 (T83): the same way. Asking for one, and one's own page; and the shop's side of it. */
const customFiles = ["ui/Custom.tsx", "ui/CustomTalk.tsx", "ui/Calendar.tsx"];
/** Writing to each other: on something made to order, and on an order (订单留言, T144), whose sheet both sides open. */
const talkFiles = ["ui/Chat.tsx", "ui/OrderTalk.tsx"];
/** An order as a picture (T149): both sides open it too. */
const billFiles = ["ui/BillSheet.tsx", "ui/bill.ts", "ui/drawing.ts"];
const makeFiles = ["ui/CustomDesk.tsx", "ui/CustomWrite.tsx", "ui/CustomSetup.tsx"];
/** 桌码 (T91): a table's own page, a script of its own; the shop's side of it is on its board and in its settings. */
const tableFiles = ["ui/TableTop.tsx"];
/** 送礼物 (T158): a gift's own page, and its part of checkout, scripts of their own. */
const presentFiles = ["ui/Present.tsx", "ui/GiftPart.tsx", "ui/GiftBox.tsx"];
/** 一起点 (T169): an order several people fill, its own page; a script of its own, over a group buy's. */
const partyFiles = ["ui/Party.tsx"];
const referFiles = ["ui/SellShare.tsx"];
/** 价目表文件 (T190): what reads one, on the 开店 page and in the merchant's own, once it's been chosen. */
const tableTextFiles = ["ui/table-text.ts"];
/** 发朋友圈 (T181): a sheet of the merchant's, fetched when it's asked for. */
const momentFiles = ["ui/Moments.tsx", "ui/squares.ts"];
/** 有一样没货了 (T198) and 有一样不够 (T200): the same way. */
const shortFiles = ["ui/ShortSheet.tsx", "ui/NotEnough.tsx"];
/** 告诉温村好物 (T201): a buyer's sheet, fetched when it's asked for, and the site's owner's list. */
const reportFiles = ["ui/ReportSheet.tsx", "ui/Reports.tsx"];
/** 店里的大屏 (T87): opened from the merchant's pages, or by its address on a TV; its words are its own. */
const screenFiles = ["ui/Screen.tsx"];
const buyerFiles = ["ui/ReportDoor.tsx", "ui/ReportSheet.tsx", "ui/InstallSheet.tsx", "ui/ShareSheet.tsx", "ui/ToFriends.tsx", "ui/ShareDoor.tsx", "ui/Search.tsx", "ui/flyer.ts", "ui/flyers.ts", "ui/Take.tsx", "main.tsx", "came.ts", "api.ts", "going.ts", "ui/Privacy.tsx", "ui/ShopParts.tsx", "ui/NotFound.tsx", "ui/clock.ts", "ui/lazy.tsx", "ui/arrows.ts", "ui/Offer.tsx", "ui/Checkout.tsx", "ui/Extra.tsx", "ui/Order.tsx", "ui/Home.tsx", "ui/AllGoods.tsx", "ui/Quick.tsx", "ui/Guard.tsx", "ui/choose.tsx", "ui/ChooseSheet.tsx", "ui/Options.tsx", "ui/NextCart.tsx", "ui/Cards.tsx", "ui/Shops.tsx", "ui/Top.tsx", "ui/seen.ts", "ui/Near.tsx", "ui/LastTime.tsx", "ui/pace.ts", "ui/Shop.tsx", "ui/Good.tsx", "ui/PicStepper.tsx", "ui/Mini.tsx", "ui/Hints.tsx", "ui/Up.tsx", "ui/Ways.tsx", "ui/How.tsx", "ui/Slip.tsx", "ui/Days.tsx", "ui/SlotPicker.tsx", "ui/Ticket.tsx", "ui/ToCalendar.tsx", "ui/CartLines.tsx", "ui/ShopCart.tsx", "ui/CartSheet.tsx", "ui/Look.tsx", "ui/Tabs.tsx", "ui/Reviews.tsx", "ui/ReviewForm.tsx", "ui/Visits.tsx", "ui/Issue.tsx", "ui/Me.tsx", "ui/GoodPage.tsx", "ui/Wait.tsx", "ui/Deals.tsx", "ui/Sale.tsx", "ui/Stamps.tsx", "ui/common.tsx", "ui/install.tsx", "ui/push.tsx", "ui/Opens.tsx", "ui/Here.tsx", "ui/Badges.tsx", "ui/BookCard.tsx", "ui/CustomCard.tsx", "ui/PrivatePicture.tsx", "ui/TalkStrip.tsx", "ui/soon.ts", "ui/lazy.tsx", "ui/LineWatch.tsx", "ui/sound.ts", "ui/onbody.tsx"];

test("every word a person reads is there in both languages", () => {
  for (const [who, { lines }] of Object.entries(words)) {
    assert.ok(lines.length > (who === "buyer" || who === "merchant" ? 60 : who === "file" ? 8 : 15), who);
    for (const line of lines) {
      assert.match(line, /zh: "[^"]+|zh: '[^']+/, line);
      assert.match(line, /en: "(?:[^"\\]|\\.)+"/, line);
    }
  }
  const all = Object.values(words).flatMap(({ keys }) => keys);
  const twice = all.filter((key, at) => all.indexOf(key) !== at);
  assert.deepEqual(twice, [], "a word is in one of the lists, not two");
});

test("what a shop starts from is kept whole, in both languages: no ready-made name is longer than its field", () => {
  // (the fields' own lengths: src/engine/custom.ts and booking.ts, kinds 24; a question and a choice of one, 30)
  const setups = client("ui/CustomSetup.tsx") + client("ui/BookSetup.tsx");
  const kinds = [...setups.matchAll(/\bkinds?: (?:\[([^\]]*)\]|"(\w+)")/g)].flatMap(([, many, one]) => (one ? [one] : [...many.matchAll(/"(\w+)"/g)].map(([, key]) => key))).filter((key) => /^(?:cz|bs)(?!Err)[A-Z]/.test(key));
  const asks = [...setups.matchAll(/\{ name: "(\w+)", kind: "\w+", must: \w+(?:, choices: "(\w+)")? \}/g)].flatMap(([, name, choices]) => [name, choices].filter(Boolean));
  assert.ok(kinds.length > 10 && asks.length > 15, `${kinds.length} kinds, ${asks.length} questions`);
  const said = new Map(Object.values(words).flatMap(({ lines }) => lines.map((line) => /^\s+(\w+): \{ zh: "([^"]*)", en: "([^"]*)" \}/.exec(line)).filter(Boolean).map(([, key, zh, en]) => [key, { zh, en }])));
  const long = [[kinds, 24], [asks, 30]].flatMap(([keys, most]) => keys.flatMap((key) => ["zh", "en"].flatMap((lang) => said.get(key)[lang].split(",").map((one) => one.trim()).filter((one) => [...one].length > most).map((one) => `${key} (${lang}): ${one}`))));
  assert.deepEqual(long, []);
});

test("no line is left over: every one is asked for by a page", () => {
  // (that every line a page asks for exists is the type checker's job: t() takes only the keys of the two lists)
  const pages = [...uiFiles.map((name) => `ui/${name}`), "main.tsx", "my.tsx", "api.ts"].map(client).join("\n") + Object.values(words).map(({ rest }) => rest).join("\n");
  const keys = Object.values(words).flatMap(({ keys }) => keys);
  assert.deepEqual(keys.filter((key) => !pages.includes(`"${key}"`)).sort(), [], "in one of the i18n files, asked for by no page");
});

test("a buyer's page asks only for words it downloads, and a merchant's word is only a merchant's", () => {
  const buyer = buyerFiles.map(client).join("\n") + words.buyer.rest;
  assert.deepEqual(words.merchant.keys.filter((key) => buyer.includes(`"${key}"`)).sort(), [], "move these to i18n.ts: a buyer's page uses them");
  const merchant = [...uiFiles.map((name) => `ui/${name}`).filter((path) => !buyerFiles.includes(path) && !sellFiles.includes(path) && !hallFiles.includes(path) && !bookFiles.includes(path) && !lineFiles.includes(path) && !customFiles.includes(path) && !tableFiles.includes(path) && !presentFiles.includes(path) && !partyFiles.includes(path) && !referFiles.includes(path)), "my.tsx"].map(client).join("\n");
  // (booking, a line and 定制 download the buyer's words too)
  const booking = bookFiles.map(client).join("\n");
  const waiting = lineFiles.map(client).join("\n");
  const making = customFiles.map(client).join("\n");
  const table = tableFiles.map(client).join("\n");
  const giving = presentFiles.map(client).join("\n");
  const filling = partyFiles.map(client).join("\n");
  const merchantOnly = words.buyer.keys.filter((key) => merchant.includes(`"${key}"`) && ![buyer, booking, waiting, making, table, giving, filling].some((text) => text.includes(`"${key}"`)));
  assert.deepEqual(merchantOnly.sort(), [], "move these to i18n-my.ts: only the merchant's pages use them");
  // the 开店 page's words are its own, and it never asks for the merchant's (it doesn't download them)
  const sell = sellFiles.map(client).join("\n");
  assert.deepEqual(words.sell.keys.filter((key) => buyer.includes(`"${key}"`) || merchant.includes(`"${key}"`)).sort(), [], "move these to i18n.ts: another page uses them");
  assert.deepEqual(words.merchant.keys.filter((key) => sell.includes(`"${key}"`)).sort(), [], "the 开店 page asks for a merchant's word it never downloads");
  // the halls' page's words are its own too
  const hall = hallFiles.map(client).join("\n");
  assert.deepEqual(Object.entries(words).filter(([who]) => who !== "buyer" && who !== "hall").flatMap(([, { keys }]) => keys).filter((key) => hall.includes(`"${key}"`)), [], "the halls' page asks for a word it never downloads");
  // 在线预约's are its own pages' and the shop's side of it: a page that doesn't bring them never asks for one; 定制's the same
  const but = (...files) => [...uiFiles.map((name) => `ui/${name}`).filter((path) => !files.includes(path)), "main.tsx", "my.tsx", "api.ts"].map(client).join("\n") + words.buyer.rest;
  const asked = (keys, text) => keys.filter((key) => text.includes(`"${key}"`)).sort();
  assert.deepEqual(asked(words.book.keys, but(...bookFiles, ...boardFiles)), [], "move these to i18n.ts: another page uses them");
  assert.deepEqual(asked([...words.merchant.keys, ...words.sell.keys], booking), [], "booking asks for a word it never downloads");
  assert.deepEqual(asked(words.line.keys, but(...lineFiles)), [], "move these to i18n.ts, or the desk's to i18n-book.ts: another page uses them");
  assert.deepEqual(asked([...words.merchant.keys, ...words.sell.keys, ...words.book.keys, ...words.custom.keys, ...words.make.keys], waiting), [], "a line asks for a word it never downloads");
  assert.deepEqual(asked(words.custom.keys, but(...customFiles, ...makeFiles)), [], "move these to i18n.ts: another page uses them");
  assert.deepEqual(asked(words.make.keys, but(...makeFiles)), [], "move these: a page that isn't the shop's side of 定制 uses them");
  assert.deepEqual(asked(words.screen.keys, but(...screenFiles)), [], "move these: a page that isn't the screen uses them");
  assert.deepEqual(asked([...words.sell.keys, ...words.book.keys, ...words.line.keys, ...words.custom.keys, ...words.make.keys], screenFiles.map(client).join("\n")), [], "the screen asks for a word it never downloads");
  assert.deepEqual(asked([...words.merchant.keys, ...words.sell.keys, ...words.book.keys, ...words.make.keys], making), [], "定制 asks for a word it never downloads");
  assert.deepEqual(asked(words.table.keys, but(...tableFiles)), [], "move these: a page that isn't a table's uses them");
  assert.deepEqual(asked(words.hall.keys, but(...hallFiles)), [], "move these: a page that isn't the halls' uses them");
  assert.deepEqual(asked(words.bill.keys, but(...billFiles)), [], "move these to i18n.ts: another page uses them");
  assert.deepEqual(asked(Object.entries(words).filter(([who]) => who !== "buyer" && who !== "bill").flatMap(([, { keys }]) => keys), billFiles.map(client).join("\n")), [], "the picture of an order asks for a word it never downloads");
  assert.deepEqual(asked(words.talk.keys, but(...talkFiles, ...customFiles, "ui/CustomDesk.tsx")), [], "move these to i18n.ts: another page uses them");
  assert.deepEqual(asked(Object.entries(words).filter(([who]) => who !== "buyer" && who !== "talk").flatMap(([, { keys }]) => keys), talkFiles.map(client).join("\n")), [], "the messages ask for a word they never download");
  assert.deepEqual(asked(words.install.keys, but("ui/InstallSheet.tsx")), [], "move these: they come with the sheet that says them");
  assert.deepEqual(asked(words.paste.keys, but("ui/PasteSheet.tsx", "ui/PhotoCells.tsx", "ui/PictureSheet.tsx")), [], "move these: they come with the sheet that says them");
  assert.deepEqual(asked(words.cost.keys, but("ui/CostSheet.tsx")), [], "move these to i18n-my.ts: they come with the sheet that says them");
  assert.deepEqual(asked(words.prep.keys, but("ui/PrepSheet.tsx")), [], "move these to i18n-my.ts: they come with the sheet that says them");
  assert.deepEqual(asked(words.week.keys, but("ui/EveryWeek.tsx")), [], "move these to i18n-my.ts: they come with the parts that say them");
  assert.deepEqual(asked(words.give.keys, but("ui/Give.tsx", "ui/Take.tsx", "ui/TakeShop.tsx")), [], "move these: they come with 帮人开店's own pages");
  assert.deepEqual(asked(Object.entries(words).filter(([who]) => who !== "buyer" && who !== "table").flatMap(([, { keys }]) => keys), table), [], "a table's page asks for a word it never downloads");
  assert.deepEqual(asked(words.present.keys, but(...presentFiles)), [], "move these to i18n.ts: another page uses them");
  assert.deepEqual(asked(Object.entries(words).filter(([who]) => who !== "buyer" && who !== "present").flatMap(([, { keys }]) => keys), giving), [], "a gift's page asks for a word it never downloads");
  assert.deepEqual(asked(words.party.keys, but(...partyFiles)), [], "move these to i18n.ts: another page uses them");
  assert.deepEqual(asked(words.moments.keys, but(...momentFiles)), [], "move these to i18n-my.ts: they come with the sheet that says them");
  assert.deepEqual(asked(words.report.keys, but(...reportFiles)), [], "move these to i18n.ts: another page uses them");
  assert.deepEqual(asked(words.file.keys, but(...tableTextFiles)), [], "move these: they come with what reads a file");
  assert.deepEqual(asked(Object.entries(words).filter(([who]) => who !== "buyer" && who !== "file").flatMap(([, { keys }]) => keys), tableTextFiles.map(client).join("\n")), [], "what reads a file asks for a word it never downloads");
  assert.deepEqual(asked(words.refer.keys, but(...referFiles)), [], "move these: they come with 开店's picture to send on");
  assert.deepEqual(asked(Object.entries(words).filter(([who]) => who !== "buyer" && who !== "refer").flatMap(([, { keys }]) => keys), referFiles.map(client).join("\n")), [], "开店's picture asks for a word it never downloads");
  assert.deepEqual(asked(Object.entries(words).filter(([who]) => who !== "buyer" && who !== "party").flatMap(([, { keys }]) => keys), filling), [], "一起点's page asks for a word it never downloads");
});

test("nothing is listened for by a name that Preact never hears: onCompositionStart is an event called CompositionStart to it", () => {
  for (const name of uiFiles) assert.doesNotMatch(client(`ui/${name}`), /\bonComposition\w+=/, name);
});

test("a script fetched later is asked for again if it didn't come: through again.ts, one at a time", () => {
  const files = readdirSync(here("../src/client/ui"), { recursive: true }).filter((name) => /\.tsx?$/.test(name));
  const raw = files.flatMap((name) => [...read(`../src/client/ui/${name}`).matchAll(/.*(?<!typeof )(?<!fetched\(\(\) => )(?<!useSoon\(\(\) => )import\(.*/g)].map(([line]) => `${name}: ${line.trim()}`)).filter((line) => !/^lazy\.tsx: export const .* = apart\("/.test(line));
  assert.deepEqual(raw, [], "write fetched(() => import(…)): most browsers never ask twice for a script that failed");
});

test("a buyer's stylesheet is the same rules in the same order, without what no buyer's script has a word of", () => {
  const css = `@font-face{font-family:"a.b"}.a,.gone{color:red}.a:is(.gone,.b)>i{x:1}.gone .a{x:2}@media (min-width:2px){.gone{x:3}}@media print{.b{animation:turn 1s}.gone{x:4}}html[data-x="}"] .a{x:5}@keyframes turn{to{x:6}}@keyframes left{0%{x:7}to{x:8}}`;
  const words = wordsIn([`const s="a b";`]);
  assert.equal(
    motionFor(stylesFor(css, (one) => words.has(one)), ""),
    `@font-face{font-family:"a.b"}.a{color:red}.a:is(.gone,.b)>i{x:1}@media print{.b{animation:turn 1s}}html[data-x="}"] .a{x:5}@keyframes turn{to{x:6}}`,
  );
  // every class a buyer's file names keeps every one of its own rules
  const files = [...buyerFiles, ...bookFiles, ...lineFiles, ...customFiles, ...tableFiles, ...presentFiles, ...partyFiles, ...referFiles, ...sellFiles, ...hallFiles].map(client);
  const theirs = wordsIn(files);
  const kept = stylesFor(styles, (one) => theirs.has(one));
  const count = (text, name) => [...text.matchAll(/([^{}]+)\{/g)].filter((rule) => rule[1].split(",").some((selector) => selector.trim() === `.${name}`)).length;
  for (const name of ["panel", "ticket", "slot-day", "good", "btn", "sheet", "tab", "choice"]) {
    assert.ok(count(styles, name) > 0, name);
    assert.equal(count(kept, name), count(styles, name), name);
  }
  assert.ok(kept.length < styles.length * 0.9);
});
