import { Check, MessageCircle, UserPlus } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { TopBar } from "../components/TopBar";
import { PageLoading } from "../games/GameLoading";
import { api, ApiError } from "../lib/api";
import { setLight } from "../lib/motion";
import { sfx } from "../lib/sfx";
import type { Toy } from "../shared/toy";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Sheet } from "../ui/Sheet";
import { ToastProvider, useToast } from "../ui/Toast";
import { useAccount, useLive, type PublicUser } from "./AccountContext";
import type { HistoryRow } from "./History";
import { MemberMark } from "./MemberMark";
import type { Stats } from "./MePage";
import { Head } from "./me/Head";
import { Nights } from "./me/Nights";
import type { Relation } from "./me/people";
import { Tags } from "./me/Tags";
import { BigName, colorOfUser, cutOf, FaceStage, ToyHero } from "./me/ToyHero";
import { GAME_BY_ID, isGameId } from "../games/registry";
import { Art } from "../ui/Art";
import "../styles/toy.css";
import "../styles/me.css";

/** blockedByMe: the block is mine, so it can be undone here (the person I blocked is told nothing) */
type Data = { user: PublicUser; relation: Relation; stats: Stats; recent: HistoryRow[]; blockedByMe?: true };
/** who it is, for someone without an account: the name and the face */
type Hello = { id: string; name: string; av: number; ac: number; figure?: boolean; toy?: Toy };

/**
 * 「登录，加 X 好友」 means it: once they are in, the request goes by itself. Google's sign-in leaves the page and comes back to it, so
 * whom they were adding waits in this tab, for as long as a sign-up takes.
 */
const ADDING = "changle.adding";
const PATIENCE = 20 * 60_000;
function startAdding(id: string) {
  try {
    sessionStorage.setItem(ADDING, JSON.stringify([id, Date.now()]));
  } catch {
    /* no storage: they tap 加好友 once more */
  }
}
function wasAdding(id: string) {
  try {
    const [who, at] = JSON.parse(sessionStorage.getItem(ADDING) ?? "[]") as [string?, number?];
    if (who !== id) return false;
    sessionStorage.removeItem(ADDING);
    return Date.now() - at! < PATIENCE;
  } catch {
    return false;
  }
}

/** /u/:id: someone else's page (what a scanned 名片 opens): their 公仔 says hello, and what you can do about them. */
export function UserPage({ id, onBack }: { id: string; onBack: () => void }) {
  return (
    <ToastProvider>
      <Profile key={id} id={id} onBack={onBack} />
    </ToastProvider>
  );
}

function Profile({ id, onBack }: { id: string; onBack: () => void }) {
  const toast = useToast();
  const { me, status, openSignIn } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [d, setD] = useState<Data | null>(null);
  const [hello, setHello] = useState<Hello | null>(null);
  const [missing, setMissing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<"block" | "unfriend" | null>(null);

  const load = async () => {
    setFailed(false);
    try {
      if (status === "out") setHello((await api<{ user: Hello }>(`/hello/${id}`)).user);
      else setD(await api<Data>(`/users/${id}`));
      setMissing(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true);
      else setFailed(true);
    }
  };
  useEffect(() => {
    if (status !== "loading") void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, status]);
  useLive((e) => {
    if (e.t === "friends") void load();
  });
  const who = status === "out" ? hello : (d?.user ?? null);
  const color = who ? colorOfUser(who) : null;
  useEffect(() => {
    if (color) setLight(color);
  }, [color]);

  const act = async (method: "POST" | "DELETE", path: string, then?: () => void) => {
    setBusy(true);
    try {
      await api(path, { method, body: method === "POST" ? {} : undefined });
      sfx.pop();
      if (then) then();
      else await load();
    } catch {
      toast(zh ? "没成功，再试一次" : "That didn't go through. Try again", { tone: "danger" });
    } finally {
      setBusy(false);
    }
  };
  const rel = status === "in" ? d?.relation : undefined;
  useEffect(() => {
    if (rel && wasAdding(id) && (rel === "none" || rel === "received")) void act("POST", `/friends/${id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rel, id]);

  if (missing || (failed && !who))
    return (
      <div className="screen me">
        <TopBar onBack={onBack} />
        <EmptyState
          tone={missing ? "neutral" : "error"}
          title={missing ? (zh ? "找不到这个人" : "This profile doesn't exist") : zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"}
          action={missing ? undefined : { label: zh ? "再试一次" : "Try again", onClick: () => void load() }}
        />
      </div>
    );
  if (!who || !color) return <PageLoading lang={lang} />;

  let main: ReactNode = null;
  if (status === "out")
    main = (
      <Button
        size="lg"
        block
        icon={UserPlus}
        onClick={() => {
          startAdding(id);
          openSignIn();
        }}
      >
        {zh ? `登录，加 ${who.name} 好友` : `Sign in to add ${who.name}`}
      </Button>
    );
  else if (rel === "none")
    main = (
      <Button size="lg" block icon={UserPlus} busy={busy} onClick={() => void act("POST", `/friends/${id}`)}>
        {zh ? "加好友" : "Add friend"}
      </Button>
    );
  else if (rel === "received")
    main = (
      <Button size="lg" block icon={Check} busy={busy} onClick={() => void act("POST", `/friends/${id}`)}>
        {zh ? "通过好友请求" : "Accept friend request"}
      </Button>
    );
  else if (rel === "sent")
    main = (
      <Button size="lg" tone="quiet" block busy={busy} onClick={() => void act("DELETE", `/friends/${id}`)}>
        {zh ? "已发送，点这里撤回" : "Requested. Tap to cancel"}
      </Button>
    );
  else if (rel === "friends")
    main = (
      <a className="ui-button ui-button-primary ui-button-lg ui-button-block" href={`/chat/${id}`}>
        <span className="ui-button-content">
          <MessageCircle aria-hidden="true" />
          {zh ? "发消息" : "Message"}
        </span>
      </a>
    );
  const fav = d?.stats.favorite && isGameId(d.stats.favorite) ? GAME_BY_ID[d.stats.favorite] : null;

  return (
    <div className="screen me" style={{ "--av": color, "--gel": color } as CSSProperties}>
      <TopBar onBack={onBack} />
      <div className="me-grid">
        <div className="me-top">
          <div className="me-hero">
            <BigName name={who.name} as="h1" behind={!!who.toy}>
              {d?.user.member && <MemberMark lang={lang} />}
            </BigName>
            {who.toy ? (
              <ToyHero toy={who.toy} color={color} still={cutOf(who as PublicUser)} label={zh ? `${who.name}的公仔，点一点，左右拖动可以转` : `${who.name}'s Mini. Tap it, or drag sideways to turn it`} />
            ) : (
              <FaceStage user={who} label={zh ? `${who.name}的头像` : `${who.name}'s avatar`} />
            )}
          </div>
          <div className="hero-foot">
            {d && <Tags user={d.user} lang={lang} />}
            {d?.user.bio && <p className="hero-bio">{d.user.bio}</p>}
            {rel === "sent" && <p className="hero-say">{zh ? "等对方通过，通过以后就能聊天、看到彼此最近玩的。" : "Waiting for them to accept. Then you can chat and see what each other played."}</p>}
            {status === "out" && <p className="hero-say">{zh ? "在 changle.ca 一起玩聚会游戏。登录只要一个邮箱。" : "Party games together on changle.ca. Signing in takes an email."}</p>}
            {main && <div className="two">{main}</div>}
          </div>
        </div>
        <div className="me-rest">
          {d && (d.stats.games > 0 || fav) && (
            <section className="me-sec">
              <a className="fav-card" href={fav ? `/g/${fav.slug}` : undefined} style={{ "--gel": fav?.gel ?? color } as CSSProperties}>
                {fav && <Art name={fav.id} />}
                <span>
                  <small>{zh ? "最常玩" : "Plays most"}</small>
                  <strong>{fav ? (zh ? fav.name.zh : fav.name.en) : zh ? "还没有" : "Nothing yet"}</strong>
                </span>
                <em className="tabular">{zh ? `一共 ${d.stats.games} 局` : `${d.stats.games} games`}</em>
              </a>
            </section>
          )}
          {rel === "friends" && !!d?.recent?.length && (
            <section className="me-sec">
              <Head title={zh ? "最近的局" : "Recent nights"} />
              <Nights rows={d.recent} me={who.name} lang={lang} />
            </section>
          )}
          {d?.blockedByMe && (
            <div className="user-actions">
              <p className="hint">{zh ? "你屏蔽了这个人：对方加不了你，也发不了消息。" : "You blocked them: they can't add or message you."}</p>
              <Button tone="quiet" block busy={busy} onClick={() => void act("DELETE", `/blocks/${id}`)}>
                {zh ? "解除屏蔽" : "Unblock"}
              </Button>
            </div>
          )}
          {me && rel && rel !== "self" && rel !== "blocked" && (
            <p className="user-less">
              {rel === "friends" && (
                <button type="button" className="link-btn" onClick={() => setAsking("unfriend")}>
                  {zh ? "删除好友" : "Unfriend"}
                </button>
              )}
              <button type="button" className="link-btn danger" onClick={() => setAsking("block")}>
                {zh ? "屏蔽" : "Block"}
              </button>
            </p>
          )}
        </div>
      </div>
      <Sheet
        open={!!asking}
        onClose={() => setAsking(null)}
        lang={lang}
        title={asking === "unfriend" ? (zh ? `不和 ${who.name} 做好友了？` : `Unfriend ${who.name}?`) : zh ? `屏蔽 ${who.name}？` : `Block ${who.name}?`}
        footer={
          <div className="two">
            <Button tone="quiet" block onClick={() => setAsking(null)}>
              {zh ? "算了" : "Never mind"}
            </Button>
            <Button tone="danger" block busy={busy} onClick={() => void (asking === "unfriend" ? act("DELETE", `/friends/${id}`, () => (setAsking(null), void load())) : act("POST", `/blocks/${id}`, onBack))}>
              {asking === "unfriend" ? (zh ? "删除好友" : "Unfriend") : zh ? "屏蔽" : "Block"}
            </Button>
          </div>
        }
      >
        <p className="say">
          {asking === "unfriend"
            ? zh
              ? "你们就不能再聊天了，以前的消息还在；要再聊得重新加。对方不会收到通知。"
              : "You can't chat until you're friends again; your messages stay. They aren't told."
            : zh
              ? "对方不能再加你，也不能给你发消息，也不会收到通知。以后能在好友页最下面解除。"
              : "They can't add or message you, and aren't told. You can undo it at the bottom of Friends."}
        </p>
      </Sheet>
    </div>
  );
}
