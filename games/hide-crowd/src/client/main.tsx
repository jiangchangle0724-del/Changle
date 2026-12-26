import { render } from "preact";
import { secondFinger, watchFingers } from "./fingers";
import { watchForTrouble } from "./oops";
import { App } from "./ui/App";
import { keepStill } from "../../../../site/src/lib/still";

// A double tap never zooms. iPhone Safari honours touch-action (the stylesheet gives it to every
// element) only on a tap near something that listens for clicks, so the page itself listens.
document.documentElement.addEventListener("click", () => {});
// (an iPhone draws whatever is pinned to the screen too high once a keyboard has gone: here the bar stays at its foot)
keepStill();
// The thumbs: whichever is on the stick, the other one's taps count too.
watchFingers();
secondFinger();

watchForTrouble();

const root = document.getElementById("app");
if (root) render(<App />, root);
