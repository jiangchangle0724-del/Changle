// What's On: the libraries' hand-over (src/handoff.ts). GitHub runs this twice a day, meant for 18:00
// and 05:50 Vancouver time (.github/workflows/events-libraries.yml), though GitHub often starts it
// hours later. It reads Vancouver's and Richmond's library pages with exactly the requests the 06:00
// run would make, for the run still to come (handoffDates: in the evening tomorrow's), and hands each
// page to the Worker, which keeps it for that run, or reads it at once when today's run has gone past
// that library (src/arrival.ts). (BiblioCommons refuses Cloudflare Workers.)
//   npm run libraries -- --dry-run   read the pages and print what came; nothing is sent, nothing needed
//   npm run libraries                read, then hand over to EVENTS_HANDOFF_URL. On GitHub the job signs
//                                    in with GitHub's own token (src/oidc.ts): nothing to set. Elsewhere,
//                                    set EVENTS_HANDOFF_KEY, the same key as the Worker's.
// Ends with an error (a red run on GitHub) when a library couldn't be read to the end or the Worker
// refuses a page. The pages read before a library failed are still handed over.
import { fetchPages, handOver, handoffCredential, handoffDates, HANDOFF_SOURCES, signInWith, whatCameOf, type Handed, type Page } from "../src/handoff";
import { windowOf } from "../src/time";

const dry = process.argv.includes("--dry-run");
const endpoint = process.env.EVENTS_HANDOFF_URL ?? "";
const signIn = signInWith(process.env);

/** A failure, said loudly: on GitHub also as an error on the run's page. */
function fail(text: string): void {
  console.error(process.env.GITHUB_ACTIONS === "true" ? `::error title=What's On libraries::${text}` : `error: ${text}`);
  process.exitCode = 1;
}

const kb = (chars: number) => `${Math.round(chars / 1024)} KB`;
const sum = (pages: Page[], f: (p: Page) => number) => pages.reduce((n, p) => n + f(p), 0);

async function main(): Promise<void> {
  if (!dry && !endpoint) return fail("EVENTS_HANDOFF_URL is not set (where to hand the pages over), or run with --dry-run");
  if (!dry && !signIn) {
    return fail("No way to sign in to the Worker: on GitHub the job needs `permissions: id-token: write` (events-libraries.yml has it); elsewhere set EVENTS_HANDOFF_KEY; or run with --dry-run");
  }
  for (const date of handoffDates(Date.now())) await handDay(date);
}

/** One run's pages, each library's, read and handed over. */
async function handDay(date: string): Promise<void> {
  const w = windowOf(date);
  console.log(`The libraries' pages for the run of ${date} (its 14 days: ${w.from} to ${w.to})${dry ? ". Dry run: nothing is sent." : ""}`);
  for (const src of HANDOFF_SOURCES) {
    const { pages, error } = await fetchPages(src, date, fetch);
    console.log(`${src.name} (${src.id}): ${pages.length} pages, ${kb(sum(pages, (p) => p.raw.length))}, ${sum(pages, (p) => p.found)} events, ${sum(pages, (p) => p.inWindow)} in the 14 days`);
    for (const p of pages) console.log(`  part ${p.part}: ${kb(p.raw.length)}, ${p.found} events, ${p.inWindow} in the 14 days`);
    if (!dry && pages.length > 0) {
      // a fresh token for each library: GitHub's last minutes, and reading a library can take one
      const credential = await handoffCredential(process.env, fetch);
      const answers: Handed[] = [];
      for (const p of pages) answers.push(await handOver(fetch, endpoint, credential, src.id, date, p));
      console.log(`  handed over: ${pages.length} pages (${signIn === "key" ? "with the key" : "signed in by GitHub"})`);
      console.log(`  ${whatCameOf(answers)}`);
    }
    if (error) fail(`${error}${pages.length > 0 && !dry ? ". The pages before it were handed over; the run will ask the library for the rest itself." : ""}`);
  }
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
