/**
 * How often somebody has come here by themselves, kept on their phone and nowhere else (Steve, 2026-12-25: 「玩家在第三次自己
 * 打开这个网页的时候提醒他们注册让他们填写自己的profile」). A visit is the site opened, or picked up again, three hours or more after they
 * last looked at it. By themselves: not to a friend's table, page, ledger or gathering, nor by a link or a code somebody gave them.
 */
const KEY = "changle.came";
const APART = 3 * 3600_000;
/** the visits it speaks up on; "not now" on the last one, and it never asks again */
export const ASKS_ON = [3, 10];

/** `n` visits by themselves, `at` when they last looked, `asked` the visit it last spoke up on */
export type Came = { n: number; at: number; asked: number };
const fresh = (): Came => ({ n: 0, at: 0, asked: 0 });
export function readCame(): Came {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Came> | null;
    return x && [x.n, x.at, x.asked].every(Number.isFinite) ? (x as Came) : fresh();
  } catch {
    return fresh();
  }
}
function write(c: Came) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* no storage: every visit is the first, and nobody is asked */
  }
}

/** Did they come by themselves, to this address? `from`: how the visit is counted (lib/track.ts). */
export function byThemselves(landing: string, from: string): boolean {
  const { pathname } = new URL(landing, "https://changle.ca");
  return ["direct", "search", "internal"].includes(from) && !/^\/((zh|en)\/)?(t|u|chat|split|when|r|signin|tuan|go|eat|admin)(\/|$)/.test(pathname);
}

/** The site is in front of somebody: one more visit, if they had been gone for hours. */
export function came(alone: boolean, now = Date.now()): Came {
  const was = readCame();
  const again = now - was.at >= APART;
  const c = { ...was, at: now, n: was.n + (again && alone ? 1 : 0) };
  write(c);
  return c;
}

/** Counts this visit, and those after it that open no new page (the site on somebody's home screen, picked up again). */
export function watchVisits(landing: string, from: string) {
  came(byThemselves(landing, from));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") came(byThemselves(location.href, "direct"));
    else write({ ...readCame(), at: Date.now() });
  });
}

/** Is it time to ask? */
export const due = ({ n, asked }: Came) => ASKS_ON.some((on) => n >= on && asked < on);
/** Asked: not again before the next of them. */
export function noteAsked() {
  const c = readCame();
  write({ ...c, asked: Math.max(c.n, ASKS_ON[0]) });
}
