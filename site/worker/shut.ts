/**
 * The networks shut out (traps.ts), as one server knows them. The hub keeps the list; a server asks for it once a minute
 * at most, wherever it runs, and only the first request there waits for the answer. When it can't be had, nobody is shut
 * out: the party comes first, as with the rest of the guard (guard.ts).
 *
 * The rooms server uses this, and so do the tools that keep what people wouldn't want read (温村好物, 两清, 心里有数),
 * which ask it through its `Traps` door.
 */

/** Kept this long here; and at the edge, for the other machines of the same place, whose requests to the hub are counted by the day. (Where somebody has just been shut out, both know at once: `learn`.) */
const FRESH = 60_000;
const AT_THE_EDGE = 300;
/** The first request waits this long for the answer, no longer. */
const PATIENCE = 1_500;

type Ask = () => Promise<readonly string[]>;

/** `edge`: the address the list is kept under in Cloudflare's cache, which nobody can ask for. */
export class ShutOut {
  private nets: ReadonlySet<string> = new Set();
  private until = 0;
  private readonly edge: string;

  constructor(edge: string) {
    this.edge = edge;
  }

  /** Is this network shut out? `ask`: the hub; `later`: what may go on after the answer (ctx.waitUntil). */
  async has(net: string, ask: Ask, later: (p: Promise<unknown>) => void, now = Date.now()): Promise<boolean> {
    if (!net) return false;
    // (each request asks for itself: what one request waits for isn't another's to wait for)
    if (this.until === 0) await Promise.race([this.read(ask, now), new Promise((done) => setTimeout(done, PATIENCE))]);
    else if (now >= this.until) {
      this.until = now + FRESH;
      later(this.read(ask, now));
    }
    return this.nets.has(net);
  }

  /** The list has just changed: known here at once, and to whoever asks at this edge next. */
  async learn(nets: readonly string[], now = Date.now()): Promise<void> {
    this.nets = new Set(nets);
    this.until = now + FRESH;
    await this.keep(nets);
  }

  private async read(ask: Ask, now: number): Promise<void> {
    try {
      const kept = await this.cache()?.match(this.edge);
      const nets = kept ? ((await kept.json()) as string[]) : await ask();
      this.nets = new Set(nets);
      if (!kept) await this.keep(nets);
    } catch {
      // as it last was
    }
    // (whatever came of it, it isn't asked again for a minute)
    this.until = now + FRESH;
  }

  private async keep(nets: readonly string[]): Promise<void> {
    try {
      await this.cache()?.put(this.edge, new Response(JSON.stringify(nets), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${AT_THE_EDGE}` } }));
    } catch {
      // the next one asks the hub
    }
  }

  private cache(): Cache | undefined {
    return typeof caches === "undefined" ? undefined : (caches as unknown as { default: Cache }).default;
  }
}
