// 心里有数 · MoneyLens: the app's one page. Its script, styles and fonts come from this origin and
// nowhere else, and it talks to this origin's /api only (the page's content security policy,
// src/server/worker.ts).
import { render } from "preact";
import { App } from "./ui/App";
import { holdStill, listenForInstall, standalone } from "./ui/install";
import { followLetters } from "./ui/letters";
import { everyPress } from "./ui/press";
import { styled } from "./screenStyles";

document.documentElement.toggleAttribute("data-standalone", standalone());
listenForInstall();
followLetters();
holdStill();

// A double tap never zooms. iPhone Safari honours touch-action (the stylesheet gives it to every
// element) only on a tap near something that listens for clicks, so the page itself listens.
document.documentElement.addEventListener("click", () => {});
everyPress();

void styled().then(() => {
  const place = document.getElementById("app")!;
  // (what it says until the app starts: index.html)
  place.textContent = "";
  render(<App />, place);
});
