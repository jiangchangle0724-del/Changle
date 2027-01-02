import { Ban, ChevronRight, LogOut, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { AdminPerson, gameWords, PersonRow, type Person, type Someone } from "./AdminPerson";
import { useRun } from "./adminRun";
import { Avatar, colorFor } from "./Avatar";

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
/** who the small sheet is about: a seat at a table with no account (the others have a card: AdminPerson.tsx), or an email to put back */
type About = { kind: "seat"; code: string; s: Seat } | { kind: "revert"; p: Person; to: string };

/** 现在: who's on and at which table (tap one: their card); what waits on an account; who is shut out. Finding anybody else is on the next page, 用户. */
export function AdminPeople({ o, reload }: { o: Overview | null; reload: () => Promise<void> }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { busy, run } = useRun(reload);
  const [about, setAbout] = useState<About | null>(null);
  const [who, setWho] = useState<Someone | null>(null);
  const act = (path: string, body: unknown) => void run(path, body, () => setAbout(null));

  const when = (at: number) => new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);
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
  const personRow = (p: Person) => <PersonRow key={p.id} p={p} lang={lang} onOpen={() => setWho(p)} />;
  const waitRow = (key: string, p: Person, what: string, end: ReactNode) => row(key, <Avatar uid={p.id} name={p.name} av={p.av} ac={p.ac} size={42} />, p.name, what, undefined, end);

  const waiting = o?.waiting;
  const list = (rows: ReactNode[] | undefined, none: string) => (!o ? <Skeleton lang={lang} lines={2} height="var(--tap)" /> : rows?.length ? <ul className="adm-list">{rows}</ul> : <p className="adm-none">{none}</p>);
  const n = (count: number | undefined) => !!count && <span className="adm-n tabular">{count}</span>;

  return (
    <>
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
            <strong>{gameWords(t.game, lang)}</strong>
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
                s.uid ? () => setWho({ id: s.uid!, name: s.name, ...(s.master ? { master: true } : { seat: { code: t.code, pid: s.pid } }) }) : () => setAbout({ kind: "seat", code: t.code, s }),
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

      <SmallSheet about={about} busy={busy} onClose={() => setAbout(null)} act={act} />
      <AdminPerson p={who} onClose={() => setWho(null)} onChanged={reload} />
    </>
  );
}

/** A guest at a table, or an email to put back: what can be done, each with what it does. */
function SmallSheet({ about, busy, onClose, act }: { about: About | null; busy: boolean; onClose: () => void; act: (path: string, body: unknown) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const back = about?.kind === "revert" ? about : null;
  const seat = about?.kind === "seat" ? about : null;
  return (
    <Sheet open={!!about} onClose={onClose} lang={lang} title={back ? (zh ? "把邮箱改回去？" : "Put the email back?") : (seat?.s.name ?? "")}>
      {back && (
        <div className="adm-acts">
          <p>
            {zh
              ? `${back.p.name} 改回 ${back.to}。所有手机都会退出登录，等着的删号和换邮箱也会取消，两个邮箱都会收到通知。以后这个人用这个邮箱登录。只在确定账号被别人拿走时用。`
              : `${back.p.name} goes back to ${back.to}. Every phone is signed out, anything waiting on the account is cancelled, and both addresses are told. They sign in with that address from now on. Only for an account someone else took.`}
          </p>
          <Button tone="danger" block icon={RotateCcw} busy={busy} onClick={() => act("/admin/email/revert", { uid: back.p.id, to: back.to })}>
            {zh ? "改回去" : "Put it back"}
          </Button>
        </div>
      )}
      {seat && (
        <div className="adm-acts">
          <p className="adm-sub">{zh ? `访客，没有注册。在桌 ${seat.code}` : `A guest, no account. At table ${seat.code}`}</p>
          <div className="adm-act">
            <Button tone="quiet" block icon={LogOut} busy={busy} onClick={() => act("/admin/kick", { code: seat.code, pid: seat.s.pid })}>
              {zh ? "踢出" : "Kick"}
            </Button>
            <small>{zh ? "离开这桌。用桌号还能再进来。" : "Taken off this table. They can come back with the code."}</small>
          </div>
          {!seat.s.banned && (
            <div className="adm-act">
              <Button tone="danger" block icon={Ban} busy={busy} onClick={() => act("/admin/ban", { code: seat.code, pid: seat.s.pid, name: seat.s.name, on: true })}>
                {zh ? "拉黑" : "Ban"}
              </Button>
              <small>{zh ? "这台手机进不了任何一桌。随时可以在黑名单里解除。" : "This phone can't sit at any table. Undo it from the banned list any time."}</small>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
