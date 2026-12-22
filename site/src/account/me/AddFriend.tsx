import { Check, Download, Link2, Search, Share } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "../../i18n";
import { api } from "../../lib/api";
import { sfx } from "../../lib/sfx";
import { ago } from "../../lib/time";
import { track } from "../../lib/track";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { Sheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { useToast } from "../../ui/Toast";
import type { SelfUser } from "../AccountContext";
import { Avatar } from "../Avatar";
import { CARD, dataUrlOf, drawCard, myLink, pngOf } from "./card";
import { befriend, type Found, type Met } from "./people";

type Made = { file: File; url: string };

/**
 * 加好友, all of it in one place: your card for a friend to scan (or to send), the people you've just
 * sat with, and a box for a friend's code or name.
 */
export function AddFriend({ open, onClose, me, met, lang, snap, onAsked }: { open: boolean; onClose: () => void; me: SelfUser; met: Met[]; lang: Lang; /** the toy as it stands on the page, if it's alive there */ snap?: () => HTMLCanvasElement | null; onAsked: () => void }) {
  const zh = lang === "zh";
  const toast = useToast();
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  const [unshared, setUnshared] = useState(false);
  const [copied, setCopied] = useState(false);
  const { name, ac, av, handle, id } = me;

  useEffect(() => {
    if (!open) return;
    let gone = false;
    setUnshared(false);
    void (async () => {
      try {
        const png = await pngOf(await drawCard(me, lang, me.face === "toy" ? snap?.() : null));
        const url = await dataUrlOf(png);
        if (!gone) setMade({ file: new File([png], `changle-${handle}.png`, { type: "image/png" }), url });
      } catch {
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
    // (drawn again only when something on it changed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lang, name, ac, av, handle]);

  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const send = async () => {
    if (!made) return;
    const r = await shareFile(made.file);
    if (r === "sent") track("share", "card", "one");
    if (r === "refused") setUnshared(true);
  };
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
  const hint = !made ? "" : weChat || unshared ? (zh ? "长按名片保存，或者发给朋友" : "Press and hold the card to save or send it") : byFinger() ? (zh ? "当面让朋友扫，或者发给他" : "Let a friend scan it, or send it") : zh ? "让朋友用手机扫，或者把链接发给他" : "Let a friend scan it, or send the link";

  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "加好友" : "Add a friend"} gel="var(--color-text)">
      <div className="card-spot">
        {made === undefined ? (
          <span className="card-pic is-waiting" />
        ) : made === null ? (
          <EmptyState title={zh ? `好友码 ${handle}` : `Friend code ${handle}`} body={zh ? "名片没画出来，把好友码发给朋友也一样能加。" : "The card didn't draw. Sending your code works just as well."} />
        ) : (
          <img className="card-pic" src={made.url} width={CARD.w} height={CARD.h} alt={zh ? `我的名片，好友码 ${handle}` : `My card, friend code ${handle}`} />
        )}
      </div>
      {hint && <p className={`card-hint${weChat || unshared ? " is-loud" : ""}`}>{hint}</p>}
      <div className="card-acts">
        {!weChat && made && (shareable ? <Button icon={Share} block onClick={() => void send()}>{zh ? "发给朋友" : "Send it"}</Button> : <Button icon={Download} block onClick={() => (saveFile(made.file), track("share", "card", "one"))}>{zh ? "保存图片" : "Save it"}</Button>)}
        <Button tone="quiet" icon={copied ? Check : Link2} block onClick={() => void copy()}>
          {copied ? (zh ? "复制好了" : "Copied") : zh ? "复制链接" : "Copy link"}
        </Button>
      </div>
      {met.length > 0 && (
        <section className="add-part">
          <h3>{zh ? "刚一起玩过" : "Played with lately"}</h3>
          <Someone list={met} lang={lang} onAsked={onAsked} say={(u) => [zh ? `${ago((u as Met).at, lang)}同桌` : `Same table ${ago((u as Met).at, lang)}`, (u as Met).n > 1 ? (zh ? `${(u as Met).n} 局` : `${(u as Met).n} games`) : ""].filter(Boolean).join(" · ")} />
        </section>
      )}
      <FindSomeone lang={lang} onAsked={onAsked} />
    </Sheet>
  );
}

function FindSomeone({ lang, onAsked }: { lang: Lang; onAsked: () => void }) {
  const zh = lang === "zh";
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[] | null | undefined>(null);
  const [failed, setFailed] = useState(false);
  const search = async () => {
    const s = q.trim();
    if (!s) return;
    setFailed(false);
    setFound(undefined);
    try {
      setFound((await api<{ users: Found[] }>(`/users?q=${encodeURIComponent(s)}`)).users);
    } catch {
      setFound(null);
      setFailed(true);
    }
  };
  return (
    <section className="add-part">
      <h3>{zh ? "有朋友的好友码？" : "Got a friend's code?"}</h3>
      <form
        className="friend-find"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <div className="field">
          <Search size={18} className="muted" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={zh ? "好友码或名字" : "Friend code or name"} maxLength={30} enterKeyHint="search" autoCapitalize="characters" autoCorrect="off" spellCheck={false} aria-label={zh ? "好友码或名字" : "Friend code or name"} />
          <Button type="submit" size="sm" tone="quiet" disabled={!q.trim()} busy={found === undefined}>
            {zh ? "找" : "Find"}
          </Button>
        </div>
      </form>
      <div aria-live="polite">
        {found === undefined && <Skeleton lang={lang} lines={2} height="var(--tap)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />}
        {failed && <EmptyState tone="error" title={zh ? "没搜成，检查一下网络" : "The search didn't go through. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void search() }} />}
        {found?.length === 0 && <p className="add-none">{zh ? "没找到这个人，看看好友码有没有输错" : "Nobody by that code or name. Check for a typo"}</p>}
        {!!found?.length && <Someone list={found} lang={lang} onAsked={onAsked} say={(u) => u.city} />}
      </div>
    </section>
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
