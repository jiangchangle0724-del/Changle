import { skipRound } from "./round.mjs";

// The way into the app itself for a play (plays/app.mjs), with its own server behind the page (behind.ts): signed in, agreed
// to, and half a year of an invented person's money brought in (SEC-12).
const two = (n) => String(n).padStart(2, "0");
/** Half a year at an invented bank. */
export function statement() {
  const rows = [];
  let has = 4200;
  const put = (day, name, sum) => rows.push([day, name, sum < 0 ? (-sum).toFixed(2) : "", sum > 0 ? sum.toFixed(2) : "", (has += sum).toFixed(2)].join(","));
  for (let m = 7; m <= 12; m++) {
    const day = (d) => `2026-${two(m)}-${two(d)}`;
    put(day(1), "MOONBURROW RENT", -1750);
    put(day(3), "SAVE ON FOODS 221", -84.2 - m);
    put(day(6), "TIM HORTONS #12", -6.25);
    put(day(9), "WILLOW CORNER RESTAURANT", -42.8 - m);
    put(day(12), "SHELL 0417", -61.4);
    put(day(15), "PAYROLL DEPOSIT ACME FOODS", 2450);
    put(day(18), "NETFLIX.COM", -18.99);
    put(day(21), "SAVE ON FOODS 221", -96.35);
    put(day(24), "WINNERS 318", -55.1 - 3 * m);
    put(day(28), "COMPASS VENDING", -20);
  }
  return ["Date,Description,Withdrawals,Deposits,Balance", ...rows].join("\n");
}

/** Over the page that signing in leads to, which is one large button (behind.ts): a tip of the phone's own may take the first tap. */
export async function signIn(h, there) {
  for (let n = 0; n < 5; n++) {
    await h.wait(3000);
    await h.glass({ do: "tap", x: 200, y: 450 });
    if (await h.seen(there, 8000).catch(() => false)) return true;
  }
  return false;
}

/**
 * In Safari, from the door to a home with something in it. Not pressed with the finger: a phone that has just been started
 * puts tips of its own over the page, for some minutes, and this is only the way in.
 */
export async function begin(h) {
  const press = (css) => h.js(`(document.querySelector(${JSON.stringify(css)}).click(), 1)`).catch(() => undefined);
  await h.open("/", { store: { "moneylens.lang": "zh" } });
  h.check(await h.seen("a[href='/enter']", 60000), "the door is there");
  await h.wait(1500);
  await press("a[href='/enter']");
  h.check(await signIn(h, ".consent-all input"), "signed in, and asked to agree");
  await press(".consent-all input");
  await h.until("document.querySelector('.consent-all input').checked && !document.querySelector('.consent-go .btn').disabled", 4000);
  await press(".consent-go .btn");
  h.check(await h.seen("h1[data-home]", 40000), "a vault of one's own, with nothing in it yet");
  await h.wait(900);
  await h.calm();
  await press(".nav-import");
  h.check(await h.seen("#statement-file", 20000), "导入账单 is up");
  await h.js(`(() => { const all = new DataTransfer(), at = document.querySelector("#statement-file"); all.items.add(new File([${JSON.stringify(statement())}], "statement.csv", { type: "text/csv" })); at.files = all.files; at.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`);
  h.check(await h.seen(".import-go .btn-primary", 30000), "the statement is read");
  await h.wait(1200);
  await h.shot("safari-statement");
  await press(".import-go .btn-primary");
  h.check(await h.until("!document.querySelector('.import-go') && !!document.querySelector('main .btn-primary, main .btn')", 20000), "and saved");
  await h.wait(3000);
  await h.shot("safari-saved");
  await h.js("([...document.querySelectorAll('main button')].find((one) => one.textContent.trim() === '好了')?.click(), 1)");
  h.check(await h.seen("h1[data-home]", 20000), "and the home again");
  // (once for a vault, whichever device it is opened on: it is kept and sent before anything else is done)
  await skipRound(h);
  await h.wait(2500);
}
