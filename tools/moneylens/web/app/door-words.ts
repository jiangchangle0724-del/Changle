// The words of the door (ui/Door.tsx), where nobody is signed in. They come with it, and not with the first download
// (first-words.ts): whoever is signed in does not see them, nor does anybody in the demo.
import { format, t as first, type Key as First } from "./first-words";

const DOOR = {
  outTitle: { zh: "花掉的钱，开成一朵花", en: "Your spending, in bloom" },
  outLead: { zh: "把账单变成一本看得懂的账。", en: "Bank statements, turned into a ledger you can read." },
  outImport: { zh: "导入账单，自动分好类", en: "Bring in statements, sorted for you" },
  outImportWhy: { zh: "PDF、CSV、Excel 都能读，支付宝、微信的也行。几张卡一起选。", en: "PDF, CSV and Excel, Alipay and WeChat Pay too. Several cards at once." },
  outSee: { zh: "钱花在哪、还能花多少，一眼看清", en: "See where it went and what is left" },
  outSeeWhy: { zh: "一个月开一朵花，点哪个月看哪个月。想知道什么，直接问。", en: "A flower for each month, a tap to open it. Or just ask." },
  outSafe: { zh: "账单在你自己的设备上读", en: "Statements are read on your own device" },
  outSafeWhy: { zh: "存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。", en: "What is stored is encrypted. The key is kept by the server, apart from the records, and is used only to open them once you have signed in. We don't look at your records." },
  signIn: { zh: "用 changle.ca 账号登录", en: "Sign in with your changle.ca account" },
  signInSafari: { zh: "在 Safari 里登录过，这里也要再登录一次。", en: "Even if you signed in in Safari, this app needs its own sign-in." },
  outBeta: { zh: "还在内测，只有受邀的账号进得来。", en: "In a closed test: invited accounts only." },
  outNotAdmitted: { zh: "这个账号还没有受邀，暂时进不来。", en: "This account hasn't been invited yet." },
  outClosed: { zh: "心里有数还没有开放。", en: "MoneyLens is not open yet." },
  outCode: { zh: "登录没有完成，再点一次。", en: "The sign-in didn't finish. Try once more." },
  outTooMany: { zh: "登录太频繁了，过一小时再试。", en: "Too many sign-ins. Try again in an hour." },
  outTryAgain: { zh: "刚才没进去，再点一次就好。", en: "That didn't go through. Once more will do it." },
  outLeft: { zh: "已经退出登录。", en: "You're signed out." },
} as const;

export type Key = First | keyof typeof DOOR;

export const t = (key: Key, values?: Record<string, string | number>): string => (key in DOOR ? format(DOOR[key as keyof typeof DOOR], values) : first(key as First, values));
