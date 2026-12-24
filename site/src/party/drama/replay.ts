/*
 * 名场面录像回放 (Steve on Dec 2): the big screen's own camera (a laptop's, or a phone's standing in
 * as the big screen) films each scene, and the moments worth seeing again play back while the house
 * votes and at the curtain call. Everything stays on this device: the pictures live in its memory only,
 * never sent anywhere, and go when the page closes or the camera is turned off.
 *
 * A recorder runs a few seconds at a time and a fresh one takes over, so every piece plays on its
 * own from its start (pieces cut from one long recording can't be jumped into reliably). Moments are
 * marked as they happen (the twist, a call from the house, a storm of roses or tomatoes, the last
 * seconds); the pieces around them are kept, and the rest let go.
 */

export type MomentKind = "twist" | "call" | "roses" | "tomatoes" | "ng" | "end";
/** A moment worth seeing again: when (performance.now()), how much, and what (for the caption). */
export type Moment = { at: number; weight: number; kind: MomentKind; label?: { zh: string; en: string } };
/** A moment to play: its pieces in order, and what it was. */
export type Clip = { moment: Moment; pieces: Blob[] };

/** How long each recorder runs before the next takes over (ms). */
const PIECE_MS = 4_000;
/** How long before and after a moment its clip runs (ms): a call is answered after, a storm earned before. */
const AROUND: Record<MomentKind, [number, number]> = { twist: [2_000, 7_000], call: [1_000, 8_000], roses: [6_000, 2_000], tomatoes: [6_000, 2_000], ng: [5_500, 2_500], end: [9_000, 0] };
/** Pieces near nothing marked go after this long (a moment marked a little late still finds them). */
const LOOSE_MS = 20_000;
/** The moments an act keeps once it's over. */
const KEEP_EACH = 3;

type Piece = { start: number; end: number; blob: Blob | null; act: string };

/** What this browser records: WebM (Chrome, Firefox, Android) or MP4 (Safari). */
export function recordType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4;codecs=avc1,mp4a", "video/mp4"]) {
    try {
      if (MediaRecorder.isTypeSupported(t)) return t;
    } catch {
      /* try the next */
    }
  }
  return null;
}

export const canFilm = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && recordType() !== null;

/** The camera, small and steady: a party's room, not a film set. */
export async function openCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 24, max: 30 }, facingMode: "user" },
    audio: { echoCancellation: true, noiseSuppression: true },
  });
}

export class Reel {
  private pieces: Piece[] = [];
  private moments: (Moment & { act: string })[] = [];
  private rec: MediaRecorder | null = null;
  private timer = 0;
  private act: string | null = null;
  private readonly type: string;

  constructor(private readonly stream: MediaStream) {
    this.type = recordType() ?? "video/webm";
  }

  /** A scene starts: film it. */
  begin(act: string) {
    if (this.act === act) return;
    this.end();
    this.act = act;
    this.next();
  }

  /** The scene is over: the last piece is finished, the act's last seconds marked, the loose pieces let go. */
  end() {
    const act = this.act;
    if (!act) return;
    this.act = null;
    window.clearTimeout(this.timer);
    try {
      if (this.rec && this.rec.state !== "inactive") this.rec.stop();
    } catch {
      /* already stopped */
    }
    this.rec = null;
    this.mark({ at: performance.now(), weight: 1, kind: "end" }, act);
    // a long night stays light: an act keeps its best few moments
    const keep = new Set(
      this.moments
        .filter((m) => m.act === act)
        .sort((a, b) => b.weight - a.weight)
        .slice(0, KEEP_EACH),
    );
    this.moments = this.moments.filter((m) => m.act !== act || keep.has(m));
    this.prune();
  }

  /** Something worth seeing again, now. Gives back what it keeps: what it was can be said a little later (`label`). */
  mark(m: Moment, act = this.act): Moment | null {
    if (!act) return null;
    const kept = { ...m, act };
    this.moments.push(kept);
    this.prune();
    return kept;
  }

  /** The best moments of an act (at most `n`, best first), each with its pieces (those already recorded). */
  best(act: string, n = 1): Clip[] {
    const mine = this.moments.filter((m) => m.act === act).sort((a, b) => b.weight - a.weight || b.at - a.at);
    const out: Clip[] = [];
    const used = new Set<Piece>();
    for (const m of mine) {
      const [before, after] = AROUND[m.kind];
      const pieces = this.pieces.filter((p) => p.act === act && p.blob && p.end > m.at - before && p.start < m.at + after && !used.has(p));
      if (!pieces.length) continue;
      pieces.forEach((p) => used.add(p));
      out.push({ moment: m, pieces: pieces.map((p) => p.blob!) });
      if (out.length >= n) break;
    }
    return out;
  }

  /** The camera off: the recording stops and everything recorded goes. */
  close() {
    this.end();
    this.pieces = [];
    this.moments = [];
    this.stream.getTracks().forEach((t) => t.stop());
  }

  private next() {
    const act = this.act;
    if (!act) return;
    const chunks: Blob[] = [];
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(this.stream, { mimeType: this.type, videoBitsPerSecond: 1_000_000, audioBitsPerSecond: 64_000 });
    } catch {
      return;
    }
    const piece: Piece = { start: performance.now(), end: Infinity, blob: null, act };
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    rec.onstop = () => {
      piece.end = performance.now();
      piece.blob = chunks.length ? new Blob(chunks, { type: this.type }) : null;
      this.prune();
    };
    this.pieces.push(piece);
    this.rec = rec;
    rec.start();
    this.timer = window.setTimeout(() => {
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
      if (this.act === act) this.next();
    }, PIECE_MS);
  }

  /** Let go of the pieces no moment needs: a piece near nothing marked, once it's old enough. */
  private prune() {
    const now = performance.now();
    this.pieces = this.pieces.filter((p) => {
      if (p.end === Infinity || now - p.end < LOOSE_MS) return true;
      return this.moments.some((m) => {
        const [before, after] = AROUND[m.kind];
        return m.act === p.act && p.end > m.at - before && p.start < m.at + after;
      });
    });
  }
}
