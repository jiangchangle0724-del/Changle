import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "../../account/AccountContext";
import { Avatar } from "../../account/Avatar";
import type { PenaltyCall } from "../../components/PenaltyStamp";
import { GameShell, usePenalty } from "../../games/GameShell";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice, Toggle } from "../../games/Setup";
import { holdNewVersion } from "../../lib/freshness";
import { sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { savedLook } from "../../online/table/look";
import { applyMove, BOTS, collectTrick, newGame, nextHand, pauseFor, viewOf, type EMove, type EState } from "../../shared/euchre";
import { botMove } from "../../shared/euchreBrain";
import type { EuchreSeatView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { useCoachOn } from "./coach";
import { Finale } from "./Finale";
import { EuchreRules } from "./Rules";
import { countGame, streakLine } from "./streak";
import { Table, type Who } from "./Board";

const SEATS: EuchreSeatView[] = [{ pid: "me", bot: null }, ...BOTS.slice(1).map((b) => ({ pid: null, bot: b.name }))];
/** The game is over: how long the last hand's points take to land before the end is shown. */
const LAST_MS = 3400;
type Kept = { target: number; state: EState | null; /** a penalty not shown yet */ owed: PenaltyCall | null };

/** One phone: you and 芒果 against 芝麻 and 芋圆. */
export function Euchre({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="euchre" version={2}>
      {(saved) => <EuchreGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function EuchreGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { lang } = useStore();
  const { me: account } = useAccount();
  const zh = lang === "zh";
  const penalty = usePenalty();
  const [coach, setCoach] = useCoachOn();
  const [target, setTarget] = useState(saved?.target ?? 10);
  // The rules mutate their state: give them a private copy of the kept plain data.
  const [firstState] = useState<EState | null>(() => (saved?.state ? (JSON.parse(JSON.stringify(saved.state)) as EState) : null));
  const st = useRef<EState | null>(firstState);
  const [owed, setOwed] = useState<PenaltyCall | null>(saved?.owed ?? null);
  const [, setVer] = useState(0);
  const bump = useCallback(() => setVer((n) => n + 1), []);
  const myName = zh ? "你" : "You";
  useKeepProgress<Kept>({ target, state: st.current, owed }, !!st.current && st.current.phase !== "end");

  const move = (seat: number, mv: EMove) => {
    if (st.current && applyMove(st.current, seat, mv)) bump();
  };
  const collect = () => {
    const s = st.current;
    if (!s || s.phase !== "trick") return;
    collectTrick(s);
    // (collectTrick moves the phase on; read it fresh)
    const phase = s.phase as EState["phase"];
    if (phase === "end" && s.winner !== 0) setOwed({ who: [myName], kind: "two", note: zh ? "尤克牌：输了这局" : "Euchre: lost the game" });
    else if (phase === "hand" && s.result?.euchre && s.result.makers === 0) setOwed({ who: [myName], kind: "sip", note: zh ? "尤克牌：被尤克了" : "Euchre: you got euchred" });
    bump();
  };

  /* the computers move, and finished tricks are picked up, on their own clock; a tap on the table hurries it */
  const s = st.current;
  const clock = s ? `${s.handNo}-${s.phase}-${s.turn}-${s.trick.length}-${s.bids.length}` : "none";
  const due = useRef<{ run: () => void; since: number } | null>(null);
  useEffect(() => {
    const s = st.current;
    due.current = null;
    if (!s) return;
    let run: (() => void) | null = null;
    if (s.phase === "trick") run = collect;
    else if ((s.phase === "bid1" || s.phase === "bid2" || s.phase === "discard" || s.phase === "play") && s.turn !== 0) {
      const seat = s.turn;
      run = () => move(seat, botMove(s, seat));
    }
    if (!run) return;
    due.current = { run, since: performance.now() };
    const id = window.setTimeout(run, pauseFor(s, Math.random));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock]);

  // the game's end, once the last points have landed: the stamp for whoever lost, then who did what
  const over = s?.phase === "end";
  const [ended, setEnded] = useState(false);
  const [streak, setStreak] = useState({ n: 0, best: false });
  useEffect(() => {
    setEnded(false);
    if (!over) return;
    setStreak(countGame(st.current?.winner === 0));
    const id = window.setTimeout(() => {
      setEnded(true);
      if (st.current?.winner === 0) sfx.win();
      else if (owed) {
        penalty.show(owed);
        setOwed(null);
      }
    }, LAST_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  // this game is on this phone alone: when the site is updated while it's played, the page mustn't load itself afresh over it
  const playing = !!s;
  useEffect(() => {
    if (!playing) return;
    holdNewVersion(true);
    return () => holdNewVersion(false);
  }, [playing]);

  const start = () => {
    st.current = newGame(Math.random, Math.floor(Math.random() * 4), target);
    bump();
  };
  const again = () => {
    track("again", "euchre", "one");
    start();
  };
  const deal = () => {
    const s = st.current;
    if (s?.phase !== "hand") return;
    nextHand(s, Math.random);
    bump();
  };
  // what a hand cost is paid before the next one is dealt, so the stamp never lands on someone's cards
  const nextUp = () => {
    if (!owed) return deal();
    penalty.show(owed, deal);
    setOwed(null);
  };
  const hurry = () => {
    const d = due.current;
    if (!d || performance.now() - d.since < 480 || (st.current?.phase === "bid1" && !st.current.bids.length)) return;
    due.current = null;
    d.run();
  };

  // as this phone sits at every table (their 公仔, or online/table/look.ts), unless the account shows a photo
  const [worn] = useState(savedLook);
  const mini = !!account && isSeated(account.fg);
  const look = { c: worn.c ?? account?.ac ?? 0, hat: worn.h, ...(mini ? { own: { id: account.id, uid: account.id, ac: account.ac, fg: account.fg } } : {}) };
  const who = (seat: number): Who =>
    seat === 0
      ? { name: myName, mine: true, ...(account?.av && !mini ? { face: (size) => <Avatar uid={account.id} name={account.name} av={account.av} ac={account.ac} size={size} /> } : { look }) }
      : { name: BOTS[seat].name[lang], bot: BOTS[seat].id };

  // (on the picture to send round, "you" would be whoever is reading it)
  const players = [{ name: account?.name || (zh ? "我" : "Me"), look }, ...BOTS.slice(1).map((b) => ({ name: b.name[lang], bot: b.id }))];
  const v = viewOf(st.current, 0, SEATS, target);
  const sides: [string, string] = zh ? ["我们", "对方"] : ["Us", "Them"];
  const setup =
    v.phase === "setup"
      ? {
          says: [zh ? `先到 ${target} 分` : `First to ${target}`, coach ? (zh ? "队友教我" : "Tips on") : zh ? "不用教" : "Tips off"],
          children: (
            <>
              <Choice label={zh ? "几分赢" : "Points to win"} value={target} onPick={setTarget} options={[5, 10].map((n) => ({ value: n, label: zh ? `${n} 分` : n }))} />
              <Toggle label={zh ? "队友教我" : "Tips from your partner"} note={zh ? "轮到你时，芒果悄悄说该怎么出、为什么" : "On your turn, Mango whispers what to do and why"} on={coach} onChange={setCoach} />
            </>
          ),
        }
      : undefined;

  return (
    <GameShell
      title={GAME_BY_ID.euchre.name}
      rules={<EuchreRules />}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      status={v.phase !== "setup" ? { kind: "round", current: v.handNo, label: { zh: "第 {n} 手", en: "Hand {n}" } } : undefined}
      setup={setup}
      actions={
        v.phase === "setup" ? (
          <Button tone="primary" size="lg" onClick={start}>
            {zh ? "发牌" : "Deal"}
          </Button>
        ) : undefined
      }
    >
      <Table
        v={v}
        who={who}
        lang={lang}
        sides={sides}
        coach={coach}
        onCoach={setCoach}
        onMove={(mv) => move(0, mv)}
        onHurry={v.phase === "hand" ? nextUp : v.phase === "setup" || v.phase === "end" ? undefined : hurry}
        next={v.phase === "hand" ? { label: zh ? "发下一手" : "Deal the next hand", onPress: nextUp } : null}
      >
        {ended ? (L) => <Finale v={v} who={who} L={L} lang={lang} sides={sides} players={players} cheer={streakLine(streak, lang)} onAgain={again} /> : undefined}
      </Table>
    </GameShell>
  );
}
