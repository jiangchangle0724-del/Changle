import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { haptic, sfx } from "../lib/sfx";
import { useStore } from "../store";
import type { Hand, PublicUser } from "./AccountContext";
import { Avatar } from "./Avatar";
import { befriend, type Lists } from "./me/people";
import "../styles/called.css";

/** how long they stay, unless tapped: a request is on the friends' page all the same */
const ASKS = 25_000;
const SAYS = 5000;
/** Nobody is asked anything over a game, nor on a TV: it waits till they're back at the table, or anywhere else. */
const busy = () => location.pathname.startsWith("/tv") || !!document.querySelector(".watch") || [...document.querySelectorAll(".game-body")].some((el) => !el.closest(".lobby-screen"));

/**
 * Somebody at the table (or anywhere) asks to be friends: it comes down from the top of whatever page is open, and one tap says
 * yes (Steve, 2026-12-25: 「玩家之间在游戏里还可以互相加好友」). Several at once are one question: ten people adding each other
 * would be nine of them on every phone. `yes`: somebody said yes to you.
 */
export function Asked({ hand }: { hand: Hand }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [asks, setAsks] = useState<PublicUser[]>([]);
  const [yes, setYes] = useState<PublicUser[]>([]);
  const [open, setOpen] = useState(false);
  const [saying, setSaying] = useState(false);
  const waited = useRef(false);

  useEffect(() => {
    // (the friends' page has it in its list, with the same button)
    if (location.pathname === "/me/friends") return;
    const add = (list: PublicUser[], u: PublicUser) => (list.some((x) => x.id === u.id) ? list : [...list, u]);
    if (hand.ask) setAsks((list) => add(list, hand.ask!));
    // (they said yes to you while you were about to say yes to them)
    if (hand.yes) {
      setYes((list) => add(list, hand.yes!));
      setAsks((list) => list.filter((u) => u.id !== hand.yes!.id));
    }
  }, [hand]);

  // it comes as soon as nobody is in the middle of a game. By then some may have been answered on the friends' page
  const n = asks.length + yes.length;
  useEffect(() => {
    if (!n || open) return;
    let gone = false;
    const look = async () => {
      if (gone) return;
      if (busy() || document.visibilityState !== "visible") {
        waited.current = true;
        timer = window.setTimeout(look, 1500);
        return;
      }
      if (waited.current && asks.length) {
        waited.current = false;
        const still = await api<Lists>("/friends").then((d) => d.incoming.map((u) => u.id), () => null);
        if (gone) return;
        if (still) {
          const left = asks.filter((u) => still.includes(u.id));
          setAsks(left);
          if (!left.length && !yes.length) return;
        }
      }
      setOpen(true);
      sfx.pop();
      haptic([14, 60, 14]);
    };
    let timer = window.setTimeout(look, 200);
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, [n, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => {
    setOpen(false);
    setAsks([]);
    setYes([]);
  };
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(close, asks.length ? ASKS : SAYS);
    return () => window.clearTimeout(t);
  }, [open, asks.length]);
  if (!open || !n) return null;

  const accept = async () => {
    setSaying(true);
    const done = (await Promise.all(asks.map(async (u) => ((await befriend(u.id)) === "friends" ? u : null)))).filter((u) => !!u);
    setSaying(false);
    if (!done.length) return close();
    sfx.correct();
    setYes((list) => [...list, ...done]);
    setAsks([]);
  };
  const who = asks.length ? asks : yes;
  const names = who.length > 2 ? (zh ? `${who[0].name}等 ${who.length} 人` : `${who[0].name} and ${who.length - 1} more`) : who.map((u) => u.name).join(zh ? "、" : " and ");
  return (
    <div className="called" role="alert" key={asks.length ? "ask" : "yes"}>
      <span className="called-faces">
        {who.slice(0, 3).map((u) => (
          <Avatar key={u.id} uid={u.id} name={u.name} av={u.av} ac={u.ac} size={who.length > 1 ? 36 : 48} frame={u.frame} />
        ))}
      </span>
      <p>
        <strong>{asks.length ? (zh ? `${names}想加你好友` : `${names} ${who.length > 1 ? "want" : "wants"} to be friends`) : zh ? `和${names}是好友了` : `You and ${names} are friends`}</strong>
        <small>{asks.length ? (zh ? "通过以后能互相叫来玩、发消息" : "Chat, and call each other over") : zh ? "在「我的」里能给 TA 发消息" : "Say hi from the Me page"}</small>
      </p>
      {asks.length > 0 && (
        <button type="button" className="called-go" disabled={saying} onClick={() => void accept()}>
          {asks.length > 1 ? (zh ? "都通过" : "Yes, all") : zh ? "通过" : "Yes"}
        </button>
      )}
      <button type="button" className="called-no" aria-label={asks.length ? (zh ? "以后再说" : "Later") : zh ? "关掉" : "Close"} onClick={close}>
        <X aria-hidden="true" />
      </button>
    </div>
  );
}
