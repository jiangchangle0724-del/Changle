/**
 * 邀请图 (2026-12-22): the invitation as a picture for the group chat, a ticket to the ledger: its little
 * world, its name, who is asking and who is in already, and under the perforation the code to scan.
 * WeChat passes pictures round and opens the code in one with a long press; a link pasted there is a
 * line of letters. What it says is worked out here, with no canvas and no screen
 * (tests/split-screens.test.ts); paint.ts draws it (paintTicket), Join.tsx shows it and sends it.
 *
 * The other pictures' code opens 两清's own page, for a picture can travel. This one's is the
 * invitation itself: whoever scans it is in, as with the link, and the sheet it is made on says so. A
 * new invitation (换邀请链接) leaves the old pictures opening nothing.
 */
import type { Lang } from "../i18n";
import type { Ledger } from "./core";
import { facesOf, SITE, type PictureFace } from "./picture";
import { say, W } from "./words";
import { worldOf } from "./worldname";
import type { World } from "./worlds";

export type TicketPicture = {
  mark: string;
  name: string;
  world: World;
  /** who is in it already: their colours and marks */
  faces: Pick<PictureFace, "mark" | "tone">[];
  /** Steve 邀请你一起记账; without knowing who, just that it is an invitation */
  by: string;
  /** what the code opens: the invitation */
  link: string;
  /** how to get in, and that nothing stands in the way */
  scan: string;
  how: string;
  site: string;
  /** all of it as text: what a screen reader says for the picture (never the link: that is the key) */
  text: string;
};

export function ticketOf(l: Ledger, me: string | undefined, link: string, lang: Lang): TicketPicture {
  const who = l.members.find((m) => m.id === me)?.name;
  const by = who ? say(lang, "invitedBy", { who }) : say(lang, "ticketBy");
  const how = say(lang, "ticketHow");
  return {
    mark: `${W.name.zh} · ${W.name.en}`,
    name: l.name,
    world: worldOf(l),
    faces: facesOf(l, lang).map(({ mark, tone }) => ({ mark, tone })),
    by,
    link,
    scan: say(lang, "ticketScan"),
    how,
    site: SITE,
    text: [l.name, by, say(lang, "ticketScan"), how].join("\n"),
  };
}
