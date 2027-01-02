import { Ban, ChevronRight, LogOut, RotateCcw, Search, UserRound } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";
import { GAME_BY_ID, isGameId } from "../games/registry";
import { api, siteNotice } from "../lib/api";
import { ago } from "../lib/time";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import type { PublicUser } from "./AccountContext";
import { Avatar, colorFor } from "./Avatar";

type Where = { code: string; game: string } | null;
type Person = PublicUser & { email: string; banned: boolean; online: boolean; seen: number; master: boolean; where: Where };
type Seat = { pid: string; name: string; on: boolean; uid?: string; banned: boolean; master: boolean };
type Table = { code: string; game: string; screens: number; at: number; seats: Seat[] };
export type Overview = {
  paused: boolean;
  counts: { users: number; online: number; rooms: number; guests: number };
  online: Person[];
  rooms: Table[];
  banned: { users: Person[]; devices: { device: string; name: string; at: number }[] };
  /** what waits on someone's account, and the email changes of the last 30 days (for helping someone whose account was taken) */
  waiting?: {
    deleting: { p: Person; at: number }[];
    moving: { p: Person; to: string; at: number }[];
    moved: { p: Person; from: string; to: string; at: number; admin: boolean }[];
  };
  /** the mail the other apps sent through the rooms server today, by app (`own`: how many a day are its own; past that, borrowed); and all of the site's today, the codes too, of how many it may send */
  mails?: { app: string; n: number; own?: number }[];
  mailed?: { sent: number; most: number };
  /** what waits for the owner: scenes sent in, cards players flagged, no lock on these pages yet, whether anyone can pay, the kinds of trouble people's pages had this week, and at how many addresses somebody opened a copy of the site (a server from before these has none) */
  todo?: { scenes: number; cards: number; unlocked: boolean; pay: "none" | "test" | "live"; oops?: number; copies?: number };
};
/** who the sheet is about: someone with an account, a seat at a table, or an email to put back */
type About = { kind: "person"; p: Person } | { kind: "seat"; code: string; s: Seat } | { kind: "revert"; p: Person; to: string };

/** Does one thing through the back office and reads it all again; says so when it didn't go through. */
export function useRun(reload: () => Promise<void>) {
  const toast = useToast();
  const { lang } = useStore();
  const [busy, setBusy] = useState(false);
  const run = async (path: string, body: unknown, then?: () => unknown) => {
    setBusy(true);
    try {
      const r = await api<{ paused?: boolean }>(path, { body });
      if (path === "/admin/pause") siteNotice(r.paused ? "paused" : "open");
      await reload();
      await then?.();
    } catch {
      toast(lang === "zh" ? "没成功，再试一次" : "That didn't go through. Try again", { tone: "danger" });
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** 现在: finding someone; who's on and at which table (tap one: sign them out, ban them); what waits on an account. */
export function AdminPeople({ o, reload }: { o: Overview | null; reload: () => Promise<void> }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { busy, run } = useRun(reload);
  const [about, setAbout] = useState<About | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Person[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);

  /** (nothing typed: whoever was here last) */
  const search = useCallback(async (text: string) => {
    setSearching(true);
    setSearchFailed(false);
    try {
      setFound((await api<{ users: Person[] }>(`/admin/users?q=${encodeURIComponent(text.trim())}`)).users);
    } catch {
      setFound(null);
      setSearchFailed(true);
    } finally {
      setSearching(false);
    }
  }, []);
  const act = (path: string, body: unknown) =>
    void run(path, body, () => {
      setAbout(null);
      return found && search(q);
    });

  const when = (at: number) => new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);
  const gameName = (g: string) => (isGameId(g) ? GAME_BY_ID[g].name[lang] : zh ? "桌上" : "At the table");
  /** where they are now, or when they were last here */
  const whereabouts = (p: Person) =>
    p.where ? `${gameName(p.where.game)} · ${p.where.code}` : p.online ? (zh ? "在逛网站" : "Browsing") : p.seen ? (zh ? `${ago(p.seen, lang)}来过` : `Here ${ago(p.seen, lang)}`) : "";

  /** `end`: something to do right on the row; without it the row opens a sheet about them */
  const row = (key: string, face: ReactNode, name: ReactNode, under: ReactNode, open?: () => void, end?: ReactNode, away = false) => {
    const inside = (
      <>
        {face}
        <span className="adm-who">
          <span className="adm-name">{name}</span>
          {under && <span className="adm-sub">{under}</span>}
        </span>
      </>
    );
    return (
      <li key={key} className={`adm-row${away ? " is-away" : ""}`}>
        {open ? (
          <button type="button" className="adm-open" onClick={open}>
            {inside}
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ) : (
          inside
        )}
        {end}
      </li>
    );
  };
  const undo = (label: string, path: string, body: unknown) => (
    <Button size="sm" tone="quiet" icon={RotateCcw} disabled={busy} onClick={() => act(path, body)}>
      {label}
    </Button>
  );
  const you = <span className="seat-tag">{zh ? "你" : "You"}</span>;
  const banned = <span className="seat-tag adm-tag-ban">{zh ? "已拉黑" : "Banned"}</span>;
  const personRow = (p: Person) =>
    row(
      p.id,
      <Avatar uid={p.id} name={p.name} av={p.av} ac={p.ac} size={42} />,
      <>
        {p.name}
        {p.master && you}
        {p.banned && banned}
      </>,
      <>
        <span>{p.email}</span>
        <span className={p.where ? "adm-where is-playing" : "adm-where"}>{whereabouts(p)}</span>
      </>,
      p.master || p.banned ? undefined : () => setAbout({ kind: "person", p }),
      p.banned && undo(zh ? "解除" : "Unban", "/admin/ban", { uid: p.id, on: false }),
    );
  const waitRow = (key: string, p: Person, what: string, end: ReactNode) => row(key, <Avatar uid={p.id} name={p.name} av={p.av} ac={p.ac} size={42} />, p.name, what, undefined, end);

  const waiting = o?.waiting;
  const list = (rows: ReactNode[] | undefined, none: string) => (!o ? <Skeleton lang={lang} lines={2} height="var(--tap)" /> : rows?.length ? <ul className="adm-list">{rows}</ul> : <p className="adm-none">{none}</p>);
  const n = (count: number | undefined) => !!count && <span className="adm-n tabular">{count}</span>;

  return (
    <>
      <form
        className="field adm-search"
        onSubmit={(e) => {
          e.preventDefault();
          void search(q);
        }}
      >
        <Search size={18} aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (!e.target.value) setFound(null);
          }}
          placeholder={zh ? "找人：名字、邮箱、好友码" : "Find someone: name, email, code"}
          enterKeyHint="search"
          autoComplete="off"
          aria-label={zh ? "找人" : "Find someone"}
        />
        <Button size="sm" tone="quiet" type="submit" busy={searching}>
          {q.trim() ? (zh ? "找" : "Find") : zh ? "最近来的" : "Latest"}
        </Button>
      </form>
      {searchFailed && <EmptyState tone="error" title={zh ? "没搜成，检查一下网络" : "The search didn't go through. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void search(q) }} />}
      {found && (found.length ? <ul className="adm-list adm-found">{found.map(personRow)}</ul> : <p className="adm-none">{zh ? "没找到这个人。" : "No one found."}</p>)}

      <h2 className="adm-h">
        {zh ? "在线的人" : "Online now"}
        {n(o?.online.length)}
      </h2>
      {list(o?.online.map(personRow), zh ? "现在没有登录的人在线。" : "Nobody signed in is online.")}

      <h2 className="adm-h">
        {zh ? "开着的桌" : "Tables"}
        {n(o?.rooms.length)}
      </h2>
      {!o?.rooms.length && list([], zh ? "现在没有桌子开着。" : "No tables open.")}
      {o?.rooms.map((t) => (
        <article key={t.code} className="adm-table">
          <header className="adm-table-head">
            <span className="adm-code tabular">{t.code}</span>
            <strong>{gameName(t.game)}</strong>
            <span className="hint">{zh ? `${t.seats.filter((s) => s.on).length} 人在` : `${t.seats.filter((s) => s.on).length} here`}</span>
          </header>
          <ul className="adm-list">
            {t.seats.map((s) =>
              row(
                s.pid,
                <Avatar name={s.name} ac={colorFor(s.pid)} size={34} />,
                <>
                  {s.name}
                  {!s.uid && <span className="seat-tag">{zh ? "访客" : "Guest"}</span>}
                  {s.master && you}
                  {!s.on && <span className="seat-tag seat-tag-away">{zh ? "暂离" : "Away"}</span>}
                  {s.banned && banned}
                </>,
                null,
                s.master ? undefined : () => setAbout({ kind: "seat", code: t.code, s }),
                undefined,
                !s.on,
              ),
            )}
          </ul>
        </article>
      ))}

      {!!(waiting?.deleting.length || waiting?.moving.length) && (
        <>
          <h2 className="adm-h" id="adm-waiting">
            {zh ? "等着的删号和换邮箱" : "Waiting on accounts"}
          </h2>
          <ul className="adm-list">
            {waiting.deleting.map(({ p, at }) => waitRow(`d-${p.id}`, p, zh ? `${p.email} · ${when(at)} 删除` : `${p.email} · deleted ${when(at)}`, undo(zh ? "取消删除" : "Keep it", "/admin/delete/cancel", { uid: p.id })))}
            {waiting.moving.map(({ p, to, at }) => waitRow(`m-${p.id}`, p, `${p.email} → ${to} · ${when(at)}`, undo(zh ? "不换了" : "Cancel", "/admin/email/cancel", { uid: p.id })))}
          </ul>
        </>
      )}

      {!!waiting?.moved.length && (
        <>
          <h2 className="adm-h">{zh ? "最近 30 天换过邮箱" : "Email changes, last 30 days"}</h2>
          <p className="adm-none">{zh ? "有人的账号被别人换了邮箱，可以在这里改回去。" : "If someone's account was moved to another address, put it back here."}</p>
          <ul className="adm-list">
            {waiting.moved.map((x) =>
              waitRow(
                `h-${x.p.id}-${x.at}`,
                x.p,
                `${x.from} → ${x.to} · ${when(x.at)}${x.admin ? (zh ? " · 后台改的" : " · from here") : ""}`,
                // (only the change still in effect can be undone, not one made from here, and not the owner's own)
                x.to === x.p.email && !x.admin && !x.p.master && (
                  <Button size="sm" tone="quiet" icon={RotateCcw} disabled={busy} onClick={() => setAbout({ kind: "revert", p: x.p, to: x.from })}>
                    {zh ? "改回去" : "Put back"}
                  </Button>
                ),
              ),
            )}
          </ul>
        </>
      )}

      {!!(o?.banned.users.length || o?.banned.devices.length) && (
        <>
          <h2 className="adm-h">
            {zh ? "黑名单" : "Banned"}
            {n(o.banned.users.length + o.banned.devices.length)}
          </h2>
          <ul className="adm-list">
            {o.banned.users.map(personRow)}
            {o.banned.devices.map((d) =>
              row(
                d.device,
                <span className="adm-device" aria-hidden="true">
                  <Ban size={18} />
                </span>,
                d.name || (zh ? "访客" : "Guest"),
                zh ? "访客的手机" : "A guest's phone",
                undefined,
                undo(zh ? "解除" : "Unban", "/admin/ban", { device: d.device, on: false }),
              ),
            )}
          </ul>
        </>
      )}

      <PersonSheet about={about} busy={busy} onClose={() => setAbout(null)} act={act} under={about?.kind === "person" ? whereabouts(about.p) : ""} />
    </>
  );
}

/** One person, and what can be done about them, each with what it does. */
function PersonSheet({ about, busy, onClose, act, under }: { about: About | null; busy: boolean; onClose: () => void; act: (path: string, body: unknown) => void; under: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const seat = about?.kind === "seat" ? about : null;
  const p = about && about.kind !== "seat" ? about.p : null;
  const name = p?.name ?? seat?.s.name ?? "";
  const uid = p?.id ?? seat?.s.uid;
  return (
    <Sheet open={!!about} onClose={onClose} lang={lang} title={about?.kind === "revert" ? (zh ? "把邮箱改回去？" : "Put the email back?") : name}>
      {about?.kind === "revert" ? (
        <div className="adm-acts">
          <p>
            {zh
              ? `${name} 改回 ${about.to}。所有手机都会退出登录，等着的删号和换邮箱也会取消，两个邮箱都会收到通知。以后这个人用这个邮箱登录。只在确定账号被别人拿走时用。`
              : `${name} goes back to ${about.to}. Every phone is signed out, anything waiting on the account is cancelled, and both addresses are told. They sign in with that address from now on. Only for an account someone else took.`}
          </p>
          <Button tone="danger" block icon={RotateCcw} busy={busy} onClick={() => act("/admin/email/revert", { uid: about.p.id, to: about.to })}>
            {zh ? "改回去" : "Put it back"}
          </Button>
        </div>
      ) : (
        about && (
          <div className="adm-acts">
            <p className="adm-sub">
              {p ? <span>{p.email}</span> : <span>{zh ? `在桌 ${seat?.code}` : `At table ${seat?.code}`}</span>}
              {under && <span className="adm-where">{under}</span>}
            </p>
            {uid && (
              <a className="ui-button ui-button-quiet ui-button-block" href={`/u/${uid}`}>
                <span className="ui-button-content">
                  <UserRound aria-hidden="true" />
                  {zh ? "看主页" : "See their page"}
                </span>
              </a>
            )}
            {(seat || p?.online) && (
              <div className="adm-act">
                <Button tone="quiet" block icon={LogOut} busy={busy} onClick={() => act("/admin/kick", seat ? { code: seat.code, pid: seat.s.pid } : { uid: p!.id })}>
                  {zh ? "踢出" : "Kick"}
                </Button>
                <small>{seat ? (zh ? "离开这桌。用桌号还能再进来。" : "Taken off this table. They can come back with the code.") : zh ? "会退出登录，也会离开所在的桌子。可以重新登录回来。" : "They're signed out and taken off their table. They can sign in again."}</small>
              </div>
            )}
            {!(seat?.s.banned ?? p?.banned) && (
              <div className="adm-act">
                <Button tone="danger" block icon={Ban} busy={busy} onClick={() => act("/admin/ban", seat ? { code: seat.code, pid: seat.s.pid, name: seat.s.name, on: true } : { uid: p!.id, on: true })}>
                  {zh ? "拉黑" : "Ban"}
                </Button>
                <small>
                  {seat
                    ? zh
                      ? "这台手机进不了任何一桌。随时可以在黑名单里解除。"
                      : "This phone can't sit at any table. Undo it from the banned list any time."
                    : zh
                      ? "账号和用过的手机都进不来了，也不能再用这个邮箱注册。随时可以在黑名单里解除。"
                      : "Their account and their phones are shut out, and the email can't sign up again. Undo it from the banned list any time."}
                </small>
              </div>
            )}
          </div>
        )
      )}
    </Sheet>
  );
}
