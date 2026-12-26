/**
 * Keys that don't belong here. This repository is public, and whoever collects keys finds one in it within minutes
 * (AGENTS.md: they live only in Cloudflare). This reads a change as `git diff` writes it and looks at each line it adds
 * for anything shaped like a key. It says which file and what kind, never the key itself: CI's log is public too.
 *
 *   git diff --unified=0 origin/main... | node site/scripts/keys.mjs
 *
 * .github/workflows/keys.yml runs it on every pull request. If it finds one, taking the line out isn't enough: the key
 * has been seen. Make a new one where it came from, put that in Cloudflare, and stop the old one.
 */
import { pathToFileURL } from "node:url";

/** What each kind looks like. (A long random part each time: a name or a made-up word in a test isn't one.) */
export const KINDS = {
  Anthropic: /\bsk-ant-[\w-]{24,}/,
  OpenAI: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}/,
  Google: /\bAIza[\w-]{35}/,
  "Google sign-in": /\bGOCSPX-[\w-]{20,}/,
  GitHub: /\b(?:gh[oprsu]_[A-Za-z0-9]{30,}|github_pat_\w{40,})/,
  Stripe: /\b(?:[rs]k_(?:live|test)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{24,})/,
  Resend: /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/,
  Twilio: /\bSK[0-9a-f]{32}\b/,
  Amazon: /\bAKIA[0-9A-Z]{16}\b/,
  Slack: /\bxox[abprs]-[A-Za-z0-9-]{12,}/,
  Cloudflare: /cloudflare\w*(?:token|key)["'\s:=]+[\w-]{37,}/i,
  "a private key": /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/,
  "a sign-in token": /\beyJ[\w-]{16,}\.eyJ[\w-]{16,}\.[\w-]{16,}/,
};

/** Where a change adds one: [file, line, kind], a line of a file once for each kind. */
export function keysIn(diff) {
  const found = [];
  let file = "";
  let line = 0;
  for (const text of diff.split("\n")) {
    if (text.startsWith("+++ ")) file = text.slice(4).replace(/^b\//, "");
    else if (text.startsWith("@@")) line = Number(/\+(\d+)/.exec(text)?.[1] ?? 0);
    else if (text.startsWith("+")) {
      for (const [kind, shape] of Object.entries(KINDS)) if (shape.test(text)) found.push([file, line, kind]);
      line++;
    }
  }
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let diff = "";
  for await (const part of process.stdin) diff += part;
  const found = keysIn(diff);
  for (const [file, line, kind] of found) console.log(`${file}:${line}: this looks like a key (${kind})`);
  if (found.length) {
    console.log("\nIt has been seen by now. Make a new one where it came from, put that in Cloudflare, stop the old one, and take this line out.");
    console.log("(In a page of somebody else's, saved for a test, it's theirs: write KEY in its place.)");
    process.exit(1);
  }
  console.log("no keys in what this adds");
}
