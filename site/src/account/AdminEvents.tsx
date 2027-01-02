import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type PointerEvent, type ReactNode } from "react";
import { GAMES } from "../games/registry";
import type { Lang, T } from "../i18n";
import { api } from "../lib/api";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";

const metrics = {
  visit: { zh: "访问", en: "Visits" },
  start: { zh: "开局", en: "Starts" },
  again: { zh: "再来一局", en: "Replays" },
  // (part of the line above: they went on to another game from 下一道, games/NextUp.tsx)
  next: { zh: "其中点「下一道」", en: "of those, Next up" },
  join: { zh: "入桌", en: "Joins" },
  share: { zh: "分享", en: "Shares" },
  pay: { zh: "付款", en: "Payments" },
};
const sources: Record<string, T> = {
  xhs: { zh: "小红书", en: "Xiaohongshu" },
  wx: { zh: "微信", en: "WeChat" },
  qr: { zh: "二维码", en: "QR code" },
  poster: { zh: "海报", en: "Poster" },
  venue: { zh: "活动现场", en: "Venue" },
  friend: { zh: "朋友推荐", en: "Friend" },
  search: { zh: "搜索引擎", en: "Search" },
  internal: { zh: "站内链接", en: "Internal link" },
  direct: { zh: "直接访问", en: "Direct" },
  other: { zh: "其他", en: "Other" },
};
/** Tools that aren't in the games' registry, by the id they count under. */
const tools: Record<string, T> = {
  when: { zh: "约时间", en: "When Works" },
  eat: { zh: "随便", en: "Whatever's Fine" },
  split: { zh: "两清", en: "All Square" },
  // (its three examples, and the lesson given on one of them: split/newcomers.ts)
  "split-try": { zh: "两清 · 示例账本", en: "All Square · Examples" },
  "split-lesson": { zh: "两清 · 跟着手指学", en: "All Square · The lesson" },
  jian: { zh: "见山", en: "Worth the Climb" },
  wish: { zh: "许愿罐", en: "The Wish Jar" },
  // (a game's level of the day, which a friend's link leads straight to: games/hide-crowd/src/client/track.ts)
  "hide-today": { zh: "藏在人群里 · 今日一关", en: "Hide in the Crowd · Today" },
  // (the third way to play 我从来没有, each round of it: games/WhoDecks.tsx, online/games/NetWho.tsx)
  "prompts-who": { zh: "我从来没有 · 谁干的", en: "Never Have I Ever · Who Did It" },
  // (你画我猜's drawings that are sent as links: party/draw/friend/send.ts)
  "draw-friend": { zh: "画给朋友猜", en: "Draw for a friend" },
  // (你画我猜 with everyone drawing at once: party/draw/pass)
  "draw-pass": { zh: "传画", en: "Pass It On" },
  // (would you like an account? account/ThirdTime.tsx)
  third: { zh: "第三次来，问要不要注册", en: "Third visit: an account?" },
};
/** whose toy stands for it, where that isn't its own id */
const toys: Record<string, string> = { "split-try": "split", "split-lesson": "split", "hide-today": "hide", "prompts-who": "bag-left", third: "king" };
const toy = (id: string) => toys[id] ?? id;
/** What people do in a tool, in order. One that counts any of the three in the middle gets its steps shown (grow-C1-events.md). */
const steps = {
  start: { zh: "建了", en: "Made" },
  open: { zh: "朋友点开", en: "Opened" },
  fill: { zh: "填好", en: "Filled in" },
  set: { zh: "定了", en: "Settled" },
  share: { zh: "发出去", en: "Passed on" },
};
/** One that says them in words of its own, and shows only these, in this order. (The jar's `start`: whoever came to the site by its page.) */
const own: Record<string, Partial<Record<StepName, T>>> = {
  wish: {
    start: { zh: "先到这一页", en: "Came here first" },
    open: steps.open,
    fill: { zh: "点亮了星星", en: "Lit a star" },
    set: { zh: "许了愿", en: "Made a wish" },
    share: steps.share,
  },
  "hide-today": {
    start: { zh: "玩了几次", en: "Goes" },
    share: { zh: "发给朋友", en: "Sent to a friend" },
    open: { zh: "朋友点开", en: "Opened by one" },
    fill: { zh: "朋友过关了", en: "Got through" },
    set: { zh: "比发的人快", en: "And quicker" },
  },
  "split-try": {
    open: { zh: "点开示例", en: "Opened one" },
    fill: { zh: "动手改了", en: "Changed it" },
    set: { zh: "去开自己的", en: "On to their own" },
  },
  "split-lesson": {
    open: { zh: "开始学", en: "Began" },
    fill: { zh: "学完了", en: "Finished" },
    set: { zh: "去开自己的", en: "On to their own" },
  },
  "draw-friend": {
    open: steps.open,
    fill: { zh: "猜完了", en: "Guessed it" },
    set: { zh: "画好一幅", en: "Drew one" },
    share: steps.share,
  },
  third: {
    open: { zh: "问了", en: "Asked" },
    fill: { zh: "去注册了", en: "Went to sign up" },
  },
};
/** The steps a tool on its own address counts ("<tool>-<step>", worker/tool.ts), in order. One that isn't here shows its id, last. */
const inner: Record<string, T> = {
  // 见山's rooms, as its front page has them
  "jian-mate": { zh: "进了正缘画像", en: "Opened the portrait" },
  "jian-mate-done": { zh: "看到画像", en: "Saw the portrait" },
  "jian-mate-back": { zh: "做了背影图", en: "Painted them from behind" },
  "jian-bazi": { zh: "进了命盘", en: "Opened the birth chart" },
  // (and from there to the reading, or to the portrait)
  "jian-bazi-done": { zh: "排完命盘", en: "Finished the chart" },
  "jian-coins": { zh: "进了问卦", en: "Opened the coins" },
  "jian-coins-done": { zh: "问到一卦", en: "Got an answer" },
  "jian-cards": { zh: "进了抽牌", en: "Opened the cards" },
  "jian-cards-done": { zh: "牌翻开了", en: "Turned their cards" },
  "jian-mirror": { zh: "进了照镜子", en: "Opened the mirror" },
  "jian-mirror-done": { zh: "照完一面", en: "Got a result there" },
  // and its mountain
  "jian-done": { zh: "画成了", en: "Mountain drawn" },
  "jian-hit": { zh: "一眼认出自己", en: "Knew their lines at once" },
  "jian-wrong": { zh: "第一次挑错", en: "Picked wrong the first time" },
  "jian-hit2": { zh: "重写后认出", en: "Knew them once rewritten" },
  "jian-miss": { zh: "重写后还是挑错", en: "Picked wrong again" },
  "jian-claude": { zh: "让 Claude 写了", en: "Claude wrote" },
  "jian-poster": { zh: "做成一张图", en: "Made a picture" },
};
/** A step whose share tells more than its number: of it and this other one, how many were it. */
const against: Record<string, string> = { "jian-hit": "jian-wrong" };
type MetricName = keyof typeof metrics;
type EventName = Exclude<MetricName, "next">;
type StepName = keyof typeof steps;
/** "step": how far people get inside a tool on its own address (worker/tool.ts); it has its own list below. */
type Total = { day: string; e: EventName | StepName | "step"; n: number };
type Report = {
  today: string;
  totals: Total[];
  rows: (Total & { i: string; m: "one" | "net" | "tv" | "-"; s: string })[];
  /** each step's whole count, however long ago (a server from before this has none) */
  steps?: { i: string; n: number }[];
};

const order = Object.keys(inner);
const place = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);

function summarize({ today, totals, rows, steps: inside = [] }: Report) {
  // Use the server's Vancouver calendar dates. Subtracting hours in local time would cross DST.
  const first = new Date(today);
  first.setUTCDate(first.getUTCDate() - 6);
  const week = first.toISOString().slice(0, 10);
  const counts = () => ({ visit: 0, start: 0, again: 0, next: 0, join: 0, share: 0, pay: 0 });
  const now = counts(), recent = counts(), prior = counts();
  for (const { day, e, n } of totals) {
    if (e === "open" || e === "fill" || e === "set" || e === "step") continue; // a tool's own steps: their place is further down
    if (day === today) now[e] += n;
    (day >= week ? recent : prior)[e] += n;
  }
  // the 14 days, oldest first, today last
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.parse(today) - (13 - i) * 86_400_000).toISOString().slice(0, 10));
  const daily = (e: EventName) => days.map((day) => totals.reduce((n, t) => (t.day === day && t.e === e ? n + t.n : n), 0));
  const starts = new Map<string, { total: number; one: number; net: number; tv: number }>();
  const visits = new Map<string, number>();
  const stepped = new Map<string, number>();
  const walks = new Map<string, Record<StepName, number>>();
  for (const { e, i } of rows) if (e === "open" || e === "fill" || e === "set") walks.set(i, { start: 0, open: 0, fill: 0, set: 0, share: 0 });
  for (const { day, e, i, m, s, n } of rows) {
    if (e === "again" && i === "next") {
      if (day === today) now.next += n;
      (day >= week ? recent : prior).next += n;
    }
    if (day < week) continue;
    const walk = walks.get(i);
    // made again with the same people is made, too
    const step = e === "again" || (e === "visit" && i in own) ? "start" : e;
    if (walk && step in walk) walk[step as StepName] += n;
    if (e === "visit") visits.set(s, (visits.get(s) ?? 0) + n);
    if (e === "step") stepped.set(i, (stepped.get(i) ?? 0) + n);
    if (e === "start") {
      const game = starts.get(i) ?? { total: 0, one: 0, net: 0, tv: 0 };
      game.total += n;
      if (m !== "-") game[m] += n;
      starts.set(i, game);
    }
  }
  const insides = new Map<string, { id: string; recent: number; whole: number }[]>();
  for (const { i, n } of [...inside].sort((a, b) => place(a.i) - place(b.i))) {
    const tool = i.split("-")[0];
    insides.set(tool, [...(insides.get(tool) ?? []), { id: i, recent: stepped.get(i) ?? 0, whole: n }]);
  }
  return {
    days,
    daily,
    periods: [now, recent, prior],
    games: [...starts].sort((a, b) => b[1].total - a[1].total).slice(0, 10),
    traffic: [...visits].sort((a, b) => b[1] - a[1]),
    inside: [...insides],
    walks: [...walks].filter(([, walk]) => Object.values(walk).some(Boolean)).sort((a, b) => b[1].start - a[1].start),
  };
}

const muted = { color: "var(--color-text-2)", fontSize: "var(--text-xs)" };
const accent = { color: "var(--gel)", fontWeight: 800 };
const apart = { paddingInlineStart: "var(--space-3)", whiteSpace: "nowrap" } as const;
const label = { textAlign: "left", fontWeight: 600, paddingBlock: "var(--space-1)" } as const;

function NumbersTable({ headings, highlight, children }: { headings: string[]; highlight: number; children: ReactNode }) {
  return (
    <table style={{ width: "100%", textAlign: "right", borderSpacing: 0, overflowWrap: "anywhere" }}>
      <thead style={muted}>
        <tr>{headings.map((name, i) => (
          <th key={name} scope="col" style={i === 0 ? label : i === highlight ? accent : undefined}>{name}</th>
        ))}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

/** A bar each, as long as its share of `of`; `note` stands after the number. */
function Bars({ rows, of }: { rows: { key: string; name: string; n: number; note?: string }[]; of: number }) {
  return (
    // the numbers have a column of their own, so every bar has the same length to fill
    <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", alignItems: "center", gap: "var(--space-2) var(--space-3)", margin: 0 }}>
      {rows.map(({ key, name, n, note }) => (
        <div key={key} style={{ display: "contents" }}>
          <dt>{name}</dt>
          <dd aria-hidden="true" style={{ margin: 0, background: "var(--color-raised)", borderRadius: "var(--r-pill)" }}>
            <span style={{ display: "block", height: "var(--space-2)", width: `${of ? (n / of) * 100 : 0}%`, borderRadius: "var(--r-pill)", background: "var(--gel)" }} />
          </dd>
          <dd style={{ margin: 0 }}>{n}{note && <span style={muted}> · {note}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One thing counted: today's number, its fourteen days as bars, this week beside last. A finger along the bars reads each day. */
function Daily({ name, lang, days, counts, week, before }: { name: string; lang: Lang; days: string[]; counts: number[]; week: number; before: number }) {
  const zh = lang === "zh";
  const last = days.length - 1;
  const [at, setAt] = useState(last);
  const most = Math.max(1, ...counts);
  const pick = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(last, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * days.length))));
  };
  const num = new Intl.NumberFormat(zh ? "zh-CN" : "en-CA");
  const day = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { month: "short", day: "numeric", weekday: "short", timeZone: "UTC" });
  const change = before ? Math.round(((week - before) / before) * 100) : null;
  return (
    <div className="num-tile">
      <p className="num-name">
        {name}
        <span>{at === last ? (zh ? "今天" : "Today") : day.format(new Date(days[at]))}</span>
      </p>
      <strong className="num-big">{num.format(counts[at])}</strong>
      <div
        className="num-bars"
        role="img"
        aria-label={zh ? `${name}，近 14 天：${counts.join("、")}` : `${name}, last 14 days: ${counts.join(", ")}`}
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={() => setAt(last)}
        onPointerUp={(e) => e.pointerType !== "mouse" && setAt(last)}
        onPointerCancel={() => setAt(last)}
      >
        {counts.map((n, i) => (
          <i key={days[i]} className={i === at ? "is-on" : undefined} style={{ height: `${n ? Math.max(6, (n / most) * 100) : 0}%` }} />
        ))}
      </div>
      <p className="num-week">
        {zh ? "近 7 天 " : "7 days "}
        <b>{num.format(week)}</b>
        <span>{change === null ? (zh ? "前 7 天没有" : "None the week before") : change === 0 ? (zh ? "和上周一样" : "Same as last week") : zh ? `比上周${change > 0 ? "多" : "少"} ${Math.abs(change)}%` : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)}% on last week`}</span>
      </p>
    </div>
  );
}

function Breakdown({ report, lang }: { report: Report; lang: Lang }) {
  const zh = lang === "zh";
  const { days, daily, periods, games, traffic, walks, inside } = useMemo(() => summarize(report), [report]);
  const [allGames, setAllGames] = useState(false);
  const nameOf = (id: string) => GAMES.find((game) => game.id === id)?.name[lang] ?? tools[id]?.[lang] ?? (id === "other" ? sources.other[lang] : id);
  const percent = new Intl.NumberFormat(zh ? "zh-CN" : "en-CA", { style: "percent", maximumFractionDigits: 1 });
  const heading = { fontSize: "var(--text-md)", marginTop: "var(--space-4)", marginBottom: "var(--space-2)" };
  const shown = allGames ? games : games.slice(0, 5);
  const every = (
    <>
      <NumbersTable headings={zh ? ["次数", "今天", "近 7 天", "前 7 天"] : ["Activity", "Today", "Last 7 days", "Prior 7 days"]} highlight={2}>
        {(Object.keys(metrics) as MetricName[]).map((e) => (
          <tr key={e}>
            <th scope="row" style={label}>{metrics[e][lang]}</th>
            {periods.map((counts, i) => <td key={i} style={i === 1 ? accent : undefined}>{counts[e]}</td>)}
          </tr>
        ))}
        <tr>
          <th scope="row" style={label}>{zh ? "再玩 ÷ 开局" : "Replays ÷ starts"}</th>
          {periods.map(({ again, start }, i) => <td key={i} style={i === 1 ? accent : undefined}>{start ? percent.format(again / start) : "—"}</td>)}
        </tr>
      </NumbersTable>

      <h3 style={heading}>{zh ? "开局前 10 名 · 近 7 天" : "Top 10 by starts · Last 7 days"}</h3>
      {games.length ? (
        <NumbersTable headings={zh ? ["游戏", "合计", "单机", "联机", "大屏"] : ["Game", "Total", "One phone", "Online", "TV"]} highlight={1}>
          {games.map(([id, g]) => (
            <tr key={id}>
              <th scope="row" style={label}>{nameOf(id)}</th>
              <td style={accent}>{g.total}</td><td>{g.one}</td><td>{g.net}</td><td>{g.tv}</td>
            </tr>
          ))}
        </NumbersTable>
      ) : <p style={muted}>{zh ? "这 7 天还没有开局。" : "No games started in the last 7 days."}</p>}
    </>
  );
  return (
    <>
      <div className="num-tiles">
        {(["visit", "start", "join", "share"] as const).map((e) => (
          <Daily key={e} name={metrics[e][lang]} lang={lang} days={days} counts={daily(e)} week={periods[1][e]} before={periods[2][e]} />
        ))}
      </div>

      {games.length > 0 && (
        <>
          <h3 style={heading}>{zh ? "最近 7 天玩得最多的" : "Played most, last 7 days"}</h3>
          <ol className="num-games">
            {shown.map(([id, g]) => (
              <li key={id}>
                {GAMES.some((game) => game.id === id) || id in tools ? <Art name={toy(id)} /> : <span />}
                <span className="num-game">{nameOf(id)}</span>
                <span className="num-bar" aria-hidden="true">
                  <i style={{ width: `${(g.total / games[0][1].total) * 100}%` }} />
                </span>
                <b>{g.total}</b>
              </li>
            ))}
          </ol>
          {games.length > 5 && (
            <button type="button" className="link-btn" onClick={() => setAllGames((v) => !v)}>
              {allGames ? (zh ? "收起" : "Fewer") : zh ? `再看 ${games.length - 5} 个` : `${games.length - 5} more`}
            </button>
          )}
        </>
      )}

      {walks.map(([id, walk]) => {
        // how many of those at the step it depends on got this far
        const share = (n: number, of: number, zhOf: string, enOf: string) => (of ? (zh ? `${zhOf} ${percent.format(n / of)}` : `${percent.format(n / of)} ${enOf}`) : undefined);
        const words = own[id] ?? steps;
        const notes: Partial<Record<StepName, string>> = id in own ? {} : { fill: share(walk.fill, walk.open, "点开的", "of opened"), set: share(walk.set, walk.start, "建了的", "of made") };
        return (
          <div key={id}>
            <h3 style={heading}>{nameOf(id)}{zh ? "，走到哪一步 · 近 7 天" : ", step by step · Last 7 days"}</h3>
            <Bars of={Math.max(...Object.values(walk))} rows={(Object.keys(words) as StepName[]).map((step) => ({ key: step, name: words[step]![lang], n: walk[step], note: notes[step] }))} />
          </div>
        );
      })}

      <h3 style={heading}>{zh ? "访问来源 · 近 7 天" : "Visits by source · Last 7 days"}</h3>
      {traffic.length ? (
        <Bars of={periods[1].visit} rows={traffic.map(([source, n]) => ({ key: source, name: (sources[source] ?? sources.other)[lang], n }))} />
      ) : <p style={muted}>{zh ? "这 7 天还没有访问。" : "No visits in the last 7 days."}</p>}

      {inside.map(([tool, rows]) => {
        const of = (id: string, column: "recent" | "whole") => {
          const [n, other] = [id, against[id]].map((one) => rows.find((row) => row.id === one)?.[column] ?? 0);
          return `${n}${id in against && n + other ? ` · ${percent.format(n / (n + other))}` : ""}`;
        };
        return (
          <div key={tool}>
            <h3 style={heading}>{nameOf(tool)}{zh ? "，走到哪一步" : ", step by step"}</h3>
            <NumbersTable headings={zh ? ["步子", "近 7 天", "一共"] : ["Step", "Last 7 days", "In all"]} highlight={2}>
              {rows.map(({ id }) => (
                <tr key={id}>
                  <th scope="row" style={label}>{inner[id]?.[lang] ?? id}</th>
                  <td style={apart}>{of(id, "recent")}</td>
                  <td style={{ ...accent, ...apart }}>{of(id, "whole")}</td>
                </tr>
              ))}
            </NumbersTable>
          </div>
        );
      })}

      <details className="num-all">
        <summary>{zh ? "全部数字" : "Every number"}</summary>
        {every}
      </details>
    </>
  );
}

export function AdminEvents() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [data, setData] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    setData(null);
    try {
      setData(await api<Report>("/admin/events?days=14"));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <section id="admin-events" aria-labelledby="numbers-title" data-copy-off className="tabular"
      style={{ background: "var(--color-surface)", borderRadius: "var(--r-panel)", boxShadow: "var(--shadow-flat)", padding: "var(--pad-card)", fontSize: "var(--text-sm)", lineHeight: "var(--leading)" }}>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: "var(--space-2)" }}>
        <div>
          <h2 id="numbers-title" className="display" style={{ fontSize: "var(--text-lg)" }}>
            {zh ? "数据" : "Numbers"} <span lang={zh ? "en" : "zh-CN"} style={{ ...muted, fontSize: "var(--text-sm)" }}>· {zh ? "Numbers" : "数据"}</span>
          </h2>
          {data && <p style={muted}>{zh ? "温哥华时间" : "Vancouver time"} · {data.today}</p>}
        </div>
        {data && <Button tone="icon" icon={RefreshCw} label={zh ? "刷新数据" : "Refresh numbers"} onClick={load} />}
      </div>
      {failed ? (
        <EmptyState tone="error" title={zh ? "数据没加载出来" : "Couldn't load the numbers"} body={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: load }} />
      ) : !data ? (
        <Skeleton lang={lang} lines={7} height="var(--space-6)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
      ) : data.totals.length ? (
        <Breakdown report={data} lang={lang} />
      ) : <EmptyState title={zh ? "近 14 天暂无数据" : "No activity in the last 14 days"} body={zh ? "有人访问或开局后，刷新就能看到。" : "Refresh after a visit or game start to see it here."} />}
      <p style={{ ...muted, marginTop: "var(--space-4)" }}>
        {zh ? "只计次数，不记录姓名或设备，不计入本站的自动化测试。" : "Counts only. We record no names or device IDs and exclude our own test bots."}
      </p>
    </section>
  );
}
