// 今日一关's time as a picture, to post or to send (ui/TodaySheet.tsx), on the board every poster has (posterBoard.ts):
// the day's place, its leaf from the calendar, the time as large as it goes, and a code that opens the same level with
// that time to beat (room/challenge.ts).
import { seconds } from "../room/challenge";
import { dailyAt } from "../room/daily";
import { art } from "./base";
import { dangoPaint, hatOf, paintDango } from "./dango";
import { t } from "./i18n";
import { dayDate, dayParts, STAR } from "./levels";
import { blankBoard, W } from "./posterBoard";
import { challengeLink } from "./today";
import { PLAY_COLOUR, PLAY_NAME } from "./ui/modes";

/** how much of it the place takes, from the top */
const PLACE = 720;

async function picture(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function makeDayPoster(props: { day: number; ms: number; stars: number; name: string; seat: number }): Promise<File> {
  const { day, ms, stars, name, seat } = props;
  const spec = dailyAt(day);
  const [place, board] = await Promise.all([picture(art(`day-${spec.arena}.webp`)), blankBoard()]);
  const { context, token, display, text, veil } = board;
  const [night, moon, muted, gold, mode] = ["color-bg", "color-text", "color-text-2", "color-warning", PLAY_COLOUR[spec.play]].map(token);

  context.drawImage(place, 0, 0, W, (W * place.naturalHeight) / place.naturalWidth);
  veil(0, 200, 0.8, 0);
  veil(PLACE - 380, PLACE - 60, 0, 1);
  context.fillStyle = night;
  context.fillRect(0, PLACE - 62, W, 400);
  text(t("title"), 64, 70, 50, moon, 640, display);
  text(t("todayWhy"), 65, 122, 30, moon, 640);

  // the day's leaf
  const { m, d, weekday } = dayParts(day);
  context.save();
  context.translate(W - 64 - 92, 176);
  context.rotate((3 * Math.PI) / 180);
  context.beginPath();
  context.roundRect(-92, -112, 184, 224, 34);
  context.fillStyle = moon;
  context.fill();
  context.clip();
  context.fillStyle = mode;
  context.fillRect(-92, -112, 184, 58);
  text(t("dayMonth", { m }), 0, -81, 32, night, 160, undefined, "center");
  text(String(d), 0, 14, 96, night, 160, display, "center");
  text(weekday, 0, 82, 32, night, 160, undefined, "center");
  context.restore();

  // what it was, and its stars
  text(t("today"), 64, PLACE - 168, 80, moon, 600, display);
  const played = text(t(PLAY_NAME[spec.play]), 64, PLACE - 92, 40, mode, 400);
  text(t(spec.arena), 64 + played + 22, PLACE - 92, 40, moon, W - 150 - played);
  for (let index = 0; index < 3; index++) {
    context.save();
    context.translate(W - 64 - (3 - index) * 104, PLACE - 222);
    context.scale(104 / 24, 104 / 24);
    context.globalAlpha = stars & (1 << index) ? 1 : 0.28;
    context.fillStyle = stars & (1 << index) ? gold : moon;
    context.fill(new Path2D(STAR));
    context.restore();
  }

  // the time
  const wide = text(seconds(ms), 58, PLACE + 72, 220, moon, W - 250, display);
  text(t("todaySeconds"), 58 + wide + 26, PLACE + 118, 72, moon, 160, display);

  // whose it is, and what to do about it
  paintDango(context, 64 + 52, PLACE + 272, 104, "sly", dangoPaint(seat), false, hatOf(seat));
  if (name) text(t("dayPosterWho", { name }), 196, PLACE + 238, 36, muted, W - 260);
  text(t("dayPosterAsk"), 196, PLACE + (name ? 294 : 272), 58, moon, W - 260, display);

  board.foot(`https://changle.ca${challengeLink({ day, ms, stars, name }, "poster")}`, "dayPosterScan");
  return board.file(`changle-hide-${dayDate(day).replace(/\s+/g, "-")}.jpg`);
}
