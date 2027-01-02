import { ChevronRight, KeyRound, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { sfx } from "../lib/sfx";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Pill } from "../ui/Pill";
import { Skeleton } from "../ui/Skeleton";
import type { Overview } from "./AdminPeople";
import { AdminPerson, PersonRow, type Person, type Someone } from "./AdminPerson";

type Kind = "all" | "online" | "vip" | "fresh" | "banned";
type Reply = { users: Person[]; more?: boolean; counts?: Record<Kind, number> };
const KINDS: { key: Kind; zh: string; en: string; none: { zh: string; en: string } }[] = [
  { key: "all", zh: "全部", en: "Everyone", none: { zh: "还没有人注册。", en: "Nobody has signed up yet." } },
  { key: "online", zh: "在线", en: "Online", none: { zh: "现在没有登录的人在线。", en: "Nobody signed in is online." } },
  { key: "vip", zh: "VIP", en: "VIP", none: { zh: "还没有人是 VIP。点开一个人就能送。", en: "No VIPs yet. Open somebody to give it." } },
  { key: "fresh", zh: "这周新来的", en: "New this week", none: { zh: "这周还没有人注册。", en: "Nobody new this week." } },
  { key: "banned", zh: "已拉黑", en: "Banned", none: { zh: "没有拉黑的人。", en: "Nobody is banned." } },
];

/**
 * 用户 / Members in the back office (Steve, Jan 2, 2027: 「我点一下members 应该能看到所有member的信息」): everybody with an account,
 * found by typing or by kind; a tap opens their card, with everything there is and everything he can do (AdminPerson.tsx).
 * `onLock`: to adding the lock on these pages, while there is none.
 */
export function AdminMembers({ o, reload, onLock }: { o: Overview | null; reload: () => Promise<void>; onLock?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [kind, setKind] = useState<Kind>("all");
  const [q, setQ] = useState("");
  const [list, setList] = useState<Reply | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
  const [who, setWho] = useState<Someone | null>(null);
  const text = q.trim();
  // (an answer to what was typed before this is no longer wanted)
  const turn = useRef(0);

  /** The list, from the top, as far as `upTo` people (or the page that holds them). */
  const load = useCallback(
    async (upTo = 1) => {
      const mine = ++turn.current;
      try {
        let users: Person[] = [];
        let r: Reply;
        let from = 0;
        do {
          // (typing looks through everybody, whatever kind was open)
          r = await api<Reply>(`/admin/users?${new URLSearchParams(text ? { q: text, from: String(from) } : { f: kind, from: String(from) })}`);
          if (turn.current !== mine) return;
          from += r.users.length;
          users = [...users, ...r.users.filter((u) => !users.some((x) => x.id === u.id))];
        } while (r.more && r.users.length && from < upTo);
        setList({ ...r, users });
        setFailed(false);
      } catch {
        if (turn.current === mine) setFailed(true);
      }
    },
    [kind, text],
  );
  useEffect(() => {
    const id = window.setTimeout(() => void load(), text ? 250 : 0);
    return () => window.clearTimeout(id);
  }, [load, text]);
  // somebody came, left or signed up: the first page again (further down he's reading)
  const pulse = `${o?.counts.users} ${o?.counts.online} ${o?.counts.rooms}`;
  const shown = list?.users.length ?? 0;
  const reading = shown > 40;
  useEffect(() => {
    if (!reading) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulse]);

  const counts = list?.counts;
  return (
    <section className="adm-people" data-copy-off>
      <label className="field adm-search">
        <Search size={18} aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={zh ? "名字、邮箱、手机号、好友码或 IP" : "Name, email, phone, code or IP"} aria-label={zh ? "找人" : "Find someone"} enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} />
        {q && <Button tone="icon" icon={X} label={zh ? "清空" : "Clear"} onClick={() => setQ("")} />}
      </label>

      {!text && (
        <div className="adm-kinds" role="group" aria-label={zh ? "看哪些人" : "Who to show"}>
          {/* (a kind with nobody in it stays out of the way) */}
          {KINDS.filter((k) => k.key === "all" || k.key === kind || counts?.[k.key]).map((k) => (
            <Pill key={k.key} kind="toggle" selected={kind === k.key} onToggle={() => (sfx.tap(), setKind(k.key))}>
              {zh ? k.zh : k.en}
              {counts && <span className="tabular">{counts[k.key]}</span>}
            </Pill>
          ))}
        </div>
      )}

      {onLock && (
        <button type="button" className="adm-nolock" onClick={onLock}>
          <KeyRound size={18} aria-hidden="true" />
          <span>{zh ? "后台还没上锁。这里有大家的邮箱和 IP，先加一把" : "No lock here yet, and this page has everyone's email and IP. Add one"}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      )}

      {failed ? (
        <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void load() }} />
      ) : !list ? (
        <Skeleton lang={lang} lines={4} height="var(--tap)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
      ) : !list.users.length ? (
        <p className="adm-none">{text ? (zh ? "没找到。名字、邮箱、手机号、好友码、IP 都可以试试。" : "No one found. Try a name, an email, a phone number, a friend code or an IP.") : KINDS.find((k) => k.key === kind)!.none[lang]}</p>
      ) : (
        <ul className="adm-list">
          {list.users.map((p) => (
            <PersonRow key={p.id} p={p} lang={lang} onOpen={() => (sfx.tap(), setWho(p))} />
          ))}
        </ul>
      )}
      {list?.more && !failed && (
        <Button
          tone="quiet"
          block
          busy={more}
          onClick={() => {
            setMore(true);
            void load(shown + 1).finally(() => setMore(false));
          }}
        >
          {zh ? "再看一些" : "Show more"}
        </Button>
      )}

      <AdminPerson
        p={who}
        onClose={() => setWho(null)}
        onChanged={() => Promise.all([load(shown), reload()])}
        onNet={(net) => {
          setWho(null);
          setQ(net);
        }}
      />
    </section>
  );
}
