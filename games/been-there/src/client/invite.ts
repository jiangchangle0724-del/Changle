// Friends who aren't here: a room's link sent to them, and the one-phone game's way to a room of its own.
import type { RoomView, Setup } from "../room/protocol";
import { getAlone } from "./alone";
import { BASE, joinUrl } from "./base";
import { count } from "./count";
import { t } from "./i18n";
import { noteRoom } from "./lastRoom";
import { api } from "./net";
import { identity, prefs } from "./prefs";
import { toast } from "./store";

/** Whether this phone sends a link with a sheet of its own. (On a computer a link copied is quicker.) */
export const canShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // (a page opened inside another app may be kept from the clipboard: the old way, then)
  }
  const box = document.createElement("textarea");
  box.value = text;
  box.readOnly = true;
  box.style.cssText = "position:fixed;top:0;opacity:0;font-size:16px";
  document.body.appendChild(box);
  box.select();
  box.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    // ignore: said below
  }
  box.remove();
  return ok;
}

/** Send a room's link: the phone's own sheet, or, without one, copied, and said so. */
export async function sendLink(url: string) {
  if (canShare()) {
    try {
      // (an iPhone gets the link alone, the words as what it is called: with words beside it, Copy in its share sheet takes the words and leaves the link behind)
      const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      await navigator.share(iphone ? { title: t("shareText"), url } : { title: t("title"), text: t("shareText"), url });
      return count("share", "net", "invite");
    } catch (e) {
      // (put away without sending; anything else, as inside some apps, and it's copied)
      if ((e as Error)?.name === "AbortError") return;
    }
  }
  const ok = await copy(url);
  toast(ok ? t("linkCopied") : url, ok ? 3500 : 9000);
  if (ok) count("share", "net", "invite");
}

/** The table on the one-phone game's start page (or of the game being played), for a room of friends: the same
 * rules, the same computer teams, and as many teams in all, its other people among them. */
function setupOf(v: RoomView): Setup {
  const { mode, party, news, trivia, cash, auctions, hideCash, world, pot, bags, drops } = v.settings;
  return {
    rules: { mode, party, news, trivia, cash, auctions, hideCash, world, pot, bags, drops },
    seats: v.teams.length,
    computers: v.teams.flatMap((x) => (x.bot ? [{ style: x.bot, color: x.color }] : [])),
  };
}

/**
 * 邀请好友 in the one-phone game: a room set up the same opens, this phone its host; its link goes out from this
 * same tap (where the phone has a sheet for it; else the room has the button), and this phone goes in. In the
 * middle of a game, that game goes along, and waits there for the friends to come (ui/Gather.tsx).
 */
export async function inviteFrom(v: RoomView): Promise<boolean> {
  // (who they are here, they are there)
  const mine = v.teams.find((x) => x.id === v.you.team);
  if (mine) {
    prefs.look = mine.color;
    if (mine.name !== v.you.name) prefs.name = mine.name;
  }
  const alone = getAlone();
  const game = alone?.carry() ?? undefined;
  const res = await api<{ code?: string; game?: boolean }>("/api/rooms", { method: "POST", body: JSON.stringify({ host: identity().cid, setup: setupOf(v), game }) });
  const { code } = res.data;
  // (a room without the game in it, from a server that doesn't know how yet, is no room for it)
  if (!res.ok || !code || (game && !res.data.game)) {
    if (game) alone!.stay();
    toast(t("openFailed"));
    return false;
  }
  noteRoom(code, null);
  const startPage = game && alone!.moved();
  if (canShare()) await sendLink(joinUrl(code, null, "friend"));
  location.assign(`${BASE}/r/${code}`);
  // (still here after a good while: no way through to the room just now. The start page has the way there)
  if (startPage) setTimeout(startPage, 12_000);
  return true;
}
