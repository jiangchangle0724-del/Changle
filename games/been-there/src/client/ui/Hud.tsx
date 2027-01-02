// What floats over the table on a player's own screen (ui/Game.tsx): the wallet (this team's money, and
// how close it is to winning), the other teams beside it, what's in force in the world just now, and the
// bar at the bottom with the one big round button in its middle. Everything else of the screen is the
// table (ui/floats.ts measures these, so the board stands clear of them).
import type { ComponentChildren } from "preact";
import type { RoomView } from "../../room/protocol";
import { colon, money, t, tx } from "../i18n";
import { moodOf } from "./Board";
import { TEAM_COLORS, TEAM_LETTERS, TeamFace, moneyOrHidden, seatName, teamOf, useCountdown } from "./common";
import { useHeld } from "./held";
import { Tip } from "./Tip";
import { CityIcon, FastIcon, LogIcon, MenuIcon, RobotIcon, SwapIcon } from "./icons";
import { buzz, BUZZ } from "../controls";
import { sfx } from "../sound";
import { send } from "../store";
import { Cash } from "./Moments";
import { currentNews } from "./News";
import { newsTag } from "./newsTag";
import { moveInPlay } from "./ridePlan";
import { RuleIcon } from "./RulesOn";
import { rulesOn } from "./lasting";
import { WorldIcon } from "./World";
import { currentWorld } from "./worldText";

/** How far a team is on its way to the money that wins (0 to 1), or null where the game ends by the clock. */
export function wayTo(v: RoomView, worth: number): number | null {
  const end = v.game!.s.cfg.end;
  return end.kind === "target" && worth >= 0 ? Math.max(0, Math.min(1, worth / end.amount)) : null;
}

/** A team's face in a ring that fills as it gets rich: full, it has won. */
export function FaceRing({ color, size, p, mood }: { color: number; size: number; p: number | null; mood?: Parameters<typeof TeamFace>[0]["mood"] }) {
  const r = 22;
  const len = 2 * Math.PI * r;
  return (
    <span class="face-ring" style={{ "--team": TEAM_COLORS[color], "--ring": `${size}px` }}>
      <TeamFace color={color} size={Math.round(size * 0.8)} mood={mood} />
      <svg viewBox="0 0 50 50" aria-hidden="true">
        <circle class="track" cx="25" cy="25" r={r} />
        {p !== null && <circle class="way" cx="25" cy="25" r={r} stroke-dasharray={len.toFixed(1)} stroke-dashoffset={(len * (1 - Math.max(0.02, p))).toFixed(1)} />}
      </svg>
      <i class="face-letter">{TEAM_LETTERS[color]}</i>
    </span>
  );
}

/** What's left of the game, for the line under the money: how much more wins it, or the clock. */
function goalText(v: RoomView, worth: number, left: number | null): string {
  const g = v.game!;
  if (g.timeUp) return t("lastRound");
  const end = g.s.cfg.end;
  if (end.kind === "target") return t("goalLeft", { amount: money(Math.max(0, end.amount - worth)) });
  if (left === null) return "";
  return t("timeLeft", { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` });
}

/** This team's money, big; under it, all it's worth and what's still missing to win. Opens Mine. */
export function Wallet({ v, seat, until, onOpen }: { v: RoomView; seat: number; until: number; onOpen: () => void }) {
  const g = v.game!;
  const team = teamOf(v, seat);
  const cash = useHeld(g.s.ps[seat]?.cash ?? 0, until);
  const worth = useHeld(g.worth[seat], until);
  const left = useCountdown(g.endsAt);
  const p = wayTo(v, worth);
  const goal = goalText(v, worth, left);
  return (
    <button type="button" class={`wallet${g.s.turn === seat ? " turn" : ""}`} onClick={onOpen}>
      <FaceRing color={team?.color ?? 0} size={50} p={p} mood={moodOf(v, seat)} />
      <span class="wallet-in">
        <span class="wallet-cash">
          <span class="sr">{t("cash")} </span>
          <Cash n={cash} />
        </span>
        <small class={`wallet-goal${g.timeUp ? " warn" : ""}`}>
          <span class="wallet-worth">
            {t("worth")} <b class="num">{money(worth)}</b>
          </span>
          {goal && <span class="wallet-left">{goal}</span>}
        </small>
      </span>
    </button>
  );
}

/** The other teams (all of them, for someone watching): their faces, their money, whose turn it is. */
export function Rivals({ v, skip, until, onPick }: { v: RoomView; skip: number | undefined; until?: number; onPick: (seat: number) => void }) {
  const g = v.game!;
  const s = g.s;
  const hold = until ?? moveInPlay(v)?.ready ?? 0;
  const ps = useHeld(s.ps, hold);
  const worth = useHeld(g.worth, hold);
  const many = ps.length - (skip === undefined ? 0 : 1);
  return (
    <ul class={`rivals${many > 3 ? " many" : ""}`}>
      {ps.map((p, seat) => {
        if (seat === skip) return null;
        const team = teamOf(v, seat);
        const state = p.out ? t("out") : p.jail ? t("inJail") : team?.covered ? t("covered") : "";
        return (
          <li key={seat} class={`rival${seat === s.turn && !p.out ? " turn" : ""}${p.out ? " out" : ""}${p.jail ? " jailed" : ""}${team?.covered && !p.out ? " covered" : ""}`}>
            <button type="button" onClick={() => onPick(seat)} title={seatName(v, seat)}>
              <FaceRing color={team?.color ?? 0} size={38} p={p.out ? null : wayTo(v, worth[seat])} mood={moodOf(v, seat)} />
              {team?.covered && !p.out && (
                <i class="rival-bot" title={t("covered")}>
                  <RobotIcon size={13} />
                </i>
              )}
              <span class="sr">
                {seatName(v, seat)}
                {colon()}
              </span>
              <span class="num">{p.out ? t("out") : moneyOrHidden(p.cash)}</span>
              {state && !p.out && <span class="sr">{state}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** What's in force just now (a city's rule that lasts till somebody's next turn, a world event, a piece
 * of travel news): a small chip each, which says the whole of it when tapped. */
export function InForce({ v, onPick }: { v: RoomView; onPick: () => void }) {
  const s = v.game!.s;
  const news = currentNews(s);
  const world = currentWorld(s);
  const rules = rulesOn(s);
  if (!news && !world && !rules.length) return null;
  return (
    <>
      {rules.map(({ city, does }) => (
        <button type="button" class="inforce-chip rule" key={city.id} onClick={onPick}>
          <RuleIcon city={city.id} />
          <b>{does}</b>
        </button>
      ))}
      {world && (
        <button type="button" class={`inforce-chip ${world.item.good ? "good" : "bad"}`} onClick={onPick}>
          <WorldIcon id={world.item.id} />
          <b>{tx(world.item.title)}</b>
        </button>
      )}
      {news && (
        <button type="button" class="inforce-chip" onClick={onPick}>
          <b>{tx(news.item.title)}</b>
          <span class="num">{newsTag(news.item)}</span>
        </button>
      )}
    </>
  );
}

export type Panel = "mine" | "trade" | "log" | "now";

/**
 * The bar at the bottom: Mine and the trades, the big round button's place in the middle, the log and
 * the menu. The middle says whose turn it is while there's nothing for this phone to press (their face,
 * a light going round it), and brings back a question the player has put away to look at the table. While
 * that's a computer's turn, pressing it is 快进: the computers' turns go by in a moment from then on, until
 * it's pressed again (whoever plays on one phone, or the room's host).
 */
export function Dock({
  v,
  panel,
  onPanel,
  onMenu,
  incoming,
  needs,
  playOpen,
  onPlay,
  tip,
  onTip,
  children,
}: {
  v: RoomView;
  panel: Panel | null;
  onPanel: (p: Panel) => void;
  onMenu: () => void;
  incoming: number;
  /** Something for this phone to answer. */
  needs: boolean;
  playOpen: boolean;
  onPlay: () => void;
  /** A new player's tip about one of the bar's buttons (ui/tips.ts): a tap on it opens it. */
  tip?: "build" | "deal" | null;
  onTip?: () => void;
  children?: ComponentChildren;
}) {
  const s = v.game!.s;
  const team = teamOf(v, s.turn);
  const fast = !needs && !playOpen && v.you.host && !!team?.bot && !s.over;
  const tab = (id: Panel, label: string, icon: ComponentChildren, badge = 0) => (
    <button type="button" class={`tab tab-${id}`} aria-pressed={panel === id} onClick={() => onPanel(id)}>
      {icon}
      <span>{label}</span>
      {badge > 0 && <i class="badge">{badge}</i>}
    </button>
  );
  return (
    <nav class="tabs" data-hud="bottom">
      {tab("mine", t("tab_mine"), <CityIcon />)}
      {tab("trade", t("tab_trade"), <SwapIcon />, incoming)}
      {fast ? (
        <button
          type="button"
          class={`tab-play fast${v.hurry ? " on" : ""}`}
          aria-label={t("hurrySay")}
          aria-pressed={v.hurry}
          onClick={() => {
            sfx.tap();
            buzz(BUZZ.tap);
            send({ t: "hurry", on: !v.hurry });
          }}
        >
          <FaceRing color={team?.color ?? 0} size={62} p={null} mood={moodOf(v, s.turn)} />
          <span class="fast-pill">
            <FastIcon size={16} />
            {t("hurry")}
          </span>
        </button>
      ) : (
        <button
          type="button"
          class={`tab-play${needs ? " needs" : ""}`}
          aria-label={t("tab_play")}
          aria-expanded={playOpen}
          disabled={!needs && !playOpen}
          onClick={onPlay}
        >
          {needs ? <b class="tab-ask">?</b> : <FaceRing color={team?.color ?? 0} size={62} p={null} mood={moodOf(v, s.turn)} />}
          {needs && !playOpen && <i class="badge">1</i>}
        </button>
      )}
      {tab("log", t("tab_log"), <LogIcon />)}
      <button type="button" class="tab menu-btn" onClick={onMenu}>
        <MenuIcon />
        <span>{t("menu")}</span>
      </button>
      {tip && (
        <Tip
          at={tip === "build" ? "mine" : "trade"}
          onClick={() => {
            onTip?.();
            onPanel(tip === "build" ? "mine" : "trade");
          }}
        >
          {t(`tip_${tip}` as const)}
        </Tip>
      )}
      {children}
    </nav>
  );
}
