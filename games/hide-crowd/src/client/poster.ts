// The result as a picture to send to friends (分享战报), on the board every poster has (posterBoard.ts): the winner
// dancing in the middle of the crowd, photographed in the arena that moment (ui/snapshot.ts), who won,
// everyone's points and titles with their 团子, and a code that leads to the game.
import { FIELD, MAX_PLAYERS } from "../engine";
import type { RoomView } from "../room/protocol";
import { dangoPaint, hatOf, paintDango } from "./dango";
import { other, t } from "./i18n";
import { blankBoard, dateOf, W } from "./posterBoard";
import { boardValue, ranked, resultAwards } from "./ui/Result";
import { PLAY_NAME } from "./ui/modes";
import { awardName } from "./ui/roundFx";
import { photo } from "./ui/snapshot";

/** how much of the poster the photo takes, from the top */
const PHOTO = 800;
const LINK = "https://changle.ca/g/hide-in-the-crowd?from=poster";

/** Who won, as anyone would say it (a phone's own results say 你赢了). */
export function posterTitle(view: RoomView): string {
  const result = view.result;
  if (!result) return "";
  const knockout = result.knockout;
  const first = knockout?.table?.[0];
  if (first?.bot && !knockout?.table?.some((place) => !place.bot && place.out === undefined)) return t("gauntletAllOut", { name: first.name });
  if (knockout?.nextMode) return t("gauntletThroughN", { n: knockout.through });
  if (knockout) return knockout.done ? (knockout.champion ? t("koChampion", { name: knockout.champion }) : t("koNoChampion")) : t("koThrough", { n: knockout.through });
  if (result.match?.done && result.match.winner) return t("matchWins", { name: result.match.winner });
  if (result.winner) return t("wins", { name: result.winner });
  return t(view.players.some((player) => player.inRound && player.score > 0) ? "draw" : "noScore");
}

/** Everyone on the poster, best first: their colour, their name, and what it says beside them. */
function everyone(view: RoomView): { seat: number; name: string; value: string }[] {
  const result = view.result;
  const table = result?.knockout?.table;
  // (computers still in it when the last of the people went out: nothing beside them)
  if (table) return table.map((place, index) => ({ seat: place.seat, name: place.name, value: place.out ? t("gauntletOutAt", { n: place.out }) : index === 0 ? t("koStampChampion") : "" }));
  if (result?.board) return result.board.map((place) => ({ seat: place.seat, name: place.name, value: boardValue(place, result.mode) }));
  return ranked(view.players, !!result?.match, !!result?.knockout).map((player) => ({ seat: player.seat, name: player.name, value: String(result?.match ? player.total ?? 0 : player.score) }));
}

export async function makePoster(view: RoomView): Promise<File> {
  const [picture, board] = await Promise.all([photo(W, PHOTO), blankBoard()]);
  const { context, token, display, text, veil } = board;
  const [night, moon, gel, body] = ["color-bg", "color-text", "gel", "font-text"].map(token);
  const players = everyone(view).slice(0, MAX_PLAYERS);
  const star = players[0];
  if (picture) {
    context.drawImage(picture, 0, 0, W, PHOTO);
    veil(0, 190, 0.82, 0);
    veil(PHOTO - 330, PHOTO, 0, 1);
  } else {
    // (no 3D on this phone: the winner's 团子, big, in the room's light)
    const glow = context.createRadialGradient(W / 2, 380, 40, W / 2, 380, 620);
    glow.addColorStop(0, gel);
    glow.addColorStop(1, night);
    context.globalAlpha = 0.3;
    context.fillStyle = glow;
    context.fillRect(0, 0, W, PHOTO);
    context.globalAlpha = 1;
    if (star) paintDango(context, W / 2, 390, 330, "happy", dangoPaint(star.seat), true);
  }
  text(t("title"), 64, 62, 44, moon, 660, display);
  text(other("title"), 65, 108, 28, moon, 660);
  text(dateOf(Date.now()), W - 64, 65, 32, moon, 250, display, "right");

  // who won, over the foot of the photo, beside their 团子
  const crowned = star && picture && (view.result?.winner || view.result?.knockout?.champion);
  if (crowned) paintDango(context, 64 + 52, PHOTO - 62, 104, "happy", dangoPaint(star.seat, night), true);
  text(posterTitle(view), crowned ? 192 : 64, PHOTO - 60, 92, moon, W - (crowned ? 256 : 128), display);
  // (what was played, unless it's the game everyone knows)
  const played = view.result?.knockout?.table || view.result?.knockout?.nextMode ? "gauntlet" : view.result?.mode ?? "classic";
  if (played !== "classic") text(t(PLAY_NAME[played]), 64, PHOTO - 152, 46, gel, 700, display);

  // everyone: one column for a small table, two for a big one, three (and no titles) for more than eight
  const awards = new Map(resultAwards(view).map((award) => [award.seat, award]));
  const quest = view.result?.knockout?.done || view.result?.match?.done ? null : view.game?.arena ?? null;
  const dense = players.length > FIELD;
  const columns = dense ? 3 : players.length > 4 ? 2 : 1;
  const rows = Math.ceil(players.length / columns);
  const top = PHOTO + 14;
  const step = Math.min(rows < 4 ? 82 : 66, 250 / rows);
  const wide = (W - 128 - (columns - 1) * 32) / columns;
  players.forEach((player, index) => {
    const x = 64 + Math.floor(index / rows) * (wide + 32);
    const y = top + (index % rows) * step + step / 2;
    if (index === 0) {
      context.fillStyle = gel;
      context.beginPath();
      context.roundRect(x - 12, y - step / 2 + 2, wide + 24, step - 4, 18);
      context.fill();
    }
    const ink = index === 0 ? night : moon;
    paintDango(context, x + 28, y + 2, Math.min(50, step - 10), index === 0 ? "happy" : "calm", dangoPaint(player.seat, index === 0 ? night : undefined), false, hatOf(player.seat));
    // (a number is big; how far they got is said in smaller letters)
    const long = [...player.value].length > 4;
    const said = text(player.value, x + wide, y, dense ? (long ? 22 : 30) : long ? 28 : 40, index === 0 ? night : gel, dense ? 110 : long ? 170 : 110, display, "right");
    const award = dense ? undefined : awards.get(player.seat);
    const named = dense ? wide - 54 - said - 14 : columns === 1 ? 360 : award ? 190 : long ? 200 : 300;
    text(player.name, x + (dense ? 54 : 68), y, dense ? 28 : 36, ink, named);
    if (award) {
      context.font = `800 36px ${body}`;
      const after = x + 68 + Math.min(named, context.measureText(player.name).width) + 18;
      text(t(awardName(award.award, quest).title), after, y + 1, 26, index === 0 ? night : gel, Math.max(60, x + wide - 74 - after));
    }
  });

  board.foot(LINK, "posterScan");
  return board.file(`changle-hide-in-the-crowd-${dateOf(Date.now())}.jpg`);
}
