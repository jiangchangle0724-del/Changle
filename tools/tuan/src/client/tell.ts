// A fault of this phone's, told to the site (oops.ts; src/engine/faults.ts says what's kept of it): each once a visit, five at most.
import { faultOf, kindOfPage } from "../engine/faults";

const told = new Set<string>();
export function tell(error: Error, parts: readonly string[], to: string): void {
  const fault = faultOf(error, kindOfPage(parts));
  if (!fault || told.size >= 5) return;
  const body = JSON.stringify(fault);
  if (told.has(body)) return;
  told.add(body);
  navigator.sendBeacon(to, new Blob([body], { type: "application/json" }));
}
