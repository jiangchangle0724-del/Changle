// The teachers' suits, fetched as they're wanted (/party/coach/<suit>.gz, a file each) and kept: the
// last few as they are on the stage, so going back to a song is at once. Each comes with the head it's
// worn with (head-girl.gz, head-boy.gz: fetched once, and kept).
import { unpackHead, type HeadFile } from "./head";
import { printOf } from "./print";
import { outfitOf } from "./outfits";
import { unpackSuit, type Suit } from "./suit";
import { Teacher } from "./teacher";

/** each suit's file carries a mark of what's in it (scripts/build.mjs): "track-g:1a2b3c4d,…" */
const MARKS = new Map("__SUITS__".split(",").map((x) => x.split(":") as [string, string]));
const KEEP = 4;

export class Wardrobe {
  private readonly suits = new Map<string, Promise<Suit>>();
  private readonly ready = new Map<string, Suit>();
  private readonly heads = new Map<string, Promise<HeadFile>>();
  private readonly skulls = new Map<string, HeadFile>();

  constructor(private readonly from: (name: string) => string = (n) => `/party/coach/${n}.gz${MARKS.has(n) ? `?v=${MARKS.get(n)}` : ""}`) {}

  /** One of the two heads, fetched if it isn't here yet. */
  head(who: string): Promise<HeadFile> {
    let h = this.heads.get(who);
    if (!h) {
      h = fetch(this.from(`head-${who}`)).then(async (r) => {
        if (!r.ok) throw new Error(`head-${who} ${r.status}`);
        const skull = unpackHead(new Uint8Array(await r.arrayBuffer()));
        this.skulls.set(who, skull);
        return skull;
      });
      h.catch(() => this.heads.delete(who));
      this.heads.set(who, h);
    }
    return h;
  }

  /** This suit, fetched if it isn't here yet, and the head that goes with it. */
  suit(name: string): Promise<Suit> {
    let s = this.suits.get(name);
    if (!s) {
      // (a suit's name ends with whose it is)
      const skull = this.head(name.endsWith("-b") ? "boy" : "girl");
      s = fetch(this.from(name)).then(async (r) => {
        if (!r.ok) throw new Error(`${name} ${r.status}`);
        const suit = unpackSuit(new Uint8Array(await r.arrayBuffer()));
        await skull;
        this.ready.set(name, suit);
        return suit;
      });
      // (it didn't come: the next one who asks tries again)
      s.catch(() => this.suits.delete(name));
      this.suits.set(name, s);
      // the oldest go
      for (const k of this.suits.keys()) {
        if (this.suits.size <= KEEP + 2) break;
        if (k !== name) {
          this.suits.delete(k);
          this.ready.delete(k);
        }
      }
    }
    return s;
  }

  /** Have this song's here in a moment. */
  want(song: string | null) {
    this.suit(outfitOf(song).suit).catch(() => {});
  }

  has(song: string | null): boolean {
    return this.ready.has(outfitOf(song).suit);
  }

  /** Somebody dressed for this song, if its suit has come. */
  dressed(song: string | null): Teacher | null {
    const o = outfitOf(song);
    const suit = this.ready.get(o.suit);
    return suit ? new Teacher(suit, this.skulls.get(suit.who)!, { ...o, print: printOf(o.marked) }) : null;
  }
}
