import { Laptop, Smartphone } from "lucide-react";
import { useState } from "react";
import type { Lang } from "../i18n";
import { ago } from "../lib/time";
import { CopyKey } from "./CopyKey";
import "../styles/seen.css";

/** A phone and a place an account is used from (worker/seenFrom.ts). `others`: how many more accounts use that network (the owner's view only). */
export type Seen = { net: string; phone: string; city: string; region: string; country: string; first: number; last: number; how: "code" | "google" | "signup" | ""; signed: number; others?: number };

const BROWSERS: Record<string, string> = { WeChat: "微信", Samsung: "三星浏览器" };
/** "iPhone · Safari" in the page's language. */
export function handsetWords(phone: string, lang: Lang): string {
  const zh = lang === "zh";
  if (!phone) return zh ? "看不出是什么手机" : "Can't tell what phone";
  const [on, by] = phone.split(" · ");
  // (an iPad says it's a Mac)
  const what = on === "Mac" && by === "Safari" ? (zh ? "Mac 或 iPad" : "Mac or iPad") : ((zh && BROWSERS[on]) || on);
  return [what, by && ((zh && BROWSERS[by]) || by)].filter(Boolean).join(" · ");
}

/** A country by its two letters. */
export function countryWords(code: string, lang: Lang): string {
  if (!code) return "";
  // (Cloudflare's own two letters for a browser that hides where it is)
  if (code === "T1") return "Tor";
  try {
    return new Intl.DisplayNames([lang === "zh" ? "zh-CN" : "en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** "Burnaby, BC · 加拿大" */
export function placeWords(s: Pick<Seen, "city" | "region" | "country">, lang: Lang): string {
  const there = [s.city, s.region !== s.city && s.region].filter(Boolean).join(", ");
  return [there, countryWords(s.country, lang)].filter(Boolean).join(" · ") || (lang === "zh" ? "不知道在哪里" : "Place unknown");
}

/** The phones and places, the latest first. `owner`: in the back office, with the address to copy and who else is on it (`onNet`). */
export function SeenList({ seen, lang, owner, onNet }: { seen: Seen[]; lang: Lang; owner?: boolean; onNet?: (net: string) => void }) {
  const zh = lang === "zh";
  // (this many before 看全部; on your own sheet the keys under the list stay near)
  const few = owner ? 5 : 3;
  const [all, setAll] = useState(seen.length <= few + 1);
  const when = (at: number) => new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);
  const came = (s: Seen) => {
    if (!s.signed) return zh ? `${when(s.first)} 第一次来` : `First here ${when(s.first)}`;
    const how = { code: zh ? "用验证码登录" : "Signed in with a code", google: zh ? "用 Google 登录" : "Signed in with Google", signup: zh ? "在这里注册" : "Signed up here", "": zh ? "登录" : "Signed in" }[s.how];
    return zh ? `${when(s.signed)} ${how}` : `${how}, ${when(s.signed)}`;
  };
  return (
    <>
      <ul className="seen" data-copy-off>
        {(all ? seen : seen.slice(0, few)).map((s) => {
          const Icon = /^(iPhone|Android|WeChat)/.test(s.phone) ? Smartphone : Laptop;
          return (
            <li key={`${s.net} ${s.phone}`}>
              <Icon className="seen-face" aria-hidden="true" />
              <div className="seen-what">
                <strong>{handsetWords(s.phone, lang)}</strong>
                <span>
                  {placeWords(s, lang)}
                  <em>{ago(s.last, lang)}</em>
                </span>
                <span className="seen-net tabular">IP {s.net}</span>
                <small>{came(s)}</small>
                {!!s.others && onNet && (
                  <button type="button" className="link-btn seen-others" onClick={() => onNet(s.net)}>
                    {zh ? `这个 IP 上还有 ${s.others} 个人` : `${s.others} more ${s.others === 1 ? "person" : "people"} on this IP`}
                  </button>
                )}
              </div>
              {owner && <CopyKey text={s.net} label={zh ? `复制 IP ${s.net}` : `Copy IP ${s.net}`} />}
            </li>
          );
        })}
      </ul>
      {!all && (
        <button type="button" className="link-btn seen-all" onClick={() => setAll(true)}>
          {zh ? `看全部 ${seen.length} 条` : `All ${seen.length}`}
        </button>
      )}
    </>
  );
}
