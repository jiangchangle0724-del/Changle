import { House, RotateCcw, Share2, Sparkles } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { track } from "../lib/track";
import { usePenaltyText, useStore } from "../store";
import { Button } from "../ui/Button";
import { NameFace } from "../party/common";
import { RosterChip } from "../ui/RosterChip";
import { Sheet } from "../ui/Sheet";
import { MembersAiLine } from "../member/MembersAi";
import { fillLine, useRecapLine } from "./recapAi";
import { NextUp } from "./NextUp";
import type { GameId } from "./registry";

/**
 * The end of a game (UI plan: 结束页): what 大厅 or the phone's back opens once a game is under way.
 * This game so far (who paid the most, everyone's count from the stamps), then: another game, three of
 * them a tap away with the same people (NextUp), back to the hall, the same game from the start, or keep
 * playing (an accidental back loses nothing). The phone's back again goes to the hall (GameShell): it used
 * to go round between this and the game, and nobody got out that way (Steve, 2026-12-22).
 */
export function GameTally({
  open,
  game,
  dots,
  acts = false,
  gel,
  recap,
  sofar,
  onKeep,
  onAgain,
  onNext,
  onLeave,
}: {
  open: boolean;
  game?: GameId;
  /** penalties so far by name, as the shell counted them from the stamps */
  dots: Record<string, number>;
  /** they weren't all drinks (GameShell's `acts`) */
  acts?: boolean;
  /** the game's own light, for the main button */
  gel?: string;
  /** the game's own lines, under everyone's penalties */
  recap?: ReactNode;
  /** the first line, in place of who paid the most (GameShell's `sofar`) */
  sofar?: string;
  onKeep: () => void;
  /** absent where the game can't be started over (a component preview) */
  onAgain?: () => void;
  /** straight on to another game (absent in a component preview, like onAgain) */
  onNext?: (id: GameId) => void;
  onLeave: () => void;
}) {
  const { lang, players, ui, family } = useStore();
  /** a table with a penalty of its own, or a game that had them do things: nobody is said to have drunk it all */
  const own = usePenaltyText().isCustom || acts;
  const [sharing, setSharing] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (open) setFailed(false);
  }, [open]);
  const zh = lang === "zh";
  const rows = players.map((p) => ({ p, n: Object.prototype.hasOwnProperty.call(dots, p.name) ? dots[p.name] : 0 })).sort((a, b) => b.n - a.n);
  const top = rows[0]?.n ?? 0;
  // the AI's line for the poster: slots in the same order as these rows, the names filled in here
  const ai = useRecapLine(open && !!game && top > 0);
  const names = rows.map((r) => r.p.name);
  const quote = ai.line && { zh: fillLine(ai.line.zh, names), en: fillLine(ai.line.en, names) };
  const canAsk = !!game && top > 0 && !!ai.status?.on && ai.status.left !== 0;
  /** what an AI does is the members' (docs/membership.md): anyone else sees the way in */
  const members = !!game && top > 0 && !!ai.status?.on && ai.status.left === 0 && !quote;
  const share = async () => {
    if (!game || sharing) return;
    setSharing(true);
    setFailed(false);
    try {
      const { shareRecap } = await import("./recapPoster");
      // (everyone as they look; never ids or the custom penalty's words)
      const scores = rows.map(({ p, n }) => ({ name: p.name, count: n, c: p.c, h: p.h }));
      if (await shareRecap(game, lang, scores, own, top > 0 ? quote ?? undefined : undefined)) track("share", game, "one");
    } catch {
      setFailed(true);
    } finally {
      setSharing(false);
    }
  };
  const leaders = top > 0 ? rows.filter((r) => r.n === top).map((r) => r.p.name) : [];
  const who = leaders.join(zh ? "、" : ", ");
  const headline = !leaders.length
    ? zh
      ? "还没有人受罚。"
      : "Nobody has paid up yet."
    : own
      ? zh
        ? `罚得最多：${who}`
        : `Most penalties: ${who}`
      : zh
        ? `喝得最多：${who}`
        : `Drank the most: ${who}`;

  return (
    <Sheet
      open={open}
      onClose={onKeep}
      lang={lang}
      gel={gel}
      // (GameShell has the phone's back)
      history={false}
      title={zh ? "这局小结" : "This game so far"}
      footer={
        <div className="game-tally-actions">
          {game && onNext && <NextUp after={game} onStart={onNext} />}
          <Button tone="quiet" icon={House} onClick={onLeave}>
            {zh ? "回大厅" : "Home"}
          </Button>
          {onAgain && (
            <Button tone="quiet" icon={RotateCcw} onClick={onAgain}>
              {zh ? "再来一局" : "Start over"}
            </Button>
          )}
          <Button tone="primary" block onClick={onKeep}>
            {zh ? "继续这局" : "Keep playing"}
          </Button>
        </div>
      }
    >
      <div className="game-tally-top">
        <p className="game-tally-headline">{sofar ?? headline}</p>
        {game && top > 0 && (
          <Button tone="quiet" size="sm" icon={Share2} busy={sharing} onClick={share}>
            {zh ? (
              "分享战报"
            ) : (
              <>
                Share<span className="ui-visually-hidden"> the recap</span>
              </>
            )}
            {failed && <span role="status">{ui("tryAgain")}</span>}
          </Button>
        )}
      </div>
      {top > 0 && (
        <ul className="game-tally-list" aria-label={zh ? "每人受罚次数" : "Penalties each"}>
          {rows.map(({ p, n }) => (
            <li key={p.id}>
              <RosterChip name={p.name} lang={lang} size="md" face={<NameFace name={p.name} size={44} />} state={leaders.includes(p.name) ? "turn" : "idle"} />
              <span className="game-tally-count tabular">{zh ? `${n} 次` : `×${n}`}</span>
            </li>
          ))}
        </ul>
      )}
      {quote && (
        <figure className="game-tally-ai">
          <blockquote>{quote[lang]}</blockquote>
          <figcaption>{zh ? "AI 点评，会印在战报上" : "AI's line, printed on the recap"}</figcaption>
        </figure>
      )}
      {members && <MembersAiLine>{zh ? "会员可以让 AI 点评一句" : "Members get a line from the AI"}</MembersAiLine>}
      {!members && (canAsk || ai.off) && (
        <div className="game-tally-ask">
          {canAsk && (
            <Button
              tone="quiet"
              icon={Sparkles}
              busy={ai.busy}
              onClick={() => game && ai.write(game, rows.map((r) => r.n), !own, family)}
            >
              {quote ? (zh ? "换一句" : "Another line") : zh ? "让 AI 点评一句" : "Ask AI for a line"}
            </Button>
          )}
          <span className="game-tally-ask-note" role="status">
            {ai.off
              ? ui("tryAgain")
              : ai.status?.left != null
                ? zh
                  ? `今天还剩 ${ai.status.left} 次`
                  : `${ai.status.left} left today`
                : ""}
          </span>
        </div>
      )}
      {recap}
    </Sheet>
  );
}
