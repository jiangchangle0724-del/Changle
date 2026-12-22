import { Check, Crown, Hand, LogOut, Tv, UserCheck, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAccount, type PublicUser } from "../account/AccountContext";
import { AV_COLORS, Avatar, seatColor } from "../account/Avatar";
import { useBigScreen } from "../components/bigScreen";
import { Sheet } from "../components/Sheet";
import { api, ApiError } from "../lib/api";
import { haptic, sfx } from "../lib/sfx";
import type { SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { amid } from "./names";
import { useRoom } from "./RoomContext";
import { Guest, type Mood } from "./table/Guest";
import { ToastProvider, useToast } from "../ui/Toast";
import "./table/sheets.css";

/** A seat's face: the profile photo, or their letter on the seat's own colour (nobody else at the table has it); on a big screen, 骰子团子. */
export function SeatFace({ seat, size = 40, className = "" }: { seat: SeatView | undefined; size?: number; className?: string }) {
  const big = useBigScreen();
  if (big && seat && !(seat.uid && seat.av)) return <span className={`avatar seat-guest ${className}`} style={{ width: size, height: size, ["--tc" as string]: AV_COLORS[seatColor(seat)] }} role="img" aria-label={seat.name}><Guest c={seatColor(seat)} hat={seat.h} mood={seat.on ? "idle" : "sleep"} later /></span>;
  if (!seat) return <Avatar name="?" size={size} className={className} />;
  return <Avatar uid={seat.uid} name={seat.name} av={seat.av ?? 0} ac={seatColor(seat)} size={size} className={className} frame={seat.fr} />;
}

type Relation = "self" | "friends" | "sent" | "received" | "none" | "blocked";

/**
 * Someone at the table, up close: who they are, a tap on the head, a friend request without leaving the
 * game, and for the host the table's own say over a seat (Steve 2026-11-23: kick anyone from anywhere).
 */
export function PersonSheet({ seat, onClose }: { seat: SeatView | null; onClose: () => void }) {
  return <ToastProvider><Person seat={seat} onClose={onClose} /></ToastProvider>;
}

function Person({ seat: opened, onClose }: { seat: SeatView | null; onClose: () => void }) {
  const toast = useToast();
  const { me, status, openSignIn } = useAccount();
  const { room, isHost, me: mine, act } = useRoom();
  const { lang, ui } = useStore();
  const zh = lang === "zh";
  // as they are now, not as they were when the sheet opened; and still there while it closes
  const last = useRef(opened);
  if (opened) last.current = room?.seats.find((s) => s.id === opened.id) ?? opened;
  const seat = last.current;
  const [user, setUser] = useState<PublicUser | null>(null);
  const [rel, setRel] = useState<Relation | null>(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [mood, setMood] = useState<Mood>("idle");
  const uid = opened?.uid;

  useEffect(() => setSure(false), [opened?.id]);
  useEffect(() => {
    setUser(null);
    setRel(null);
    if (!uid || status !== "in") return;
    let gone = false;
    void api<{ user: PublicUser; relation: Relation }>(`/users/${uid}`).then(
      (d) => {
        if (gone) return;
        setUser(d.user);
        setRel(d.relation);
      },
      () => {
        /* their profile stays shut; everything else on the card still works */
      },
    );
    return () => {
      gone = true;
    };
  }, [uid, status]);

  const add = async () => {
    if (!uid) return;
    if (status !== "in") return openSignIn();
    setBusy(true);
    try {
      const d = await api<{ relation: Relation }>(`/friends/${uid}`, { body: {} });
      setRel(d.relation);
      sfx.pop();
    } catch (e) {
      toast(e instanceof ApiError && e.status === 404 ? (zh ? "找不到这个人" : "This profile doesn't exist") : zh ? "没成功，再试一次" : "That didn't go through. Try again");
    } finally {
      setBusy(false);
    }
  };
  const poke = () => {
    if (!seat) return;
    act({ a: "poke", pid: seat.id });
    haptic(12);
    setMood("squeeze");
    window.setTimeout(() => setMood("happy"), 420);
    window.setTimeout(() => setMood("idle"), 1700);
  };
  // asking for a friend: only of someone with an account, and not when it is settled already
  const ask = uid && uid !== me?.id && (rel === "none" || rel === "received" || status !== "in");

  return (
    <Sheet open={!!opened} onClose={onClose} label={seat?.name}>
      {seat && (
        <div className="who-card">
          <span className="who-me">
            <Guest c={seatColor(seat)} hat={seat.h} crown={seat.id === room?.host} mood={seat.on ? mood : "sleep"} />
          </span>
          <h3 className="who-name">
            {!!seat.uid && !!seat.av && <Avatar uid={seat.uid} name={seat.name} av={seat.av} ac={seatColor(seat)} size={34} frame={seat.fr} />}
            {user?.name ?? seat.name}
          </h3>
          {(user?.city || !seat.on) && <p className="hint">{!seat.on ? (zh ? "手机锁着，或者走开了一下" : "Their phone is locked, or they've stepped away") : user?.city}</p>}
          {user?.bio && <p className="person-card-bio">{user.bio}</p>}

          {sure ? (
            <div className="who-sure" role="alertdialog" aria-label={ui("kick")}>
              <p className="hint">{zh ? `请${amid(seat.name)}离席？TA 有桌号还能再坐回来。` : `Ask ${seat.name} to leave? With the code they can sit down again.`}</p>
              <div>
                <button type="button" className="btn btn-ghost" onClick={() => setSure(false)}>
                  {ui("stay")}
                </button>
                <button
                  type="button"
                  className="btn btn-porcelain"
                  onClick={() => {
                    act({ a: "kick", pid: seat.id });
                    onClose();
                  }}
                >
                  {ui("kick")}
                </button>
              </div>
            </div>
          ) : (
            <div className="who-acts">
              <button type="button" className="who-act" onClick={poke} disabled={!seat.on}>
                <i>
                  <Hand aria-hidden="true" />
                </i>
                {zh ? "拍一拍" : "Boop"}
              </button>
              {isHost && seat.id !== mine && (
                <>
                  <button
                    type="button"
                    className="who-act"
                    onClick={() => {
                      act({ a: "makeHost", pid: seat.id });
                      onClose();
                    }}
                  >
                    <i>
                      <Crown aria-hidden="true" />
                    </i>
                    {ui("makeHost")}
                  </button>
                  {/* the host picks which phone is the TV: that seat sits the games out and shows the big screen's view */}
                  <button type="button" className="who-act" aria-pressed={!!seat.watch} onClick={() => act({ a: "watch", pid: seat.id, on: !seat.watch })}>
                    <i>
                      <Tv aria-hidden="true" />
                    </i>
                    {zh ? "用来投屏" : "Use as TV"}
                  </button>
                  <button type="button" className="who-act is-out" onClick={() => setSure(true)}>
                    <i>
                      <LogOut aria-hidden="true" />
                    </i>
                    {ui("kick")}
                  </button>
                </>
              )}
            </div>
          )}
          {isHost && seat.watch && !sure && <p className="hint">{zh ? "这台手机显示大屏画面，TA 不参加游戏。" : "This phone shows the big screen's view, and they sit the games out."}</p>}

          {ask && !sure && (
            <button type="button" className="btn btn-primary btn-lg who-friend" disabled={busy} onClick={() => void add()}>
              {rel === "received" ? <Check size={18} /> : <UserPlus size={18} />}
              {rel === "received" ? (zh ? "通过好友请求" : "Accept friend request") : zh ? "加好友" : "Add friend"}
            </button>
          )}
          {(rel === "sent" || rel === "friends") && (
            <p className="hint">
              <UserCheck size={15} aria-hidden="true" /> {rel === "sent" ? (zh ? "好友请求发出去了" : "Friend request sent") : zh ? "你们是好友" : "You're friends"}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
