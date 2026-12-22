/**
 * 用到才下载的那几块（加入的手机的画面、「晒一下」和邀请图）。
 * 网站一天更新好几回，每次更新旧文件就没了：开着没关的页面这时候再去要，要不到。断网也一样。
 * 所以要不到先等一秒半再要一次；还是没有，画面这种非有不可的就自己重开这一页（`reopen`），别的说一声。
 */

const KEY = 'hang-on:again';
/** 一分钟最多自己重开一次（和 src/boot.js 记在同一个地方）：真的断网时不会没完没了。 */
const EVERY = 60_000;

export async function later<T>(load: () => Promise<T>, wait = 1500): Promise<T> {
  try {
    return await load();
  } catch {
    await new Promise((r) => setTimeout(r, wait));
    await afresh();
    return load();
  }
}

/**
 * 提前叫浏览器下的那些脚本（`modulepreload`，Vite 加的）重新要一遍：下好的从手机里拿，不费流量；没下到的再问一次。
 * iPhone 的 Safari 会记着「没有」：提前下的时候没有，后面再要、连重开这一页都不再去问，非得这样要一遍才忘掉。
 */
async function afresh(): Promise<void> {
  if (typeof document === 'undefined') return;
  const urls = [...document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')].map((l) => l.href);
  await Promise.all(
    urls.map(async (u) => {
      const r = await fetch(u).catch(() => null);
      if (!r?.ok) await fetch(u, { cache: 'reload' }).catch(() => null);
    }),
  );
}

/** 现在能不能自己重开（上一次重开过了一分钟没有）。 */
export function mayReopen(now: number, last: string | null): boolean {
  const at = Number(last);
  return !last || !Number.isFinite(at) || now - at > EVERY || at > now;
}

/** 重开这一页。刚重开过就不动，返回 false。 */
export function reopen(): boolean {
  try {
    if (!mayReopen(Date.now(), sessionStorage.getItem(KEY))) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}
