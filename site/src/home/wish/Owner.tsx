import { useState } from "react";
import { GAMES } from "../../games/registry";
import type { Lang } from "../../i18n";
import type { Wish } from "../../shared/wish";
import { Button } from "../../ui/Button";
import { TOOLS_HERE } from "./have";
import { changeWish, sorry } from "./send";
import { W } from "./words";

/** The site owner's part of a wish: how far it has come, what it became, and whether others see it. */
export function Owner({ wish: w, lang, locked, onChanged, onClose }: { wish: Wish; lang: Lang; /** his rights aren't open on this phone (account/AdminSecurity.tsx) */ locked: boolean; onChanged: () => void; onClose: () => void }) {
  const zh = lang === "zh";
  const [made, setMade] = useState(w.made ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = async (b: Parameters<typeof changeWish>[1], close = false) => {
    setBusy(true);
    setError("");
    try {
      await changeWish(w.id, b);
      onChanged();
      if (close) onClose();
    } catch (e) {
      setError(sorry(e, lang));
    } finally {
      setBusy(false);
    }
  };
  if (locked)
    return (
      <section className="wish-owner" aria-label={zh ? "站长" : "Owner"}>
        <p className="hint">{zh ? "后台锁着。先用你的钥匙打开，再回来改这个愿望。" : "The back office is locked. Open it with your key, then come back to this wish."}</p>
        <a className="btn btn-ghost btn-block" href="/admin">
          {zh ? "去后台打开" : "Open the back office"}
        </a>
      </section>
    );
  return (
    <section className="wish-owner" aria-label={zh ? "站长" : "Owner"}>
      <p className="hint">{zh ? "只有你看得到这一块" : "Only you see this part"}</p>
      {w.held && (
        <Button block busy={busy} onClick={() => void change({ held: false })}>
          {zh ? "没问题，放出来" : "It's fine, let it out"}
        </Button>
      )}
      <div className="wish-owner-steps" role="group" aria-label={zh ? "做到哪了" : "How far along"}>
        {(["new", "planned", "done"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={w.status === s} disabled={busy} onClick={() => void change(s === "done" ? { status: s, made } : { status: s })}>
            {W[s === "new" ? "inJar" : s][lang]}
          </button>
        ))}
      </div>
      <label className="field-label" htmlFor="wish-made">
        {zh ? "做成了哪一个（点「做好了」之前选好）" : "What it became (choose before you mark it live)"}
      </label>
      <div className="field">
        <select
          id="wish-made"
          value={made}
          onChange={(e) => {
            setMade(e.target.value);
            if (w.status === "done") void change({ made: e.target.value });
          }}
        >
          <option value="">{zh ? "先不写" : "Not yet"}</option>
          {made && !GAMES.some((g) => `/g/${g.slug}` === made) && !TOOLS_HERE.some((t) => t.to === made) && <option value={made}>{made}</option>}
          {GAMES.filter((g) => !g.hidden).map((g) => (
            <option key={g.id} value={`/g/${g.slug}`}>
              {g.name[lang]}
            </option>
          ))}
          {TOOLS_HERE.map(({ to, name }) => (
            <option key={to} value={to}>
              {name[lang]}
            </option>
          ))}
        </select>
      </div>
      <Button tone="quiet" block busy={busy} onClick={() => void change({ hide: !w.hidden }, !w.hidden)}>
        {w.hidden ? (zh ? "放回罐子里" : "Put it back in the jar") : zh ? "藏起来（随时能放回来）" : "Hide it (you can undo this)"}
      </Button>
      {error && (
        <p className="write-note is-wrong" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
