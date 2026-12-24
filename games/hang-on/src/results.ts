/**
 * 结算的数：闯关是用时、摔了几次、背叛榜；比谁先是名次和用时；坐不住是谁撑到最后。主机从局面里算出 Results，
 * 装进菜单（Menu）发给每部手机，各自按自己的语言画（src/ui/results.ts）。这里还有大标题、队名、顶上的比分条。
 */
import { getLang, tr } from './i18n';
import type { Results } from './net/protocol';
import type { GameMode, Rules } from './physics/world';

const r2 = (v: number): number => Math.round(v * 100) / 100;

/** 比谁先分两队的队名：糯米团的老问题，甜的还是咸的。 */
export function teamName(team: number): string {
  return team === 0 ? tr('甜队', 'Team Sweet') : tr('咸队', 'Team Savory');
}

/** 从局面里算结算页要的数。 */
export function resultsOf(sim: {
  time: number;
  players: readonly { deaths: number; grabs: number; endT?: number | null }[];
  betrayals: readonly { by: number; victim: number }[];
  rules?: Rules;
  winners?: readonly number[];
  finishOrder?: readonly number[];
  outOrder?: readonly number[];
  rain?: { caught: readonly number[] } | null;
  late?: boolean;
}): Results {
  const counts = new Map<string, [number, number, number]>();
  for (const b of sim.betrayals) {
    const key = `${b.by}>${b.victim}`;
    const row = counts.get(key) ?? [b.by, b.victim, 0];
    row[2]++;
    counts.set(key, row);
  }
  const r: Results = {
    time: r2(sim.time),
    deaths: sim.players.map((p) => p.deaths),
    grabs: sim.players.map((p) => p.grabs),
    betrayals: [...counts.values()].sort((a, b) => b[2] - a[2]),
  };
  const mode = sim.rules?.mode ?? 'climb';
  if (sim.late) r.late = true;
  if (mode === 'climb') return r;
  r.mode = mode;
  r.winners = [...(sim.winners ?? [])];
  if (sim.rules?.teams) r.teams = sim.players.map((_, i) => sim.rules?.teams?.[i] ?? i % 2);
  const endOf = (i: number): number | null => {
    const t = sim.players[i]?.endT;
    return t === null || t === undefined ? null : r2(t);
  };
  if (mode === 'race') {
    const finished = [...(sim.finishOrder ?? [])];
    const rest = sim.players.map((_, i) => i).filter((i) => !finished.includes(i));
    r.order = [...finished.map((i): [number, number | null] => [i, endOf(i)]), ...rest.map((i): [number, number | null] => [i, null])];
  }
  if (mode === 'rain') r.caught = sim.players.map((_, i) => sim.rain?.caught[i] ?? 0);
  if (mode === 'last') {
    // 还挂着的（赢的）在前，撑到了结束；出局的按出局的先后倒过来
    const out = [...(sim.outOrder ?? [])];
    const alive = sim.players.map((_, i) => i).filter((i) => !out.includes(i));
    r.order = [...alive.map((i): [number, number | null] => [i, r2(sim.time)]), ...out.reverse().map((i): [number, number | null] => [i, endOf(i)])];
  }
  return r;
}

/** 结算页的大标题。 */
export function resultsTitle(r: Results, name: (i: number) => string): string {
  const mode: GameMode = r.mode ?? 'climb';
  const w = r.winners ?? [];
  if (mode === 'race') {
    if (r.teams && w.length) return tr(`${teamName(r.teams[w[0] as number] ?? 0)}赢了！`, `${teamName(r.teams[w[0] as number] ?? 0)} wins!`);
    return w.length ? tr(`${name(w[0] as number)} 第一！`, `${name(w[0] as number)} wins!`) : tr('没人到终点', 'Nobody made it');
  }
  if (mode === 'gold') return w.length ? tr(`${name(w[0] as number)} 抢到了金元宝！`, `${name(w[0] as number)} takes the gold!`) : tr('没人抢到', 'Nobody got the gold');
  if (mode === 'rain') {
    if (w.length === 1) return tr(`${name(w[0] as number)} 接得最多！`, `${name(w[0] as number)} caught the most!`);
    if (w.length > 1) return tr('平局！接得一样多', 'A tie! Same number of catches');
    return tr('一个都没接到', 'Not a single catch');
  }
  if (mode === 'last') {
    if (w.length === 1) return tr(`${name(w[0] as number)} 撑到了最后！`, `${name(w[0] as number)} held on longest!`);
    if (w.length > 1) return tr('平局！一起掉下去了', 'A tie! They dropped together');
    return tr('掉下去了', 'You dropped');
  }
  return r.late ? tr('时间到，差一点！', "Time's up, so close!") : tr('到顶了！', 'Made it!');
}

// ---------------------------------------------------------------- 有人走开、有人半路来（12-24）

/** 走开了的人，头顶的名字后面写的。 */
export const awayTag = (): string => tr(' · 不在', ' · away');
/** 一起闯关的时候有人走开了。 */
export const awayText = (name: string): string => tr(`${name} 走开了，不用等他`, `${name} stepped away. No need to wait`);
/** 坐不住打到一半来的人。 */
export const sitText = (name: string): string => tr(`${name} 来了，下一局上`, `${name} is here, and plays next round`);

/**
 * 抢金元宝（A9d）的比分：「第 2 局」，后面每个人一个颜色点、名字、赢了几局。放不下就都不写名字，只留颜色点和数
 * （`tight`）：谁的数都不能被切掉；me 是这部手机上玩的人，他的数亮着。读屏念完整的一句。没变就不重画。
 */
export function renderGoldScore(el: HTMLElement, round: number, wins: readonly number[], name: (i: number) => string, color: (i: number) => string, title?: string, me = -1): void {
  const names = wins.map((_, i) => name(i));
  const key = JSON.stringify([getLang(), round, wins, names, wins.map((_, i) => color(i)), title, me]);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.classList.add('gold-score');
  // title：红包雨（11-26）借这个比分条，前面写「🧧 还剩 12 秒」
  const lead = title ?? tr(`第 ${round} 局`, `Round ${round}`);
  el.setAttribute('aria-label', `${lead}${tr('：', ': ')}` + wins.map((n, i) => `${names[i]} ${n}`).join(tr('，', ', ')));
  const head = document.createElement('span');
  head.textContent = lead;
  const parts: HTMLElement[] = [head];
  wins.forEach((n, i) => {
    const s = document.createElement('span');
    s.className = i === me ? 'gs me' : 'gs';
    s.title = `${names[i]} ${n}`;
    const dot = document.createElement('i');
    dot.style.background = color(i);
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = names[i] ?? '';
    const b = document.createElement('b');
    b.textContent = String(n);
    s.append(dot, nm, b);
    parts.push(s);
  });
  el.replaceChildren(...parts);
  el.classList.remove('tight');
  if (el.scrollWidth > el.clientWidth + 1) el.classList.add('tight');
}

/** 一个人闯关的结算：和自己最快的一次比（影子，src/host/shadow.ts）。 */
export const versus = (now: number, best: number): string => {
  const gap = Math.round(Math.abs(now - best) * 100) / 100;
  if (!gap) return tr('和自己最快一样快', 'Level with your best');
  const d = gap.toFixed(gap < 0.1 ? 2 : 1);
  return now < best ? tr(`比自己最快又快了 ${d} 秒！`, `Your best by ${d} s!`) : tr(`离自己最快还差 ${d} 秒`, `${d} s off your best`);
};
