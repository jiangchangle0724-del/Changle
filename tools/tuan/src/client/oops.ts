// What breaks on this phone, told to the site (T135): an error nothing caught, a promise nobody answered for, a page that broke
// as it was drawn (ui/Guard.tsx). None from a test's browser, nor from one that asks not to be counted. What's told of it is
// worked out in a script fetched only then (tell.ts).
import { BASE } from "../base";
import { partsOf } from "./nav";
import { uncounted } from "./track";

export function oops(error: unknown): void {
  if (!(error instanceof Error) || uncounted()) return;
  const parts = partsOf(location.pathname);
  void import("./tell").then(({ tell }) => tell(error, parts, `${BASE}/api/oops`), () => undefined);
}
addEventListener("error", (event) => oops(event.error));
addEventListener("unhandledrejection", (event) => oops(event.reason));
