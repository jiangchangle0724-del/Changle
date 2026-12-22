import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { GAMES } from "../games/registry";
import type { Lang, T } from "../i18n";
import { api } from "../lib/api";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";

const metrics = {
  visit: { zh: "访问", en: "Visits" },
  start: { zh: "开局", en: "Starts" },
  again: { zh: "再来一局", en: "Replays" },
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
type EventName = keyof typeof metrics;
/** "step": how far people get inside a tool on its own address (worker/tool.ts); it has its own list below. */
type Total = { day: string; e: EventName | "step"; n: number };
type Report = {
  today: string;
  totals: Total[];
  rows: (Total & { i: string; m: "one" | "net" | "tv" | "-"; s: string })[];
  /** each step's whole count, however long ago (a server from before this has none) */
  steps?: { i: string; n: number }[];
};

function summarize({ today, totals, rows, steps = [] }: Report) {
  // Use the server's Vancouver calendar dates. Subtracting hours in local time would cross DST.
  const first = new Date(today);
  first.setUTCDate(first.getUTCDate() - 6);
  const week = first.toISOString().slice(0, 10);
  const counts = () => ({ visit: 0, start: 0, again: 0, join: 0, share: 0, pay: 0 });
  const now = counts(), recent = counts(), prior = counts();
  for (const { day, e, n } of totals) {
    if (e === "step") continue;
    if (day === today) now[e] += n;
    (day >= week ? recent : prior)[e] += n;
  }
  const starts = new Map<string, { total: number; one: number; net: number; tv: number }>();
  const visits = new Map<string, number>();
  const stepped = new Map<string, number>();
  for (const { day, e, i, m, s, n } of rows) {
    if (day < week) continue;
    if (e === "visit") visits.set(s, (visits.get(s) ?? 0) + n);
    if (e === "step") stepped.set(i, (stepped.get(i) ?? 0) + n);
    if (e === "start") {
      const game = starts.get(i) ?? { total: 0, one: 0, net: 0, tv: 0 };
      game.total += n;
      if (m !== "-") game[m] += n;
      starts.set(i, game);
    }
  }
  return {
    periods: [now, recent, prior],
    games: [...starts].sort((a, b) => b[1].total - a[1].total).slice(0, 10),
    traffic: [...visits].sort((a, b) => b[1] - a[1]),
    steps: steps.map(({ i, n }) => ({ id: i, recent: stepped.get(i) ?? 0, whole: n })),
  };
}

const muted = { color: "var(--color-text-2)", fontSize: "var(--text-xs)" };
const accent = { color: "var(--gel)", fontWeight: 800 };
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

function Breakdown({ report, lang }: { report: Report; lang: Lang }) {
  const zh = lang === "zh";
  const { periods, games, traffic, steps } = useMemo(() => summarize(report), [report]);
  const percent = new Intl.NumberFormat(zh ? "zh-CN" : "en-CA", { style: "percent", maximumFractionDigits: 1 });
  const heading = { fontSize: "var(--text-md)", marginTop: "var(--space-4)", marginBottom: "var(--space-2)" };
  return (
    <>
      <NumbersTable headings={zh ? ["次数", "今天", "近 7 天", "前 7 天"] : ["Activity", "Today", "Last 7 days", "Prior 7 days"]} highlight={2}>
        {(Object.keys(metrics) as EventName[]).map((e) => (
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
              <th scope="row" style={label}>{GAMES.find((game) => game.id === id)?.name[lang] ?? (id === "other" ? sources.other[lang] : id)}</th>
              <td style={accent}>{g.total}</td><td>{g.one}</td><td>{g.net}</td><td>{g.tv}</td>
            </tr>
          ))}
        </NumbersTable>
      ) : <p style={muted}>{zh ? "这 7 天还没有开局。" : "No games started in the last 7 days."}</p>}

      <h3 style={heading}>{zh ? "访问来源 · 近 7 天" : "Visits by source · Last 7 days"}</h3>
      {traffic.length ? (
        <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "var(--space-2)", margin: 0 }}>
          {traffic.map(([source, n]) => (
            <div key={source} style={{ display: "contents" }}>
              <dt>{(sources[source] ?? sources.other)[lang]}</dt>
              <dd className="row" style={{ margin: 0, gap: "var(--space-3)" }}>
                <span aria-hidden="true" style={{ flex: 1, background: "var(--color-raised)", borderRadius: "var(--r-pill)" }}>
                  <span style={{ display: "block", height: "var(--space-2)", width: `${(n / periods[1].visit) * 100}%`, borderRadius: "var(--r-pill)", background: "var(--gel)" }} />
                </span>
                {n}
              </dd>
            </div>
          ))}
        </dl>
      ) : <p style={muted}>{zh ? "这 7 天还没有访问。" : "No visits in the last 7 days."}</p>}

      {steps.length > 0 && (
        <>
          <h3 style={heading}>{zh ? "工具里走到哪一步" : "Steps inside tools"}</h3>
          <NumbersTable headings={zh ? ["步子", "近 7 天", "一共"] : ["Step", "Last 7 days", "In all"]} highlight={2}>
            {steps.map(({ id, recent, whole }) => (
              <tr key={id}>
                <th scope="row" style={label}>{id}</th>
                <td>{recent}</td>
                <td style={accent}>{whole}</td>
              </tr>
            ))}
          </NumbersTable>
        </>
      )}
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
