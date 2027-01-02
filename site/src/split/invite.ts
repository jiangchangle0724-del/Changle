/**
 * An invitation to a ledger: an address with the ledger's id in its path and the key that opens
 * it after the #. What follows a # never leaves the browser, so the key is in no server's log and
 * in nothing a chat app fetches to show a preview. Whoever opens the address has the key, and so
 * can read the ledger and record in it: the link is the key (docs/split.md).
 *
 * Nothing here touches the screen or the network, so it is tested as it is written
 * (tests/split-screens.test.ts).
 */
import QRCode from "qrcode";
import type { Lang } from "../i18n";
import { viewLink as viewAddress } from "./viewKey";
import { say } from "./words";
import type { World } from "./worlds";

// (the 查看链接's address and key are in a file of their own, which 两清's server uses too)
export { viewKeyOf } from "./viewKey";

/** A key as phones make them (the server's own rule, tools/split/src/room/protocol.ts). */
const KEY = "[A-Za-z0-9_-]{22,128}";

/**
 * What a link that is sent has after the ledger's id: its little world, so that the picture a chat app
 * shows with the link is that world (each has a page of its own to be read by one: public/_redirects,
 * scripts/postbuild.ts). It opens the same ledger with it or without, and the address loses it there.
 * The plain one needs none.
 */
const standing = (world?: World) => (world && world !== "table" ? `/${world}` : "");

/** The source travels in the query. Only the fragment ever holds a key. */
export const inviteLink = (origin: string, id: string, key: string, from: "friend" | "qr" = "friend", world?: World) =>
  `${origin}/split/${id}${standing(world)}?from=${from}#k=${key}`;

/** Tag the link sent by a friend, leaving the server's reminder address alone. */
export function viewLink(origin: string, id: string, view: string, world?: World): string {
  const url = new URL(viewAddress(origin, id, view));
  url.pathname += standing(world);
  url.searchParams.set("from", "friend");
  return url.href;
}

/**
 * The key in an address's # part, or null when there isn't one. Tolerant of whatever else is
 * there: only `k=` and the key are looked for, so what an app adds before or behind it, or the
 * full stop of the sentence the link was pasted into, doesn't lose the key.
 */
export function keyFrom(hash: string): string | null {
  return new RegExp(`(?:^#|&)k=(${KEY})(?![A-Za-z0-9_-])`).exec(hash)?.[1] ?? null;
}

/** What is pasted into a group chat: a line saying what this is, then the address on a line of its own. */
export const inviteText = (name: string, link: string, lang: Lang) => `${say(lang, "inviteLine", { name })}\n${link}`;

/** The 查看链接's key in an address's # part, or null; as tolerant as keyFrom. */
export function viewKeyFrom(hash: string): string | null {
  return new RegExp(`(?:^#|&)v=(${KEY})(?![A-Za-z0-9_-])`).exec(hash)?.[1] ?? null;
}

/** Whom a 查看链接 was made for, when it was for one of the ledger's people (viewKey.ts, forOne), or null; whether they are in the ledger is for whoever asks. */
export function viewAsFrom(hash: string): string | null {
  return /(?:^#|&)as=([A-Za-z0-9_-]{1,64})/.exec(hash)?.[1] ?? null;
}

/** What is pasted into the group with a 查看链接: what it is, then the address on a line of its own. */
export const viewText = (name: string, link: string, lang: Lang) => `${say(lang, "viewLine", { name })}\n${link}`;

/**
 * A QR code for some text, as one drawn path on a grid `size` squares wide: every dark square is
 * in it, each run of them in a row as one rectangle. Null when the text is too long for a code.
 * (Drawn here and not by the library, so its two colours are the page's own: night on paper.)
 */
export function qrPath(text: string): { size: number; d: string } | null {
  try {
    const { size, data } = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
    let d = "";
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!data[y * size + x]) continue;
        let run = 1;
        while (x + run < size && data[y * size + x + run]) run++;
        d += `M${x} ${y}h${run}v1h-${run}z`;
        x += run;
      }
    }
    return { size, d };
  } catch {
    return null;
  }
}
