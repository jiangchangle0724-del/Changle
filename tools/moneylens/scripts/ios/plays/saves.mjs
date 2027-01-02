/** (a try-out) What the app by its icon hands to the phone: a table, everything as a file, a picture, and a page of its own that is only words. Is there a way back from each? */
import { begin } from "../vault.mjs";

export default async (h) => {
  await begin(h);
  await h.app("心里有数");
  h.check(await h.seen(".spend-pick", 60000), "by its icon");
  await h.wait(2500);
  const answers = async () => h.js("document.querySelector('.page')?.dataset.at + ' ' + location.href.replace(/^.*\\/\\/[^/]*/, '') + ' ' + document.title").catch((e) => "no answer: " + String(e).slice(0, 70));
  const look = async (name, first = 4) => { await h.wait(first * 1000); await h.shot(`${name}-1`); await h.wait(4000); await h.shot(`${name}-2`); h.say(`${name}: the page says`, await answers()); };
  const ways = {
    "pulled down": () => h.glass({ do: "pull", x: 200, y: 110, tx: 200, ty: 820, s: 0.05, speed: 1800, end: 0 }),
    "at the top right": () => h.glass({ do: "tap", x: 372, y: 84 }),
    "at the top left": () => h.glass({ do: "tap", x: 30, y: 84 }),
  };
  const back = async (name, ...how) => { for (const way of how) { await ways[way](); await h.wait(2500); await h.shot(`${name}-${way.replace(/ /g, "-")}`); h.say(`${name}, ${way}: the page says`, await answers()); } };

  await h.tap(".nav-more");
  await h.seen(".sheet .nav-privacy", 15000);
  await h.wait(1500);
  const middle = (css) => h.js(`(document.querySelector(${JSON.stringify(css)})?.scrollIntoView({ block: "center", behavior: "instant" }), 1)`).then(() => h.wait(500));
  await middle(".sheet .nav-privacy");
  await h.tap(".sheet .nav-privacy");
  h.check(await h.seen("#privacy-export", 20000), "隐私和数据 is up");
  await h.wait(1500);
  await middle("[aria-labelledby=privacy-export] .btn");
  await h.tap("[aria-labelledby=privacy-export] .btn", 0);
  await look("csv");
  await back("csv", "pulled down", "at the top right");
  await h.tap("[aria-labelledby=privacy-export] .btn", 1).catch((e) => h.say(String(e).split("\n")[0]));
  await look("json");
  await back("json", "pulled down", "at the top right");

  // a picture of the month's flower
  await h.js("(document.querySelector('.nav-home').click(), 1)").catch(() => undefined);
  await h.wait(2500);
  h.say("to the review:", await h.js("(() => { const one = [...document.querySelectorAll('main button')].find((b) => /小结|review/i.test(b.textContent)); one?.click(); return one?.textContent; })()").catch((e) => String(e)));
  await h.wait(3500);
  h.say("to its picture:", await h.js("(() => { const one = document.querySelector('main .more-link[aria-haspopup=dialog]'); one?.scrollIntoView({ block: 'center' }); one?.click(); return one?.textContent; })()").catch((e) => String(e)));
  await h.wait(5000);
  await h.shot("picture");
  await middle(".keep-acts .btn");
  await h.tap(".keep-acts .btn", 0).catch((e) => h.say(String(e).split("\n")[0]));
  await look("share");
  await back("share", "pulled down");
  await h.tap(".keep-acts .btn", 1).catch((e) => h.say(String(e).split("\n")[0]));
  await look("picture-saved");
  await back("picture-saved", "pulled down", "at the top right");
  await h.js("(document.querySelector('dialog[open] .hero-head button')?.click(), 1)").catch(() => undefined);

  // words on a page of their own
  await h.wait(1500);
  await h.tap(".nav-more").catch((e) => h.say(String(e).split("\n")[0]));
  await h.wait(3000);
  await middle("a[href='/licences.txt']");
  await h.tap("a[href='/licences.txt']").catch((e) => h.say(String(e).split("\n")[0]));
  await look("words");
  await back("words", "at the top left", "at the top right");
};
