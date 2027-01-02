import { ChevronRight, CreditCard, Hourglass, KeyRound, Pause, Play, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { TopBar } from "../components/TopBar";
import { PageLoading } from "../games/GameLoading";
import { api, ApiError } from "../lib/api";
import { setLight } from "../lib/motion";
import { AdminCards } from "../party/straightface/AdminCards";
import { pathOf, readdress, type AdminDesk } from "../router";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Sheet } from "../ui/Sheet";
import { Tabs } from "../ui/Tabs";
import { ToastProvider } from "../ui/Toast";
import { isOwner, useAccount } from "./AccountContext";
import { AdminEventsWithAi as AdminEvents } from "./AdminAi";
import { AdminCopy } from "./AdminCopy";
import { AdminDoors } from "./AdminDoors";
import { AdminMembers } from "./AdminMembers";
import { AdminOops } from "./AdminOops";
import { AdminPeople, type Overview } from "./AdminPeople";
import { useRun } from "./adminRun";
import { AdminScenes } from "./AdminScenes";
import { AdminLocked, AdminSecurity } from "./AdminSecurity";
import { AdminStripe } from "./AdminStripe";
import { mailToday } from "./adminMails";
import "../styles/admin.css";

const CONTROL = "#31b9ff";
const DESKS: { key: AdminDesk; zh: string; en: string }[] = [
  { key: "now", zh: "现在", en: "Now" },
  { key: "numbers", zh: "数据", en: "Numbers" },
  { key: "content", zh: "内容", en: "Content" },
  { key: "members", zh: "用户", en: "Members" },
  { key: "settings", zh: "设置", en: "Settings" },
];

/* room beside a desk for what stands on top (styles/admin.css) */
const roomy = window.matchMedia("(min-width: 900px)");
const onRoom = (tell: () => void) => {
  roomy.addEventListener("change", tell);
  return () => roomy.removeEventListener("change", tell);
};

/** Goes to a part of the desk now open, and stays with it while what's above it loads, until he scrolls himself. */
function goTo(id: string) {
  const desk = document.getElementById("adm-desk");
  if (!desk) return;
  const own = ["wheel", "touchstart", "keydown"];
  const watch = new ResizeObserver(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
  const stop = () => {
    watch.disconnect();
    for (const e of own) window.removeEventListener(e, stop);
  };
  for (const e of own) window.addEventListener(e, stop, { passive: true });
  window.setTimeout(stop, 3000);
  watch.observe(desk);
}

/**
 * /admin: the owner's back office. On top, whether the site is open, tonight in four numbers, and what waits
 * for him; under that five desks (?desk=): 现在 the people, 数据 the numbers, 内容 what players sent in and the
 * site's words, 用户 everybody with an account, 设置. A new section goes on the desk it belongs to.
 */
export function AdminPage(props: { next?: string; desk?: AdminDesk; onBack: () => void }) {
  return (
    <ToastProvider>
      <BackOffice {...props} />
    </ToastProvider>
  );
}

function BackOffice({ next, desk: first = "now", onBack }: { next?: string; desk?: AdminDesk; onBack: () => void }) {
  const { me, status, openSignIn } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [o, setO] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [desk, setDesk] = useState<AdminDesk>(first);
  const wide = useSyncExternalStore(onRoom, () => roomy.matches);
  const master = !!me?.master;

  useEffect(() => setLight(CONTROL), []);

  const load = useCallback(async () => {
    try {
      setO(await api<Overview>("/admin/overview"));
      setFailed(false);
    } catch (e) {
      setFailed(!(e instanceof ApiError && e.code === "forbidden"));
    }
  }, []);
  const { busy, run } = useRun(load);

  // (another tool's page for the owner sent him here to open the lock)
  useEffect(() => {
    if (next && master) location.replace(next);
  }, [next, master]);

  // kept fresh while the page is open
  useEffect(() => {
    if (!master) return;
    void load();
    const id = window.setInterval(() => document.visibilityState === "visible" && void load(), 8000);
    return () => window.clearInterval(id);
  }, [master, load]);

  /** `at`: the part of the desk to go to */
  const open = (to: AdminDesk, at?: string) => {
    setDesk(to);
    readdress(pathOf({ kind: "admin", desk: to }));
    if (at) requestAnimationFrame(() => goTo(at));
  };

  if (status === "loading") return <PageLoading lang={lang} />;
  if (isOwner(me) && !master)
    return (
      <div className="screen adm">
        <TopBar onBack={onBack} title={{ zh: "后台", en: "Back office" }} />
        <AdminLocked />
      </div>
    );
  if (!master)
    return (
      <div className="screen adm">
        <TopBar onBack={onBack} />
        <EmptyState title={zh ? "后台只给站长用。" : "The back office is for the site's owner."} action={me ? undefined : { label: zh ? "登录" : "Sign in", onClick: () => openSignIn() }} />
      </div>
    );

  const paused = !!o?.paused;
  const count = (n: number | undefined, zhName: string, enName: string) => (
    <div>
      <dt>{zh ? zhName : enName}</dt>
      <dd className="tabular">{n ?? "–"}</dd>
    </div>
  );
  const todo = o?.todo;
  const held = (o?.waiting?.deleting.length ?? 0) + (o?.waiting?.moving.length ?? 0);
  const waits: { key: string; face: ReactNode; text: string; to: AdminDesk; at: string }[] = [
    ...(todo?.scenes ? [{ key: "scenes", face: <Art name="drama" />, text: zh ? `${todo.scenes} 个剧本等你审` : `${todo.scenes} ${todo.scenes === 1 ? "scene" : "scenes"} to read`, to: "content" as const, at: "adm-scenes" }] : []),
    ...(todo?.cards ? [{ key: "cards", face: <Art name="straightface" />, text: zh ? `${todo.cards} 张卡被玩家报了` : `${todo.cards} ${todo.cards === 1 ? "card" : "cards"} flagged by players`, to: "content" as const, at: "adm-cards" }] : []),
    ...(todo?.copies ? [{ key: "copies", face: <TriangleAlert />, text: zh ? `网站被人搬走了，${todo.copies} 个网址` : `Copies of the site put up elsewhere, at ${todo.copies} ${todo.copies === 1 ? "address" : "addresses"}`, to: "numbers" as const, at: "adm-oops" }] : []),
    ...(todo?.oops ? [{ key: "oops", face: <TriangleAlert />, text: zh ? `有人的页面出错了，${todo.oops} 种` : `Pages broke for people, in ${todo.oops} ${todo.oops === 1 ? "way" : "ways"}`, to: "numbers" as const, at: "adm-oops" }] : []),
    ...(held ? [{ key: "held", face: <Hourglass />, text: zh ? `${held} 个账号等着删除或者换邮箱` : `${held} ${held === 1 ? "account" : "accounts"} waiting to go or to move`, to: "now" as const, at: "adm-waiting" }] : []),
    ...(todo?.unlocked ? [{ key: "lock", face: <KeyRound />, text: zh ? "后台还没上锁" : "No lock on the back office yet", to: "settings" as const, at: "adm-lock" }] : []),
    ...(todo && todo.pay !== "live" ? [{ key: "pay", face: <CreditCard />, text: todo.pay === "test" ? (zh ? "付款还在测试，别人买不了会员" : "Payments are in test mode: nobody can buy yet") : zh ? "付款还没接上，别人买不了会员" : "Payments aren't connected: nobody can buy yet", to: "settings" as const, at: "adm-pay" }] : []),
  ];
  const sent = (todo?.scenes ?? 0) + (todo?.cards ?? 0);
  const desks = (
    <div className="adm-tabs">
      <Tabs
        items={DESKS.map((d) => ({ key: d.key, label: zh ? d.zh : d.en, panelId: "adm-desk", ...(d.key === "content" && sent ? { badge: sent } : {}) }))}
        value={desk}
        onChange={(k) => open(k)}
        label={zh ? "后台的几页" : "Desks"}
      />
    </div>
  );
  // (beside every desk where there's room; on a phone it's the first thing on 现在)
  const todoList = !!waits.length && (
    <section className="adm-todo" aria-label={zh ? "等你处理" : "Waiting for you"}>
      <h2>{zh ? "等你处理" : "Waiting for you"}</h2>
      <ul>
        {waits.map((w) => (
          <li key={w.key}>
            <button type="button" onClick={() => open(w.to, w.at)}>
              <span className="adm-todo-face">{w.face}</span>
              <span>{w.text}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="screen adm" style={{ "--gel": CONTROL } as CSSProperties}>
      <TopBar onBack={onBack} title={{ zh: "后台", en: "Back office" }} />
      <h1 className="ui-visually-hidden">{zh ? "后台" : "Back office"}</h1>
      <div className="adm-grid">
        <div className="adm-top">
          <section className={`adm-pulse${paused ? " is-paused" : ""}`}>
            <div className="adm-switch" aria-live="polite">
              <span className="adm-lamp" aria-hidden="true" />
              <div className="adm-switch-text">
                <strong>{paused ? (zh ? "全站已暂停" : "The site is paused") : zh ? "全站开放中" : "The site is open"}</strong>
                {paused && <span>{zh ? "只有你能用。打开网站的人只看到暂停中。" : "Only you can use it. Everyone else sees a closed sign."}</span>}
              </div>
              {paused ? (
                <Button size="sm" icon={Play} busy={busy} onClick={() => void run("/admin/pause", { on: false })}>
                  {zh ? "恢复开放" : "Reopen"}
                </Button>
              ) : (
                <Button size="sm" tone="quiet" icon={Pause} disabled={busy || !o} onClick={() => setPausing(true)}>
                  {zh ? "一键暂停" : "Pause all"}
                </Button>
              )}
            </div>
            <dl className="adm-nums">
              {count(o?.counts.online, "在线", "Online")}
              {count(o?.counts.guests, "桌上访客", "Guests")}
              {count(o?.counts.rooms, "开着的桌", "Tables")}
              {count(o?.counts.users, "注册", "Accounts")}
            </dl>
          </section>

          {failed && <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void load() }} />}

          {wide && desks}
          {wide && todoList}
        </div>

        <div className="adm-rest">
          {!wide && desks}
          <div key={desk} className="adm-desk" id="adm-desk" role="tabpanel" aria-label={zh ? DESKS.find((d) => d.key === desk)!.zh : DESKS.find((d) => d.key === desk)!.en}>
            {desk === "now" && (
              <>
                {!wide && todoList}
                <AdminPeople o={o} reload={load} />
              </>
            )}
            {desk === "numbers" && (
              <>
                <AdminEvents />
                <AdminOops />
                {!!o?.mailed?.sent && <p className="adm-none">{mailToday(o.mails ?? [], o.mailed, zh)}</p>}
              </>
            )}
            {desk === "content" && (
              <>
                <div id="adm-scenes">
                  <AdminScenes />
                </div>
                <div id="adm-cards">
                  <AdminCards />
                </div>
                <AdminCopy />
                <h2 className="adm-h">{zh ? "在别的页里" : "On pages of their own"}</h2>
                <ul className="adm-list">
                  <Elsewhere art="wish" href="/wish" name={zh ? "心愿单" : "Wishlist"} what={zh ? "改状态、藏起来" : "Mark them, hide them"} />
                  <Elsewhere art="go" href="/go/admin" name={zh ? "玩什么 · 投稿" : "What's On · sent in"} what={zh ? "看别人投的活动，放不放上去" : "Events people sent: let them in or not"} />
                  <Elsewhere art="tuan" href="/tuan/my" name={zh ? "温村好物 · 店铺" : "Van Finds · shops"} what={zh ? "开店申请、店铺和订单" : "Applications, shops and orders"} />
                </ul>
              </>
            )}
            {desk === "members" && <AdminMembers o={o} reload={load} onLock={todo?.unlocked ? () => open("settings", "adm-lock") : undefined} />}
            {desk === "settings" && (
              <>
                <div id="adm-lock">
                  <AdminSecurity />
                </div>
                <AdminDoors />
                <div id="adm-pay">
                  <AdminStripe />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <Sheet
        open={pausing}
        onClose={() => setPausing(false)}
        lang={lang}
        title={zh ? "暂停全站？" : "Pause the whole site?"}
        footer={
          <Button tone="danger" block icon={Pause} busy={busy} onClick={() => void run("/admin/pause", { on: true }, () => setPausing(false))}>
            {zh ? "暂停" : "Pause"}
          </Button>
        }
      >
        <p className="adm-ask">{zh ? "除了你，所有人马上停下，正在玩的桌子也会断开。打开网站的人只看到暂停中。随时可以恢复。" : "Everyone but you stops at once, tables included. Visitors see a closed sign. Reopen any time."}</p>
      </Sheet>
    </div>
  );
}

/** The owner's part of a tool that lives on its own page. */
function Elsewhere({ art, href, name, what }: { art: string; href: string; name: string; what: string }) {
  return (
    <li className="adm-row">
      <a className="adm-open" href={href}>
        <Art name={art} className="adm-art" />
        <span className="adm-who">
          <span className="adm-name">{name}</span>
          <span className="adm-sub">{what}</span>
        </span>
        <ChevronRight size={18} aria-hidden="true" />
      </a>
    </li>
  );
}
