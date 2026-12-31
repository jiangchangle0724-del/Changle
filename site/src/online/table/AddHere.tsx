import { Check, Plus, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAccount, useLive } from "../../account/AccountContext";
import { befriend, type Lists } from "../../account/me/people";
import { api } from "../../lib/api";
import { sfx } from "../../lib/sfx";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Sitter } from "./Sitter";
import "./sheets.css";

/** who is what to you, kept while the page is open: the sheets this stands in are opened and closed many times */
let kept: { me: string; lists: Lists } | null = null;

/**
 * 加好友, at the table (Steve, 2026-12-25: 「玩家之间在游戏里还可以互相加好友」): whoever sits here with an account and isn't a friend
 * yet. One tap asks one, or all of them; it comes down on their phone at once (account/Asked.tsx). Signed out: what an account
 * would do here. Nobody to add, and there is nothing.
 */
export function AddHere({ seats }: { seats: SeatView[] }) {
  const { me, status, openSignIn } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [lists, setLists] = useState<Lists | null>(() => (kept && kept.me === me?.id ? kept.lists : null));
  const [done, setDone] = useState<Record<string, "going" | "sent" | "friends" | "failed">>({});
  const load = useCallback(() => {
    if (!me) return;
    api<Lists>("/friends").then(
      (d) => {
        kept = { me: me.id, lists: d };
        setLists(d);
      },
      () => {}, // (nothing to add, then: it's a kindness, not a part of the game)
    );
  }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  useLive((e) => e.t === "friends" && load());

  const members = seats.filter((s) => s.uid && s.uid !== me?.id);
  if (status === "out")
    return members.length ? (
      <button type="button" className="ts-tv" onClick={() => openSignIn()}>
        <UserPlus aria-hidden="true" />
        <span>
          <b>{zh ? "登录一下，和同桌的加个好友" : "Sign in and add the table"}</b>
          <small>{zh ? "下次点一下就能叫来，还能发消息" : "Next time one tap calls them over"}</small>
        </span>
      </button>
    ) : null;
  if (!me || !lists) return null;

  const known = new Set([...lists.friends, ...lists.outgoing, ...lists.blocked].map((u) => u.id));
  const asks = new Set(lists.incoming.map((u) => u.id));
  const friends = new Set(lists.friends.map((u) => u.id));
  // (one you've just added stays, with its tick)
  const here = members.filter((s) => !known.has(s.uid!) || done[s.uid!]);
  if (!here.length) return null;
  const add = async (uid: string) => {
    if (done[uid] && done[uid] !== "failed") return;
    setDone((d) => ({ ...d, [uid]: "going" }));
    const r = await befriend(uid);
    setDone((d) => ({ ...d, [uid]: r === "friends" ? "friends" : r ? "sent" : "failed" }));
  };
  const left = here.filter((s) => !done[s.uid!] || done[s.uid!] === "failed");
  return (
    <section className="add-here" aria-label={zh ? "加同桌的为好友" : "Add the table as friends"}>
      <div className="add-here-head">
        <h3>{zh ? "和同桌的加个好友" : "Add the table"}</h3>
        {left.length > 1 && (
          <button
            type="button"
            className="add-here-all"
            onClick={() => {
              sfx.pop();
              for (const s of left) void add(s.uid!);
            }}
          >
            <UserPlus aria-hidden="true" />
            {zh ? `${left.length} 个都加` : `Add all ${left.length}`}
          </button>
        )}
      </div>
      <ul>
        {here.map((s) => {
          // (they may have said yes since)
          const how = done[s.uid!] && friends.has(s.uid!) ? "friends" : done[s.uid!];
          const said = how === "friends" ? (zh ? "是好友了" : "Friends") : how === "sent" ? (zh ? "等 TA 通过" : "Asked") : how === "failed" ? (zh ? "再点一次" : "Try again") : asks.has(s.uid!) ? (zh ? "想加你" : "Asks you") : s.name;
          return (
            <li key={s.id}>
              <button
                type="button"
                className={how === "sent" || how === "friends" ? "is-gone" : how ? `is-${how}` : undefined}
                aria-label={zh ? `加 ${s.name} 为好友` : `Add ${s.name} as a friend`}
                onClick={() => {
                  sfx.pop();
                  void add(s.uid!);
                }}
              >
                <span className="add-here-face">
                  <Sitter seat={s} mood={how === "friends" ? "cheer" : "idle"} />
                  {how === "sent" || how === "friends" ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                </span>
                <b aria-live="polite">{said}</b>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
