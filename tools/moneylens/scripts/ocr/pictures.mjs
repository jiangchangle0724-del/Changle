/**
 * Draws tests/pictures/: two payment apps' lists of bills as a phone's screenshots show them, laid out as those pages are
 * (no logo, no mark of theirs), and a shop's receipt photographed on a table, with shops, people and amounts that are all
 * made up (SEC-12). The browser check reads them with the app's own networks (scripts/check-app.ts).
 *
 *     node scripts/ocr/pictures.mjs        (needs Chrome and a Chinese font on the machine)
 */
import { chromium } from "playwright-core";

const WECHAT = { month: "2026年11月", sums: "支出¥171.90　收入¥50.00", tabs: ["全部账单 ▾", "查找交易"], right: "常见问题", rows: [
  ["云朵咖啡", "", "11月27日 16:48", "-25.50"], ["地铁出行-风铃线", "", "11月27日 08:12", "-2.40"], ["转账-来自小满", "", "11月26日 20:01", "+50.00"],
  ["青禾生鲜", "", "11月25日 18:20", "-64.00"], ["暖冬服饰旗舰店", "", "11月24日 21:15", "-99.00", "已全额退款"], ["松果超市(滨河路店)", "", "11月23日 19:02", "-80.00"],
] };
const ALIPAY = { month: "11月", sums: "支出 ¥300.00　收入 ¥0.00", tabs: ["全部", "支出", "转账", "退款", "订单"], right: "筛选", dark: true, rows: [
  ["一碗半米粉", "餐饮美食", "今天 12:05", "-18.00"], ["手机充值-139****0021", "充值缴费", "昨天 09:30", "-100.00"], ["星河影城(中心广场店)", "文化休闲", "11-25 20:10", "-79.80"],
  ["扫二维码付款-给晓月手作", "日用百货", "11-24 15:33", "-36.20"], ["老街牛肉面馆", "餐饮美食", "11-22 13:20", "-24.00"], ["小满书店", "文化休闲", "11-21 16:05", "-42.00"],
] };
const COLOURS = ["#4b7bec", "#20bf6b", "#eb3b5a", "#fa8231", "#8854d0", "#2d98da"];

const page = ({ month, sums, tabs, right, rows, dark }) => `<!doctype html><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box } body { width: 390px; font: 17px/1.35 "Noto Sans CJK SC", sans-serif; background: ${dark ? "#111" : "#ededed"}; color: ${dark ? "#d5d5d5" : "#181818"} }
  header { display: flex; justify-content: space-between; padding: 14px 26px; font-weight: 600; font-size: 16px } nav { position: relative; padding: 6px; text-align: center; font-weight: 600 } nav b { position: absolute; right: 16px; font-weight: 400; font-size: 15px }
  p { display: flex; gap: 26px; padding: 12px 16px; font-size: 15px } h1 { padding: 14px 16px 4px; font-size: 17px; font-weight: 500 } h2 { padding: 0 16px 10px; font-size: 13px; font-weight: 400; color: #888 }
  main { background: ${dark ? "#191919" : "#fff"} } section { display: flex; gap: 12px; padding: 14px 16px; border-bottom: 1px solid ${dark ? "#262626" : "#eee"} } i { flex: none; width: 40px; height: 40px; border-radius: ${dark ? 20 : 6}px }
  div { flex: 1 } small { display: block; margin-top: 3px; font-size: 13px; color: ${dark ? "#777" : "#8a8a8a"} } small + small.o { color: #e0a23a } strong { font: 500 18px sans-serif } .in { color: #e0a23a }
</style><header><span>18:0${rows.length}</span><span>5G</span></header><nav>账单<b>${right}</b></nav><p>${tabs.map((tab) => `<span>${tab}</span>`).join("")}</p><h1>${month} ▾</h1><h2>${sums}</h2>
<main>${rows.map(([name, kind, time, amount, state], n) => `<section><i style="background:${COLOURS[n % 6]}"></i><div>${name}${kind && `<small>${kind}</small>`}<small>${time}</small>${state ? `<small class="o">${state}</small>` : ""}</div><strong class="${amount[0] === "+" ? "in" : ""}">${amount}</strong></section>`).join("")}</main>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--no-sandbox"] });
// (the second one's last row runs under the edge of the screen, as a list's does)
for (const [name, list, height] of [["list-a.png", WECHAT, 700], ["list-b.jpg", ALIPAY, 714]]) {
  const on = await browser.newPage({ viewport: { width: 390, height }, deviceScaleFactor: 2 });
  await on.setContent(page(list));
  await on.screenshot({ path: `tests/pictures/${name}`, ...(name.endsWith("jpg") ? { type: "jpeg", quality: 80 } : {}) });
}
/** A till's receipt, a little turned, in uneven light: a row is words, or words with what stands across from them; "#" before what is set large. */
const SLIP = ["#EMBERLEAF MARKET", "1234 MAPLE STREET", "VANCOUVER BC V5K 0A1", "604-555-0142", "", ["11/26/2026", "16:42"], ["ORG APPLES 1.2KG", "5.26"], ["JASMINE RICE 8KG", "22.99"], ["TOFU FIRM 2@2.49", "4.98"], ["PAPER TOWEL 6PK", "10.49 G"], ["SUBTOTAL", "43.72"], ["GST 5%", "0.52"], ["PST 7%", "0.73"],
  ["#TOTAL", "$44.97"], ["CASH", "60.00"], ["CHANGE", "15.03"], "", "THANK YOU FOR SHOPPING"];
const slip = await browser.newPage({ viewport: { width: 720, height: 1100 }, deviceScaleFactor: 2 }), plain = (text) => text.replace("#", "").replace("&", "&amp;");
await slip.setContent(`<!doctype html><meta charset="utf-8"><style>* { margin: 0; box-sizing: border-box } body { height: 1100px; overflow: hidden; display: grid; place-items: center; perspective: 1300px; background: radial-gradient(circle at 30% 20%, #8a6a4a, #4e3a27) }
  main { width: 470px; padding: 36px 28px 48px; transform: rotateX(8deg) rotate(-4deg); background: linear-gradient(100deg, #fbfaf6, #f1efe8 45%, #e2dfd6 52%, #f6f4ee 60%, #e9e6de); box-shadow: 0 18px 40px #0008; color: #2b2b2f; font: 21px/1.5 "DejaVu Sans Mono", monospace; filter: blur(0.3px) }
  p { display: flex; justify-content: space-between; min-height: 1.5em } p.c { justify-content: center } p.l { font-size: 29px; font-weight: 700 }</style>
  <main>${SLIP.map((row) => (Array.isArray(row) ? `<p class="${row[0].startsWith("#") ? "l" : ""}"><span>${plain(row[0])}</span><span>${row[1]}</span></p>` : `<p class="c ${row.startsWith("#") ? "l" : ""}">${plain(row)}</p>`)).join("")}</main>`);
await slip.screenshot({ path: "tests/pictures/slip.jpg", type: "jpeg", quality: 72 });
await browser.close();
