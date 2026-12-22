/** 今天的排行榜从房间服务器拿（11-26；3.0 手机和主机共用）。 */
import type { Board } from '../daily';
import { tr } from '../i18n';

export async function fetchBoard(day: string, level: string, who?: string): Promise<Board> {
  const url = new URL('/hang-on/api/daily', location.origin);
  url.search = new URLSearchParams({ day, level, ...(who ? { who } : {}) }).toString();
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as Board;
}

export function boardTitle(day: string, name: { zh: string; en: string }): string {
  const [, m, d] = day.split('-').map(Number) as [number, number, number];
  return tr(`每日一关 · ${m} 月 ${d} 日 · ${name.zh}`, `Daily level · ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${d} · ${name.en}`);
}
