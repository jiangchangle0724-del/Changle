import { Beer, ChevronRight, Crown, ShieldCheck, SlidersHorizontal, SquarePlus, UserRoundCog } from "lucide-react";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { TipSheet } from "../home/Tip";
import { homeSfx as sfx } from "../lib/homeAudio";
import { onHomeScreen, way } from "../lib/install";
import { LateSheet } from "../components/ScreenGuard";
import { useStore } from "../store";
import { isOwner, type SelfUser } from "./AccountContext";
import { memberWords } from "./MemberRow";

const InstallSheet = lazy(() => import("../components/InstallSheet").then((m) => ({ default: m.InstallSheet })));
const SettingsSheet = lazy(() => import("../components/SettingsSheet").then((m) => ({ default: m.SettingsSheet })));

/** The end of /me, one row each: membership, this phone's settings, the account, the tip jar (and the owner's back office). Signed out, what's left of that. */
export function MeLinks({ me, onSafety }: { me?: SelfUser | null; onSafety?: () => void }) {
  const { lang, ui } = useStore();
  const zh = lang === "zh";
  const [settings, setSettings] = useState<boolean>();
  const [tip, setTip] = useState(false);
  const [install, setInstall] = useState<boolean>();
  const canInstall = !onHomeScreen() && way() !== null;
  const member = memberWords(me ?? null, lang);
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
        {canInstall && (
          <button type="button" onClick={() => setInstall(true)}>
            <SquarePlus className="me-link-icon" aria-hidden="true" />
            {words(zh ? "放到桌面" : "Keep it on your Home Screen", zh ? "一点就开，玩过的游戏没信号也能玩" : "Opens at a tap, signal or not")}
          </button>
        )}
        {me && onSafety && (
          <button type="button" onClick={onSafety}>
            <UserRoundCog className="me-link-icon" aria-hidden="true" />
            {words(zh ? "账号与安全" : "Account and security", zh ? "换邮箱、在哪里登录过、退出、删除账号" : "Email, where you've signed in, deleting it")}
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
      {install !== undefined && (
        <LateSheet open={install} onClose={() => setInstall(false)}>
          <InstallSheet open={install} onClose={() => setInstall(false)} />
        </LateSheet>
      )}
      <TipSheet open={tip} onClose={() => setTip(false)} />
    </>
  );
}
