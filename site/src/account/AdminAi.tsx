import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { AdminEvents } from "./AdminEvents";

type Report = {
  microUsd: number;
  capUsd: number;
  uses: number;
  flags: { at: number; zh: string; en: string }[];
};

export function AdminEventsWithAi() {
  return <><AdminEvents /><AdminAi /></>;
}

export function AdminAi() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setReport(null);
    setFailed(false);
    try {
      setReport(await api<Report>("/admin/ai"));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const when = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", {
    timeZone: "America/Vancouver", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
  const usd = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  const muted = { color: "var(--color-text-2)", fontSize: "var(--text-sm)" };
  return (
    <section id="admin-ai" aria-labelledby="ai-title" className="tabular" data-copy-off
      style={{ background: "var(--color-surface)", borderRadius: "var(--r-panel)", boxShadow: "var(--shadow-flat)", padding: "var(--pad-card)", lineHeight: "var(--leading)" }}>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: "var(--space-2)" }}>
        <h2 id="ai-title" className="display" style={{ fontSize: "var(--text-lg)" }}>AI</h2>
        {report && <Button tone="icon" icon={RefreshCw} label={zh ? "刷新 AI 数据" : "Refresh AI activity"} onClick={load} />}
      </div>
      {failed ? (
        <EmptyState tone="error" title={zh ? "AI 数据没加载出来" : "Couldn't load AI activity"} body={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: load }} />
      ) : !report ? (
        <Skeleton lang={lang} lines={3} height="var(--space-6)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
      ) : (
        <>
          <p style={muted}>{zh ? "本月支出 / 上限（美元）" : "Month to date / cap (USD)"}</p>
          <strong>{usd.format(report.microUsd / 1_000_000)} / {usd.format(report.capUsd)}</strong>
          <p>{zh ? `今天出题 ${report.uses} 次` : `Deals today · ${report.uses}`} <span style={muted}>({zh ? "温哥华时间" : "Vancouver time"})</span></p>
          <details style={{ marginTop: "var(--space-2)" }}>
            <summary style={{ minHeight: "var(--tap)", lineHeight: "var(--tap)", cursor: "pointer" }}>
              {zh ? "最近的举报" : "Recent reports"} · {report.flags.length}
            </summary>
            {!report.flags.length && <p style={muted}>{zh ? "还没有人举报题卡。" : "No cards reported yet."}</p>}
            {report.flags.map((flag, i) => (
              <article key={i} style={{ paddingBlock: "var(--space-2)", borderTop: "1px solid var(--color-line)", overflowWrap: "anywhere" }}>
                <time style={muted} dateTime={new Date(flag.at).toISOString()}>{when.format(flag.at)}</time>
                <p lang="zh-CN">{flag.zh}</p>
                <p lang="en">{flag.en}</p>
              </article>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
