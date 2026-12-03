/**
 * 今晚回顾海报 (Steve on Dec 2): the night's poster, worked out from the room's view, the same on the
 * TV and on every phone: the songs that played and the minutes of music, 🔥 and the cheers, the photos
 * on the wall, tonight's 麦霸 (the singer the table cheered most), the 点歌王 (the most songs asked
 * for that played, two or more), and who had a birthday song. Plain functions (recap.ts has the rest).
 */
import { SHARED_BY } from "../../shared/dj/types";
import type { DjView } from "../../shared/protocol";
import { recapOf } from "./recap";

export type Poster = {
  /** the day the set ended, in the screen's language */
  date: string;
  songs: number;
  minutes: number;
  fires: number;
  cheers: number;
  photos: number;
  /** 今晚麦霸: who sang, with the table's cheers for all they sang */
  star: { pid: string; n: number } | null;
  /** 点歌王: whose songs played most (two or more) */
  asker: { pid: string; n: number } | null;
  /** who the birthday songs were for (the first three) */
  bdays: string[];
};

const most = (counts: Map<string, number>, least: number) => {
  let best: { pid: string; n: number } | null = null;
  for (const [pid, n] of counts) if (n >= least && (!best || n > best.n)) best = { pid, n };
  return best;
};

export function posterOf(v: DjView, now: number, zh: boolean): Poster {
  const r = recapOf(v, now);
  const heard = v.deck?.heard ?? [];
  const sang = new Map<string, number>();
  const asked = new Map<string, number>();
  let cheers = 0;
  for (const h of heard) {
    if (h.sing) {
      sang.set(h.by, (sang.get(h.by) ?? 0) + (h.cheers ?? 0));
      cheers += h.cheers ?? 0;
    }
    if (h.by !== SHARED_BY && !h.auto) asked.set(h.by, (asked.get(h.by) ?? 0) + 1);
  }
  // (a song being sung right now: its cheers so far)
  const on = v.deck?.song;
  if (on?.sing && !heard.some((h) => h.id === on.id && h.cheers !== undefined)) {
    sang.set(on.by, (sang.get(on.by) ?? 0) + (on.cheers ?? 0));
    cheers += on.cheers ?? 0;
  }
  const bdays = [...new Set(heard.filter((h) => h.bday && h.to).map((h) => h.to!))].slice(0, 3);
  const day = new Date(v.phase === "end" ? v.phaseAt : now);
  return {
    date: zh ? `${day.getMonth() + 1}月${day.getDate()}日` : day.toLocaleDateString("en", { month: "short", day: "numeric" }),
    songs: heard.length,
    minutes: r.minutes,
    fires: r.fires,
    cheers,
    photos: Object.values(v.deck?.photos ?? {}).reduce((a, b) => a + b, 0),
    star: most(sang, 0),
    asker: most(asked, 2),
    bdays,
  };
}
