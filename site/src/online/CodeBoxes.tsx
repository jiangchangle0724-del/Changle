import { useEffect, useRef } from "react";
import { haptic } from "../lib/sfx";
import { useStore } from "../store";
import { useCodeField } from "./codeField";
import { isCode } from "./config";

/** A table's number, a box a letter. The fourth letter is the answer: there is nothing to press after it. */
export function CodeBoxes({ id, label, onCode }: { id?: string; label: string; onCode: (code: string) => void }) {
  const { lang } = useStore();
  const { code, ime, field } = useCodeField();
  const told = useRef("");
  useEffect(() => {
    if (!isCode(code)) told.current = "";
    else if (told.current !== code) {
      told.current = code;
      haptic(12);
      onCode(code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  return (
    <>
      <div className="code-boxes">
        <input id={id} {...field} aria-label={label} maxLength={12} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} inputMode="text" enterKeyHint="go" />
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={code[i] ? "is-in" : i === code.length ? "is-next" : ""} aria-hidden="true">
            {code[i]}
          </span>
        ))}
      </div>
      {ime && !isCode(code) && (
        <p className="hint code-ime" role="status">
          {lang === "zh" ? "中文输入法会把字母拼成汉字：切到英文（Mac 按 Shift）再输桌号" : "A Chinese keyboard turns letters into characters: switch to English (Shift on a Mac), then type the code"}
        </p>
      )}
    </>
  );
}
