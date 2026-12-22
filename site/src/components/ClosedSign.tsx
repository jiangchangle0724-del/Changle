import { useStore } from "../store";

/** The closed sign (paused), or the door shut for good (banned). */
export function ClosedSign({ kind, onSignIn }: { kind: "paused" | "banned"; onSignIn?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="screen notice-screen closed-sign" role="alert">
      <div className="notice-body">
        <svg viewBox="-40 -40 80 80" width={112} height={112} aria-hidden="true" className="notice-ring">
          <circle r={30} fill="none" stroke="var(--line)" strokeWidth={5} />
          <circle r={30} fill="none" stroke={kind === "banned" ? "var(--stop)" : "var(--gel-amber)"} strokeWidth={5} strokeLinecap="round" strokeDasharray="190 0" className="notice-arc" />
        </svg>
        <p className="notice-title">
          {kind === "paused" ? (zh ? "changle 暂停中" : "changle is closed for now") : zh ? "这个账号或这台手机已被停用" : "This account or phone has been blocked"}
        </p>
        <p className="hint" style={{ textAlign: "center" }}>
          {kind === "paused" ? (zh ? "站长在整理，过一会儿再来。" : "The owner is tidying up. Come back in a while.") : zh ? "有问题请联系站长。" : "Ask the site's owner if you think this is a mistake."}
        </p>
        {kind === "paused" && onSignIn && (
          <button type="button" className="link-btn" onClick={onSignIn}>
            {zh ? "站长登录" : "Owner sign-in"}
          </button>
        )}
      </div>
    </div>
  );
}
