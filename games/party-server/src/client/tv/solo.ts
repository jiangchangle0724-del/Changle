// One phone (or tablet, or laptop) by itself, /party/solo: the TV's page is the stage, and the phone's
// page, in a frame of its own laid over it, is everything there is to touch: the songs, the camera that
// watches its player, the results. The two are in the same room as ever, so a dance goes just as it does
// with a TV; they only talk to each other here for what a room can't do: a tap that turns this page's
// sound on, a video to have ready, how much of the screen the phone's page takes.
//
// Someone opening it sees, in this order: solo.html's own picture of the page (no script: the ring of
// light, the songs' sheet waiting), the songs (the phone's page doesn't wait for this page's script or
// for a room), the stage around the ring. A song tapped before the room is there starts once it is.
/** This page is one device by itself (solo.html). */
export const SOLO = document.documentElement.classList.contains("solo");

/** How much of the screen the phone's page takes: all of it (see-through where it shows nothing), what's under the song's video, or a bar along the bottom. */
export type Cover = "full" | "under" | "bar";
/** The video of the song about to be danced: held ready, on its way, waiting for the tap iPhones and Safari want ("soon": on its way, and it'll want that tap), not to be had here ("offline": YouTube itself can't be reached), or none (a practice dance's own tune). */
export type VideoIs = "none" | "loading" | "soon" | "tap" | "ready" | "bad" | "offline";

/** What the stage does for the phone's page over it (join.ts calls these on its parent). */
export interface SoloStage {
  /** Called in a tap on the phone's page itself: the sound on, the screen kept awake. */
  wake(): void;
  /** The room's code, once there is a room: the songs are up before that. */
  room(): string | null;
  /** The song whose video to have ready, or null. */
  need(id: string | null): void;
  video(): VideoIs;
  /** The song the coach is showing between dances. */
  demo(): string | null;
  cover(how: Cover, px: number): void;
  /** A sound: the camera has seen the player's sign. */
  chime(): void;
}

declare global {
  interface Window {
    partySolo?: SoloStage;
    /** On the phone's page: the stage is there now, or its room is (join.ts). */
    partyPhone?: () => void;
  }
}

/** What the phone's page covers now. */
export const over = { how: "full" as Cover, bar: 0 };
let frame: HTMLIFrameElement | null = null;
let code: string | null = null;

/** The phone's page has drawn itself; how often it was asked for. */
let there = false;
let tries = 0;
let up: () => void;
/** The songs are up (or taking too long): the stage, heavy to make, comes after them. */
export const phoneUp = new Promise<void>((ok) => (up = ok));

/** The phone's page, in this page's HTML and so on its way already. */
export function meetPhone(stage: SoloStage) {
  window.partySolo = stage;
  const f = (frame = document.querySelector<HTMLIFrameElement>(".solo-phone")!);
  // (there, and yet it never drew itself: the line dropped just then. There's nothing to touch
  // without it, so it's asked for again)
  const again = () => {
    if (!there && ++tries <= 5) f.src = f.src;
  };
  f.addEventListener("load", () => setTimeout(again, 1200 * (tries + 1)));
  setTimeout(again, 6000);
  setTimeout(up, 1500);
  f.contentWindow?.partyPhone?.();
}

export const roomCode = () => code;
/** There's a room: the phone's page goes in (another one than before: it starts over). */
export function phoneInto(c: string) {
  if (c === code) return;
  const had = code !== null;
  code = c;
  if (had) frame!.src = frame!.src;
  else frame!.contentWindow?.partyPhone?.();
}

/** On the phone's page, its songs drawn: it takes over from what solo.html drew before any script was there. */
export function phoneHere(page: Document) {
  if (page.documentElement.classList.contains("is-here")) return;
  page.documentElement.classList.add("is-here");
  bootOff(page);
}
/** What solo.html drew (the songs' sheet, waiting) fades out. */
export function bootOff(page: Document = document) {
  const boot = page.querySelector(".boot:not(.is-off)");
  if (!boot) return;
  boot.classList.add("is-off");
  setTimeout(() => boot.remove(), 400);
}

export function coverWith(how: Cover, px: number) {
  there = true;
  up();
  if (how === over.how && Math.abs(px - over.bar) < 1) return;
  over.how = how;
  over.bar = px;
  document.documentElement.dataset.cover = how;
  document.documentElement.style.setProperty("--bar", `${Math.round(px)}px`);
}

const upright = () => innerHeight > innerWidth;

/**
 * How much of an upright screen's height the words, the video and the phone's page take at the top and
 * at the bottom, for the stage's camera (null: a screen on its side is laid out as the TV is).
 * `words`: the strip of moves is up.
 */
export function heightTaken(scene: "lobby" | "results" | "run", words: boolean): { top: number; bottom: number } | null {
  if (!upright()) return null;
  const h = innerHeight;
  const video = document.body.classList.contains("has-tube") ? (document.querySelector(".tube-box")?.getBoundingClientRect().bottom ?? 0) : 0;
  // (getting ready: under a song's video the coach is out of sight, already where the dance will have it)
  if (over.how === "under") return video ? { top: video / h, bottom: 0.14 } : { top: 0.03, bottom: 0.66 };
  if (scene !== "run") return { top: 0.085, bottom: scene === "lobby" ? 0.54 : 0.56 };
  const strip = words ? (document.querySelector(".card")?.getBoundingClientRect().height ?? 76) + 14 : 0;
  // (in a lesson, what to do on this count lies over the bar)
  // (in a lesson, the called words too: room for both all the way through it, or the coach would move at every count-in)
  const line = !words ? 0 : document.querySelector(".calls") ? 62 + 58 : (document.querySelector(".coach-steps .is-now")?.getBoundingClientRect().height ?? 0);
  return { top: (Math.max(video, 14) + strip) / h, bottom: (over.bar + (line ? line + 14 : 0)) / h };
}

/** On its side: the share of the width the phone's page takes on the right between dances (phone.css .is-solo has the same column). */
export const columnShare = () => (upright() ? 0 : Math.min(460, Math.max(330, innerWidth * 0.38)) / innerWidth);

/** On its side, getting ready: the share of the width the phone's page takes, beside the song's video (solo.css `under`). */
export const underShare = () => (upright() ? 0 : 1 - (2 * 48 * Math.min(innerWidth / 1920, innerHeight / 1080) + Math.max(470 * Math.min(innerWidth / 1920, innerHeight / 1080), 356)) / innerWidth);
