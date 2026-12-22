import { useCodeField } from "../online/codeField";
import { isCode } from "../online/config";
import { useStore } from "../store";

/** On the TV: show a table that is already open. */
export function JoinForm({ onJoin }: { onJoin: (code: string) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { code: v, ime, field } = useCodeField();
  return (
    <form
      className="tv-join"
      onSubmit={(e) => {
        e.preventDefault();
        if (isCode(v)) onJoin(v);
      }}
    >
      <label htmlFor="tv-join-code">{zh ? "已经开了桌？输入桌号" : "Table already open? Enter its code"}</label>
      <div className="tv-join-row">
        <input id="tv-join-code" {...field} placeholder="ABCD" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={4} inputMode="text" style={{ textTransform: "uppercase" }} />
        <button type="submit" className="tv-btn" disabled={!isCode(v)}>
          {zh ? "显示这桌" : "Show it"}
        </button>
      </div>
      {ime && !isCode(v) && (
        <p className="tv-join-ime" role="status">
          {zh ? "中文输入法会把字母拼成汉字：切到英文（Mac 按 Shift）再输桌号" : "A Chinese keyboard turns letters into characters: switch to English (Shift on a Mac), then type the code"}
        </p>
      )}
    </form>
  );
}
