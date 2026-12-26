import { Crown, PenLine } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { API } from "../config";
import type { Mode, Prompt } from "../data/prompts";
import type { Lang } from "../i18n";
import { api } from "../lib/api";
import { art } from "../lib/art";
import { MembersAi } from "../member/MembersAi";
import { Button, Sheet } from "../ui";
import "./PromptOwn.css";

type Off = "key" | "cap" | "limit" | "timeout" | "error";
type Status = { on: boolean; left: number | null };
type Deal = { cards: { zh: string; en: string }[]; left: number | null } | { off: Off };

/**
 * AI 出题 (worker/aiPrompts.ts): whether it's on tonight, whose it is (`left`: null for a member, 0 for
 * anyone else; docs/membership.md), and one deal at a time. `wanted`: online only the host's phone asks.
 */
export function usePromptsAi(wanted = true) {
  const { me } = useAccount();
  const who = me?.id;
  const [status, setStatus] = useState<Status | null>(null);
  const [off, setOff] = useState<Off | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const checking = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    checking.current?.abort();
    // a preview on this computer must point at a test Worker (VITE_ROOMS_URL) before it offers paid calls
    if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && new URL(API).hostname === "rooms.changle.ca") return;
    const check = new AbortController();
    checking.current = check;
    api<Status>("/ai/status", { signal: check.signal })
      .then((s) => {
        if (!check.signal.aborted && typeof s?.on === "boolean") setStatus(s);
      })
      .catch(() => {}); // the deck needs no connection
  }, []);
  // (asked again when someone signs in: they may be a member)
  useEffect(() => {
    if (wanted) refresh();
    return () => {
      checking.current?.abort();
      pending.current?.abort();
    };
  }, [refresh, wanted, who]);

  const deal = async (ask: { game: Mode; spicy: boolean; family: boolean; theme: string; players: number }): Promise<Prompt[] | null> => {
    if (pending.current || !status?.on || status.left === 0) return null;
    checking.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setBusy(true);
    setOff(null);
    const timeout = window.setTimeout(() => request.abort(), 9000);
    try {
      const got = await api<Deal>("/ai/prompts", { body: ask, signal: request.signal });
      if ("off" in got) {
        setOff(got.off);
        if (got.off === "limit") setStatus({ on: true, left: 0 });
        if (got.off === "cap" || got.off === "key") setStatus({ ...status, on: false });
        return null;
      }
      setStatus({ on: true, left: got.left });
      return got.cards.map((c) => ({ zh: c.zh, en: c.en, cat: "life" as const }));
    } catch {
      setOff(request.signal.aborted ? "timeout" : "error");
      return null;
    } finally {
      window.clearTimeout(timeout);
      pending.current = null;
      setBusy(false);
    }
  };
  /** This one shouldn't have been dealt: say so (only the card's words go). */
  const report = (c: { zh: string; en: string }) => void api("/ai/flag", { body: { zh: c.zh, en: c.en }, keepalive: true }).catch(() => {});
  return { status, off, busy, deal, report, refresh, clear: () => setOff(null) };
}

const WHY: Record<Exclude<Off, "limit">, { zh: string; en: string }> = {
  key: { zh: "AI 暂时没开，先用题库", en: "AI cards are off for now. The deck carries on." },
  cap: { zh: "这个月的 AI 额度用完了，先用题库", en: "No AI cards left this month. The deck carries on." },
  timeout: { zh: "等得有点久，再试一次？", en: "That took too long. Try once more?" },
  error: { zh: "这次没写成，再试一次？", en: "That didn't work out. Try once more?" },
};

/** One tap says who's here; or they say it themselves. */
const THEMES = [
  { zh: "大学室友", en: "College roommates" },
  { zh: "公司同事", en: "Coworkers" },
  { zh: "几对情侣", en: "Couples" },
  { zh: "刚认识的人", en: "People who just met" },
  { zh: "一起留过学", en: "International students" },
  { zh: "认识十年了", en: "Friends for ten years" },
  { zh: "有人过生日", en: "Someone's birthday" },
  { zh: "跨年夜", en: "New Year's Eve" },
];
/** And at a family table (全家版). */
const FAMILY_THEMES = [
  { zh: "三代同堂", en: "Three generations" },
  { zh: "兄弟姐妹", en: "Brothers and sisters" },
  { zh: "表兄弟姐妹", en: "Cousins" },
  { zh: "两家人一起", en: "Two families" },
  { zh: "年夜饭", en: "Lunar New Year dinner" },
  { zh: "圣诞聚餐", en: "Christmas dinner" },
  { zh: "长辈过生日", en: "A grandparent's birthday" },
  { zh: "全家旅行", en: "A family trip" },
];

/** What the row that opens it says: what it does, or that it's the members'. */
export function PromptAiNote({ lang, left }: { lang: Lang; left: number | null }) {
  const zh = lang === "zh";
  if (left !== 0) return zh ? "说说今晚都是什么人，照着你们写 10 张" : "Say who's here and it writes ten about you";
  return (
    <span className="po-members">
      <Crown aria-hidden="true" />
      {zh ? "会员专用，照着你们写 10 张" : "For members: ten cards about you"}
    </span>
  );
}

/** `onOwn`: to 自己出题, which is free, for someone who isn't a member. */
export function PromptAi({ open, onClose, lang, family = false, left, off, busy, onDeal, onOwn }: { open: boolean; onClose: () => void; lang: Lang; family?: boolean; left: number | null; off: Off | null; busy: boolean; onDeal: (theme: string) => void; onOwn: () => void }) {
  const zh = lang === "zh";
  const [theme, setTheme] = useState("");
  const why = off ?? (left === 0 ? "limit" : null);
  if (why === "limit")
    return (
      <Sheet open={open} onClose={onClose} lang={lang} gel="var(--gel-amber)" title={zh ? "AI 出题" : "AI cards"}>
        <div className="po">
          <img loading="lazy" className="po-oracle" src={art("hero", "oracle")} alt="" width={640} height={640} draggable={false} />
          <MembersAi
            lang={lang}
            title={{ zh: "会员专用", en: "For members" }}
            line={
              family
                ? {
                    zh: "说说今晚都是什么人，它照着你们写 10 张。说一句「三代同堂」，就会抽到「我曾经偷吃过奶奶藏起来的糖」。",
                    en: "Say who's here and it writes ten cards about you. Say “three generations” and you might draw “Never have I ever eaten the candy Grandma hid”.",
                  }
                : {
                    zh: "说说今晚都是什么人，它照着你们写 10 张。说一句「大学室友」，就会抽到「我曾经替室友答过到」。",
                    en: "Say who's here and it writes ten cards about you. Say “college roommates” and you might draw “Never have I ever answered roll call for a roommate”.",
                  }
            }
          />
          <Button tone="quiet" size="lg" block icon={PenLine} onClick={onOwn}>
            {zh ? "自己写几张，免费" : "Write your own, free"}
          </Button>
        </div>
      </Sheet>
    );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      gel="var(--gel-periwinkle)"
      title={zh ? "AI 出题" : "AI cards"}
      // (at the sheet's foot, over the keyboard; Enter in the field does the same)
      footer={
        <Button tone="primary" size="lg" block busy={busy} disabled={why === "cap" || why === "key"} onClick={() => onDeal(theme)}>
          {zh ? "写 10 张" : "Write ten"}
        </Button>
      }
    >
      <form
        className="po"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && why !== "cap" && why !== "key") onDeal(theme);
        }}
      >
        {/* (its picture loads when the sheet does) */}
        <img loading="lazy" className={`po-oracle${busy ? " is-busy" : ""}`} src={art("hero", "oracle")} alt="" width={640} height={640} draggable={false} />
        <p className="po-lead">{zh ? "今晚都是什么人？它照着你们写 10 张" : "Who's here tonight? It writes ten cards about you"}</p>
        <div className="po-themes" role="group" aria-label={zh ? "今晚都是什么人" : "Who's here tonight"}>
          {(family ? FAMILY_THEMES : THEMES).map((k) => {
            const on = theme === k[lang];
            return (
              <button key={k.zh} type="button" className="po-theme" aria-pressed={on} disabled={busy} onClick={() => setTheme(on ? "" : k[lang])}>
                {k[lang]}
              </button>
            );
          })}
        </div>
        <label className="field">
          <input value={theme} maxLength={40} autoComplete="off" enterKeyHint="done" disabled={busy} aria-label={zh ? "自己说" : "In your own words"} placeholder={zh ? (family ? "或者自己说：外婆带着四个孙子" : "或者自己说：四个打麻将认识的") : "Or in your own words"} onChange={(e) => setTheme(e.target.value)} />
        </label>
        <p className="po-note" role="status">
          {why ? WHY[why][lang] : busy ? (zh ? "正在写，几秒钟" : "Writing. A few seconds") : left === null ? (zh ? "会员不限次" : "Unlimited for members") : zh ? `今天还能写 ${left} 次` : `${left} left today`}
        </p>
      </form>
    </Sheet>
  );
}
