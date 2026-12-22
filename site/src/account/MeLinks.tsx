import { Beer, ChevronRight, Crown, ShieldCheck, SlidersHorizontal, UserRoundCog } from "lucide-react";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { TipSheet } from "../home/Tip";
import { homeSfx as sfx } from "../lib/homeAudio";
import { useStore } from "../store";
import { isOwner, type SelfUser } from "./AccountContext";
import { useMemberWords } from "./MemberRow";

const SettingsSheet = lazy(() => import("../components/SettingsSheet").then((m) => ({ default: m.SettingsSheet })));

/** The end of /me, one row each: membership, this phone's settings, the account, the tip jar (and the owner's back office). Signed out, what's left of that. */
export function MeLinks({ me, onSafety }: { me?: SelfUser | null; onSafety?: () => void }) {
  const { lang, ui } = useStore();
  const zh = lang === "zh";
  const [settings, setSettings] = useState<boolean>();
  const [tip, setTip] = useState(false);
  const member = useMemberWords(me ?? null, lang);
  const words = (title: string, line?: string): ReactNode => (
    <>
      <span className="me-link-text">
        <strong>{title}</strong>
        {line && <small>{line}</small>}
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </>
  );
  return (
    <>
      <div className="me-links">
        <a href="/member" className={me?.member ? "is-member" : undefined}>
          <Crown className="me-link-icon" aria-hidden="true" />
          {words(member.title, member.line)}
        </a>
        <button type="button" onClick={() => setSettings(true)}>
          <SlidersHorizontal className="me-link-icon" aria-hidden="true" />
          {words(ui("settings"), zh ? "声音、音乐、惩罚写什么、全家模式" : "Sound, music, the penalty, family mode")}
        </button>
        {me && onSafety && (
          <button type="button" onClick={onSafety}>
            <UserRoundCog className="me-link-icon" aria-hidden="true" />
            {words(zh ? "账号与安全" : "Account and security", zh ? "换邮箱、退出登录、删除账号" : "Email, signing out, deleting it")}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            sfx.clink();
            setTip(true);
          }}
        >
          <Beer className="me-link-icon" aria-hidden="true" />
          {words(zh ? "请我们喝一杯" : "Buy us a drink", zh ? "网站免费，没有广告，靠大家打赏" : "No ads, no fees. Tips keep it going.")}
        </button>
        {isOwner(me) && (
          <a href="/admin">
            <ShieldCheck className="me-link-icon" aria-hidden="true" />
            {words(zh ? "后台" : "Back office")}
          </a>
        )}
      </div>
      <p className="me-small">
        <a href="/privacy">{zh ? "隐私说明" : "Privacy"}</a>
        <a href="/terms">{zh ? "使用规则" : "The rules"}</a>
      </p>
      {settings !== undefined && (
        <Suspense fallback={null}>
          <SettingsSheet open={settings} onClose={() => setSettings(false)} />
        </Suspense>
      )}
      <TipSheet open={tip} onClose={() => setTip(false)} />
    </>
  );
}
