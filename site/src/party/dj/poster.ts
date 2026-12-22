/**
 * 今晚回顾海报 (Steve on Dec 2; since Dec 21 今晚这张唱片): the night's poster, worked out from the room's
 * view, the same on the TV and on every phone: the songs that played and the minutes of music, the
 * faces thrown and the cheers, the photos on the wall, tonight's 麦霸 (the singer the table cheered
 * most), the 点歌王 (the most songs asked for that played, two or more), the 气氛担当 (the most faces
 * thrown, ten or more), and who had a birthday song. Plain functions (recap.ts has the rest).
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
  /** 气氛担当: who threw the most faces (ten or more) */
  spark: { pid: string; n: number } | null;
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
    spark: most(new Map(Object.entries(v.total)), 10),
    bdays,
  };
}

/** The night in numbers, the ones there are: how many, and of what. */
export function statsOf(p: Poster, zh: boolean): [number, string][] {
  const all: [number, string, string, string][] = [
    [p.songs, "首歌", "song", "songs"],
    [p.minutes, "分钟", "minute", "minutes"],
    [p.fires, "个表情", "face thrown", "faces thrown"],
    [p.photos, "张照片", "photo", "photos"],
  ];
  return all.filter(([n]) => n > 0).map(([n, a, one, many]) => [n, zh ? a : n === 1 ? one : many]);
}

/** Who was what tonight: at most three, the singer first. */
export function honorsOf(p: Poster, zh: boolean, nameOf: (pid: string) => string): { toy: string; what: string; who: string; n: string | null }[] {
  return [
    p.star && { toy: "mic", what: zh ? "今晚麦霸" : "Top singer", who: nameOf(p.star.pid), n: p.star.n > 0 ? (zh ? `${p.star.n} 次喝彩` : `${p.star.n} cheers`) : null },
    p.bdays.length > 0 && { toy: "cake", what: zh ? "生日快乐" : "Happy birthday", who: p.bdays.join(zh ? "、" : ", "), n: null },
    p.asker && { toy: "tune", what: zh ? "点歌王" : "Top picker", who: nameOf(p.asker.pid), n: zh ? `${p.asker.n} 首` : `${p.asker.n} songs` },
    p.spark && { toy: "fire", what: zh ? "气氛担当" : "Hype", who: nameOf(p.spark.pid), n: zh ? `${p.spark.n} 个表情` : `${p.spark.n} thrown` },
  ]
    .filter((x) => !!x)
    .slice(0, 3);
}
