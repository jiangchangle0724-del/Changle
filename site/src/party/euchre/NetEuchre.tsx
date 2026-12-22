import { Shuffle, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Choice } from "../../games/Setup";
import { GAME_BY_ID } from "../../games/registry";
import { haptic, sfx } from "../../lib/sfx";
import { useYourTurn, Waiting } from "../../online/games/common";
import { NetFrame } from "../../online/NetFrame";
import { useReactionLabel } from "../../online/reactions";
import { useWatching } from "../../online/players";
import { useRoom } from "../../online/RoomContext";
import { fetchFaces } from "../../online/table/Guest";
import { FEELS } from "../../online/table/useCrowd";
import { BOTS } from "../../shared/euchre";
import { REACTIONS, type EuchreView, type Reaction } from "../../shared/protocol";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import "../../games/GameShell.css";
import { useCoachOn } from "./coach";
import { Finale } from "./Finale";
import { lookOf, useShout } from "./people";
import { EuchreRules } from "./Rules";
import { seatOf } from "./scene";
import { Body, tagAt } from "./Seat";
import { beside, seen, type Layout, type Rel } from "./space";
import { Table, type Who } from "./Board";

/** The game is over: how long the last hand's points take to land before the end is shown. */
const LAST_MS = 3400;

/** 尤克牌 online: everyone at the same table, each from their own chair. */
export function NetEuchre({ v, onLeave }: { v: EuchreView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const watching = useWatching();
  const [coach, setCoach] = useCoachOn();
  const who = (seat: number): Who => {
    const pid = v.seats[seat]?.pid;
    if (!pid) return { name: BOTS[seat].name[lang], bot: BOTS[seat].id };
    const s = room?.seats.find((x) => x.id === pid);
    return { name: pid === me ? (zh ? "你" : "You") : nameOf(pid), look: s ? lookOf(s, room?.host) : { c: 0 }, mine: pid === me, away: !s?.on };
  };

  const shout = useShout(v);
  useEffect(() => {
    const id = window.setTimeout(fetchFaces, 1500);
    return () => window.clearTimeout(id);
  }, []);

  const acting = v.phase === "bid1" || v.phase === "bid2" || v.phase === "discard" || v.phase === "play";
  // (not while the cards are still being dealt: the table speaks up when they are down)
  const [quiet, setQuiet] = useState(false);
  const fresh = v.phase === "bid1" && !v.bids.length;
  useEffect(() => {
    if (!fresh) return setQuiet(false);
    setQuiet(true);
    const id = window.setTimeout(() => setQuiet(false), 2000);
    return () => window.clearTimeout(id);
  }, [fresh, v.handNo]);
  useYourTurn(v.mySeat !== null && v.turn === v.mySeat && acting && !quiet);

  const over = v.phase === "end";
  const [ended, setEnded] = useState(over);
  const first = useRef(true);
  useEffect(() => {
    const now = first.current;
    first.current = false;
    if (!over) return setEnded(false);
    // (arriving at a table whose game is already over: straight to how it ended)
    if (now) return setEnded(true);
    const id = window.setTimeout(() => {
      setEnded(true);
      if (v.mySeat === null || v.winner === v.mySeat % 2) sfx.win();
    }, LAST_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  const players = [0, 1, 2, 3].map((seat) => {
    const s = room?.seats.find((x) => x.id === v.seats[seat]?.pid);
    return s ? { name: s.name, look: lookOf(s, room?.host) } : { name: BOTS[seat].name[lang], bot: BOTS[seat].id };
  });
  const sides: [string, string] = v.mySeat === null ? (zh ? ["A 队", "B 队"] : ["Team A", "Team B"]) : zh ? ["我们", "对方"] : ["Us", "Them"];
  const full = v.seats.every((s) => s.pid);
  const wait = v.mySeat === null && !watching ? (zh ? `${full ? "座位满了，" : ""}你这局在旁边看` : `${full ? "The seats are full. " : ""}You're watching this one.`) : "";

  return (
    <NetFrame title={GAME_BY_ID.euchre.name} rules={<EuchreRules />} onLeave={onLeave} dock={false}>
      <Table
        v={v}
        who={who}
        lang={lang}
        sides={sides}
        coach={coach}
        onCoach={setCoach}
        onMove={(mv) => g("move", { mv })}
        next={isHost && v.phase === "hand" ? { label: zh ? "发下一手" : "Deal the next hand", onPress: () => g("next") } : null}
        waiting={v.phase !== "hand" ? undefined : zh ? "下一手马上发" : "Next hand coming up"}
        shout={shout}
        note={v.phase === "setup" || ended ? undefined : wait}
        chairs={v.phase !== "setup" || watching || v.seats.every((s, seat) => s.pid || seat === v.mySeat) ? null : v.mySeat === null && !v.seats[0].pid ? "all" : "far"}
        deals={isHost && v.mySeat === null}
        corner={v.phase === "setup" || ended ? null : <Reactions />}
      >
        {v.phase === "setup"
          ? (L) => <Lobby v={v} L={L} who={who} />
          : ended
            ? (L) => (
                <Finale
                  v={v}
                  who={who}
                  L={L}
                  lang={lang}
                  sides={sides}
                  players={players}
                  mode="net"
                  onAgain={isHost ? () => g("again") : undefined}
                  note={isHost ? undefined : <Waiting>{zh ? "等主人再开一局" : "Waiting for the host to start another"}</Waiting>}
                />
              )
            : undefined}
      </Table>
    </NetFrame>
  );
}

/** One button for the four things anyone can call out (the hand needs the row they usually have): this phone's own 团子, and it says what was called. */
function Reactions() {
  const { act, room, me } = useRoom();
  const { lang } = useStore();
  const label = useReactionLabel();
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState<{ n: number; r: Reaction } | null>(null);
  useEffect(() => {
    if (!said) return;
    const id = window.setTimeout(() => setSaid(null), 1900);
    return () => window.clearTimeout(id);
  }, [said]);
  const mine = room?.seats.find((s) => s.id === me);
  const look = mine ? lookOf(mine, room?.host) : { c: 0 };
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", esc);
    const id = window.setTimeout(() => setOpen(false), 6000);
    return () => {
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", esc);
      window.clearTimeout(id);
    };
  }, [open]);
  return (
    <div className={`eu-react ${open ? "is-open" : ""}`} ref={box}>
      {open &&
        REACTIONS.map((r, i) => (
          <button
            key={r}
            type="button"
            className={`react-btn react-${r}`}
            style={{ ["--i" as string]: REACTIONS.length - i } as CSSProperties}
            onClick={() => {
              act({ a: "react", r });
              haptic(8);
              setOpen(false);
              setSaid({ n: Date.now(), r });
            }}
          >
            {label(r)}
          </button>
        ))}
      <button type="button" className="eu-react-open" aria-expanded={open} aria-label={lang === "zh" ? "喊一声" : "Call something out"} onClick={() => setOpen(!open)}>
        <Body look={look} mood={said ? FEELS[said.r] : open ? "happy" : "idle"} />
      </button>
      {said && !open && (
        <span key={said.n} className="eu-say is-3 is-chat eu-said" aria-hidden="true">
          {label(said.r)}
        </span>
      )}
    </div>
  );
}

/** Before the deal: who sits where. Partners sit across from each other; an empty chair has a computer in it, to be moved out of. */
function Lobby({ v, L, who }: { v: EuchreView; L: Layout; who: (seat: number) => Who }) {
  const { isHost, g } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const watching = useWatching();
  const [open, setOpen] = useState(false);
  const base = v.mySeat ?? 0;
  const taken = v.seats.map((s, i) => (s.pid ? i : -1)).filter((i) => i >= 0);
  const two = taken.length === 2;
  const together = two && taken[0] % 2 === taken[1] % 2;
  const free = taken.length < 4;
  const says = [two ? (together ? (zh ? "你们俩一队" : "You two are partners") : zh ? "你们俩对打" : "You two are rivals") : free ? (zh ? "空位电脑补" : "Computers fill in") : zh ? "四个人都坐好了" : "All four seats taken", zh ? `先到 ${v.target} 分` : `First to ${v.target}`];
  const chairs = ([1, 2, 3, 0] as Rel[]).filter((r) => (r !== 0 || v.mySeat === null) && !v.seats[seatOf(r, base)].pid);
  const at: Record<Rel, [number, number]> = { 0: [0, 0.62], 1: [-0.6, -0.42], 2: [0, -0.62], 3: [0.6, -0.42] };
  // the two at the sides keep clear of the name on the rail beside them, and of one another
  const half = zh ? 40 : 46;
  const across = (r: Rel, x: number) => (r === 1 || r === 3 ? Math.sign(x) * Math.max(half + 5, Math.min(Math.abs(x), Math.abs(tagAt(r, L).x - L.cx) - (zh ? 32 : 40) - 8 - half)) : x);
  return (
    <>
      {!watching &&
        chairs.map((r) => {
          const seat = seatOf(r, base);
          const p = seen(at[r][0], at[r][1], 0, L.R);
          return (
            <button
              key={seat}
              type="button"
              className="eu-sit"
              style={{ left: L.cx + across(r, p.x), top: L.cy + p.y }}
              aria-label={zh ? `坐到${who(seat).name}的位子` : `Take ${who(seat).name}'s chair`}
              onClick={() => {
                g("sit", { seat });
                sfx.pop();
                haptic(8);
              }}
            >
              {v.mySeat === null ? (zh ? "坐这里" : "Sit here") : zh ? "换到这" : "Move here"}
            </button>
          );
        })}
      {/* (held sideways, beside the table: where a bid's buttons will be) */}
      <div className="eu-lobby" style={L.wide ? beside(L) : undefined}>
        {v.mySeat === null && !free && <p>{zh ? "四个座位都有人了，你这局在旁边看" : "All four seats are taken. You're watching this one."}</p>}
        {isHost ? (
          <>
            <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setOpen(true)}>
              <SlidersHorizontal aria-hidden="true" />
              <span className="game-setup-says">{says.join(" · ")}</span>
              <span className="game-setup-change">{zh ? "换" : "Change"}</span>
            </button>
            <Button tone="primary" size="lg" block onClick={() => g("start")}>
              {zh ? "发牌" : "Deal"}
            </Button>
          </>
        ) : (
          <Waiting>{zh ? `等主人发牌，先到 ${v.target} 分赢` : `Waiting for the host to deal. First to ${v.target}.`}</Waiting>
        )}
        {v.mySeat !== null && taken.length > 1 && (
          <button type="button" className="eu-stand" onClick={() => g("stand")}>
            {zh ? "我不玩，在旁边看" : "Just watch"}
          </button>
        )}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} title={zh ? "这局怎么玩" : "This game"} gel={GAME_BY_ID.euchre.gel}>
        <div className="game-setup-body">
          {two && (
            <Choice
              label={zh ? "你们两个人" : "The two of you"}
              value={together ? "partners" : "rivals"}
              onPick={(mode) => g("seats", { mode })}
              options={[
                { value: "partners", label: zh ? "一队" : "Partners" },
                { value: "rivals", label: zh ? "对打" : "Rivals" },
              ]}
            />
          )}
          <Choice label={zh ? "几分赢" : "Points to win"} value={v.target} onPick={(n) => g("target", { n })} options={[5, 10].map((n) => ({ value: n, label: zh ? `${n} 分` : n }))} />
          <Button tone="quiet" size="lg" block icon={Shuffle} onClick={() => g("seats", { mode: "shuffle" })}>
            {zh ? "打乱座位" : "Shuffle the seats"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
