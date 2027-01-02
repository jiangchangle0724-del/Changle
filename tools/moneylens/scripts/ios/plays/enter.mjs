/** (a try-out; the server behind it started with `away`) Signing in leads over another address: does it come back into the app that was opened by its icon, and is Safari's own sign-in any good there? */
export default async (h) => {
  const where = () => h.js(`[document.querySelector("a[href='/enter']") ? "the door" : document.querySelector(".consent-all") ? "asked to agree" : document.querySelector("h1[data-home]") ? "the home" : document.querySelector("h1")?.textContent, "standalone " + navigator.standalone, location.href].join(", ")`).catch((e) => "no answer: " + String(e).slice(0, 90));
  const press = (css) => h.js(`(document.querySelector(${JSON.stringify(css)}).click(), 1)`).catch(() => undefined);
  await h.open("/", { store: { "moneylens.lang": "zh" } });
  h.check(await h.seen("a[href='/enter']", 60000), "the door is there, in Safari");
  await h.wait(1500);
  await press("a[href='/enter']");
  await h.wait(6000);
  await h.shot("safari-away");
  await h.glass({ do: "tap", x: 200, y: 300 });
  h.check(await h.seen(".consent-all input", 40000), `signed in, in Safari (${await where()})`);
  await press(".consent-all input");
  await h.wait(600);
  await press(".consent-go .btn");
  h.check(await h.seen("h1[data-home]", 40000), "a vault of one's own");
  await h.wait(3000);

  await h.app("心里有数");
  await h.wait(6000);
  h.say("by its icon, after signing in in Safari:", await where());
  await h.shot("app-1");
  if (!(await h.js("!!document.querySelector(\"a[href='/enter']\")").catch(() => false))) return;
  await h.tap("a[href='/enter']").catch((e) => h.say(String(e).split("\n")[0]));
  await h.wait(7000);
  await h.shot("app-away");
  h.say("gone to sign in:", await where());
  await h.glass({ do: "tap", x: 200, y: 450 });
  await h.wait(8000);
  await h.shot("app-back");
  h.say("signed in there:", await where());
  await h.wait(4000);
  h.say("a little later:", await where());
  // (put away, and opened again by its icon)
  await h.app("心里有数").catch((e) => h.say("opened again:", String(e).split("\n")[0]));
  await h.wait(5000);
  await h.shot("app-again");
  h.say("opened again by its icon:", await where());
};
