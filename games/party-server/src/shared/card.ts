import { starsOf } from "./stars";

// 一起跳's share card (战报卡): the words on the picture a player saves after a dance. Pure: the page
// localizes the dance's own names (words.ts) and passes the language; this decides the rest.

/** Where the card's QR code goes: 一起跳's page on changle.ca, marked as coming from a poster. */
export const CARD_QR_URL = "https://changle.ca/g/dance-along?from=poster";

export interface CardInput {
  zh: boolean;
  /** the dance's name and difficulty as the phone shows them (words.ts danceName, difficultyName) */
  dance: string;
  difficulty: string;
  /** easy: the score reads as the share of beats moved; otherwise as points */
  easy: boolean;
  name: string;
  /** 0 to 100: PlayerResult.participation */
  score: number;
  bestStreak: number;
  gold: number;
  golds: number;
  /** the awards this player won, already localized (words.ts awardName) */
  awards: string[];
  /** 分两队比赛, when it was on: the outcome and score already localized (words.ts teamOutcome and
   * teamPoints), and this player's team's name (null: they weren't on one) */
  team: { outcome: string; score: string; mine: string | null } | null;
  /** the phone's date, YYYY-MM-DD */
  date: string;
}

export interface CardText {
  brand: string;
  date: string;
  dance: string;
  name: string;
  stars: number;
  superstar: string | null;
  score: string;
  caption: string;
  lines: string[];
  team: { outcome: string; score: string; mine: string | null } | null;
  teamMine: string | null;
  cta: string;
  site: string;
  qr: string;
}

const captions = [
  ["重在参与，笑得最开心的就是你", "It's the taking part, and you had the most fun"],
  ["动起来就是赢", "Moving is winning"],
  ["热身完毕，下一首见真章", "Warmed up: the next one's the real thing"],
  ["越跳越上头", "Getting hooked"],
  ["节奏感拉满，再来一首", "Rhythm on point. One more?"],
  ["这一首，你就是领舞", "On this one, you led the floor"],
  ["舞王本王，全场为你尖叫", "Dance royalty: the whole room's cheering"],
] as const;

/** What the stars say, on the card and on the phone. */
export const captionOf = (stars: number, superstar: boolean, zh: boolean): string => captions[superstar ? 6 : stars]![zh ? 0 : 1];

export function cardText(input: CardInput): CardText {
  const { zh, dance, difficulty, easy, awards, bestStreak, gold, golds, team, date } = input;
  const score = Math.max(0, Math.min(100, Math.round(input.score)));
  const { stars, superstar } = starsOf(score);
  const name = Array.from(input.name.trim() || (zh ? "玩家" : "Player"));
  const lines: string[] = [];
  if (awards.length) lines.push((zh ? "拿到：" : "Won: ") + awards.join(" · "));
  if (bestStreak >= 4) lines.push(zh ? `连续踩准 ${bestStreak} 拍` : `${bestStreak} beats in a row on the beat`);
  if (golds) lines.push(zh ? `金色动作 ${gold} / ${golds}` : `Gold moves: ${gold} of ${golds}`);

  return {
    brand: zh ? "一起跳" : "Dance Along",
    date,
    dance: difficulty ? `${dance} · ${difficulty}` : dance,
    name: name.length > 16 ? name.slice(0, 15).join("") + "…" : name.join(""),
    stars,
    superstar: superstar ? (zh ? "超级巨星" : "SUPERSTAR") : null,
    score: easy
      ? (zh ? `跟上了 ${score}% 的拍子` : `Moved on ${score}% of the beats`)
      : (zh ? `得分 ${score}` : `Score ${score}`),
    caption: captionOf(stars, superstar, zh),
    lines,
    team,
    teamMine: team?.mine ? (zh ? "我在" : "I was on ") + team.mine : null,
    cta: zh ? "扫码，下一局你来开" : "Scan to start your own",
    site: "changle.ca",
    qr: CARD_QR_URL,
  };
}
