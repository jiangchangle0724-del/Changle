import { Bug } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { T } from "../i18n";
import { api } from "../lib/api";
import { browserOf } from "../lib/oopsWords";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";

type Caught = { net: string; day: string; traps: { trap: string; n: number }[]; first: number; last: number; ua: string; place: string; until: number };
type Reply = { caught: Caught[]; shut: number };

/** The traps that are a box in a form (worker/traps.ts, `FORMS`); the others are addresses, and are called what they are. */
const FORMS: Record<string, T> = {
  "sign-in": { zh: "登录表里看不见的格子", en: "the unseen box on the sign-in form" },
  event: { zh: "投稿活动里看不见的格子", en: "the unseen box on What's On's form" },
  shop: { zh: "开店申请里看不见的格子", en: "the unseen box on the form for a shop" },
  ledger: { zh: "新账本里看不见的格子", en: "the unseen box on a new ledger" },
};
const SHOWN = 5;
/** A browser in three words, and a script as it calls itself. */
const calls = (ua: string) => (/headless|bot|crawl|spider/i.test(ua) || browserOf(ua).endsWith("?") ? ua.slice(0, 48) : browserOf(ua));

/**
 * 后台 · 安全 · 陷阱 (worker/traps.ts): who came to an address of ours that no page leads to, or filled in a box nobody sees.
 * One entry a network a day. They're told nothing and nothing is sent anywhere; this list is all there is of it.
 */
export function AdminTraps() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const [data, setData] = useState<Reply | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState("");
  const load = useCallback(() => api<Reply>("/admin/traps").then(setData, () => {}), []);
  useEffect(() => void load(), [load]);
  if (!data) return null;

  const when = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const name = ({ trap, n }: { trap: string; n: number }) => `${FORMS[trap]?.[lang] ?? trap}${n > 1 ? ` ×${n}` : ""}`;
  const letIn = async (net: string) => {
    setBusy(net);
    try {
      setData(await api<Reply>("/admin/traps/in", { body: { net } }));
      toast(zh ? "放行了，几分钟内生效" : "Let in. It takes a few minutes", { tone: "success" });
    } catch {
      toast(zh ? "没成功，再试一次" : "That didn't work. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const { caught, shut } = data;
  return (
    <>
      <h3 className="adm-log-h">{zh ? "陷阱" : "Traps"}</h3>
      <p className="hint adm-empty">
        {zh
          ? `网站上有些地址没有任何一页会带人去，有些表单里藏着谁也看不见的格子。碰了的不是来玩的：这里记一条，它的网络拉黑一天，再来就是七天。人手打开的，头一次只记，不拉黑。${shut ? `现在拉黑着 ${shut} 个。` : ""}`
          : `Some addresses here are on no page, and some forms have a box nobody can see. Whoever touches one isn't here to play: it's written down here, and that network is blocked for a day, or for seven if it comes back. A person's first time is only written down.${shut ? ` Blocked now: ${shut}.` : ""}`}
      </p>
      {caught.length ? (
        <ul className="adm-list">
          {(all ? caught : caught.slice(0, SHOWN)).map((c) => (
            <li key={`${c.net} ${c.day}`} className="adm-row">
              <span className="adm-device" aria-hidden="true">
                <Bug size={17} />
              </span>
              <div className="adm-who">
                <span className="adm-name">{c.traps.map(name).join(zh ? "、" : ", ")}</span>
                <span className="adm-sub">{[when.format(c.last), c.place].filter(Boolean).join(" · ")}</span>
                <span className="adm-sub">{[c.net, calls(c.ua)].filter(Boolean).join(" · ")}</span>
                <span className="adm-sub">{c.until ? (zh ? `拉黑到 ${when.format(c.until)}` : `Blocked till ${when.format(c.until)}`) : zh ? "没拉黑" : "Not blocked"}</span>
              </div>
              {!!c.until && (
                <div className="seat-row-actions">
                  <Button tone="quiet" busy={busy === c.net} onClick={() => void letIn(c.net)}>
                    {zh ? "放行" : "Let in"}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint adm-empty">{zh ? "还没有谁碰过。" : "Nobody has touched one yet."}</p>
      )}
      {caught.length > SHOWN && (
        <button type="button" className="link-btn" onClick={() => setAll(!all)}>
          {all ? (zh ? "收起来" : "Show fewer") : zh ? `全部 ${caught.length} 条` : `All ${caught.length}`}
        </button>
      )}
    </>
  );
}
