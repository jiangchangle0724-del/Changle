// What a person reads for each way a sync can stop, with what to do: a code alone says nothing to them. Few ever read any
// of it, so it is fetched when it is needed (common.tsx, `Stopped`). Every way has its words, or this does not compile.
import type { Trouble } from "../../../src/vault/sync";
import { t, type Key } from "../i18n";

const SAID: Record<Exclude<Trouble, "offline">, Key> = {
  "wrong-vault": "syncWhyGone",
  "server-older": "syncWhyOlder",
  newer: "syncWhyNewer",
  unreadable: "syncWhyUnreadable",
  malformed: "syncWhyUnreadable",
  "too-big": "syncWhyTooBig",
  "quota-bytes": "syncWhyFull",
  "quota-writes": "syncWhyWrites",
  "bad-request": "syncWhyServer",
  "bad-reply": "syncWhyServer",
  busy: "syncWhyBusy",
};
export const whyStopped = (why: string): string | null => (Object.hasOwn(SAID, why) ? t(SAID[why as keyof typeof SAID]) : null);
