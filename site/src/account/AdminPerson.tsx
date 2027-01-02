import { Ban, ChevronRight, Crown, LogOut, RotateCcw, UserRound, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GAME_BY_ID, isGameId } from "../games/registry";
import type { Lang } from "../i18n";
import { api } from "../lib/api";
import { sfx } from "../lib/sfx";
import { ago } from "../lib/time";
import { dayText, tierName } from "../member/words";
import { LIFE_SLOTS, type Membership, type Tier } from "../shared/member";
import { ageWords, birthdayWords, isAge, isBirthday } from "../shared/profile";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import type { PublicUser } from "./AccountContext";
import { useRun } from "./adminRun";
import { Avatar } from "./Avatar";
import { CopyKey } from "./CopyKey";
import { GENDER_LABEL } from "./me/Tags";
import { countryWords, SeenList, type Seen } from "./SeenList";

/** Someone with an account, as the back office lists them (worker/hub.ts, adminPerson). `near`: the city they were last in; `vip`: their membership, while it runs. */
export type Person = PublicUser & {
  email: string;
  banned: boolean;
  online: boolean;
  seen: number;
  master: boolean;
  where: { code: string; game: string } | null;
  near?: { city: string; country: string } | null;
  vip?: Membership | null;
};
/** All there is of one account (/admin/user). `vip` has one that ended too (`on`: it still runs); `phones`: how many it's signed in on. */
type About = {
  person: Person;
  phone: string;
  age: string;
  birthday: string;
  google: boolean;
  phones: number;
  seen: Seen[];
  games: { game: string; n: number; at: number }[];
  friends: number;
  vip: { tier: Tier; until: number | null; since: number; source: string; note: string; on: boolean } | null;
  lifeLeft: number;
};
/** Who a card is about: as much as the row it was opened from knows. `seat`: their seat at the table it was opened from. */
export type Someone = Pick<Person, "id" | "name"> & Partial<Person> & { seat?: { code: string; pid: string } };

export const gameWords = (g: string, lang: Lang) => (isGameId(g) ? GAME_BY_ID[g].name[lang] : lang === "zh" ? "桌上" : "At the table");
/** where they are now, or when they were last here */
export function whereabouts(p: Partial<Person>, lang: Lang): string {
  const zh = lang === "zh";
  if (p.where) return `${gameWords(p.where.game, lang)} · ${p.where.code}`;
  if (p.online) return zh ? "在逛网站" : "Browsing";
  return p.seen ? (zh ? `${ago(p.seen, lang)}来过` : `Here ${ago(p.seen, lang)}`) : "";
}
const nearWords = (near: Person["near"], lang: Lang) => (near ? near.city || countryWords(near.country, lang) : "");

/** 你, VIP, 已拉黑 */
function Marks({ p, lang }: { p: Partial<Person>; lang: Lang }) {
  const zh = lang === "zh";
  return (
    <>
      {p.master && <span className="seat-tag">{zh ? "你" : "You"}</span>}
      {p.member && !p.master && (
        <span className="seat-tag adm-tag-vip">
          <Crown size={12} strokeWidth={2.6} aria-hidden="true" />
          VIP
        </span>
      )}
      {p.banned && <span className="seat-tag adm-tag-ban">{zh ? "已拉黑" : "Banned"}</span>}
    </>
  );
}

/** One account in a list: a tap opens their card. */
export function PersonRow({ p, lang, onOpen }: { p: Person; lang: Lang; onOpen: () => void }) {
  const near = nearWords(p.near, lang);
  return (
    <li className="adm-row">
      <button type="button" className="adm-open" onClick={onOpen}>
        <span className={`adm-face${p.online || p.where ? " is-on" : ""}`}>
          <Avatar uid={p.id} name={p.name} av={p.av} ac={p.ac} size={44} />
        </span>
        <span className="adm-who">
          <span className="adm-name">
            {p.name}
            <Marks p={p} lang={lang} />
          </span>
          <span className="adm-sub">{p.email}</span>
          <span className="adm-sub">
            <span className={p.where ? "adm-where is-playing" : "adm-where"}>{whereabouts(p, lang)}</span>
            {near && <span>{near}</span>}
          </span>
        </span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

type Ask = "vip" | "kick" | "ban";

/**
 * One account, all of it, and what the owner can do about it (Steve, Jan 2, 2027): on top 送 VIP, their page, 踢出 and
 * 拉黑, each saying what it does before it does it; under that what they told the site, every phone and place it was
 * signed in from in 90 days, and what they play. What people write to each other is never here.
 */
export function AdminPerson({ p: now, onClose, onChanged, onNet }: { p: Someone | null; onClose: () => void; onChanged: () => Promise<unknown>; onNet?: (net: string) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const [a, setA] = useState<About | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState<Ask | null>(null);
  // (who it was about stays while the sheet goes away)
  const last = useRef(now);
  if (now) last.current = now;
  const uid = now?.id;
  const card = useRef<HTMLDivElement>(null);
  const open = useRef(uid);
  open.current = uid;

  const load = useCallback(async () => {
    if (!uid) return;
    try {
      const r = await api<About>(`/admin/user?uid=${uid}`);
      if (open.current !== uid) return;
      setA(r);
      setFailed(false);
    } catch {
      if (open.current === uid) setFailed(true);
    }
  }, [uid]);
  useEffect(() => {
    if (!uid) return;
    setA(null);
    setFailed(false);
    setAsked(null);
    void load();
  }, [uid, load]);
  const { busy, run } = useRun(async () => void (await Promise.all([load(), onChanged()])));

  const p: Someone | null = last.current && { ...last.current, ...a?.person };
  if (!p) return null;
  const seat = last.current?.seat;
  const done = (words: string) => () => {
    setAsked(null);
    toast(words, { tone: "success" });
    // (what it changed is on top)
    card.current?.parentElement?.scrollTo({ top: 0 });
  };
  const ask = (what: Ask) => (sfx.tap(), setAsked((was) => (was === what ? null : what)));
  const copy = (text: string, label: string) => <CopyKey text={text} label={label} />;
  const facts: [name: string, value: ReactNode, key?: ReactNode][] = a
    ? [
        [zh ? "邮箱" : "Email", a.person.email, copy(a.person.email, zh ? "复制邮箱" : "Copy the email")],
        [zh ? "手机号" : "Phone", a.phone, copy(a.phone, zh ? "复制手机号" : "Copy the phone number")],
        [zh ? "好友码" : "Friend code", a.person.handle, copy(a.person.handle, zh ? "复制好友码" : "Copy the friend code")],
        [zh ? "性别" : "Gender", GENDER_LABEL[a.person.gender]?.[zh ? 0 : 1]],
        [zh ? "年龄" : "Age", isAge(a.age) && a.age !== "private" && ageWords(a.age, zh)],
        [zh ? "生日" : "Birthday", isBirthday(a.birthday) && birthdayWords(a.birthday, zh)],
        [zh ? "城市" : "City", a.person.city],
        [zh ? "简介" : "Bio", a.person.bio],
        [zh ? "登录方式" : "Signs in with", a.google ? (zh ? "Google，或者邮箱验证码" : "Google, or a code by email") : zh ? "邮箱验证码" : "A code by email"],
        [zh ? "好友" : "Friends", zh ? `${a.friends} 个` : String(a.friends)],
      ]
    : [];
  // (what they left out is one line at the end, not a row each)
  const left = facts.filter(([, value]) => !value).map(([name]) => name);

  return (
    <Sheet open={!!now} onClose={onClose} lang={lang} title={p.name}>
      <div className="adm-card" ref={card} data-copy-off>
        <header className="adm-card-top">
          <span className={`adm-face${p.online || p.where ? " is-on" : ""}`}>
            <Avatar key={`${p.id}-${p.av}`} uid={p.id} name={p.name} av={p.av} ac={p.ac} size={64} />
          </span>
          <div>
            <p className="adm-name">
              <Marks p={p} lang={lang} />
              <span className={p.where ? "adm-where is-playing" : "adm-where"}>{whereabouts(p, lang)}</span>
            </p>
            {!!p.since && (
              <p className="adm-sub">
                {nearWords(p.near, lang) && <span>{nearWords(p.near, lang)}</span>}
                <span>{zh ? `${dayText(p.since, lang)}注册` : `Joined ${dayText(p.since, lang)}`}</span>
              </p>
            )}
            {a?.vip?.on && <p className="adm-sub adm-vip-line">{a.vip.until === null ? (zh ? "终身 VIP" : "VIP for life") : zh ? `VIP 到 ${dayText(a.vip.until, lang)}` : `VIP until ${dayText(a.vip.until, lang)}`}</p>}
          </div>
        </header>

        <div className="adm-dos">
          {!p.master && !p.banned && <Do icon={Crown} label={zh ? "送 VIP" : "Give VIP"} on={asked === "vip"} disabled={!a} onClick={() => ask("vip")} />}
          <a className="adm-do" href={`/u/${p.id}`}>
            <i>
              <UserRound aria-hidden="true" />
            </i>
            {zh ? "看主页" : "Profile"}
          </a>
          {!p.master && !p.banned && <Do icon={LogOut} label={zh ? "踢出" : "Kick"} on={asked === "kick"} disabled={!a} onClick={() => ask("kick")} />}
          {!p.master &&
            (p.banned ? (
              <Do icon={RotateCcw} label={zh ? "解除拉黑" : "Unban"} disabled={!a || busy} onClick={() => void run("/admin/ban", { uid: p.id, on: false }, done(zh ? `${p.name} 可以再进来了` : `${p.name} can come back in`))} />
            ) : (
              <Do icon={Ban} label={zh ? "拉黑" : "Ban"} on={asked === "ban"} bad disabled={!a} onClick={() => ask("ban")} />
            ))}
        </div>

        {asked === "vip" && a && <GiveVip key={p.id} name={p.name} uid={p.id} a={a} busy={busy} run={run} done={done} />}
        {asked === "kick" && (
          <div className="adm-asked">
            {seat && (
              <div className="adm-act">
                <Button tone="quiet" block icon={LogOut} busy={busy} onClick={() => void run("/admin/kick", { code: seat.code, pid: seat.pid }, done(zh ? `${p.name} 离开了 ${seat.code}` : `${p.name} is off table ${seat.code}`))}>
                  {zh ? `只离开这桌 ${seat.code}` : `Off table ${seat.code} only`}
                </Button>
                <small>{zh ? "用桌号还能再进来。" : "They can come back with the code."}</small>
              </div>
            )}
            <div className="adm-act">
              <Button tone="quiet" block icon={LogOut} busy={busy} onClick={() => void run("/admin/kick", { uid: p.id }, done(zh ? `${p.name} 已经退出登录` : `${p.name} is signed out`))}>
                {zh ? `踢出 ${p.name}` : `Kick ${p.name}`}
              </Button>
              <small>{zh ? "所有手机都退出登录，也离开在玩的桌子。重新登录就能回来。" : "Signed out on every phone and taken off their table. They can sign in again."}</small>
            </div>
          </div>
        )}
        {asked === "ban" && (
          <div className="adm-asked">
            <div className="adm-act">
              <Button tone="danger" block icon={Ban} busy={busy} onClick={() => void run("/admin/ban", { uid: p.id, on: true }, done(zh ? `${p.name} 进不来了` : `${p.name} is shut out`))}>
                {zh ? `拉黑 ${p.name}` : `Ban ${p.name}`}
              </Button>
              <small>{zh ? "账号和用过的手机都进不来，这个邮箱也不能再注册。随时可以在这里解除。" : "Their account and their phones are shut out, and the email can't sign up again. Undo it here any time."}</small>
            </div>
          </div>
        )}

        {failed ? (
          <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void load() }} />
        ) : !a ? (
          <Skeleton lang={lang} lines={5} height="var(--tap)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
        ) : (
          <>
            <section>
              <h3>{zh ? "资料" : "About them"}</h3>
              <dl className="adm-facts">
                {facts
                  .filter(([, value]) => value)
                  .map(([name, value, key]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>
                        <span>{value}</span>
                        {key}
                      </dd>
                    </div>
                  ))}
              </dl>
              {left.length > 0 && <p className="adm-note">{zh ? `没填：${left.join("、")}` : `Not told: ${left.join(", ").toLowerCase()}`}</p>}
            </section>

            <section>
              <h3>
                {zh ? "登录和地点" : "Sign-ins and places"}
                <small>{a.phones ? (zh ? `${a.phones} 台设备登录着` : `${a.phones} ${a.phones === 1 ? "device" : "devices"} signed in`) : zh ? "现在没有登录" : "Signed out now"}</small>
              </h3>
              {a.seen.length ? (
                <>
                  <SeenList key={p.id} seen={a.seen} lang={lang} owner onNet={onNet} />
                  <p className="adm-note">{zh ? "地点是按网络估的，差一两个城市很正常；用流量的手机，IP 几天就换。只留 90 天。" : "Places are estimated from the network and can be a city or two off. On mobile data the IP changes every few days. Kept for 90 days."}</p>
                </>
              ) : (
                <p className="adm-none">{zh ? "还没有记录。TA 下次打开网站就有了。" : "Nothing yet. It starts the next time they open the site."}</p>
              )}
            </section>

            <section>
              <h3>
                {zh ? "玩过什么" : "What they play"}
                {a.games.length > 0 && <small>{zh ? `一共 ${a.games.reduce((n, g) => n + g.n, 0)} 局` : `${a.games.reduce((n, g) => n + g.n, 0)} games`}</small>}
              </h3>
              {a.games.length ? (
                <ul className="adm-played">
                  {a.games.filter((g) => isGameId(g.game)).map((g) => (
                    <li key={g.game}>
                      <Art name={g.game} />
                      <span>{gameWords(g.game, lang)}</span>
                      <b className="tabular">{g.n}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="adm-none">{zh ? "还没有玩过的记录。" : "No games yet."}</p>
              )}
            </section>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** A round key on the card: what it's for, and whether its question is open under the row. */
function Do({ icon: Icon, label, on, bad, disabled, onClick }: { icon: LucideIcon; label: string; on?: boolean; bad?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`adm-do${bad ? " is-bad" : ""}`} aria-expanded={on} disabled={disabled} onClick={onClick}>
      <i>
        <Icon aria-hidden="true" />
      </i>
      {label}
    </button>
  );
}

type How = "1" | "12" | "life";
/** 送 VIP: a month, a year or one of the five for life; more of it when one is running, or its end. */
function GiveVip({ name, uid, a, busy, run, done }: { name: string; uid: string; a: About; busy: boolean; run: ReturnType<typeof useRun>["run"]; done: (words: string) => () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [how, setHow] = useState<How>("1");
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  const running = a.vip?.on ? a.vip : null;
  const life = running?.tier === "life";
  const HOWS: [How, string, string][] = [
    ["1", zh ? "一个月" : "A month", zh ? "送一个月" : "Give a month"],
    ["12", zh ? "一年" : "A year", zh ? "送一年" : "Give a year"],
    ["life", zh ? "终身" : "Lifetime", zh ? "送终身" : "Give it for life"],
  ];
  const why = (code: string) => (code === "full" ? (zh ? "终身的 5 个已经都给出去了" : "All 5 lifetime ones are taken") : code === "life" ? (zh ? "已经是终身 VIP 了" : "Already VIP for life") : undefined);
  const give = () => void run("/admin/members", { uid, ...(how === "life" ? { life: true } : { months: Number(how) }), note: note.trim() }, done(zh ? `${name} 现在是 VIP 了` : `${name} is a VIP now`), why);
  const end = () => {
    if (!sure) return setSure(true);
    void run("/admin/members", { uid, end: true }, done(zh ? `${name} 的 VIP 结束了` : `${name}'s VIP has ended`), why);
  };
  return (
    <div className="adm-asked">
      <p>
        {life
          ? zh
            ? "TA 已经是终身 VIP 了。"
            : "They're VIP for life already."
          : running?.until
            ? zh
              ? `现在的 VIP 到 ${dayText(running.until, lang)}，再送就往后加。`
              : `Their VIP runs until ${dayText(running.until, lang)}. More is added to the end.`
            : zh
              ? "VIP 能用所有 AI 功能，名字旁边有皇冠。"
              : "VIPs get every AI feature, and a crown by their name."}
        {running && (running.source === "stripe" || running.note) && <small>{[`${tierName(running.tier, lang)}${running.source === "stripe" ? " · Stripe" : ""}`, running.note].filter(Boolean).join(" · ")}</small>}
      </p>
      {!life && (
        <>
          <div className="seg" role="group" aria-label={zh ? "送多久" : "How long"}>
            {HOWS.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={how === k} onClick={() => (sfx.tap(), setHow(k))} disabled={k === "life" && a.lifeLeft === 0}>
                {label}
              </button>
            ))}
          </div>
          {how === "life" && <p className="adm-note">{zh ? `终身一共 ${LIFE_SLOTS} 个，还剩 ${a.lifeLeft} 个。` : `${a.lifeLeft} of ${LIFE_SLOTS} lifetime ones left.`}</p>}
          <label className="field">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={zh ? "备注，只有你看得到，可以不填" : "A note for yourself, if you like"} aria-label={zh ? "备注" : "Note"} maxLength={120} />
          </label>
          <Button block icon={Crown} busy={busy} onClick={give}>
            {HOWS.find(([k]) => k === how)![2]}
          </Button>
        </>
      )}
      {running && (
        <div className="adm-act">
          <Button tone={sure ? "danger" : "quiet"} block busy={busy} onClick={end}>
            {sure ? (zh ? "确定结束" : "Yes, end it") : zh ? "结束 TA 的 VIP" : "End their VIP"}
          </Button>
          {running.source === "stripe" && <small>{zh ? "这是付了钱的：订阅会马上停掉，退款在 Stripe 里退。" : "This one is paid: the subscription stops at once. Refunds are made in Stripe."}</small>}
        </div>
      )}
    </div>
  );
}
