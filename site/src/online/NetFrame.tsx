import { CircleHelp, Eye, Tv, Users } from "lucide-react";
import { createContext, lazy, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GAME_BY_ID } from "../games/registry";
import { setLight } from "../lib/motion";
import { Sheet } from "../components/Sheet";
import { BiTitle } from "../components/TopBar";
import type { T } from "../i18n";
import type { SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { watchable } from "../tv/views";
import { InviteSheet } from "./Invite";
import { ConnectionBanner, ReactionDock } from "./Edges";
import { PersonSheet } from "./table/WhoSheet";
import { DressUp } from "./table/DressUp";
import { loadLoud } from "./loud/door";
import { FireSheet } from "./fire/FireSheet";
import { isOver } from "./table/menu";
import { NextDish } from "./table/NextDish";
import { warmTv } from "./table/TvSet";
import { ScreenHints } from "../ui/ScreenHints";
import { RoomReal, useRoom } from "./RoomContext";
import { GameExitSheet, LeaveSheet, TableSheet } from "./TableSheet";
import { TvSheet } from "./TvSheet";
import { Unheard, useUnheard } from "./Unheard";
import { SoundNudge } from "../components/SoundNudge";
import { LateSheet } from "../components/ScreenGuard";
import { pageAgain } from "../ui/footEdge";
import { HallButton } from "../ui/HallButton";
import { LangSwitch } from "../ui/LangSwitch";
import { useActionsInView, useMoreBelow } from "./useActionsInView";
import { canGrow } from "../lib/toolbar";

const BiggerSheet = lazy(() => import("../components/BiggerSheet"));
const LoudSheet = lazy(loadLoud);

type Frame = { openInvite: () => void; openTable: () => void; /** 换装: this phone's own look and name */ openDress: () => void; openPerson: (s: SeatView) => void; /** 投到电视 */ openTv: () => void; /** 放烟花, for the whole table */ openFire: () => void; /** 闹一闹: lines, sounds, moods */ openLoud: () => void };
const FrameCtx = createContext<Frame>({ openInvite: () => {}, openTable: () => {}, openDress: () => {}, openPerson: () => {}, openTv: () => {}, openFire: () => {}, openLoud: () => {} });
export const useFrame = () => useContext(FrameCtx);

/** A game played for one turn inside another (国王游戏 borrows two: party/king/play/): a line of the other one's under the title, and its way back beside the ways out. */
export const Within = createContext<{ strip?: ReactNode; way?: (close: () => void) => ReactNode; /** what the way back to it is called (回大殿) */ back?: T } | null>(null);

/**
 * The frame every online screen sits in: back (leave), the title, who's at the table,
 * the rules; and along the bottom edge, the reactions anyone can throw. The reactions ride
 * over the bottom of a long screen, so whatever this phone has to press next is brought up
 * clear of them as it appears.
 */
export function NetFrame({
  title,
  center,
  rules,
  children,
  className = "",
  onLeave,
  dock = true,
  follow = true,
  tv = false,
  ending = false,
  parting,
}: {
  title?: T;
  center?: ReactNode;
  /** (a function: something in it closes the sheet) */
  rules?: ReactNode | ((close: () => void) => ReactNode);
  children: ReactNode;
  className?: string;
  onLeave: () => void;
  /** The reactions row; the drawer's plate needs the room. */
  dock?: boolean;
  /** Bring new actions into view (a game screen); the lobby is a list people scroll themselves. */
  follow?: boolean;
  /** the lobby: 投到电视 has a button of its own beside the people (Steve 2026-11-18) */
  tv?: boolean;
  /** the game is over, but its last moment is still on the screen (接头暗号: who was behind the last window): 换个游戏 waits for it, and gives nothing away */
  ending?: boolean;
  /** the host on the way out of a game: what it still has for them to do first, given a way to close the sheet it is in (最佳称号: the group photo) */
  parting?: (close: () => void) => ReactNode;
}) {
  const { room, me, act, isHost, screen: bigScreen } = useRoom();
  const { ui, lang, setLang } = useStore();
  const within = useContext(Within);
  const watching = !within && !!room?.game && !!room.seats.find((s) => s.id === me)?.watch;
  const unheard = useUnheard();
  const [tableOpen, setTableOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [dressOpen, setDressOpen] = useState(false);
  const [person, setPerson] = useState<SeatView | null>(null);
  const [tvOpen, setTvOpen] = useState(false);
  /** 画面更大: the browser's bars away (undefined: not asked for yet, so not here yet) */
  const [bigger, setBigger] = useState<boolean>();
  /** 闹一闹 (undefined: not asked for yet, so not here yet) */
  const [loud, setLoud] = useState<boolean>();
  /** 放烟花, for this person or (null) everyone; undefined: not asked for */
  const [fireFor, setFireFor] = useState<string | null>();
  const online = room?.seats.filter((s) => s.on).length ?? 0;
  const gid = room?.game?.id;
  const gel = gid ? GAME_BY_ID[gid]?.gel : undefined;
  useEffect(() => {
    if (gel) setLight(gel);
  }, [gel]);

  // (a TV showing the table only watches: nothing to press, and its own frame does the scrolling)
  const following = follow && !bigScreen;
  const screenRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // a game starts at its top, not wherever the lobby (or the last game) was scrolled to
  useLayoutEffect(() => {
    if (following) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useActionsInView(screenRef, bodyRef, following, lang);
  // (the lobby and a game are different darks: the strip behind Safari's bar goes along)
  useEffect(pageAgain, []);
  const more = useMoreBelow(bodyRef, following && dock);
  // (whoever has the table is the one who puts it on a TV: once the line is quiet, so is the picture of one)
  useEffect(() => {
    if (!isHost || gid || bigScreen) return;
    const id = window.setTimeout(() => warmTv(lang), 6000);
    return () => window.clearTimeout(id);
  }, [isHost, gid, bigScreen, lang]);

  return (
    <FrameCtx.Provider value={{ openInvite: () => setInviteOpen(true), openTable: () => setTableOpen(true), openDress: () => setDressOpen(true), openPerson: setPerson, openTv: () => setTvOpen(true), openFire: () => setFireFor(null), openLoud: () => setLoud(true) }}>
      <div
        ref={screenRef}
        className={`screen net-screen ${className}`}
        data-follow={following ? "" : undefined}
        style={gel ? ({ ["--gel" as string]: gel } as React.CSSProperties) : undefined}
      >
        <header className="topbar topbar-fit">
          <div className="topbar-side">
            <HallButton lang={lang} onClick={() => setLeaveOpen(true)} />
            {/* each phone's own language, in reach mid-game (Steve 2026-11-23) */}
            <LangSwitch lang={lang} onSwitch={() => setLang(lang === "zh" ? "en" : "zh")} />
          </div>
          {/* (the page's heading, for whoever listens to it: a game on one phone has the same, games/GameHeader.tsx. Where the
              middle is empty or says something else, it's only heard) */}
          <div className="topbar-title" {...(!center && title && { role: "heading", "aria-level": 1 })}>
            {(center || !title) && <h1 className="ui-visually-hidden">{title?.[lang] ?? `${ui("thisTable")} ${room?.code ?? ""}`}</h1>}
            {center ?? (title && <BiTitle name={title} size="sm" />)}
          </div>
          <div className="topbar-side topbar-right">
            {tv && (
              <button className={`icon-btn cast-btn ${room?.screens || room?.seats.some((s) => s.watch) ? "is-on" : ""}`} onPointerDown={() => warmTv(lang)} onClick={() => setTvOpen(true)} aria-label={lang === "zh" ? "投到电视" : "Put it on a TV"}>
                <Tv size={21} aria-hidden="true" />
              </button>
            )}
            <button className="table-btn" onClick={() => setTableOpen(true)} aria-label={`${online} ${lang === "zh" ? "个人，" : online === 1 ? "person, " : "people, "}${ui("thisTable")} ${room?.code ?? ""}`}>
              <Users size={17} />
              <span className="tabular">{online}</span>
            </button>
            {rules && (
              <button className="icon-btn" onClick={() => setRulesOpen(true)} aria-label={ui("rules")}>
                <CircleHelp size={21} />
              </button>
            )}
          </div>
        </header>
        <ConnectionBanner />
        {gid && !bigScreen && (unheard ? <Unheard /> : <SoundNudge lang={lang} />)}
        {watching && (
          <div className="watch-strip" role="status">
            <Eye size={15} aria-hidden="true" />
            <span>
              {isHost && watchable(gid)
                ? lang === "zh"
                  ? "旁观中。你是主人，主人的按钮留在这里；把主人交给别人，这台手机就显示大屏画面"
                  : "Watching. You host, so the host's buttons stay here; make someone else host and this phone shows the big-screen view"
                : lang === "zh"
                  ? "旁观中：这局你不参加，画面可以投到电视上"
                  : "Watching: you sit this one out. Mirror this screen to a TV"}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => act({ a: "watch", on: false })}>
              {lang === "zh" ? "变回玩家" : "Play instead"}
            </button>
          </div>
        )}
        {within?.strip}
        <div ref={bodyRef} className="game-body net-body">
          {children}
        </div>
        {/* (你画我猜 has its own way back to the table on its last screen) */}
        {dock && <ReactionDock more={more} next={isHost && !bigScreen && !ending && gid !== "draw" && isOver(room?.game) ? <NextDish /> : undefined} onLoud={() => setLoud(true)} />}
        {/* on a phone: the browser's bars can go. Said in the lobby, while everybody waits; in the game to whoever comes straight into one */}
        {(gid || tv) && !bigScreen && <ScreenHints lang={lang} onMore={() => setBigger(true)} />}
      </div>

      {rules && (
        <Sheet open={rulesOpen} onClose={() => setRulesOpen(false)} title={ui("rules")} gel={gel}>
          <div className="rules-text">{typeof rules === "function" ? rules(() => setRulesOpen(false)) : rules}</div>
        </Sheet>
      )}
      <RoomReal>
        <TableSheet open={tableOpen} onClose={() => setTableOpen(false)} onInvite={() => setInviteOpen(true)} onLeave={() => setLeaveOpen(true)} onPerson={setPerson} onDress={() => setDressOpen(true)} onTv={() => setTvOpen(true)} onBigger={canGrow() ? () => setBigger(true) : undefined} onFire={room?.playing ? undefined : () => setFireFor(null)} onLoud={() => setLoud(true)} />
        <TvSheet open={tvOpen} onClose={() => setTvOpen(false)} />
        {bigger !== undefined && (
          <LateSheet open={bigger} onClose={() => setBigger(false)}>
            <BiggerSheet seated open={bigger} onClose={() => setBigger(false)} />
          </LateSheet>
        )}
        {loud !== undefined && (
          <LateSheet open={loud} onClose={() => setLoud(false)}>
            <LoudSheet open={loud} onClose={() => setLoud(false)} />
          </LateSheet>
        )}
        <PersonSheet seat={person} onClose={() => setPerson(null)} onFire={room?.playing ? undefined : (s) => setFireFor(s.id)} />
        <FireSheet to={room?.playing ? undefined : fireFor} onClose={() => setFireFor(undefined)} />
        <DressUp open={dressOpen} onClose={() => setDressOpen(false)} />
        {room && <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} code={room.code} />}
        {/* in a game, back means "back to the lobby" (for the host); in the lobby it means leaving */}
        {gid ? <GameExitSheet open={leaveOpen} onClose={() => setLeaveOpen(false)} onLeave={onLeave} way={within?.way?.(() => setLeaveOpen(false))}>{parting?.(() => setLeaveOpen(false))}</GameExitSheet> : <LeaveSheet open={leaveOpen} onClose={() => setLeaveOpen(false)} onLeave={onLeave} />}
      </RoomReal>
    </FrameCtx.Provider>
  );
}
