// C47 independent review. Every account, date, amount and merchant below is invented (SEC-12).
// C47_VERIFY_FAILURES=1 runs the findings as ordinary failures; normally they are numbered TODOs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";
import { BOOK, groupOf, txns } from "../src/app/ledger";
import { unsureMoves } from "../src/app/moves";
import { overviewOf } from "../src/app/overview";
import { openLedger, reconcileRelationships } from "../src/app/relationships";
import { answerMove, choose, joinAccounts, listed, setUnpaired } from "../src/app/transactions";
import { whose } from "../src/app/whose";
import { classify } from "../src/core/classify";
import { DICTIONARY } from "../src/app/dictionary";
import { ZH_NAMES } from "../src/app/dictionary-zh";
import type { AccountKind, CsvLayout, ParsedStatement, Txn } from "../src/core/model";
import { pairMoves, type Leg } from "../src/core/transfers";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import type { Value } from "../src/vault/records";
import type { Store } from "../src/vault/sync";
import { idOf, testVault } from "./vaulthelp";

const A = idOf(1), B = idOf(2), C = idOf(3), USD = idOf(4), CLOSED = idOf(5);
const month = "2026-11", today = "2026-11-20";
const share = { month, currency: "CAD", category: "dining" };
// (all four findings were fixed by Claude on 2026-12-12; they run as ordinary tests now)
const finding = (_n: number) => ({});

async function setup() {
  const vault = await testVault();
  const s = await openLedger(vault, new MemoryCache());
  let serial = 100;
  const account = (id: string, currency = "CAD", kind: AccountKind = "savings", closed = false) => {
    assert.ok(s.add("account", BOOK, { id, currency, kind, closed, name: `Invented lake ${id}` }).ok);
  };
  for (const id of [A, B, C]) account(id);
  account(USD, "USD"); account(CLOSED, "CAD", "savings", true);
  const line = (amount: number, fields: Partial<Txn> = {}) => {
    const t: Txn = { id: idOf(++serial), account: A, posted: "2026-11-10", amount, description: "INVENTED UNKNOWN KIOSK", ...fields };
    assert.ok(s.add("txn", groupOf(t.account), t as unknown as Value).ok);
    return t;
  };
  const remote = new MemoryRemote(vault.id);
  const other = await openLedger(vault, new MemoryCache());
  const sync = async () => {
    for (const device of [s, other, s, other]) assert.ok((await device.sync(remote)).ok);
  };
  return { s, other, line, sync, remote };
}

// Shallow-render the real Ring JSX, and the list of lines under it (Spend, charts.tsx), with deterministic hook state. No
// DOM, browser or network dependency. Only their hooks are replaced: all formatting, JSX branches and event handlers are
// production code.
type Node = { type?: unknown; props?: { children?: unknown; onClick?: unknown } };
function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object") return [];
  const node = value as Node;
  return [node, ...nodes(node.props?.children)];
}
async function ringModule() {
  const result = await build({
    stdin: { contents: 'export { Ring } from "./web/app/ui/overview-charts"; export { Spend } from "./web/app/ui/charts";', resolveDir: process.cwd(), loader: "ts" },
    bundle: true, write: false, format: "cjs", platform: "browser",
    banner: { js: 'var document={documentElement:{lang:"en"}}; var navigator={languages:["en"]};' },
    plugins: [{ name: "c47-shallow-hooks", setup(b) {
      b.onResolve({ filter: /^preact\/hooks$/ }, args => /\/(overview-charts|charts|flip)\.tsx?$/.test(args.importer.replaceAll("\\", "/")) ? { path: "hooks", namespace: "c47" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "c47" }, () => ({ contents: 'export const useState=()=>[null,()=>{}]; export const useId=()=>"c47-hint"; export const useRef=()=>({current:null}); export const useLayoutEffect=()=>{}; export const useEffect=()=>{};' }));
    } }],
  });
  const module = { exports: {} };
  new Function("module", "exports", result.outputFiles[0]!.text + "\n//# sourceURL=c47-ring.cjs")(module, module.exports);
  const { Ring, Spend } = module.exports as {
    Ring: (props: { rows: { category: string; amount: number }[]; total: number; currency: string; categoryText: (id: string | null) => string; open: () => void }) => unknown;
    Spend: (props: unknown) => unknown;
  };
  /** The buttons of the ring's own lines. */
  const buttons = (props: Parameters<typeof Ring>[0]): number =>
    nodes(nodes(Ring(props)).filter(n => n.type === Spend).map(n => Spend(n.props))).filter(n => n.type === "button" && typeof n.props?.onClick === "function").length;
  return { buttons };
}

test("C47 control: positive spending rows expose their drill-down buttons", async () => {
  const { buttons } = await ringModule();
  assert.equal(buttons({ rows: [{ category: "dining", amount: 1000 }], total: 1000, currency: "CAD", categoryText: String, open() {} }), 1);
});

test("C47 finding 1: a net refund must not remove drill-down from every category", finding(1), async () => {
  const { buttons } = await ringModule();
  const lines = [-200, -1200].map(dining => // positive total, then negative total
    buttons({ rows: [{ category: "dining", amount: dining }, { category: "groceries", amount: 1000 }], total: 1000 + dining, currency: "CAD", categoryText: String, open() {} }));
  assert.deepEqual(lines, [2, 2], "both category lines must remain actionable for positive and negative net totals");
});

test("C47 control: split, paired split, excess refund, unsorted, closed, USD and future dates agree to the cent", async () => {
  const { s, line } = await setup();
  line(-1000, { category: "dining" }); line(1700, { category: "dining" });
  line(-1000, { splits: [{ category: "dining", amount: -300 }, { category: "groceries", amount: -700 }] });
  const paired = line(-900, { splits: [{ category: "dining", amount: -400 }, { category: "groceries", amount: -500 }] });
  const into = line(900, { account: B });
  assert.ok(s.change(paired.id, { pair: into.id }).ok); assert.ok(s.change(into.id, { pair: paired.id }).ok);
  line(-77); line(88); line(-200, { account: CLOSED, category: "dining" });
  line(-500, { account: USD, category: "dining" });
  line(-100, { posted: "2026-11-29", category: "dining" }); // after today, same month: overview includes it
  line(-999, { posted: "2026-12-01", category: "dining" });
  const view = overviewOf(s, { month, today });
  for (const currency of view.currencies) for (const row of currency.spending) {
    assert.equal(listed(s, { share: { month, currency: currency.currency, category: row.category } }).spent, row.amount);
  }
  assert.equal(listed(s, { share }).spent, -300);
  assert.equal(listed(s, { share: { ...share, category: null } }).spent, 77);
  assert.equal(listed(s, { share, most: 1 }).spent, -300, "pagination must not truncate the total");
});

test("C47 control: a sync reclassifies a kept line without leaving its old contribution", async () => {
  const { s, other, line, sync } = await setup();
  const t = line(-321, { category: "dining" }); await sync();
  assert.equal(listed(s, { share }).spent, 321);
  assert.ok(choose(other, t.id, "groceries").ok); await sync();
  const result = listed(s, { share, keep: new Set([t.id]) });
  assert.equal(result.spent, 0); assert.equal(result.rows[0]?.classified.category, "groceries");
});

for (const boundary of ["month", "currency"] as const) {
  test(`C47 finding 2: keep must not retain a synced line from another ${boundary}`, finding(2), async () => {
    const { s, other, line, sync } = await setup();
    const t = line(-321, { category: "dining" }); await sync();
    assert.ok(choose(s, t.id, "groceries").ok); // Ledger now remembers this id in moved/keep
    await sync();
    assert.ok(other.change(t.id, boundary === "month" ? { posted: "2026-12-01" } : { account: USD }).ok);
    await sync();
    const result = listed(s, { share, keep: new Set([t.id]) });
    assert.equal(result.spent, 0);
    assert.deepEqual(result.rows.map(r => r.txn.id), [], "a November CAD list must not contain December or USD lines");
  });
}

const accounts = { a: { kind: "chequing", currency: "CAD" }, b: { kind: "savings", currency: "CAD" }, card: { kind: "credit", currency: "CAD" } } as const;
const leg = (id: string, account: string, amount: number, description: string, more: Partial<Leg> = {}): Leg => ({ id, account, amount, description, posted: "2026-11-10", ...more });

test("C47 control: one-sided card words ask; French and cross-bank Interac transfer words are sure", () => {
  for (const [out, into] of [["INVENTED ONLINE PAYMENT", "INVENTED CREDIT"], ["INVENTED DEBIT", "PAIEMENT MERCI"]]) {
    assert.equal(pairMoves([leg("o", "a", -1234, out!), leg("i", "card", 1234, into!)], accounts)[0]?.sure, false);
  }
  for (const [out, into] of [["INTERAC E-TRANSFER SENT INVENTED BANK A", "INTERAC E-TRANSFER RECEIVED INVENTED BANK B"], ["VIREMENT VERS EPARGNE", "TRANSFERT DE COMPTE"]]) {
    assert.equal(pairMoves([leg("o", "a", -1234, out!), leg("i", "b", 1234, into!)], accounts)[0]?.sure, true);
  }
  const plain = (type: string) => pairMoves([leg("o", "a", -1234, "INVENTED DEBIT", { type }), leg("i", "b", 1234, "INVENTED CREDIT", { type })], accounts)[0]?.sure;
  assert.equal(plain("XFER"), true); assert.equal(plain("PAYMENT"), false);
  assert.equal(pairMoves([leg("o", "card", -1234, "TRANSFER"), leg("i", "a", 1234, "TRANSFER")], accounts)[0]?.kind, "transfer");
  // IN-3 does not have a separate line-of-credit kind: if kept as credit, incoming payments use that kind's rule.
  assert.equal(pairMoves([leg("o", "a", -1234, "PAYMENT"), leg("i", "card", 1234, "PAYMENT")], accounts)[0]?.kind, "card-payment");
});

test("C47 finding 3: a later rejection on a stale device must invalidate a concurrent confirmation", finding(3), async () => {
  const { s, other, line, sync } = await setup();
  const out = line(-1234, { description: "INVENTED TRANSFER OUT" });
  const into = line(1234, { account: B, description: "INVENTED DEPOSIT" });
  await sync();
  assert.ok(answerMove(s, out.id, into.id, true).ok);
  assert.ok(answerMove(other, out.id, into.id, false).ok); // later answer, before receiving the first device's yes
  await sync();
  for (const device of [s, other]) {
    assert.deepEqual(device.get(out.id)?.notWith, [into.id]);
    assert.deepEqual(device.get(into.id)?.notWith, [out.id]);
    assert.equal(txns(device).find(t => t.id === out.id)?.pair, undefined, "a rejected reciprocal pair still hides both transactions");
    assert.equal(overviewOf(device, { month, today }).currencies[0]?.totals.income, 1234);
    assert.deepEqual(unsureMoves(device), []);
  }
});

test("C47 control: two concurrent rejections sharing one leg stay rejected on both devices", async () => {
  const { s, other, line, sync } = await setup();
  const out = line(-1234, { description: "INVENTED TRANSFER OUT" });
  const b = line(1234, { account: B, description: "INVENTED DEPOSIT" });
  const c = line(1234, { account: C, description: "INVENTED DEPOSIT" }); await sync();
  assert.ok(answerMove(s, out.id, b.id, false).ok);
  assert.ok(choose(other, b.id, "other-income").ok); // this device's current offer is now out/c
  assert.ok(answerMove(other, out.id, c.id, false).ok); await sync();
  for (const device of [s, other]) {
    const legs = txns(device);
    assert.deepEqual(pairMoves(legs, { [A]: accounts.a, [B]: accounts.b, [C]: accounts.b }), []);
  }
});

test("C47 control: undo after sync restores a free pair and preserves an unrelated rejection", async () => {
  const { s, other, line, sync } = await setup();
  const out = line(-1234, { description: "INVENTED TRANSFER OUT", notWith: [idOf(999)] });
  const into = line(1234, { account: B, description: "INVENTED DEPOSIT" });
  assert.ok(answerMove(s, out.id, into.id, true).ok);
  assert.ok(setUnpaired(s, out.id, into.id, true).ok); await sync();
  assert.ok(setUnpaired(s, out.id, into.id, false).ok); await sync();
  for (const device of [s, other]) {
    assert.equal(device.get(out.id)?.pair, into.id);
    assert.deepEqual(device.get(out.id)?.notWith, [idOf(999)]);
  }
});

test("C47 control: legacy unpaired and one-sided notWith each exclude a candidate", () => {
  const out = leg("o", "a", -100, "TRANSFER"), into = leg("i", "b", 100, "TRANSFER");
  for (const changes of [{ unpaired: true }, { notWith: ["i"] }]) assert.deepEqual(pairMoves([{ ...out, ...changes }, into], accounts), []);
  assert.deepEqual(pairMoves([out, { ...into, notWith: ["o"] }], accounts), []);
});

const layout = (name: string): CsvLayout => ({ delimiter: ",", width: 3, header: true, names: [name, "Amount", "Memo"], date: 0, dateStyle: "YMD", description: [2], decimal: ".", amount: { kind: "signed", columns: [{ column: 1 }], out: "minus" } });
const file: ParsedStatement = { parser: "csv", account: { currency: "CAD" }, lines: [], warnings: [], unread: 0 };
const recognizes = (s: Store, shape: CsvLayout, id: string) => {
  const match = whose(s, file, shape); assert.equal(match.to, "existing");
  if (match.to === "existing") assert.equal(match.account.id, id);
};

test("C47 control: a merge chain keeps distinct layouts, deduplicates its own, and stabilizes", async () => {
  const { s, other, sync, remote } = await setup();
  assert.ok(s.change(A, { layout: layout("Date") }).ok);
  assert.ok(s.change(B, { layout: layout("Day") }).ok);
  assert.ok(s.change(C, { layout: layout("Date"), layouts: [layout("Posted")] }).ok);
  assert.ok(joinAccounts(s, B, C).ok); assert.ok(joinAccounts(s, A, B).ok); await sync();
  for (const device of [s, other]) {
    for (const name of ["Date", "Day", "Posted"]) recognizes(device, layout(name), A);
    assert.equal((device.get(A)?.layouts as unknown[]).length, 2);
    assert.equal(reconcileRelationships(device), false);
  }
  let pushes = 0;
  const push = remote.push.bind(remote);
  remote.push = async (...args) => { pushes++; return push(...args); };
  await sync(); await sync(); assert.equal(pushes, 0, "unchanged syncs must stop writing");
  assert.ok(s.change(USD, { currency: "CAD", layout: layout("Day") }).ok);
  assert.equal(whose(s, file, layout("Day")).to, "new", "two open layout matches are ambiguous");
});

test("C47 control: concurrent merges recover every layout without a sync write loop", async () => {
  const { s, other, sync } = await setup();
  for (const [id, name] of [[A, "Date"], [B, "Day"], [C, "Posted"]]) assert.ok(s.change(id!, { layout: layout(name!) }).ok);
  await sync();
  assert.ok(joinAccounts(s, A, B).ok); assert.ok(joinAccounts(other, A, C).ok); await sync();
  for (const device of [s, other]) {
    for (const name of ["Date", "Day", "Posted"]) recognizes(device, layout(name), A);
    assert.equal(reconcileRelationships(device), false);
  }
});

test("C47 control: both invented statement word orders use the corrected public merchant name", () => {
  for (const description of ["SUPERMARKET 2000", "2000 SUPERMARKET"]) {
    const result = classify({ account: A, amount: -100, description: `INVENTED ${description}` }, { categories: [], rules: [], aliases: [], dictionary: DICTIONARY });
    assert.equal(result.merchant, "Supermarket 2000"); assert.equal(ZH_NAMES[result.merchant!], "超市2000");
  }
});


// Optional real-browser history checks: C47_BROWSER=1 (uses the repository's existing playwright-core).
// All requests are fulfilled or aborted in-process; no listener, real server, account or stored key is used.
if (process.env.C47_BROWSER === "1") {
  const browserFixture = async () => {
    const { chromium } = await import("playwright-core");
    const built = await build({
      stdin: { loader: "ts", resolveDir: process.cwd(), contents: `
        import { h, render } from "preact";
        import { App } from "./web/app/ui/App";
        import { setDemoRoom } from "./web/app/ui/room";
        import { setLang } from "./web/app/i18n";
        import { openLedger } from "./src/app/relationships";
        import { BOOK, groupOf } from "./src/app/ledger";
        import { MemoryCache, MemoryRemote } from "./src/vault/memory";
        import { testVault, idOf } from "./tests/vaulthelp";
        (async () => {
          const vault = await testVault();
          const store = await openLedger(vault, new MemoryCache());
          const remote = Object.assign(new MemoryRemote(vault.id), { signedOut: null, locked: false });
          store.add("account", BOOK, { id: idOf(1), kind: "savings", name: "Invented lake", currency: "CAD" });
          const add = (n, posted, amount, category) => store.add("txn", groupOf(idOf(1)), { id: idOf(n), account: idOf(1), posted, amount, category, description: "INVENTED UNKNOWN SHOP" });
          add(101,"2026-10-10",-111,"dining"); add(102,"2026-11-10",-222,"dining"); add(103,"2026-11-10",-333,"groceries");
          globalThis.c47 = { vault, remote, addDecember: () => add(104,"2026-12-01",-444,"dining") };
          setDemoRoom({ vault, store, remote, sample: () => new File([], "invented.csv") });
          setLang("en");
          render(h(App, { ask: async () => ({ status: 200, json: { ok: true, pending: null } }) }), document.body);
        })();
      ` }, bundle: true, write: false, format: "iife", platform: "browser", loader: { ".md": "text" },
      plugins: [{ name: "c47-no-server", setup(b) {
        b.onResolve({ filter: /\/door$/ }, args => args.importer.replaceAll("\\", "/").endsWith("/App.tsx") ? { path: "door", namespace: "c47-browser" } : undefined);
        b.onResolve({ filter: /\/remote$/ }, () => ({ path: "remote", namespace: "c47-browser" }));
        b.onLoad({ filter: /.*/, namespace: "c47-browser" }, args => ({ contents: args.path === "remote"
          ? 'export class HttpRemote { constructor() { return globalThis.c47.remote; } }'
          : 'export const askOver=()=>()=>{}; export const codeIn=()=>null; export const standing=async()=>({at:"vault",vault:globalThis.c47.vault.id,closing:null,consent:[]}); export const open=async()=>({ok:true,vault:globalThis.c47.vault}); export const draftAccount=()=>{}; export const enter=()=>{}; export const keep=()=>{}; export const leave=()=>{};' }));
      } }],
    });
    const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }), headless: true });
    const page = await browser.newPage({ locale: "en-CA", reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => route.request().url() === "https://c47.test/"
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><html><body><script src="/fixture.js"></script></body></html>' })
      : route.request().url() === "https://c47.test/fixture.js"
        ? route.fulfill({ contentType: "application/javascript", body: built.outputFiles[0]!.text }) : route.abort());
    try {
      await page.goto("https://c47.test/");
      await page.locator(".nav-overview").waitFor();
    } catch (error) { await browser.close(); throw error; }
    return { page, errors, browser };
  };

  test("C47 browser control: back and forward retain an explicitly chosen overview month and category", async () => {
    const { page, errors, browser } = await browserFixture();
    try {
      await page.locator(".nav-overview").click();
      await page.locator("#overview-month").selectOption("2026-10");
      const row = page.locator(".share-pick").filter({ hasText: "Eating out" });
      await row.hover();
      await page.locator(".spend-item.is-at").filter({ hasText: "Eating out" }).waitFor();
      await row.click();
      await page.locator(".ledger-only").waitFor();
      assert.equal(await page.locator(".ledger-only-amount").innerText(), "$1.11");
      await page.goBack(); await page.locator("#overview-month").waitFor();
      assert.equal(await page.locator("#overview-month").inputValue(), "2026-10");
      await page.goForward(); await page.locator(".ledger-only").waitFor();
      assert.equal(await page.locator(".ledger-only-amount").innerText(), "$1.11");
      // (since this review, the step keeps its category and the overview's step its month: a reload keeps both)
      await page.reload(); await page.locator(".ledger-only").waitFor();
      assert.equal(await page.locator(".ledger-only-amount").innerText(), "$1.11");
      await page.getByRole("button", { name: "All transactions", exact: true }).click();
      await page.reload(); await page.locator("#ledger-count").waitFor();
      assert.equal(await page.locator(".ledger-only").count(), 0); // all the lines asked for stay all the lines
      assert.equal(await page.locator("#ledger-count").innerText(), "3 transactions");
      await page.goBack(); await page.locator("#overview-month").waitFor();
      assert.equal(await page.locator("#overview-month").inputValue(), "2026-10");
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });

  test("C47 finding 4: back retains the default overview month when a newer month arrives", finding(4), async () => {
    const { page, errors, browser } = await browserFixture();
    try {
      await page.locator(".nav-overview").click(); await page.locator("#overview-month").waitFor();
      assert.equal(await page.locator("#overview-month").inputValue(), "2026-11");
      const row = page.locator(".share-pick").filter({ hasText: "Eating out" });
      await row.hover();
      await page.locator(".spend-item.is-at").filter({ hasText: "Eating out" }).waitFor();
      await row.click();
      await page.locator(".ledger-only").waitFor();
      await page.evaluate("c47.addDecember()"); // store change models a newer import received while in the ledger
      await page.goBack(); await page.locator("#overview-month").waitFor();
      assert.deepEqual(errors, []);
      assert.equal(await page.locator("#overview-month").inputValue(), "2026-11", "returning from November must not jump to December");
    } finally { await browser.close(); }
  });
}
