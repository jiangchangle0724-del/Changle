import { Beer, ChevronRight, Crown, SlidersHorizontal } from "lucide-react";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { TipSheet } from "../home/Tip";
import { homeSfx as sfx } from "../lib/homeAudio";
import { useStore } from "../store";

const SettingsSheet = lazy(() => import("../components/SettingsSheet").then((m) => ({ default: m.SettingsSheet })));

/** What used to crowd the top of the home page: this phone's settings, membership, the tip jar. For everyone, signed in or not. */
export function MeLinks({ member }: { /** the membership row, for someone who doesn't see their own above */ member?: boolean }) {
  const { lang, ui } = useStore();
  const zh = lang === "zh";
  const [settings, setSettings] = useState<boolean>();
  const [tip, setTip] = useState(false);
  const words = (title: string, line: string): ReactNode => (
    <>
      <span className="me-link-text">
        <strong>{title}</strong>
        <small>{line}</small>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </>
  );
  return (
    <>
      <div className="me-links">
        <button type="button" onClick={() => setSettings(true)}>
          <SlidersHorizontal className="me-link-icon" aria-hidden="true" />
          {words(ui("settings"), zh ? "声音、背景音乐、惩罚写什么、全家模式" : "Sound, music, the penalty, family mode")}
        </button>
        {member && (
          <a href="/member">
            <Crown className="me-link-icon" aria-hidden="true" />
            {words(zh ? "会员" : "Membership", zh ? "游戏和工具都免费；会员 AI 不限次" : "Games and tools are free; members get unlimited AI")}
          </a>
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
