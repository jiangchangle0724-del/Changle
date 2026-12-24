/**
 * 成就（11-25）：手机上存的单子、冒出来的「🏆 阿一 解锁「救命恩人」」。主机页（这台设备上玩的人）、手柄页、手机局的画面共用，
 * 样子在 src/ui/overlay.css（`.trophies`、`.trophy`）；整张单子在 src/ui/prizes.ts。
 */
import { ACHV_KEY, achvInfo, cleanAchvList, type AchvId } from './achievements';
import { tr } from './i18n';
import { setRich } from './ui/pics';

/** 这部手机（这台设备）上记着的成就。 */
export function loadAchvs(): AchvId[] {
  try {
    return cleanAchvList(JSON.parse(localStorage.getItem(ACHV_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

/** 记下来（记不住就算了）。 */
export function saveAchvs(ids: Iterable<AchvId>): void {
  try {
    localStorage.setItem(ACHV_KEY, JSON.stringify(cleanAchvList([...ids])));
  } catch {
    // 浏览器不让存
  }
}

/** 大屏和手机局每部手机上冒的那一条（几个人一起拿到的写在一条里）。 */
export function unlockText(names: string | readonly string[], id: AchvId): string {
  const list = typeof names === 'string' ? [names] : names;
  const a = achvInfo(id);
  const en = list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} & ${list[list.length - 1]}`;
  return tr(`${a.icon} ${list.join('、')} 解锁「${a.zh}」`, `${a.icon} ${en} unlocked ${a.en}`);
}

/** 同一下拿到的按成就并成一条一条（到顶时大家一起拿到好几个）：顺序照第一次出现的。 */
export function unlockLines(list: readonly { name: string; id: AchvId }[]): string[] {
  const by = new Map<AchvId, string[]>();
  for (const a of list) {
    const names = by.get(a.id) ?? [];
    if (!names.includes(a.name)) names.push(a.name);
    by.set(a.id, names);
  }
  return [...by].map(([id, names]) => unlockText(names, id));
}

/** 拿到的人自己手机上的提示。 */
export function gotText(id: AchvId): string {
  const a = achvInfo(id);
  return tr(`🏆 解锁「${a.zh}」`, `🏆 Unlocked: ${a.en}`);
}

/** 屏幕上同时最多几条，一条挂几毫秒。 */
const MAX_TOASTS = 3;
const TOAST_MS = 3600;
/** 放不下的排着队，前面的没了再冒（一下子拿到好几个时一个都不丢）。 */
const waiting = new WeakMap<HTMLElement, string[]>();

/** 冒一条，挂一会儿自己没了；已经有 3 条就排队。 */
export function trophyToast(box: HTMLElement, text: string): void {
  const queue = waiting.get(box) ?? [];
  waiting.set(box, queue);
  queue.push(text);
  pump(box);
}

/** 正在手把手教（ui/coach.ts）：先等着，不盖住要看的那句话；教完了再冒。 */
const teaching = (): boolean => !!document.querySelector('.coach');
const held = new WeakSet<HTMLElement>();

function pump(box: HTMLElement): void {
  const queue = waiting.get(box);
  if (queue?.length && teaching()) {
    if (held.has(box)) return;
    held.add(box);
    setTimeout(() => {
      held.delete(box);
      pump(box);
    }, 500);
    return;
  }
  while (queue?.length && box.children.length < MAX_TOASTS) {
    const el = document.createElement('div');
    el.className = 'trophy';
    setRich(el, queue.shift() ?? '');
    box.append(el);
    setTimeout(() => {
      el.remove();
      pump(box);
    }, TOAST_MS);
  }
}
