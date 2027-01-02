import { Check, Link2, Search, Send } from "lucide-react";
import { useState } from "react";
import type { Lang } from "../../i18n";
import { api, ApiError } from "../../lib/api";
import { sfx } from "../../lib/sfx";
import { ago } from "../../lib/time";
import { track } from "../../lib/track";
import { reachOf, type Reach } from "../../shared/reach";
import { byFinger } from "../../split/share";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { useToast } from "../../ui/Toast";
import type { SelfUser } from "../AccountContext";
import { Avatar } from "../Avatar";
import { drawCard, myLink } from "./card";
import { Handover, useDrawn } from "./Handover";
import { befriend, type Found, type Met } from "./people";

/**
 * 加好友, all of it in one place: a box for a friend's name, code, email address or phone number, the people
 * you've just sat with, and your card for a friend to scan (or to send).
 */
export function AddFriend({ open, onClose, me, met, lang, snap, onAsked }: { open: boolean; onClose: () => void; me: SelfUser; met: Met[]; lang: Lang; /** the toy as it stands on the page, if it's alive there */ snap?: () => HTMLCanvasElement | null; onAsked: () => void }) {
  const zh = lang === "zh";
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const { name, ac, av, handle, id } = me;
  const made = useDrawn(open, [lang, name, ac, av, handle].join("\n"), `changle-${handle}.png`, () => drawCard(me, lang, me.face === "toy" ? snap?.() : null));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(myLink(id));
      sfx.pop();
      track("share", "card", "net");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast(zh ? `没复制上。你的好友码是 ${handle}` : `That didn't copy. Your friend code is ${handle}`);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "加好友" : "Add a friend"} gel="var(--color-text)">
      <FindSomeone lang={lang} onAsked={onAsked} />
      {met.length > 0 && (
        <section className="add-part">
          <h3>{zh ? "刚一起玩过" : "Played with lately"}</h3>
          <Someone list={met} lang={lang} onAsked={onAsked} say={(u) => [zh ? `${ago((u as Met).at, lang)}同桌` : `Same table ${ago((u as Met).at, lang)}`, (u as Met).n > 1 ? (zh ? `${(u as Met).n} 局` : `${(u as Met).n} games`) : ""].filter(Boolean).join(" · ")} />
        </section>
      )}
      <section className="add-part">
        <h3>{zh ? "朋友就在旁边？让他扫你的名片" : "Friend right here? Let them scan your card"}</h3>
        {made === null ? (
          <EmptyState title={zh ? `好友码 ${handle}` : `Friend code ${handle}`} body={zh ? "名片没画出来，把好友码发给朋友也一样能加。" : "The card didn't draw. Sending your code works just as well."} />
        ) : (
          <Handover made={made} what="card" lang={lang} alt={zh ? `我的名片，好友码 ${handle}` : `My card, friend code ${handle}`} say={byFinger() ? (zh ? "不在旁边的，发给他也行" : "Not here? Send it to them") : zh ? "不在旁边的，把链接发给他" : "Not here? Send them the link"}>
            <Button tone="quiet" icon={copied ? Check : Link2} block onClick={() => void copy()}>
              {copied ? (zh ? "复制好了" : "Copied") : zh ? "复制链接" : "Copy link"}
            </Button>
          </Handover>
        )}
      </section>
    </Sheet>
  );
}

function FindSomeone({ lang, onAsked }: { lang: Lang; onAsked: () => void }) {
  const zh = lang === "zh";
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[] | null | undefined>(null);
  const [failed, setFailed] = useState<"" | "net" | "often">("");
  /** asked by an address or number, and what came of it: never whether anybody is there (worker/friendAsks.ts) */
  const [asked, setAsked] = useState<{ said: string; by: Reach["by"]; how: "going" | "sent" | "again" | "self" | "full" | "failed" } | null>(null);
  const reach = reachOf(q);
  // (a name is found by how it begins from two characters of Chinese or three letters on: worker/hub.ts, search)
  const few = [...q.trim()].length < (/[^\x00-\x7f]/.test(q) ? 2 : 3);
  const ask = async ({ said, by }: Reach) => {
    setAsked({ said, by, how: "going" });
    try {
      const d = await api<{ again: boolean }>("/friends/ask", { body: { q: q.trim() } });
      sfx.pop();
      setAsked({ said, by, how: d.again ? "again" : "sent" });
      setQ("");
      onAsked();
    } catch (e) {
      setAsked({ said, by, how: e instanceof ApiError && e.code === "self" ? "self" : e instanceof ApiError && e.status === 429 ? "full" : "failed" });
    }
  };
  const search = async () => {
    const s = q.trim();
    if (!s) return;
    if (reach) {
      setFound(null);
      setFailed("");
      return ask(reach);
    }
    setAsked(null);
    setFailed("");
    setFound(undefined);
    try {
      setFound((await api<{ users: Found[] }>(`/users?q=${encodeURIComponent(s)}`)).users);
    } catch (e) {
      setFound(null);
      setFailed(e instanceof ApiError && e.status === 429 ? "often" : "net");
    }
  };
  return (
    <section className="add-find">
      <h3 className="ui-visually-hidden">{zh ? "找一个朋友" : "Find a friend"}</h3>
      <form
        className="friend-find"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <div className="field">
          <Search size={18} className="muted" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={zh ? "名字、好友码、邮箱或手机号" : "Name, code, email or phone"} maxLength={254} enterKeyHint={reach ? "send" : "search"} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label={zh ? "名字、好友码、邮箱或手机号" : "Name, friend code, email or phone number"} />
          <Button type="submit" size="sm" tone={reach ? "primary" : "quiet"} disabled={!q.trim()} busy={found === undefined || asked?.how === "going"}>
            {reach ? (zh ? "加好友" : "Ask") : zh ? "找" : "Find"}
          </Button>
        </div>
      </form>
      <div aria-live="polite">
        {asked && asked.how !== "going" && <Sent {...asked} lang={lang} />}
        {found === undefined && <Skeleton lang={lang} lines={2} height="var(--tap)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />}
        {failed === "often" && <p className="add-none">{zh ? "找了很多次了，过一会儿再找" : "That's a lot of searches. Try again in a while"}</p>}
        {failed === "net" && <EmptyState tone="error" title={zh ? "没搜成，检查一下网络" : "The search didn't go through. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void search() }} />}
        {found?.length === 0 && <p className="add-none">{few ? (zh ? "名字再多打一点，只打一个字找不全" : "Type a little more of the name, three letters at least") : zh ? "没找到这个人，看看好友码有没有输错" : "Nobody by that code or name. Check for a typo"}</p>}
        {!!found?.length && <Someone list={found} lang={lang} onAsked={onAsked} say={(u) => u.city} />}
      </div>
    </section>
  );
}

/** Somebody was asked by their address or number: what happens now. It is the same for an address with an account and one without, and says so. */
function Sent({ said, by, how, lang }: { said: string; by: Reach["by"]; how: "sent" | "again" | "self" | "full" | "failed" | "going"; lang: Lang }) {
  const zh = lang === "zh";
  const mail = by === "email";
  if (how === "failed") return <p className="add-none">{zh ? "没发出去，检查一下网络再试" : "That didn't go. Check your connection and try again"}</p>;
  if (how === "full") return <p className="add-none">{zh ? "今天加的人够多了，明天再来" : "That's plenty for today. Try again tomorrow"}</p>;
  if (how === "self") return <p className="add-none">{zh ? `这是你自己的${mail ? "邮箱" : "手机号"}` : `That's your own ${mail ? "address" : "number"}`}</p>;
  return (
    <div className="add-sent">
      <Send aria-hidden="true" />
      <p>
        <strong>{how === "again" ? (zh ? `${said} 已经加过了` : `You've asked ${said}`) : zh ? `发给 ${said} 了` : `Sent to ${said}`}</strong>
        <span>
          {mail
            ? zh
              ? "TA 用这个邮箱注册过，就会收到；还没注册，30 天里注册也收得到。谁注册过，我们不说。"
              : "If they signed up with this address, they'll see it. If they sign up within 30 days, they'll see it then. We never say who has an account."
            : zh
              ? "TA 在资料里写了这个号码，就会收到。号码没有核对过，加上以后先打个招呼，认一认是不是 TA。"
              : "If they wrote this number on their profile, they'll see it. Numbers aren't checked, so say hi first and make sure it's them."}
        </span>
      </p>
    </div>
  );
}

/** People you could add, each with the one thing to do about them. */
function Someone({ list, lang, say, onAsked }: { list: readonly Found[]; lang: Lang; say: (u: Found) => string; onAsked: () => void }) {
  const zh = lang === "zh";
  const toast = useToast();
  const [now, setNow] = useState<Record<string, Found["relation"] | "asking">>({});
  const add = async (id: string) => {
    setNow((n) => ({ ...n, [id]: "asking" }));
    const r = await befriend(id);
    setNow((n) => {
      const next = { ...n };
      if (r) next[id] = r;
      else delete next[id];
      return next;
    });
    if (!r) return toast(zh ? "没成功，再试一次" : "That didn't go through. Try again");
    sfx.pop();
    onAsked();
  };
  return (
    <ul className="people">
      {list.map((u) => {
        const is = now[u.id] ?? u.relation;
        return (
          <li key={u.id} className="person">
            <a className="person-main" href={`/u/${u.id}`}>
              <Avatar uid={u.id} name={u.name} av={u.av} ac={u.ac} size={44} frame={u.frame} />
              <span>
                <strong>{u.name}</strong>
                <small>{say(u)}</small>
              </span>
            </a>
            {is === "none" || is === "asking" ? (
              <Button size="sm" tone="quiet" busy={is === "asking"} onClick={() => void add(u.id)}>
                {zh ? "加好友" : "Add"}
              </Button>
            ) : is === "received" ? (
              <Button size="sm" icon={Check} onClick={() => void add(u.id)}>
                {zh ? "通过" : "Accept"}
              </Button>
            ) : (
              <span className="person-is">{is === "sent" ? (zh ? "等对方通过" : "Requested") : is === "friends" ? (zh ? "是好友了" : "Friends") : is === "self" ? (zh ? "这是你" : "That's you") : ""}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
