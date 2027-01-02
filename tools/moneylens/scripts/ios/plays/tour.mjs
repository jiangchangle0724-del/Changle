/**
 * The look round somebody gets the first time (web/app/ui/Tour.tsx), under a finger, in the demo as it opens from the empty
 * home: everything is invented (SEC-12). Run as keys.mjs is, with `tour`.
 */
import { goRound, pressThere } from "../round.mjs";

export default async (h) => {
  await h.open("/demo#tour", { lang: "zh", store: { "moneylens.lang": "zh" } });
  h.check((await goRound(h, "tour")).length === 6, "all six of them");
  await pressThere(h);
  await h.shot("tour-over");
  h.check(!(await h.errors()).length, `no errors (${JSON.stringify(await h.errors())})`);
};
