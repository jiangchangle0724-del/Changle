import { Maximize, SlidersHorizontal } from "lucide-react";
import { MotionConfig } from "motion/react";
import { lazy, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { T } from "../i18n";
import { useStore } from "../store";
import { LangTab } from "../components/TopBar";
import { Sheet } from "../components/Sheet";
import { PenaltyStamp, type Company, type PenaltyCall } from "../components/PenaltyStamp";
import { gameFrom, useBackCloses, useBackGuard } from "../router";
import { refreshAudio } from "../lib/audio/core";
import { personColor } from "../lib/people";
import { track } from "../lib/track";
import { GameHeader } from "../ui/GameHeader";
import { RosterChip } from "../ui/RosterChip";
import { NameFace } from "../party/common";
import { ScreenHints } from "../ui/ScreenHints";
import type { GameHeaderProps } from "../ui/types";
import { useGameRun } from "./GameRun";
import { GameTally } from "./GameTally";
import { rememberPlayed } from "./played";
import { useKeeping } from "./Resume";
import type { GameId } from "./registry";
import { clearSaved, writeSavedDots } from "./saved";
import "../ui/base.css";
import "./GameShell.css";
import { SoundNudge } from "../components/SoundNudge";
import { LateSheet } from "../components/ScreenGuard";
import { canGrow } from "../lib/toolbar";

const BiggerSheet = lazy(() => import("../components/BiggerSheet"));

export function usePenalty() {
  const [call, setCall] = useState<PenaltyCall | null>(null);
  // What happens after the stamp runs once: a second tap on Continue as the stamp leaves (a quick
  // double tap) finds nothing left to do. Kept in a ref so the stamp on its way out sees it too.
  const after = useRef<(() => void) | null>(null);
  const show = useCallback((c: PenaltyCall, then?: () => void) => {
    after.current = then ?? null;
    setCall(c);
  }, []);
  const done = useCallback(() => {
    const then = after.current;
    after.current = null;
    setCall(null);
    then?.();
  }, []);
  return { call, show, done };
}

/** How many dots a penalty puts by each name it lands on (two sips count twice; safe is none). */
const DOTS: Record<PenaltyCall["kind"], number> = { sip: 1, two: 2, full: 1, everyone: 1, safe: 0 };

export type GameShellProps = {
  title: T;
  /** (a function: something in it closes the sheet) */
  rules: ReactNode | ((close: () => void) => ReactNode);
  onBack: () => void;
  children: ReactNode;
  penalty: PenaltyCall | null;
  onPenaltyDone: () => void;
  /** one more button in the top bar, only if the game truly needs it: an icon there, the icon and its name in the ⋯ menu */
  right?: GameHeaderProps["extra"];
  /** round 3 (of 10), or the seconds left: in the top bar */
  status?: GameHeaderProps["status"];
  /** tonight's people under the top bar: whose turn it is (a player id) and who is out; each penalty adds a dot by its names */
  roster?: { turn?: string; out?: string[]; /** the game shows tonight's people itself (流氓十三张's table): no row of names */ hidden?: boolean };
  /** the screen's one or two buttons, at the bottom by the thumb; the main one goes last (on the right) */
  actions?: ReactNode;
  /** what can be chosen now: said in a few words above the buttons (淘汰赛 · 随机换歌), changed in a sheet */
  setup?: { says: (string | false | undefined)[]; children: ReactNode | ((close: () => void) => ReactNode) };
  /** the same game going on another way (我从来没有's 谁干的 after its cards): it has been counted as started */
  counted?: boolean;
  /** the game counts the penalties itself, by name (我从来没有 stamps them on its own card): these stand in the tally, not this shell's count of its stamps */
  counts?: Record<string, number>;
  /** some of its penalties were things to do, not drinks (命运转盘's own slices): the tally says 罚得最多, not 喝得最多 */
  acts?: boolean;
  /** the game's own lines for the tally, under everyone's penalties (truth or dare: who the bottle picked most…); given a way
      to close it, when they hold a button that goes on with the game (最佳称号: the group photo first) */
  recap?: ReactNode | ((keep: () => void) => ReactNode);
  /** the tally's first line, for a game where nobody ever pays (一个人当裁判: how many you were right about) */
  sofar?: string;
  /** the game draws the whole screen itself (林波舞, styles/limbo.css): the bar, the people and the buttons lie over its picture */
  bleed?: boolean;
  /** the game's own picture on the stamp, in place of the glass (whoever it landed on, drinking) */
  figure?: ReactNode;
  /** and who can be asked over while they drink (流氓十三张's 小姐) */
  company?: Company;
  /** the stamp's names in fewer words ("everyone but Mia", `allBut`); the tally still counts `penalty.who` */
  names?: ReactNode;
  /** the game shows the penalty itself, on the whole screen behind the stamp's words (七八九) */
  scene?: boolean;
  /** and its own button there in place of Continue (hold to drink) */
  drink?: ReactNode;
  /** or only what Continue says there (whose turn it is then) */
  doneWord?: string;
  /** the colour it is in for now, when that isn't the game's own (猜歌名: the record's) */
  gel?: string;
};

/**
 * Every game on one phone sits in this (UI plan A5): the 56px top bar (back, the game's name in both
 * languages, the round or the seconds left, sound, rules), optionally tonight's people under it with
 * the turn and the penalties so far, the game itself in the middle of what's left, and optionally its
 * one or two buttons kept at the bottom by the thumb. What can be chosen before it starts is one line
 * above them (`setup`): everything has a good default, so the first thing a table does is play. Penalties land with the stamp; the rules sheet switches language mid-game.
 * Once the game is under way, 大厅 and the phone's back open the tally first (GameTally): keep playing,
 * start over, another game, or the hall. The phone's back once more goes to the hall.
 */
export function GameShell({
  title,
  rules,
  onBack,
  children,
  penalty,
  onPenaltyDone,
  right,
  status,
  roster,
  actions,
  setup,
  counts,
  acts,
  recap,
  sofar,
  bleed,
  figure,
  company,
  names: stampNames,
  scene = false,
  drink,
  doneWord,
  gel,
  counted: already = false,
}: GameShellProps) {
  const { ui, lang, setLang, sound, setSound, players } = useStore();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  /** 画面更大: the browser's bars away (undefined: not asked for yet, so not here yet) */
  const [bigger, setBigger] = useState<boolean>();
  // the game went on (or the choices went away) with the sheet still up: it goes too
  const canSet = !!setup;
  useEffect(() => {
    if (!canSet) setSetupOpen(false);
  }, [canSet]);
  const zh = lang === "zh";
  const run = useGameRun();
  // a game that keeps its progress (Resume.tsx): the penalty count goes with it, and comes back with it
  const keeping = useKeeping();
  const game = keeping?.game ?? (run && gameFrom(location.pathname.split("/")[2] ?? ""));
  // an iPhone may have lost the sound since the last game (lib/audio/core.ts); and the sheet a picture is handed out
  // on is here before it is wanted: a room without a signal, or a new version of the site, would have none
  useEffect(() => {
    void refreshAudio();
    const id = window.setTimeout(() => void import("../components/PictureOut").catch(() => {}), 4000);
    return () => window.clearTimeout(id);
  }, []);
  const counted = useRef(already);
  useEffect(() => {
    if (game && !counted.current) {
      track("start", game, "one");
      rememberPlayed(game);
    }
    counted.current = true;
  }, [game]);

  // under way: someone's turn, a round, or a penalty so far; from then on leaving asks first
  const [started, setStarted] = useState(!!keeping?.dots);
  const going = !!penalty || !!roster?.turn || !!status;
  useEffect(() => {
    if (going) setStarted(true);
  }, [going]);
  const [tallyOpen, setTallyOpen] = useState(false);
  // leaving for good: nothing catches the back button any more
  const [leaving, setLeaving] = useState(false);
  const address = useRef(location.pathname);
  useBackGuard(started && !tallyOpen && !leaving, () => setTallyOpen(true));
  useBackGuard(tallyOpen && !leaving, () => leave(true));
  // the phone's back on a stamp is its Continue, like Esc
  useBackCloses(!!penalty, onPenaltyDone);
  // leaving or starting over from the tally: what the game kept goes too (nothing to come back to).
  // `byPhone`: the phone's back with the tally up. Phones step over an entry a page made by itself, so that
  // may have left the game's own address already: then the page is on its way, and this mustn't go back further
  const leave = (byPhone = false) => {
    setLeaving(true);
    if (keeping) clearSaved(keeping.game);
    if (!byPhone || location.pathname === address.current) onBack();
  };
  const next = run
    ? (id: GameId) => {
        if (keeping) clearSaved(keeping.game);
        run.next(id);
      }
    : undefined;
  const again = run
    ? () => {
        if (keeping) clearSaved(keeping.game);
        if (game) track("again", game, "one");
        run.restart();
      }
    : undefined;

  // the penalties so far, counted from the stamps this game showed (the people row's dots, the tally)
  const [stamped, setDots] = useState<Record<string, number>>(() => keeping?.dots ?? {});
  const dots = counts ?? stamped;
  useEffect(() => {
    if (!penalty) return;
    const names = penalty.who.length ? penalty.who : players.map((p) => p.name);
    const n = penalty.much ? 1 : DOTS[penalty.kind];
    if (n) setDots((d) => Object.fromEntries([...Object.entries(d), ...names.map((name) => [name, (d[name] ?? 0) + n])]));
    // counted once per stamp
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [penalty]);
  useEffect(() => {
    if (keeping && Object.keys(stamped).length) writeSavedDots(keeping.game, stamped);
  }, [keeping, stamped]);

  // a name put right in the middle of a game keeps its penalties (they're counted by name, as the stamps say them)
  const names = useRef(players);
  useEffect(() => {
    const was = names.current;
    names.current = players;
    for (const { id, name } of players) {
      const old = was.find((p) => p.id === id)?.name;
      if (old === undefined || old === name) continue;
      setDots((d) => {
        if (!(old in d)) return d;
        const { [old]: mine, ...rest } = d;
        return { ...rest, [name]: mine + (rest[name] ?? 0) };
      });
    }
  }, [players]);

  // the row scrolls sideways when the table is long: bring whoever's turn it is into the middle
  const rosterRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rosterRow.current;
    const chip = row?.querySelector("[data-turn]");
    if (!row || !chip) return;
    const r = row.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: c.left - r.left - (r.width - c.width) / 2, behavior: still ? "auto" : "smooth" });
  }, [roster?.turn]);

  return (
    <MotionConfig reducedMotion="user">
    <div className={`screen game-screen${actions ? " has-actions" : ""}${bleed ? " is-bleed" : ""}`} style={gel ? ({ "--gel": gel } as CSSProperties) : undefined}>
      <GameHeader
        title={title}
        lang={lang}
        onBack={started ? () => setTallyOpen(true) : onBack}
        status={status}
        sound={{ on: sound, onToggle: () => setSound(!sound) }}
        onHelp={() => setRulesOpen(true)}
        extra={[...[right ?? []].flat(), ...(canGrow() ? [{ icon: Maximize, label: zh ? "画面更大" : "Bigger picture", onClick: () => setBigger(true) }] : [])]}
        onLang={() => setLang(lang === "zh" ? "en" : "zh")}
      />
      {roster && !roster.hidden && players.length > 0 && (
        // a row that scrolls sideways can be reached from the keyboard too (arrow keys scroll it)
        <div className={`game-roster${players.length > 6 ? " is-many" : ""}`} role="list" aria-label={ui("players")} ref={rosterRow} tabIndex={0}>
          {players.map((p, i) => {
            const state = roster.out?.includes(p.id) ? "out" : roster.turn === p.id ? "turn" : "idle";
            return (
              <div role="listitem" key={p.id} data-turn={state === "turn" || undefined}>
                <RosterChip name={p.name} lang={lang} size="seat" face={<NameFace name={p.name} size={players.length > 6 ? 32 : 36} />} color={personColor(i)} state={state} drinks={dots[p.name] ?? 0} />
              </div>
            );
          })}
        </div>
      )}
      <SoundNudge lang={lang} />
      <div className="game-body">{children}</div>
      {(setup || actions) && (
        <div className="game-foot">
          {setup && (
            <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setSetupOpen(true)}>
              <SlidersHorizontal aria-hidden="true" />
              <span className="game-setup-says">{setup.says.filter(Boolean).join(" · ")}</span>
              <span className="game-setup-change">{zh ? "换" : "Change"}</span>
            </button>
          )}
          {actions && <div className="game-actions">{actions}</div>}
          <i className="foot-edge" />
        </div>
      )}
      <Sheet open={setupOpen && canSet} onClose={() => setSetupOpen(false)} title={zh ? "这局怎么玩" : "This game"} gel={gel ?? run?.gel}>
        <div className="game-setup-body">{typeof setup?.children === "function" ? setup.children(() => setSetupOpen(false)) : setup?.children}</div>
        <div className="game-setup-done">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setSetupOpen(false)}>
            {zh ? "好了" : "Done"}
          </button>
        </div>
      </Sheet>
      <Sheet open={rulesOpen} onClose={() => setRulesOpen(false)} title={ui("rules")}>
        {/* a mixed table switches language here, mid-game, without losing the game */}
        <div className="settings-row">
          <span>{ui("language")}</span>
          <LangTab />
        </div>
        <div className="rules-text">{typeof rules === "function" ? rules(() => setRulesOpen(false)) : rules}</div>
      </Sheet>
      <GameTally open={tallyOpen} game={game ?? undefined} dots={dots} acts={acts} gel={gel ?? run?.gel} recap={typeof recap === "function" ? recap(() => setTallyOpen(false)) : recap} sofar={sofar} onKeep={() => setTallyOpen(false)} onAgain={again} onNext={next} onLeave={() => leave()} />
      <PenaltyStamp call={penalty} onDone={onPenaltyDone} figure={figure} company={company} names={stampNames} scene={scene} actions={drink} doneWord={doneWord} />
      <ScreenHints lang={lang} onMore={() => setBigger(true)} />
      {bigger !== undefined && (
        <LateSheet open={bigger} onClose={() => setBigger(false)}>
          <BiggerSheet open={bigger} onClose={() => setBigger(false)} />
        </LateSheet>
      )}
    </div>
    </MotionConfig>
  );
}

/** Rotate through players for "whose turn" games; `start` is whose turn it was in a game kept for later. */
export function useTurnOrder(start = 0) {
  const { players } = useStore();
  // `n` counts the turns taken, so each turn passes once: a second tap on a button that is already
  // leaving the screen (a quick double tap, or the old screen still fading out) calls next() from
  // the turn that has already ended, and must not skip the next player.
  const [turn, setTurn] = useState({ i: start, n: 0 });
  const len = Math.max(1, players.length);
  const i = turn.i;
  const current = players[i % len];
  const next = () => setTurn((t) => (t.n === turn.n ? { i: (t.i + 1) % len, n: t.n + 1 } : t));
  const setIndex = (k: number) => setTurn((t) => ({ i: k, n: t.n + 1 }));
  const left = players[(i - 1 + players.length) % len];
  const right = players[(i + 1) % len];
  return { current, next, left, right, index: i, setIndex };
}
