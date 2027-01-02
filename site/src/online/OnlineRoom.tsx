import { MotionConfig } from "motion/react";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { TablePenalty, useStore } from "../store";
import { isCode, newCode, readIntent, savedName, setIntent } from "./config";
import { JoinScreen, NoTable } from "./JoinScreen";
import { Lobby } from "./Lobby";
import { ToastLayer } from "./Edges";
import { RoomProvider, useRoom } from "./RoomContext";
import { fromAnotherTable, ScreenDoor } from "./ScreenDoor";
import { useLit } from "./useLit";
import { useTableSounds } from "./useTableSounds";
import { NetGame } from "./games/NetGame";
import { loadScreen } from "./games/screens";
import { Serve, useCurtainFirst } from "./table/Serve";
import { EveLacks } from "./fire/eve";
import { Fireworks } from "./fire/Fireworks";
import { Loud } from "./loud/Loud";
import { useDoor, useOneSound, useQuietDoor } from "./oneSound";
import { isTv } from "./onTv";
import { SoundElsewhere } from "./SoundElsewhere";
import { Shouts } from "./table/Shouts";
import { TablePage } from "./table/TablePage";
import { Vote } from "./vote/Vote";
import { ScreenGuard } from "../components/ScreenGuard";
import { PageLoading } from "../games/GameLoading";
import { siteNotice } from "../lib/api";
import { takeJoinVia, track } from "../lib/track";
import { navigate } from "../router";

// a phone that is mirrored to a TV shows the big screen's lobby between games (NetGame has it for the games)
const Watch = lazy(() => import("../tv/Watch"));
// New Year's Eve only (online/eve)
const EvePhone = lazy(() => import("./eve/EvePhone").catch(() => ({ default: () => null })));
// 报数, and the one question for somebody who came after it (a phone that can't fetch it can still be tapped for, on the host's)
const Count = lazy(() => import("./table/Count").catch(() => ({ default: () => null })));
// a penalty only ever comes out of a game
const NetPenaltyLayer = lazy(() => import("./Overlays").then((m) => ({ default: m.NetPenaltyLayer })));

type Session = { name: string; create: boolean; n: number };

/**
 * /t/CODE: one table on the room server. Decides whether this phone sits straight down
 * (it opened the table, or it was here a moment ago) or sees the place card first.
 */
export function OnlineRoom({ code, onExit }: { code: string; onExit: () => void }) {
  const via = useRef<ReturnType<typeof takeJoinVia> | null>(null);
  useEffect(() => { via.current ??= takeJoinVia(); }, []);
  useDoor();
  const [session, setSession] = useState<Session | null>(() => {
    const intent = readIntent(code);
    if (intent?.name) return { name: intent.name, create: intent.create, n: 0 };
    // (someone who has played before has a name: they sit straight down, and change what they like at the table)
    if (savedName()) return { name: savedName(), create: false, n: 0 };
    return null;
  });

  // (this device was the table's big screen until a moment ago: tv/ways.tsx)
  const [plays] = useState(() => !!readIntent(code)?.play);
  // (a table of their own making, or a reload at this one, has nothing to ask)
  const [asking, setAsking] = useState(() => !readIntent(code) && fromAnotherTable(code));

  if (!isCode(code)) return <NoTable code="" onBack={onExit} />;
  if (asking) return <ScreenDoor code={code} onBack={onExit} onSit={() => setAsking(false)} />;
  if (!session) return <JoinScreen code={code} onBack={onExit} onJoin={(name) => setSession({ name, create: false, n: 0 })} />;

  return (
    <RoomProvider key={`${code}:${session.n}`} code={code} name={session.name} create={session.create}>
      <Stage
        create={session.create}
        name={session.name}
        plays={plays}
        onSeat={() => { if (via.current && !session.create) track("join", via.current, "net"); via.current = null; }}
        onExit={onExit}
        onRejoin={() => setSession((s) => (s ? { ...s, create: false, n: s.n + 1 } : s))}
        onForget={() => setSession(null)}
      />
    </RoomProvider>
  );
}

/** Not at the table (yet, or any more): the table itself, a line about why, what to do next. */
function Notice({ code, title, line, onBack, waiting, children }: { code: string; title: string; line: string; onBack: () => void; waiting?: boolean; children?: ReactNode }) {
  return (
    <TablePage code={code} onBack={onBack} quiet={!waiting} waiting={waiting} title={title} line={line}>
      <div className="join-card">{children}</div>
    </TablePage>
  );
}

function Stage({ create, name, plays, onSeat, onExit, onRejoin, onForget }: { onSeat: () => void; create: boolean; name: string; /** 变回玩家: a seat that was only watching plays from now on */ plays: boolean; onExit: () => void; onRejoin: () => void; onForget: () => void }) {
  const { room, stopped, status, code, leave, me, act } = useRoom();
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  // (its picture, and what comes over it, is tv/Watch.tsx)
  const mirrored = isTv(room, me);
  // (kept once a game has been on: the last stamp may still be up when the lobby comes back)
  const played = useRef(false);
  if (room?.playing) played.current = true;
  // (and once they have counted off: what is said when everybody is in their seat comes with its end)
  const counts = useRef(false);
  if (room?.line || room?.late) counts.current = true;
  const up = useCurtainFirst(room?.game?.id ?? null);
  const quiet = useOneSound(room, me);
  useQuietDoor(!room && !stopped);
  useTableSounds();
  useLit(room);
  useEffect(() => { if (room) onSeat(); }, [!!room, onSeat]);
  const back = useRef(plays);
  useEffect(() => {
    if (!room || !back.current) return;
    back.current = false;
    if (room.seats.some((s) => s.id === me && s.watch)) act({ a: "watch", on: false });
  }, [room, me, act]);

  // a fresh code that turned out to be taken: quietly try another
  useEffect(() => {
    if (stopped?.kind === "error" && stopped.code === "exists" && create) {
      const next = newCode();
      setIntent({ code: next, create: true, name });
      navigate(`/t/${next}`, true);
    }
    if (stopped?.kind === "left") onExit();
    // the whole site paused, or this phone banned: the app shows its own sign
    if (stopped?.kind === "error" && (stopped.code === "paused" || stopped.code === "banned")) siteNotice(stopped.code);
  }, [stopped, create, name, onExit]);

  // after a while without ever getting in, say so (the socket keeps trying underneath)
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (room) return;
    const id = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(id);
  }, [room]);

  if (stopped?.kind === "error" && !(stopped.code === "exists" && create)) {
    if (stopped.code === "no-room") return <NoTable code={code} onBack={onExit} />;
    const [title, line] = {
      kicked: [stopped.voted ? (zh ? "大家投了票，请你先离席" : "The table voted, and asks you to step away") : zh ? "主人请你先离席" : "The host asked you to step away", zh ? "想回来，重新入座就行" : "You can sit down again"],
      full: [zh ? "坐满了" : "This table is full", ui("errFull")],
      exists: [zh ? "这个桌号有人用了" : "That code is taken", zh ? "这个桌号刚被别人用了，换一个再开。" : "That code was just taken. Try again."],
      paused: [zh ? "先歇一会儿" : "Closed for a while", zh ? "changle 暂停中，过一会儿再来。" : "changle is closed for now. Come back in a while."],
      banned: [zh ? "进不去了" : "You can't come in", zh ? "这台手机已被停用。" : "This phone has been blocked."],
      bad: [zh ? "没坐成" : "That didn't work", ui("tryAgain")],
      busy: [zh ? "没坐成" : "That didn't work", ui("tryAgain")],
    }[stopped.code];
    return (
      <Notice code={code} onBack={onExit} title={title} line={line}>
        {/* the host's kick isn't a ban: the code still lets them back in (Steve 2026-11-23) */}
        {stopped.code === "kicked" && (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onRejoin}>
            {ui("sitAgain")}
          </button>
        )}
        {stopped.code === "full" && (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onForget}>
            {ui("tryAgain")}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-block" onClick={onExit}>
          {ui("back")}
        </button>
      </Notice>
    );
  }
  if (stopped?.kind === "replaced")
    return (
      <Notice code={code} onBack={onExit} title={zh ? "你在另一个页面坐着" : "You're sitting in another tab"} line={zh ? "这桌在这台手机的另一个页面打开了。" : "This table is open in another tab on this phone."}>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onRejoin}>
          {ui("continueHere")}
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={onExit}>
          {ui("back")}
        </button>
      </Notice>
    );
  if (!room) {
    const lost = slow || status === "reconnecting";
    return (
      <Notice code={code} onBack={onExit} title={lost ? (zh ? "没连上" : "No connection") : zh ? "正在入座" : "Sitting down"} line={lost ? ui("errUnreachable") : " "} waiting={!lost}>
        {lost && (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onRejoin}>
            {ui("tryAgain")}
          </button>
        )}
      </Notice>
    );
  }

  return (
    <SoundElsewhere on={quiet}>
    <MotionConfig reducedMotion="user">
      {/* every phone at the table plays for the host's penalty, whatever its own settings say; at 我从来没有's 全家版 nobody drinks */}
      <TablePenalty value={room.penalty || (room.game?.id === "prompts" && room.game.family ? ui("familyPenalty") : "")}>
        <ScreenGuard key={room.game?.id ?? "lobby"} compact>
          {room.game ? (
            up && <NetGame view={room.game} onLeave={leave} />
          ) : mirrored ? (
            <Suspense fallback={<PageLoading lang={lang} />}>
              <Watch />
            </Suspense>
          ) : (
            <Lobby onLeave={leave} />
          )}
        </ScreenGuard>
        <Serve room={room} ready={loadScreen} />
        {!mirrored && counts.current && (
          <Suspense fallback={null}>
            <Count />
          </Suspense>
        )}
        {!mirrored && <Shouts />}
        {!mirrored && <Loud />}
        {!mirrored && <Fireworks />}
        {!mirrored && <EveLacks />}
        {!mirrored && room.eve?.show && (
          <Suspense fallback={null}>
            <EvePhone />
          </Suspense>
        )}
        {!mirrored && <Vote />}
        <ToastLayer />
        {played.current && (
          <Suspense fallback={null}>
            <NetPenaltyLayer />
          </Suspense>
        )}
      </TablePenalty>
    </MotionConfig>
    </SoundElsewhere>
  );
}
