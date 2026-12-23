import { Check, Crown, LogOut, Tv, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { useAccount, type PublicUser } from "../account/AccountContext";
import { AV_COLORS, Avatar, seatColor } from "../account/Avatar";
import { useBigScreen } from "../components/bigScreen";
import { Sheet } from "../components/Sheet";
import { api, ApiError } from "../lib/api";
import { sfx } from "../lib/sfx";
import type { SeatView } from "../shared/protocol";
import { isSeated } from "../shared/seat";
import { useStore } from "../store";
import { useRoom } from "./RoomContext";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { ToastProvider, useToast } from "../ui/Toast";
import { Sitter } from "./table/Sitter";

/** A seat's face: the profile photo, or their letter on the seat's own colour (nobody else at the table has it); on a big screen, themselves as they sit at the table (their 公仔, or 骰子团子), unless it's a photo they show. */
export function SeatFace({ seat, size = 40, className = "" }: { seat: SeatView | undefined; size?: number; className?: string }) {
  const big = useBigScreen();
  if (big && seat && (isSeated(seat.fg) || !(seat.uid && seat.av)))
    return (
      <span className={`avatar seat-guest ${className}`} style={{ width: size, height: size, ["--tc" as string]: AV_COLORS[seatColor(seat)] }} role="img" aria-label={seat.name}>
        <Sitter seat={seat} mood={seat.on ? "idle" : "sleep"} later />
      </span>
    );
  if (!seat) return <Avatar name="?" size={size} className={className} />;
  return <Avatar uid={seat.uid} name={seat.name} av={seat.av ?? 0} ac={seatColor(seat)} size={size} className={className} frame={seat.fr} />;
}

type Relation = "self" | "friends" | "sent" | "received" | "none" | "blocked";

/** Tap a face at the table: who they are, a friend request without leaving the game, and for the host, the table's own buttons. */
export function PersonSheet({ seat, onClose }: { seat: SeatView | null; onClose: () => void }) {
  return <ToastProvider><Person seat={seat} onClose={onClose} /></ToastProvider>;
}

function Person({ seat, onClose }: { seat: SeatView | null; onClose: () => void }) {
  const toast = useToast();
  const { me, status, openSignIn } = useAccount();
  const table = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [user, setUser] = useState<PublicUser | null>(null);
  const [rel, setRel] = useState<Relation | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<"network" | "missing" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const uid = seat?.uid;

  useEffect(() => {
    setUser(null);
    setRel(null);
    setFailed(null);
    if (!uid || status !== "in") return;
    let gone = false;
    void api<{ user: PublicUser; relation: Relation }>(`/users/${uid}`).then(
      (d) => {
        if (gone) return;
        setUser(d.user);
        setRel(d.relation);
      },
      (e) => !gone && setFailed(e instanceof ApiError && e.status === 404 ? "missing" : "network"),
    );
    return () => {
      gone = true;
    };
  }, [uid, status, attempt]);

  const add = async () => {
    if (!uid) return;
    setBusy(true);
    try {
      const d = await api<{ relation: Relation }>(`/friends/${uid}`, { body: {} });
      setRel(d.relation);
      sfx.pop();
    } catch {
      toast(zh ? "没成功，再试一次" : "That didn't go through. Try again");
    } finally {
      setBusy(false);
    }
  };

  const name = user?.name ?? seat?.name ?? "";
  return (
    <Sheet open={!!seat} onClose={onClose} gel="#ff9cc5">
      {seat && (
        <div className="person-card">
          <SeatFace seat={seat} size={84} />
          <h3 className="person-card-name">{name}</h3>
          {uid && status === "in" && !user && (failed ? <EmptyState tone="error" title={failed === "missing" ? (zh ? "找不到这个人" : "This profile doesn't exist") : (zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection")} action={failed === "network" ? { label: zh ? "再试一次" : "Try again", onClick: () => setAttempt((n) => n + 1) } : undefined} /> : <Skeleton lang={lang} lines={3} width="100%" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />)}
          {user && (
            <p className="me-tags">
              {user.city && <span className="tag">{user.city}</span>}
            </p>
          )}
          {user?.bio && <p className="person-card-bio">{user.bio}</p>}

          {!uid && <p className="hint">{zh ? `${seat.name} 还没有 changle 账号，暂时加不了好友。` : `${seat.name} hasn't signed up yet, so you can't add them for now.`}</p>}

          {/* the host picks which phone is the TV: that seat sits the games out and shows the big screen's view */}
          {table.isHost && seat.id !== table.me && (
            <div className="person-card-table">
              <HostActions seat={seat} onDone={onClose} />
              <button
                type="button"
                className="btn btn-ghost btn-block"
                aria-pressed={!!seat.watch}
                onClick={() => {
                  table.act({ a: "watch", pid: seat.id, on: !seat.watch });
                  onClose();
                }}
              >
                <Tv size={17} />
                {seat.watch ? (zh ? "让 TA 回来玩" : "Back to playing") : zh ? "用这台手机投屏电视" : "Use this phone as the TV"}
              </button>
              <p className="hint">{seat.watch ? (zh ? "这台手机正在投屏：游戏里显示大屏画面，TA 不参加。" : "This phone is the TV: in a game it shows the big screen's view, and they sit it out.") : zh ? "TA 的手机会显示大屏画面，投到电视上；TA 不参加游戏。" : "Their phone shows the big screen's view, to mirror to a TV; they sit the games out."}</p>
            </div>
          )}

          {uid && status !== "in" && (
            <>
              <p className="hint">{zh ? "登录以后就能加 TA 为好友。" : "Sign in to add them as a friend."}</p>
              <button type="button" className="btn btn-primary btn-block" onClick={() => openSignIn()}>
                {zh ? "登录 / 注册" : "Sign in or sign up"}
              </button>
            </>
          )}

          {uid && status === "in" && uid !== me?.id && rel && (
            <div className="person-card-actions">
              {rel === "none" && (
                <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={() => void add()}>
                  <UserPlus size={17} />
                  {zh ? "加好友" : "Add friend"}
                </button>
              )}
              {rel === "received" && (
                <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={() => void add()}>
                  <Check size={17} />
                  {zh ? "通过好友请求" : "Accept friend request"}
                </button>
              )}
              {rel === "sent" && <p className="hint">{zh ? "好友请求已发送，等 TA 通过。" : "Friend request sent."}</p>}
              {rel === "friends" && <p className="hint">{zh ? "你们已经是好友了，散场后可以在你的主页里聊天。" : "You're friends. Chat from your profile after the game."}</p>}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

/**
 * The host's say over a seat, wherever its face is tapped (Steve 2026-11-23: kick anyone from
 * anywhere): make them host, or take them off the table. Not a ban: they can sit down again with
 * the code. The table sheet (the people button at the top of every screen) has the same.
 */
function HostActions({ seat, onDone }: { seat: SeatView; onDone: () => void }) {
  const { act } = useRoom();
  const { ui } = useStore();
  const [sure, setSure] = useState(false);
  return (
    <div className="person-card-host">
      <button
        type="button"
        className="btn btn-ghost btn-block"
        onClick={() => {
          act({ a: "makeHost", pid: seat.id });
          onDone();
        }}
      >
        <Crown size={17} />
        {ui("makeHost")}
      </button>
      {sure ? (
        <div className="person-card-sure">
          <button type="button" className="btn btn-ghost" onClick={() => setSure(false)}>
            {ui("stay")}
          </button>
          <button
            type="button"
            className="btn btn-porcelain"
            onClick={() => {
              act({ a: "kick", pid: seat.id });
              onDone();
            }}
          >
            {ui("kick")}
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setSure(true)}>
          <LogOut size={17} />
          {ui("kick")}
        </button>
      )}
    </div>
  );
}
