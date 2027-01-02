import { Check, Crown, Hand, LogOut, MessageCircleMore, MessageCircleOff, Sparkles, Tv, UserCheck, UserPlus, Vote } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAccount, type PublicUser } from "../../account/AccountContext";
import { Avatar, seatColor } from "../../account/Avatar";
import { Sheet } from "../../components/Sheet";
import { api, ApiError } from "../../lib/api";
import { haptic, sfx } from "../../lib/sfx";
import type { SeatView } from "../../shared/protocol";
import { isSeated } from "../../shared/seat";
import { useStore } from "../../store";
import { amid } from "../names";
import { useRoom } from "../RoomContext";
import type { Mood } from "./Guest";
import { Sitter } from "./Sitter";
import { ToastProvider, useToast } from "../../ui/Toast";
import "./sheets.css";

type Relation = "self" | "friends" | "sent" | "received" | "none" | "blocked";

/**
 * Someone at the table, up close: who they are, a tap on the head, a friend request without leaving the
 * game, and for the host the table's own say over a seat (Steve 2026-11-23: kick anyone from anywhere). Anybody else
 * can ask the whole table whether they should leave it (2027-01-01: shared/vote.ts).
 */
export function PersonSheet(props: { seat: SeatView | null; onClose: () => void; /** 放烟花 for them (between games) */ onFire?: (seat: SeatView) => void }) {
  return <ToastProvider><Person {...props} /></ToastProvider>;
}

function Person({ seat: opened, onClose, onFire }: { seat: SeatView | null; onClose: () => void; onFire?: (seat: SeatView) => void }) {
  const toast = useToast();
  const { me, status, openSignIn } = useAccount();
  const { room, isHost, me: mine, act, now } = useRoom();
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
  // the site owner, at a table somebody else has: nobody asks him to leave, or to be quiet
  const above = !!seat && !!room?.above?.includes(seat.id);
  // asking for a friend: only of someone with an account, and not when it is settled already
  const ask = uid && uid !== me?.id && (rel === "none" || rel === "received" || status !== "in");
  // 投票请走: for whoever isn't the host; somebody who is here isn't up to one other person
  const others = room?.seats.filter((s) => s.on && !s.watch && s.id !== seat?.id) ?? [];
  const votes = !isHost && !above && !!seat && seat.id !== mine && others.some((s) => s.id === mine) && (!seat.on || others.length > 1);
  const wait = !votes ? "" : room?.vote ? (zh ? "正在投一票，投完再说" : "There's a vote on. Wait till it's over") : (room?.spared?.[seat.id] ?? 0) > now() ? (zh ? "刚投过，大家让 TA 留下。过几分钟再问" : "The table has just let them stay. Ask again in a few minutes") : "";

  return (
    <Sheet open={!!opened} onClose={onClose} label={seat?.name}>
      {seat && (
        <div className="who-card">
          <span className="who-me">
            <Sitter seat={seat} crown={seat.id === room?.host} mood={seat.on ? mood : "sleep"} />
          </span>
          <h3 className="who-called">
            {!!seat.uid && !!seat.av && !isSeated(seat.fg) && <Avatar uid={seat.uid} name={seat.name} av={seat.av} ac={seatColor(seat)} size={34} frame={seat.fr} />}
            {user?.name ?? seat.name}
          </h3>
          {(user?.city || !seat.on) && <p className="hint">{!seat.on ? (zh ? "手机锁着，或者走开了一下" : "Their phone is locked, or they've stepped away") : user?.city}</p>}
          {user?.bio && <p className="person-card-bio">{user.bio}</p>}

          {sure ? (
            <div className="who-sure" role="alertdialog" aria-label={ui(isHost ? "kick" : "voteOff")}>
              <p className="hint">
                {isHost
                  ? zh
                    ? `请${amid(seat.name)}离席？TA 有桌号还能再坐回来。`
                    : `Ask ${seat.name} to leave? With the code they can sit down again.`
                  : zh
                    ? `问问大家，要不要请${amid(seat.name)}离席？过半数同意就算数，TA 有桌号还能再坐回来。`
                    : `Ask the table whether ${seat.name} should leave? It takes more than half. With the code they can sit down again.`}
              </p>
              <div>
                <button type="button" className="btn btn-ghost" onClick={() => setSure(false)}>
                  {isHost ? ui("stay") : zh ? "算了" : "Never mind"}
                </button>
                <button
                  type="button"
                  className="btn btn-porcelain"
                  onClick={() => {
                    act(isHost ? { a: "kick", pid: seat.id } : { a: "vote", pid: seat.id });
                    onClose();
                  }}
                >
                  {isHost ? ui("kick") : zh ? "发起投票" : "Start the vote"}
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
              {onFire && (
                <button
                  type="button"
                  className="who-act"
                  onClick={() => {
                    onClose();
                    onFire(seat);
                  }}
                >
                  <i>
                    <Sparkles aria-hidden="true" />
                  </i>
                  {zh ? "庆祝一下" : "Celebrate"}
                </button>
              )}
              {/* (the site owner, and somebody else has the table: theirs is the head to take it from) */}
              {room?.boss && !isHost && seat.id === room.host && (
                <button
                  type="button"
                  className="who-act"
                  onClick={() => {
                    act({ a: "takeHost" });
                    onClose();
                  }}
                >
                  <i>
                    <Crown aria-hidden="true" />
                  </i>
                  {zh ? "我来当主人" : "I'll host"}
                </button>
              )}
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
                    {seat.watch ? (zh ? "变回玩家" : "Play again") : zh ? "当电视" : "Be the TV"}
                  </button>
                  {!above && (
                    <>
                      <button
                        type="button"
                        className="who-act"
                        aria-pressed={!!seat.quiet}
                        onClick={() => {
                          haptic(12);
                          act({ a: "quiet", pid: seat.id, on: !seat.quiet });
                        }}
                      >
                        <i>{seat.quiet ? <MessageCircleMore aria-hidden="true" /> : <MessageCircleOff aria-hidden="true" />}</i>
                        {seat.quiet ? (zh ? "解除禁言" : "Unmute") : zh ? "禁言" : "Mute"}
                      </button>
                      <button type="button" className="who-act is-out" onClick={() => setSure(true)}>
                        <i>
                          <LogOut aria-hidden="true" />
                        </i>
                        {ui("kick")}
                      </button>
                    </>
                  )}
                </>
              )}
              {votes && (
                <button type="button" className="who-act is-out" disabled={!!wait} onClick={() => setSure(true)}>
                  <i>
                    <Vote aria-hidden="true" />
                  </i>
                  {ui("voteOff")}
                </button>
              )}
            </div>
          )}
          {wait && !sure && <p className="hint">{wait}</p>}
          {isHost && seat.watch && !sure && <p className="hint">{zh ? "这台手机显示大屏画面，TA 不参加游戏。" : "This phone shows the big screen's view, and they sit the games out."}</p>}
          {isHost && seat.quiet && !sure && <p className="hint">{zh ? "TA 的弹幕、音效、表情、烟花和照片都发不出来，游戏和点歌照样行。" : "No lines, sounds, reactions, fireworks or photos from them. They still play, and ask for songs."}</p>}
          {above && !sure && <p className="hint">{zh ? "TA 是站长，谁也请不走，也禁不了言。" : "They run this site: nobody can mute them or ask them to leave."}</p>}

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
