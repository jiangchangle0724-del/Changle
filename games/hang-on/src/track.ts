/**
 * changle.ca 自己的计数（AGENTS.md「Counting what people do」）：一天开了几局、再来几局、几个人加入、分享了几次，从哪来的。
 * 只有每天的总数，没有任何跟人有关的东西：没有名字、没有编号、没有房间码。只在 changle.ca 上发，检查用的机器人不算，
 * 发不出去就算了，不挡着玩。
 */
/** open、fill、set 是来追我的几步（item 是 hangon-chase）：点开链接、追到了顶、追完又发了自己的。后台把它们排成一行。 */
type Happening = 'start' | 'again' | 'join' | 'share' | 'open' | 'fill' | 'set';
/** 一部手机自己玩、几部手机一起、电视当大屏。 */
export type Where = 'one' | 'net' | 'tv';

const TO = 'https://rooms.changle.ca/api/ev';
const FROM = ['xhs', 'wx', 'qr', 'poster', 'venue', 'friend'];

/** 这次是从哪来的：主站记在这个标签页里；直接打开的看地址上的 `?from=`、从哪个网站点过来的。 */
function source(): string {
  try {
    const kept = sessionStorage.getItem('changle.src');
    if (kept) return kept;
    const asked = new URLSearchParams(location.search).get('from') ?? '';
    const ref = document.referrer ? new URL(document.referrer).hostname : '';
    const found = FROM.includes(asked) ? asked : /(^|\.)changle\.ca$/.test(ref) ? 'internal' : /MicroMessenger/i.test(navigator.userAgent) ? 'wx' : ref ? 'other' : 'direct';
    sessionStorage.setItem('changle.src', found);
    return found;
  } catch {
    return 'direct';
  }
}

/** item：开局、再来是 hangon；加入是怎么进来的（scan 扫码、code 打码、link 点链接）；分享是 invite。 */
export function track(e: Happening, m: Where, item = 'hangon'): void {
  if (navigator.webdriver || !/(^|\.)changle\.ca$/.test(location.hostname)) return;
  try {
    void fetch(TO, { method: 'POST', body: JSON.stringify({ e, i: item, m, s: source() }), keepalive: true, credentials: 'omit' }).catch(() => undefined);
  } catch {
    // 数不上就数不上
  }
}
