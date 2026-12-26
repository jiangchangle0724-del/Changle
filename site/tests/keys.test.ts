// The look for keys in what a pull request adds (scripts/keys.mjs). The made-up ones here are put together as it runs:
// written out, they'd be found in this file.
import assert from "node:assert/strict";
import { KINDS, keysIn } from "../scripts/keys.mjs";

const x = (n: number, of = "aB3dE5gH7jK9mN1p") => of.repeat(Math.ceil(n / of.length)).slice(0, n);
const made: Record<string, string[]> = {
  Anthropic: [`sk-${"ant"}-api03-${x(40)}`],
  OpenAI: [`sk-${"proj"}-${x(40)}`, `sk${"-"}${x(48)}`],
  Google: [`AI${"za"}${x(35)}`],
  "Google sign-in": [`GOC${"SPX"}-${x(28)}`],
  GitHub: [`gh${"p_"}${x(36)}`, `github${"_pat_"}${x(60)}`],
  Stripe: [`sk${"_live_"}${x(24)}`, `wh${"sec_"}${x(32)}`],
  Resend: [`re${"_"}${x(8)}_${x(24)}`],
  Twilio: [`S${"K"}${x(32, "0123456789abcdef")}`],
  Amazon: [`AK${"IA"}${x(16, "ABCDEFGH01234567")}`],
  Slack: [`xo${"xb-"}${x(24)}`],
  Cloudflare: [`CLOUDFLARE${"_API_TOKEN"}="${x(40)}"`],
  "a private key": [`-----BEGIN ${"EC PRIVATE"} KEY-----`],
  "a sign-in token": [`ey${"J"}${x(24)}.ey${"J"}${x(24)}.${x(30)}`],
};
const diff = (...lines: string[]) => ["diff --git a/tools/x.ts b/tools/x.ts", "--- a/tools/x.ts", "+++ b/tools/x.ts", `@@ -9,0 +10,${lines.length} @@`, ...lines.map((line) => `+${line}`)].join("\n");

assert.deepEqual(Object.keys(made).sort(), Object.keys(KINDS).sort());
for (const [kind, keys] of Object.entries(made)) for (const key of keys) assert.ok(keysIn(diff("const a = 1;", `const key = '${key}';`)).some(([file, line, what]) => file === "tools/x.ts" && line === 11 && what === kind), kind);
console.log("ok   every kind is found, with its file and its line");

const plain = ['const token = "test-session-owner-0000000";', "sk-learn, task-force-and-other-words-with-hyphens-in-them", "whsec_test", "AIzaSyD-short", 'import { x } from "../re_export_everything"', "https://changle.ca/tuan/o/ABCDEF", "SKU 0123", `<svg d="M${x(200)}">`];
assert.deepEqual(keysIn(diff(...plain)), []);
assert.deepEqual(keysIn(diff().replace("@@ -9,0 +10,0 @@", `@@ -9 +9 @@\n-old '${made.GitHub[0]}'\n context '${made.GitHub[0]}'`)), []);
console.log("ok   words, addresses and pictures aren't keys, nor is one that's being taken out");
