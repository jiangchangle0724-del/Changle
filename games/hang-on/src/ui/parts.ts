/**
 * 「晒一下」和「邀请图」的那两块代码，用到才下载。大厅开了、闲下来先悄悄下好（十几 KB），按的时候马上就有，
 * 这时候网站正好更新过、网断了一下也不怕。真的没下到，底下说一句，不会按了没反应。
 */
import { later } from '../again';
import { tr } from '../i18n';
import { h } from './dom';

const shareCard = () => import('./share-card');
const inviteCard = () => import('./invite-card');
const chaseCard = () => import('./chase-card');

/** 大厅开好以后叫一次。省流量的手机（开了省流模式）不提前下，按了再下。 */
export function warmCards(): void {
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const quiet = (window as Window & { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200));
  setTimeout(() => quiet(() => void Promise.all([shareCard(), inviteCard(), chaseCard()]).catch(() => undefined)), 5000);
}

/** 底下冒一句话，三秒多自己收。 */
export function toast(text: string, ms = 3200): void {
  const note = h('div', { class: 'note over', role: 'status', text });
  document.getElementById('frame')?.append(note);
  setTimeout(() => note.remove(), ms);
}

async function open<T>(load: () => Promise<T>, then: (part: T) => void): Promise<void> {
  let part: T;
  try {
    part = await later(load);
  } catch {
    toast(tr('没下到，网好一点再按一次', 'That did not load. Try again in a moment.'));
    return;
  }
  then(part);
}

export const withShareCard = (then: (c: Awaited<ReturnType<typeof shareCard>>) => void): void => void open(shareCard, then);
export const withChaseCard = (then: (c: Awaited<ReturnType<typeof chaseCard>>) => void): void => void open(chaseCard, then);
export const withInviteCard = (then: (c: Awaited<ReturnType<typeof inviteCard>>) => void): void => void open(inviteCard, then);
