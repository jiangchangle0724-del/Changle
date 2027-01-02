import { Check, ClipboardCopy, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { GAME_BY_ID, GAMES, type GameId } from "../games/registry";
import type { Lang, T } from "../i18n";
import { api } from "../lib/api";
import { copyText } from "../lib/clipboard";
import { parse } from "../router";
import { useStore } from "../store";
import { titleOf } from "../titles";
import { Art } from "../ui/Art";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";

type Trouble = { id: string; k: string; m: string; s: string; w: Record<string, number>; b: Record<string, number>; v: Record<string, number>; first: number; last: number; days: number[] };
type Report = { problems: Trouble[]; late: number };

const KINDS: Record<string, T> = {
  freeze: { zh: "卡住了好几秒", en: "The page stood still" },
  killed: { zh: "页面被手机关掉了（多半是内存不够）", en: "The phone closed the page (most likely out of memory)" },
  webgl: { zh: "3D 画面没了", en: "The 3D picture was lost" },
  screen: { zh: "这一屏打不开，出现了「这里出了点问题」", en: "A screen broke, and said so" },
  copy: { zh: "有人把网站搬到了这个网址。打开它的人都自动回到了 changle.ca", en: "Somebody put a copy of the site up here. Whoever opened it was brought back to changle.ca" },
};

/** Where it was, as people call it: the page's address without a table's code (lib/oopsSend.ts, where). */
function placeOf(w: string, lang: Lang): { name: string; game?: GameId } {
  const zh = lang === "zh";
  const [a, b] = w.split("/");
  const game = a === "g" ? GAMES.find((g) => g.slug === b) : a === "t" || a === "tv" ? GAME_BY_ID[b as GameId] : undefined;
  const at = a === "t" ? (zh ? "联机桌" : "online table") : a === "tv" ? (zh ? "大屏" : "big screen") : "";
  if (game) return { game: game.id, name: at ? `${game.name[lang]} · ${at}` : game.name[lang] };
  if (at) return { name: at };
  // (见山 is on an address of its own, and tells through its own server: worker/tool.ts)
  if (a === "jian") return { name: titleOf({ kind: "jian" }, lang).split(" · ")[0] };
  return { name: w === "home" ? (zh ? "首页" : "Home") : titleOf(parse(`/${w}`, ""), lang).split(" · ")[0] };
}
const most = (names: Record<string, number>) => Object.entries(names).sort((x, y) => y[1] - x[1]);
const sum = (ns: number[]) => ns.reduce((x, y) => x + y, 0);

/**
 * 后台 · 数据: what went wrong on people's pages in the last two weeks (worker/oops.ts), the latest first. Nobody
 * has to describe it: one tap copies all there is to know, ready for the chat that looks after that game.
 */
export function AdminOops() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setReport(await api<Report>("/admin/oops"));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const when = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { timeZone: "America/Vancouver", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const what = (p: Trouble) => KINDS[p.k]?.[lang] ?? (zh ? "代码出错" : "An error in the code");
  const list = (names: Record<string, number>, name = (x: string) => x) => most(names).map(([x, n]) => `${name(x)} ×${n}`).join(zh ? "，" : ", ");

  /** everything there is to know about one of them */
  const told = (p: Trouble) => [
    `${zh ? "哪里" : "Where"}: ${list(p.w, (w) => `${placeOf(w, lang).name} (/${w})`)}`,
    `${zh ? "什么" : "What"}: ${what(p)}`,
    `${zh ? "多少次" : "How often"}: ${zh ? `近 14 天 ${sum(p.days)} 次，第一次 ${when.format(p.first)}，最近 ${when.format(p.last)}（温哥华时间）` : `${sum(p.days)} in 14 days, first ${when.format(p.first)}, last ${when.format(p.last)} (Vancouver)`}`,
    `${zh ? "什么手机" : "Browsers"}: ${list(p.b)}`,
    `${zh ? "哪几版" : "Versions"}: ${list(p.v)}`,
    `${p.k === "copy" ? (zh ? "网址" : "Address") : zh ? "原话" : "Message"}: ${p.m}`,
    ...(p.s ? [p.s] : []),
  ];
  const SOURCE = zh ? "（对照源码：在 site/ 里跑 node scripts/where.mjs \"上面任意一行\"）" : "(to see the source: in site/, node scripts/where.mjs \"any line above\")";
  /** what to do about a copy of the site, which nobody here can put right */
  const TAKEN = zh ? "请看看那个网址是谁的、放在哪家服务商，留好证据，找到举报入口，写一封下架信的草稿给我看。先别发。" : "Please find out whose address that is and who hosts it, keep the evidence, find where to report it, and draft a takedown letter for me. Don't send anything yet.";
  const give = async (lines: string[]) => toast((await copyText(lines.join("\n"))) ? (zh ? "复制好了，发给管这个的对话" : "Copied. Paste it to the chat that looks after this") : zh ? "没复制上，再试一次" : "That didn't copy. Please try again");
  const copy = (p: Trouble) => give([zh ? "【changle.ca 自动记录的出错】" : "[An error changle.ca recorded by itself]", ...told(p), ...(p.s ? [SOURCE] : []), p.k === "copy" ? TAKEN : zh ? "请找到原因修好，补上测试，上线后告诉我。" : "Please find the cause, fix it, add a test, and tell me when it is live."]);
  /** all of them in one go: he needn't know which chat looks after which */
  const copyAll = (all: Trouble[]) =>
    give([
      zh ? `【changle.ca 自动记录的出错，一共 ${all.length} 种】` : `[${all.length} kinds of errors changle.ca recorded by itself]`,
      ...all.flatMap((p, i) => ["", `${i + 1}.`, ...told(p)]),
      "",
      SOURCE,
      zh ? "请一条一条找到原因修好，补上测试，上线后告诉我。哪条归别的对话管，告诉我发给谁。" : "Please find the cause of each, fix it, add a test, and tell me when it is live. If one belongs to another chat, tell me which.",
      ...(all.some((p) => p.k === "copy") ? [(zh ? "网站被人搬走的那几条：" : "Where a copy of the site was put up: ") + TAKEN] : []),
    ]);
  const fixed = async (p: Trouble) => {
    setBusy(p.id);
    try {
      setReport(await api<Report>("/admin/oops/fixed", { body: { id: p.id } }));
    } catch {
      toast(zh ? "没成功，再试一次" : "That didn't work. Please try again.");
    } finally {
      setBusy("");
    }
  };

  return (
    <section id="adm-oops" className="oops" aria-labelledby="oops-title" data-copy-off>
      <h2 id="oops-title" className="adm-h">{zh ? "出错" : "Trouble"}</h2>
      {failed ? (
        <EmptyState tone="error" title={zh ? "没加载出来" : "Couldn't load it"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void load() }} />
      ) : !report ? (
        <Skeleton lang={lang} lines={3} height="var(--space-6)" />
      ) : (
        <>
          <p className="adm-none">
            {report.problems.length
              ? zh ? "大家的页面自己报来的，不知道是谁。复制一条，发给管那个游戏的对话；修好了点「修好了」，再出现还会回来。" : "Told by people's pages by themselves, without saying whose. Copy one to the chat that looks after that game. Mark it fixed when it is; it comes back if it happens again."
              : zh ? "近 14 天没有人的页面出错。" : "Nobody's page broke in the last 14 days."}
          </p>
          {report.problems.length > 1 && (
            <Button block icon={ClipboardCopy} onClick={() => void copyAll(report.problems)}>
              {zh ? `${report.problems.length} 条一起复制` : `Copy all ${report.problems.length}`}
            </Button>
          )}
          <ul className="oops-list">
            {report.problems.map((p) => {
              const [w] = most(p.w)[0];
              // (a copy of the site somebody opened: it goes by its address, not by the page)
              const copied = p.k === "copy";
              const place = copied ? { name: p.m, game: undefined } : placeOf(w, lang);
              const places = copied ? 1 : Object.keys(p.w).length;
              const top = Math.max(...p.days);
              return (
                <li key={p.id}>
                  <span className="oops-face">{place.game ? <Art name={place.game} /> : <TriangleAlert aria-hidden="true" />}</span>
                  <div className="oops-what">
                    <strong>{place.name}{places > 1 && <small> {zh ? `等 ${places} 处` : `and ${places - 1} more`}</small>}</strong>
                    <span>{what(p)}</span>
                    <span className="oops-days" role="img" aria-label={zh ? `近 14 天每天：${p.days.join("、")}` : `Each of the last 14 days: ${p.days.join(", ")}`}>
                      {p.days.map((n, i) => <i key={i} style={{ height: `${(n / top) * 100}%` }} />)}
                    </span>
                    <small>
                      {zh ? `近 14 天 ${sum(p.days)} 次 · 最近 ${when.format(p.last)}` : `${sum(p.days)} in 14 days · last ${when.format(p.last)}`}
                      <br />
                      {most(p.b).slice(0, 3).map(([b, n]) => `${b} ×${n}`).join(" · ")}
                    </small>
                    {!(p.k in KINDS && p.k !== "screen") && <code>{p.m}</code>}
                  </div>
                  <div className="oops-do">
                    <Button size="sm" icon={ClipboardCopy} onClick={() => void copy(p)}>{zh ? "复制" : "Copy"}</Button>
                    <Button size="sm" tone="quiet" icon={Check} busy={busy === p.id} onClick={() => void fixed(p)}>{copied ? (zh ? "处理了" : "Done") : zh ? "修好了" : "Fixed"}</Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {report.late > 0 && <p className="adm-none">{zh ? `另有 ${report.late} 次是网站的文件没下载到（刚更新，或者信号不好），页面自己等到了再开，不用管。` : `${report.late} more times a file of the site's didn't come (an update, or a weak signal). The page waited for it by itself: nothing to do.`}</p>}
        </>
      )}
    </section>
  );
}
