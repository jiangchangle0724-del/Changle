import { Plus } from "lucide-react";
import type { Lang } from "../../i18n";
import { sfx } from "../../lib/sfx";
import { Avatar } from "../Avatar";
import type { Lists, Met } from "./people";
import { Head } from "./Head";

/** Your friends in a row, whoever wrote first: a face is their chat. The first seat is for a new friend. */
export function FriendsRow({ lists, met, failed, lang, onAdd }: { lists: Lists | null; met: Met[]; failed: boolean; lang: Lang; onAdd: () => void }) {
  const zh = lang === "zh";
  const friends = lists?.friends ?? [];
  const asks = lists?.incoming ?? [];
  const waiting = friends.reduce((n, f) => n + f.unread, 0) + asks.length;
  return (
    <section className="me-sec">
      <Head title={zh ? "好友" : "Friends"} n={friends.length || undefined} news={waiting} href="/me/friends" more={zh ? "全部" : "All"} />
      <ul className="me-faces">
        <li>
          <button type="button" className="face-seat" onClick={() => (sfx.tap(), onAdd())}>
            <span className="face-plus">
              <Plus aria-hidden="true" />
            </span>
            <span className="me-face-name">{zh ? "加好友" : "Add"}</span>
          </button>
        </li>
        {!lists && !failed && [0, 1, 2].map((i) => <li key={i} className="face-seat is-waiting" aria-hidden="true"><span className="face-ghost" /></li>)}
        {asks.map((u) => (
          <li key={u.id}>
            <a className="face-seat is-asking" href="/me/friends">
              <Avatar uid={u.id} name={u.name} av={u.av} ac={u.ac} size={60} frame={u.frame} />
              <span className="me-face-name">{u.name}</span>
              <span className="face-tag">{zh ? "想加你" : "Asks"}</span>
            </a>
          </li>
        ))}
        {friends.map((u) => (
          <li key={u.id}>
            <a className="face-seat" href={`/chat/${u.id}`} aria-label={`${u.name}${u.unread ? (zh ? `，${u.unread} 条新消息` : `, ${u.unread} new`) : ""}`}>
              <Avatar uid={u.id} name={u.name} av={u.av} ac={u.ac} size={60} frame={u.frame} />
              <span className="me-face-name">{u.name}</span>
              {u.unread > 0 && <span className="badge face-badge tabular">{u.unread > 99 ? "99+" : u.unread}</span>}
            </a>
          </li>
        ))}
        {/* nobody yet: the people you've already played with are the shortest way to the first friend */}
        {lists && !friends.length && !asks.length && !met.length && (
          <li className="faces-none">{zh ? "把名片给朋友扫一下就加上了" : "Let a friend scan your card and you're friends"}</li>
        )}
      </ul>
      {met.length > 0 && (
        <button type="button" className="met-row" onClick={() => (sfx.tap(), onAdd())}>
          <span className="met-faces" aria-hidden="true">
            {met.slice(0, 3).map((u) => (
              <Avatar key={u.id} uid={u.id} name={u.name} av={u.av} ac={u.ac} size={34} />
            ))}
          </span>
          <span className="met-text">
            {zh
              ? `和${/^[\w(]/.test(met[0].name) ? " " : ""}${met[0].name}${met.length > 1 ? `等 ${met.length} 人` : ""}同过桌，还不是好友`
              : `You've sat with ${met[0].name}${met.length > 1 ? ` and ${met.length - 1} more` : ""}. Not friends yet`}
          </span>
          <span className="met-go">{zh ? "去加" : "Add"}</span>
        </button>
      )}
    </section>
  );
}
