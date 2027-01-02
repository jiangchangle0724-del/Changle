/*
 * 心里有数 · MoneyLens's page on the main site (src/tools/financeDoor.ts, src/tools/Finance.tsx): the
 * way in to money.changle.ca. Run with `npx tsx tests/finance.test.ts`
 *  1. A code is taken to MoneyLens's own address and nowhere else, in the fragment, and only when
 *     it looks like a code.
 *  2. Why no code came, as what the page says.
 *  3. The page itself never reads where to go from the address, and leaves for nowhere else.
 *  5. Its card, for whoever may go in (src/tools/financeWay.ts): straight there with a code, and to nowhere else whatever
 *     comes back; a new sign-in no more than once in 25 minutes.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import ts from "typescript";
import { AUDIENCE, isNonce, MONEY, troubleOf, wayIn } from "../src/tools/financeDoor";
import { AUDIENCES } from "../worker/handoffCodes";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const eq = (got: unknown, want: unknown, msg: string) => ok(got === want, `${msg} → ${JSON.stringify(got)}${got === want ? "" : `, wanted ${JSON.stringify(want)}`}`);

// 1. where a code goes
eq(MONEY, "https://money.changle.ca", "MoneyLens's address is written out");
ok((AUDIENCES as readonly string[]).includes(AUDIENCE), "the accounts service makes codes for the audience this page asks for");
const code = "kq3B7xT0aVY2uW9nL5dR8sH1cJ6mP4zE-_AbCdEfGhI";
eq(wayIn(code), `https://money.changle.ca/#h=${code}`, "a code rides in the fragment of MoneyLens's own address");
eq(new URL(wayIn(code)!).origin, "https://money.changle.ca", "and the address is MoneyLens's whatever the code is");
for (const bad of [undefined, null, 7, {}, "", "short", "n".repeat(129), `${code}&to=https://elsewhere.example`, `${code}#x`, `${code}/..`, "@elsewhere.example/aaaaaaaaaaaaaaaaaaaa", "has space in it and is long enough", "代码代码代码代码代码代码代码代码代码代码代码代码"])
  eq(wayIn(bad), null, `what is not a code is taken nowhere (${String(bad).slice(0, 14) || "empty"})`);
// (whatever a code could hold, the browser lands on MoneyLens: only its letters are let through)
for (const odd of ["a".repeat(20), "-".repeat(20), "_".repeat(128), "0".repeat(64)]) eq(new URL(wayIn(odd)!).href, `https://money.changle.ca/#h=${odd}`, "every shape a code can have lands there");

ok(isNonce("n".repeat(20)) && isNonce("n".repeat(64)) && isNonce("aB3_-".repeat(8)), "a nonce is 20 to 64 of the letters a nonce has");
ok(![undefined, null, 5, "", "n".repeat(19), "n".repeat(65), "nonce with a space in it....", "nonce/with/slashes/in/it....", "<script>alert(1)</script>...."].some(isNonce), "and nothing else is one");

// 2. why no code came
eq(troubleOf(null), "offline", "no answer at all");
eq(troubleOf(401, "signin"), "sign-in", "nobody signed in");
eq(troubleOf(429, "slow-down"), "slow-down", "too many codes asked for");
eq(troubleOf(400, "nonce"), "bad-link", "the nonce was not taken");
eq(troubleOf(400, "aud"), "bad-link", "the audience was not taken");
eq(troubleOf(400, "something-else"), "failed", "another 400 is not the link's doing");
for (const [status, word] of [[403, "banned"], [503, "paused"], [500, "500"], [404, "404"], [200, ""]] as const) eq(troubleOf(status, word), "failed", `${status} ${word}`);

// 3. the page: the one address it leaves for is the one above
const page = readFileSync(new URL("../src/tools/Finance.tsx", import.meta.url), "utf8");
const leaves = [...page.matchAll(/window\.location\.(\w+)\(([^)]*)\)/g)].map((m) => `${m[1]}(${m[2]})`);
ok(JSON.stringify([...new Set(leaves)].sort()) === JSON.stringify(["assign(`${MONEY}/`)", "replace(to)"]), `the page leaves by wayIn's address, or for MoneyLens's front page, and no other way (${leaves.join(", ")})`);
ok(/const to = wayIn\(code\);/.test(page), "the address it leaves for with a code is wayIn's");
ok(!/location\.(href|search|hash|pathname)|URLSearchParams|document\.referrer|window\.open|\.href\s*=/.test(page), "it reads nothing of the address, and opens nothing");
ok(/body: \{ aud: AUDIENCE, nonce \}/.test(page), "it asks for a code for MoneyLens, bound to the nonce it was opened with");
ok(!/localStorage|sessionStorage|document\.cookie|console\./.test(page), "the code and the nonce are kept nowhere and written to no log");

// 4. the page opened by itself (FinanceIntro.tsx): plain links to the demo and to MoneyLens, and nothing that runs.
// (Two other models' reviews of the intro, three rounds: a list of forbidden spellings can be got round, so the source
// is parsed and held to exactly what it holds. Every name it declares or uses is on the list below, so nothing can
// be reached from outside or shadowed; the only call is `points.map` with an arrow function; no spread, `new`,
// computed name or dynamic import; only the page's own elements and attributes; and the two links' addresses,
// written out. When the intro changes on purpose, these lists change with it.)
const IMPORTS: Record<string, readonly string[]> = { "lucide-react": ["CalendarClock", "ChartPie", "Coins", "Download", "FileSpreadsheet", "HandCoins", "KeyRound", "LockKeyhole", "Luggage", "MessageCircleQuestion", "Play", "ShieldCheck", "Tags", "Target", "LucideIcon"], "./financeDoor": ["MONEY"] };
/** the names the intro declares itself: its type, its two lists, its two functions, and their parameters */
const DECLARED = ["Point", "DOES", "KEEPS", "Points", "FinanceIntro", "points", "zh", "Icon", "zhName", "enName", "z", "en"];
const NAMES = new Set([...Object.values(IMPORTS).flat(), ...DECLARED, "string", "boolean"]);
/** the page's own elements and attributes: text, lists, sections and links; nothing that loads, runs or sends */
const TAGS = ["div", "p", "a", "section", "h2", "ul", "li", "span"];
const ATTRIBUTES = ["className", "href", "id", "key", "aria-hidden", "aria-labelledby"];
const passive = (source: string): string[] => {
  const wrong: string[] = [];
  const file = ts.createSourceFile("FinanceIntro.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      const from = (statement.moduleSpecifier as ts.StringLiteral).text;
      const bound = statement.importClause?.namedBindings;
      const names = bound && ts.isNamedImports(bound) ? bound.elements.map((e) => (e.propertyName ?? e.name).text + (e.propertyName ? ` as ${e.name.text}` : "")) : [];
      if (!IMPORTS[from] || !statement.importClause || statement.importClause.name || !names.length || names.some((n) => !IMPORTS[from]!.includes(n))) wrong.push(`an import from ${from}`);
    } else if (ts.isTypeAliasDeclaration(statement)) {
      if (statement.name.text !== "Point" || statement.modifiers?.length) wrong.push(`the type ${statement.name.text}`);
    } else if (ts.isVariableStatement(statement)) {
      // its two lists, and nothing else at the top: arrays written out, of points written out
      for (const d of statement.declarationList.declarations) if (!ts.isIdentifier(d.name) || !["DOES", "KEEPS"].includes(d.name.text) || !d.initializer || !ts.isArrayLiteralExpression(d.initializer) || statement.modifiers?.length) wrong.push(`the list ${d.name.getText(file)}`);
    } else if (ts.isFunctionDeclaration(statement)) {
      const name = statement.name?.text ?? "";
      const modifiers = (statement.modifiers ?? []).map((m) => m.getText(file)).join(" ");
      if (!((name === "Points" && modifiers === "") || (name === "FinanceIntro" && modifiers === "export"))) wrong.push(`the function ${name} (${modifiers})`);
    } else wrong.push(`a statement of kind ${ts.SyntaxKind[statement.kind]}`);
  }
  let anchors = 0;
  const hrefs: string[] = [];
  const visit = (node: ts.Node): void => {
    const parent = node.parent;
    // what is declared: only the intro's own names
    if ((ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node)) && node.name && ts.isIdentifier(node.name) && !DECLARED.includes(node.name.text)) wrong.push(`a declaration of ${node.name.text}`);
    // what is used: only those names and the imports (a property's own name, a JSX attribute's and a plain element's aside)
    if (ts.isIdentifier(node) && parent) {
      const tag = (ts.isJsxOpeningElement(parent) || ts.isJsxClosingElement(parent) || ts.isJsxSelfClosingElement(parent)) && parent.tagName === node;
      const property = (ts.isPropertyAccessExpression(parent) && parent.name === node) || ((ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent)) && parent.name === node) || (ts.isBindingElement(parent) && parent.propertyName === node) || ts.isImportSpecifier(parent) || ts.isJsxAttribute(parent);
      if (!(tag && /^[a-z]/.test(node.text)) && !property && !NAMES.has(node.text)) wrong.push(`the name ${node.text}`);
    }
    // a function only draws: one return, or an arrow's single expression
    if ((ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && node.body && ts.isBlock(node.body) && !(node.body.statements.length === 1 && ts.isReturnStatement(node.body.statements[0]!))) wrong.push(`a function that does more than draw: ${node.getText(file).slice(0, 40)}`);
    if (ts.isFunctionExpression(node) || ts.isClassLike(node) || ts.isDeleteExpression(node) || ts.isPrefixUnaryExpression(node) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(node.operator) || ts.isPostfixUnaryExpression(node)) wrong.push(`${ts.SyntaxKind[node.kind]}: ${node.getText(file).slice(0, 40)}`);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) wrong.push(`an assignment: ${node.getText(file).slice(0, 40)}`);
    // a point's icon is one of the imported icons, never a string that would become an element
    if (ts.isPropertyAssignment(node) && node.name.getText(file) === "icon" && !(ts.isIdentifier(node.initializer) && IMPORTS["lucide-react"]!.includes(node.initializer.text))) wrong.push(`an icon: ${node.initializer.getText(file).slice(0, 40)}`);
    // the one property read is the list's own `points.map`
    if (ts.isPropertyAccessExpression(node) && !(node.name.text === "map" && ts.isIdentifier(node.expression) && node.expression.text === "points" && parent && ts.isCallExpression(parent) && parent.expression === node)) wrong.push(`a property read: ${node.getText(file).slice(0, 40)}`);
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const mapsPoints = ts.isPropertyAccessExpression(callee) && callee.name.text === "map" && ts.isIdentifier(callee.expression) && callee.expression.text === "points" && node.arguments.length === 1 && ts.isArrowFunction(node.arguments[0]!);
      if (!mapsPoints) wrong.push(`a call: ${callee.getText(file).slice(0, 40)}`);
    }
    if (ts.isNewExpression(node) || ts.isTaggedTemplateExpression(node) || node.kind === ts.SyntaxKind.ImportKeyword || ts.isAwaitExpression(node) || ts.isJsxSpreadAttribute(node) || ts.isSpreadAssignment(node) || ts.isSpreadElement(node) || ts.isComputedPropertyName(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node) || ts.isElementAccessExpression(node)) wrong.push(`${ts.SyntaxKind[node.kind]}: ${node.getText(file).slice(0, 40)}`);
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(file);
      if (tag === "a") anchors++;
      if (/^[a-z]/.test(tag) && !TAGS.includes(tag)) wrong.push(`the element <${tag}>`);
      // (the intro's own list takes its points and the language; an icon, only to be hidden from screen readers)
      const allowed = tag === "Points" ? ["points", "zh"] : /^[A-Z]/.test(tag) ? ["aria-hidden"] : ATTRIBUTES;
      for (const attribute of node.attributes.properties) {
        if (!ts.isJsxAttribute(attribute)) continue;
        const name = attribute.name.getText(file);
        if (!allowed.includes(name)) wrong.push(`the attribute ${name} on <${tag}>`);
        if (name === "href") hrefs.push(attribute.initializer ? attribute.initializer.getText(file) : "");
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  if (anchors !== 2 || JSON.stringify(hrefs) !== JSON.stringify(["{`${MONEY}/demo#tour`}", "{`${MONEY}/`}"])) wrong.push(`links: ${anchors} anchors, ${hrefs.join(" ")}`);
  return wrong;
};
const intro = readFileSync(new URL("../src/tools/FinanceIntro.tsx", import.meta.url), "utf8");
ok(passive(intro).length === 0, `the intro links to the demo and to MoneyLens's front page and nowhere else, and runs nothing (${passive(intro).join("; ")})`);
const body = "export function FinanceIntro({ zh }: { zh: boolean }) {";
const close = intro.lastIndexOf("</div>");
const front = '<a className="finance-open" href={`${MONEY}/`}';
for (const [what, changed] of [
  ["an extra link", intro.slice(0, close) + '<a href="https://elsewhere.example/">x</a>' + intro.slice(close)],
  ["a request", intro.replace(body, `${body}\n  void fetch("https://elsewhere.example/");`)],
  ["a request by another name", intro.replace(body, `${body}\n  const request = fetch;\n  request("https://elsewhere.example/");`)],
  ["an optional call", intro.replace(body, `${body}\n  fetch?.("https://elsewhere.example/");`)],
  ["a handler", intro.replace(front, `${front} onClick={() => undefined}`)],
  ["a destination overridden by a spread", intro.replace(front, `${front} {...{ [String("href")]: "https://elsewhere.example/" }}`)],
  ["a destination overridden by HREF", intro.replace(front, `${front} HREF="https://elsewhere.example/"`)],
  ["a ping", intro.replace(front, `${front} ping="https://elsewhere.example/"`)],
  ["a style that loads", intro.replace('<div className="finance-intro">', '<div className="finance-intro" style={{ backgroundImage: "url(https://elsewhere.example/a.png)" }}>')],
  ["MONEY shadowed", intro.replace(body, `${body}\n  const MONEY = "https://elsewhere.example";`)],
  ["a parameter named for the address", intro.replace("function Points({ points, zh }", "function Points({ points, zh, location }").replace("<span>{zh ? z : en}</span>", "<span>{zh ? z : en}{location.search}</span>")],
  ["a function built through map", intro.replace("type Point =", 'const o = { map: DOES.map.constructor };\ntype Point =').replace("<p className=\"finance-lead\">", "<p className=\"finance-lead\">{[1].map(o.map(\"return 1\"))}")],
  ["an import run for its effect", `import "./tracking";\n${intro}`],
  ["the window", intro.replace(body, `${body}\n  const w = window;`)],
  ["a picture", intro.slice(0, close) + '<img alt="" />' + intro.slice(close)],
  ["a prototype changed", intro.replace(body, `${body}\n  DOES.constructor.prototype.x = zh;`)],
  ["__proto__ changed", intro.replace(body, `${body}\n  DOES.__proto__ = null;`)],
  ["a delete", intro.replace(body, `${body}\n  delete DOES.length;`)],
  ["a loop", intro.replace(body, `${body}\n  while (zh) {}`)],
  ["a throw", intro.replace(body, `${body}\n  throw zh;`)],
  ["a list named points at the top", intro.replace("type Point =", 'const points = { map: DOES.map.constructor };\ntype Point =')],
  ["a default export", intro.replace("export function FinanceIntro", "export default function FinanceIntro")],
  ["an icon that is a string", intro.replace("{ icon: Download,", '{ icon: "img" as never,')],
] as const) ok(changed !== intro && passive(changed).length > 0, `the check catches ${what}`);

// 5. the card's own way in
{
  const { outputFiles } = await build({ stdin: { contents: 'export { straightIn } from "./src/tools/financeWay";', resolveDir: fileURLToPath(new URL("..", import.meta.url)), loader: "ts" }, bundle: true, write: false, format: "esm", define: { "import.meta.env.VITE_ROOMS_URL": '"https://rooms.changle.test"' } });
  const { straightIn } = (await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`)) as { straightIn(id: string): Promise<string> };
  const nonce = "n".repeat(43);
  let kept: Record<string, string> = {};
  let asked: { url: string; init: RequestInit }[] = [];
  const was = { fetch: globalThis.fetch, now: Date.now };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), removeItem: (k: string) => delete kept[k] } });
  /** what each of the two answers; a function may throw, as a network that is not there does */
  const answers = (knock: () => Response | Promise<Response>, handoff: () => Response | Promise<Response> = () => Response.json({ code })) => {
    asked = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      asked.push({ url, init });
      return url.startsWith(MONEY) ? knock() : handoff();
    }) as typeof fetch;
  };
  const front = `${MONEY}/`;
  answers(() => Response.json({ ok: true, nonce }));
  Date.now = () => 1_800_000_000_000;
  eq(await straightIn("u1"), `${MONEY}/#h=${code}`, "a nonce, a code for it, and there with it");
  eq(JSON.stringify(asked.map(({ url, init }) => [init.method, url, init.credentials])), JSON.stringify([["POST", `${MONEY}/knock`, "include"], ["POST", "https://rooms.changle.test/api/handoff", "same-origin"]]), "the two asked, in order, and nobody else");
  ok(asked[0].init.body === undefined && asked[0].init.headers === undefined, "MoneyLens is told nothing by it: no body, no header");
  eq(asked[1].init.body as string, JSON.stringify({ aud: AUDIENCE, nonce }), "the code is for MoneyLens, bound to that nonce");
  eq(JSON.stringify(kept), JSON.stringify({ "lazysusan.pid": kept["lazysusan.pid"], "changle.money": "u1 1800000000000" }), "kept: who was taken in and when, and neither the nonce nor the code");
  for (const [later, id, wanted, why] of [
    [25 * 60_000 - 1, "u1", 0, "pressed again within 25 minutes: still signed in there, nothing is asked"],
    [25 * 60_000, "u1", 2, "later than that: asked again"],
    [1, "u2", 2, "somebody else signed in here meanwhile: theirs is asked for"],
    [-1, "u1", 2, "a clock that was put back"],
  ] as const) {
    kept["changle.money"] = "u1 1800000000000";
    answers(() => Response.json({ ok: true, nonce }));
    Date.now = () => 1_800_000_000_000 + later;
    const to = await straightIn(id);
    ok(asked.length === wanted && to === (wanted ? `${MONEY}/#h=${code}` : front), why);
  }
  const offline = () => Promise.reject(new TypeError("offline"));
  for (const [what, knock, handoff] of [
    ["no answer", offline],
    ["a refusal", () => Response.json({ ok: false, why: "origin" }, { status: 403 })],
    ["an answer that is none", () => new Response("<html>")],
    ["a nonce that is none", () => Response.json({ ok: true, nonce: "https://elsewhere.example/" })],
    ["nobody signed in here after all", () => Response.json({ ok: true, nonce }), () => Response.json({ error: "signin" }, { status: 401 })],
    ["no code", () => Response.json({ ok: true, nonce }), () => Response.json({})],
    ["a code that is none", () => Response.json({ ok: true, nonce }), () => Response.json({ code: "@elsewhere.example/aaaaaaaaaaaaaaaaaaaa" })],
    ["no code for want of a network", () => Response.json({ ok: true, nonce }), offline],
  ] as [string, () => Response | Promise<Response>, (() => Response | Promise<Response>)?][]) {
    kept = {};
    answers(knock, handoff);
    eq(await straightIn("u1"), front, `${what}: its front page, which goes on from there`);
    ok(!("changle.money" in kept), `${what}: and nobody counts as taken in`);
  }
  globalThis.fetch = was.fetch;
  Date.now = was.now;
  const source = readFileSync(new URL("../src/tools/financeWay.ts", import.meta.url), "utf8");
  ok(!/location|document|window|console\.|https?:\/\//.test(source.replace(/\/\*[\s\S]*?\*\//g, "")), "it takes nobody anywhere by itself, reads nothing of the page and has no address of its own");
}

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall good");
