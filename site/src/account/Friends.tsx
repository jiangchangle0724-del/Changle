import { AtSign, Check, Phone, UserPlus, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { TopBar } from "../components/TopBar";
import { api } from "../lib/api";
import { sfx } from "../lib/sfx";
import { ago } from "../lib/time";
import { tableIn } from "../shared/calls";
import { passedIn } from "../shared/passed";
import { back } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import type { PublicUser, SelfUser } from "./AccountContext";
import { Avatar } from "./Avatar";
import { AddFriend } from "./me/AddFriend";
import { befriend, useFriends, useMet } from "./me/people";
import { moveName } from "./toy/Sticker";
import type { Lang } from "../i18n";
import { readSticker } from "../shared/toy";

/** /me/friends: who's asking, then everyone's chats, the latest first. Adding someone is one sheet (me/AddFriend.tsx). */
export function FriendsPage({ me }: { me: SelfUser }) {
  const toast = useToast();
  const { lang } = useStore();
  const zh = lang === "zh";
  const { lists, load, failed, loading } = useFriends();
  const { met, load: loadMet } = useMet();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState("");
  const oops = () => toast(zh ? "没成功，再试一次" : "That didn't go through. Try again", { tone: "danger" });

  const accept = async (id: string) => {
    if (busy) return;
    setBusy(id);
    const ok = await befriend(id);
    setBusy("");
    if (!ok) return oops();
    sfx.correct();
    void load();
  };
  const undo = async (path: string) => {
    try {
      await api(path, { method: "DELETE" });
      sfx.pop();
      void load();
    } catch {
      oops();
    }
  };
  const row = (u: PublicUser, href: string, line: ReactNode, side: ReactNode, size = 48) => (
    <li key={u.id} className="person">
      <a className="person-main" href={href}>
        <Avatar uid={u.id} name={u.name} av={u.av} ac={u.ac} size={size} frame={u.frame} />
        <span>
          <strong>{u.name}</strong>
          {line}
        </span>
      </a>
      {side}
    </li>
  );
  const friends = lists?.friends ?? [];
  return (
    <div className="screen me">
      <TopBar
        onBack={back}
        title={{ zh: "好友", en: "Friends" }}
        right={
          <Button size="sm" tone="quiet" icon={UserPlus} onClick={() => (sfx.tap(), setAdding(true))}>
            {zh ? "加好友" : "Add"}
          </Button>
        }
      />
      <div className="friends">
        <h1 className="ui-visually-hidden">{zh ? "好友" : "Friends"}</h1>
        {!!lists?.incoming.length && (
          <section className="asks">
            <h2 className="list-title">{zh ? "想加你为好友" : "Want to be friends"}</h2>
            <ul className="people">
              {lists.incoming.map((u) =>
                row(
                  u,
                  `/u/${u.id}`,
                  u.by ? <small>{u.by === "email" ? (zh ? "知道你的邮箱" : "Knows your email") : zh ? "知道你的手机号" : "Knows your number"}</small> : u.city ? <small>{u.city}</small> : null,
                  <>
                    <Button size="sm" icon={Check} busy={busy === u.id} onClick={() => void accept(u.id)}>
                      {zh ? "通过" : "Accept"}
                    </Button>
                    <Button tone="icon" icon={X} label={zh ? `不加 ${u.name}` : `Decline ${u.name}`} onClick={() => void undo(`/friends/${u.id}`)} />
                  </>,
                ),
              )}
            </ul>
          </section>
        )}

        <section>
          {failed && !lists ? (
            <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void load() }} />
          ) : loading && !lists ? (
            <Skeleton lang={lang} lines={4} height="calc(var(--tap) * 1.4)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
          ) : !friends.length ? (
            <EmptyState title={zh ? "还没有好友" : "No friends yet"} body={zh ? "让朋友扫一下你的名片就加上了。知道 TA 的名字、邮箱或手机号，也找得到。" : "Let a friend scan your card, or find them by name, email or phone."} action={{ label: zh ? "加一个好友" : "Add a friend", onClick: () => setAdding(true) }} />
          ) : (
            <ul className="people">
              {friends.map((u) =>
                row(
                  u,
                  `/chat/${u.id}`,
                  <small className={u.unread ? "is-unread" : ""}>{u.last ? `${u.last.from === me.id ? (zh ? "你：" : "You: ") : ""}${lineOf(u.last.body, lang)}` : zh ? "打个招呼" : "Say hi"}</small>,
                  <span className="person-side">
                    {u.last && <small className="muted">{ago(u.last.at, lang)}</small>}
                    {u.unread > 0 && <span className="badge tabular">{u.unread > 99 ? "99+" : u.unread}</span>}
                  </span>,
                ),
              )}
            </ul>
          )}
        </section>

        {!!(lists?.outgoing.length || lists?.asks?.length) && (
          <section>
            <h2 className="list-title">{zh ? "等对方通过" : "Waiting for them"}</h2>
            <ul className="people">
              {lists.asks?.map((a) => (
                <li key={a.id} className="person">
                  <span className="person-main">
                    <span className="person-way" aria-hidden="true">
                      {a.said.includes("@") ? <AtSign /> : <Phone />}
                    </span>
                    <span>
                      <strong>{a.said}</strong>
                      <small>{zh ? "TA 收到、通过了，就是好友" : "Friends once they see it and say yes"}</small>
                    </span>
                  </span>
                  <button type="button" className="link-btn" onClick={() => void undo(`/friends/ask/${a.id}`)}>
                    {zh ? "撤回" : "Cancel"}
                  </button>
                </li>
              ))}
              {lists.outgoing.map((u) =>
                row(
                  u,
                  `/u/${u.id}`,
                  u.city ? <small>{u.city}</small> : null,
                  <button type="button" className="link-btn" onClick={() => void undo(`/friends/${u.id}`)}>
                    {zh ? "撤回" : "Cancel"}
                  </button>,
                  40,
                ),
              )}
            </ul>
          </section>
        )}

        {!!lists?.blocked.length && (
          <section className="blocked-people">
            <h2 className="list-title">{zh ? "已屏蔽" : "Blocked"}</h2>
            <ul className="people">
              {lists.blocked.map((u) =>
                row(
                  u,
                  `/u/${u.id}`,
                  u.city ? <small>{u.city}</small> : null,
                  <button type="button" className="link-btn unblock" onClick={() => void undo(`/blocks/${u.id}`)}>
                    {zh ? "解除" : "Unblock"}
                  </button>,
                  40,
                ),
              )}
            </ul>
            <p className="hint">{zh ? "解除以后，你们得重新加好友。" : "Once unblocked, you'd add each other as friends again."}</p>
          </section>
        )}
      </div>
      <AddFriend open={adding} onClose={() => setAdding(false)} me={me} met={met} lang={lang} onAsked={() => (void load(), void loadMet())} />
    </div>
  );
}

/** a message as one line of the list: a sticker by its name, a call over to a table in words */
function lineOf(body: string, lang: Lang) {
  const s = readSticker(body);
  const code = tableIn(body);
  if (code) return lang === "zh" ? `来 ${code} 桌坐` : `Come to table ${code}`;
  const it = passedIn(body);
  if (it) return `${lang === "zh" ? "[分享]" : "[Shared]"} ${it.words}`;
  return s ? `[${moveName(s.move, lang)}]` : body;
}
