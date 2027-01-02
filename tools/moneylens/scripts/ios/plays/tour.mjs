/**
 * The look round somebody gets the first time (web/app/ui/Tour.tsx), under a finger, in the demo as it opens from the empty
 * home: everything is invented (SEC-12). Run as keys.mjs is, with `tour`.
 */
import { goRound, pressThere } from "../round.mjs";

export default async (h) => {
  await h.open("/demo#tour", { lang: "zh", store: { "moneylens.lang": "zh" } });
  // (a Safari that has only just been started on a new phone has a word of its own about its menu, over the page: the first
  // press puts that away, and is spent on words)
  h.check(await h.seen(".tour[data-here]", 60000), "the look round comes by itself, where it is asked for in the address");
  await h.wait(3000);
  for (let k = 0; k < 2; k++) { await h.tap(".tour-card h2"); await h.wait(700); }
  h.check((await goRound(h, "tour")).length === 6, "all six of them");
  await pressThere(h);
  await h.shot("tour-over");
  h.check(!(await h.errors()).length, `no errors (${JSON.stringify(await h.errors())})`);
};
