// 发给好友 (Steve, 2026-12-25: 「也可以在温村好物那边分享好物给好友」): whoever is signed in and has friends on changle.ca sees them
// here by their faces. A tap sends what's on the page to their chat, where it's a card with its picture (site/src/shared/passed.ts,
// site/src/account/PassedOn.tsx). Nobody signed in, or no friends yet: nothing.
import { useEffect, useState } from "preact/hooks";
import { passed } from "../../../../../site/src/shared/passed";
import { facePicture, siteFriends, tellFriend, type SiteFriend } from "../api";
import { t } from "../i18n";
import { IconCheck, initial } from "./common";

type How = "going" | "sent" | "failed";

export function ToFriends({ words, link, photo, onSent }: { /** what it is, in a line */ words: string; link: string; /** its picture's number */ photo?: string | null; onSent: () => void }) {
  const [friends, setFriends] = useState<SiteFriend[]>([]);
  const [how, setHow] = useState<Record<string, How>>({});
  useEffect(() => {
    let gone = false;
    void siteFriends().then((list) => !gone && setFriends(list));
    return () => {
      gone = true;
    };
  }, []);
  if (!friends.length) return null;
  const send = async ({ id }: SiteFriend) => {
    if (how[id] === "going" || how[id] === "sent") return;
    setHow((was) => ({ ...was, [id]: "going" }));
    const to = new URL(link);
    to.searchParams.set("from", "friend");
    const ok = await tellFriend(id, passed({ words, path: to.pathname + to.search, ...(photo ? { pic: photo } : {}) }));
    setHow((was) => ({ ...was, [id]: ok ? "sent" : "failed" }));
    if (ok) onSent();
  };
  return (
    <section class="to-friends" aria-label={t("toFriends")}>
      <h3>{t("toFriends")}</h3>
      <ul>
        {friends.map((friend) => {
          const picture = facePicture(friend);
          const at = how[friend.id];
          return (
            <li key={friend.id}>
              <button type="button" aria-busy={at === "going"} data-how={at} onClick={() => void send(friend)}>
                <span class="to-friends-face" aria-hidden="true">
                  {picture ? <img src={picture} alt="" width={56} height={56} decoding="async" /> : <span>{initial(friend.name)}</span>}
                  {at === "sent" && <IconCheck size={16} />}
                </span>
                <span class="to-friends-name" aria-live="polite">
                  {at === "sent" || at === "failed" ? (
                    <>
                      <span class="hidden-words">{friend.name} </span>
                      {t(at === "sent" ? "toFriendsSent" : "toFriendsAgain")}
                    </>
                  ) : (
                    friend.name
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
