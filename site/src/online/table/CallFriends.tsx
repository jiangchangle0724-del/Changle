import { Check } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAccount } from "../../account/AccountContext";
import { Avatar } from "../../account/Avatar";
import { byNews, type FriendRow, type Lists } from "../../account/me/people";
import { api, ApiError } from "../../lib/api";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { callTo } from "../../shared/calls";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import "./call-card.css";

/** this evening's friends, kept while the page is open: the sheet is opened and closed many times */
let kept: { me: string; friends: FriendRow[] } | null = null;

/**
 * 叫好友: the friends of whoever is signed in on this phone, whoever they last wrote with first. A tap calls one
 * over: it's a message in their chat, and pops up at once where they have the site open. `alone`: what stands
 * here for a guest, or with nobody to call.
 */
export function CallFriends({ code, seats, alone = null }: { code: string; seats: SeatView[]; alone?: ReactNode }) {
  const { me } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [friends, setFriends] = useState<FriendRow[]>(() => (kept && kept.me === me?.id ? kept.friends : []));
  const [called, setCalled] = useState<Record<string, "going" | "gone" | "wait" | "failed">>({});
  useEffect(() => {
    if (!me) return;
    let off = false;
    api<Lists>("/friends").then(
      (d) => {
        kept = { me: me.id, friends: [...d.friends].sort(byNews) };
        if (!off) setFriends(kept.friends);
      },
      () => {}, // (the code on the table still works)
    );
    return () => {
      off = true;
    };
  }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const here = new Set(seats.map((s) => s.uid));
  const list = friends.filter((f) => !here.has(f.id));
  if (!me || !list.length) return alone;

  const call = async (f: FriendRow) => {
    if (called[f.id] === "going" || called[f.id] === "gone") return;
    const mark = (how: "going" | "gone" | "wait" | "failed") => setCalled((c) => ({ ...c, [f.id]: how }));
    mark("going");
    haptic([8, 30, 8]);
    sfx.pop();
    try {
      await api(`/chat/${f.id}`, { body: { body: callTo(code) } });
      mark("gone");
      track("share", "invite", "net");
    } catch (e) {
      mark(e instanceof ApiError && e.status === 429 ? "wait" : "failed");
    }
  };
  return (
    <section className="call-friends" aria-label={zh ? "叫好友" : "Call friends over"}>
      <p>{alone ? (zh ? "点一下好友就叫来，扫桌上的码也行" : "Tap a friend, or have them scan the code") : zh ? "点一下好友，叫他来坐" : "Tap a friend to call them over"}</p>
      <ul>
        {list.map((f) => {
          const how = called[f.id];
          return (
            <li key={f.id}>
              <button type="button" className={how ? `is-${how}` : undefined} onClick={() => void call(f)} aria-label={zh ? `叫 ${f.name} 来坐` : `Call ${f.name} over`}>
                <span className="call-face">
                  <Avatar uid={f.id} name={f.name} av={f.av} ac={f.ac} size={56} frame={f.frame} />
                  {how === "gone" && <Check aria-hidden="true" />}
                </span>
                <span className="call-name" aria-live="polite">
                  {how === "gone" ? (zh ? "叫了" : "Called") : how === "wait" ? (zh ? "等会儿再叫" : "In a bit") : how === "failed" ? (zh ? "再点一次" : "Try again") : f.name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
