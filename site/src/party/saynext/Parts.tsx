import { ImageDown, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { trackShare } from "../../lib/track";
import { Choice, Toggle } from "../../games/Setup";
import { haptic, sfx } from "../../lib/sfx";
import { cardOf, face, KINDS_OF, letterAt, type Awards, type Kind, type Lang, type Side, type Table } from "../../shared/saynext/rules";
import { sharePoster, type Poster } from "./poster";
import "../spill/spill.css";
import "./saynext.css";
import { KIND, kindName, sideName } from "./say";

/** how wide it is, in Chinese characters */
const wide = (s: string) => [...s].reduce((a, c) => a + (/[\u2e80-\uffef]/.test(c) ? 1 : c === " " ? 0.35 : /[MW]/i.test(c) ? 1.05 : 0.8), 0);
/** The card's own words. In the middle of the table only what matters now is large. */
export function CardFace({ t, zh }: { t: Pick<Table, "cards" | "round" | "deal" | "sound">; zh: boolean }) {
  const c = cardOf(t as Table);
  const f = face(c, c.kind === "letters" || c.kind === "initials" ? letterAt(t as Table) : c.i);
  const sentence = c.kind === "letters" || c.kind === "initials";
  return (
    <>
      <small>{f.small ?? kindName(c.kind, zh)}</small>
      <strong key={f.big} data-letters={sentence || undefined} style={{ "--n": wide(f.big) } as React.CSSProperties}>
        {f.big}
      </strong>
      <em>
        {KIND[c.kind].rule[zh ? "zh" : "en"]}
        {c.kind === "idiom" && t.sound && (zh ? "，同音也行" : ", or one that sounds like it")}
      </em>
    </>
  );
}

/** How it could have gone on: shown once the fuse is out. */
export function Answers({ t, zh }: { t: Pick<Table, "cards" | "round" | "deal" | "sound">; zh: boolean }) {
  const c = cardOf(t as Table);
  const f = useMemo(() => face(c, letterAt(t as Table)), [c, t]);
  const [chain, setChain] = useState<string[]>([]);
  useEffect(() => {
    if (c.kind !== "idiom") return;
    let on = true;
    void import("./idioms").then((m) => on && setChain([f.big, ...m.chainFrom(f.big, t.sound, 6)])).catch(() => {});
    return () => {
      on = false;
    };
  }, [c.kind, f.big, t.sound]);
  const say = c.kind === "idiom" ? chain : c.kind === "last" || c.kind === "chain" ? [f.big, ...f.say] : f.say;
  if (!say.length) return null;
  const goes = c.kind === "idiom" || c.kind === "last" || c.kind === "chain";
  return (
    <section className="sn-answers">
      <h3>{goes ? (zh ? "可以这样接" : "One way it could go") : zh ? "可以这样说" : "You could have said"}</h3>
      <p>{say.join(goes ? " → " : zh ? "、" : ", ")}</p>
    </section>
  );
}

/** 有没有这个成语: only a yes is sure (the list isn't every idiom there is). */
export function LookUp() {
  const [w, setW] = useState("");
  const [has, setHas] = useState<boolean | null>(null);
  const word = w.replace(/[^\p{Script=Han}]/gu, "");
  useEffect(() => {
    setHas(null);
    if (word.length !== 4) return;
    let on = true;
    void import("./idioms").then((m) => on && setHas(m.isIdiom(word))).catch(() => {});
    return () => {
      on = false;
    };
  }, [word]);
  return (
    <label className="sn-look">
      <Search size={18} aria-hidden="true" />
      <input value={w} onChange={(e) => setW(e.target.value)} maxLength={8} placeholder="查一下有没有这个成语" aria-label="查一下有没有这个成语" />
      <output>{has === null ? "" : has ? "有" : "没查到，大家定"}</output>
    </label>
  );
}

export type Settings = { lang: Lang; kind: Kind | "mix"; sound: boolean };
export function settingsSay(s: Settings, zh: boolean): string[] {
  return [s.kind === "mix" ? (zh ? "三种混着来" : "All three kinds") : kindName(s.kind, zh), s.lang === "zh" ? (zh ? "中文题" : "Chinese") : zh ? "英文题" : "English", s.sound && s.lang === "zh" && (s.kind === "mix" || s.kind === "idiom") ? (zh ? "同音也行" : "homophones count") : ""].filter(Boolean);
}
export function SettingsRows({ zh, value, onChange }: { zh: boolean; value: Settings; onChange: (s: Partial<Settings>) => void }) {
  return (
    <>
      <Choice<Lang>
        label={zh ? "说哪种话" : "Play in"}
        value={value.lang}
        options={[
          { value: "zh", label: zh ? "中文" : "Chinese" },
          { value: "en", label: zh ? "英文" : "English" },
        ]}
        onPick={(lang) => onChange({ lang, kind: "mix" })}
      />
      <Choice<Kind | "mix">
        label={zh ? "题目" : "Kind"}
        value={value.kind}
        options={[{ value: "mix", label: zh ? "混着来" : "Mix" }, ...KINDS_OF[value.lang].map((k) => ({ value: k, label: KIND[k].short?.[zh ? "zh" : "en"] ?? kindName(k, zh) }))]}
        note={value.kind === "mix" ? (zh ? "一局一种" : "A different one each round") : KIND[value.kind].rule[zh ? "zh" : "en"]}
        onPick={(kind) => onChange({ kind })}
      />
      {value.lang === "zh" && (value.kind === "mix" || value.kind === "idiom") && <Toggle label={zh ? "同音也行" : "Homophones count"} note={zh ? "接成语时，读音一样就算，不管声调" : "An idiom may go on by sound, whatever the tone"} on={value.sound} onChange={(sound) => onChange({ sound })} />}
    </>
  );
}

/** Rounds won: two lights a team. */
export function Wins({ wins, zh, now }: { wins: Record<Side, number>; zh: boolean; now?: Side | null }) {
  return (
    <div className="sn-wins">
      {(["left", "right"] as const).map((s) => (
        <span key={s} data-side={s} data-now={now === s || undefined} aria-label={`${sideName(s, zh)} ${wins[s]}`}>
          <b>{sideName(s, zh)}</b>
          <i data-on={wins[s] > 0 || undefined} />
          <i data-on={wins[s] > 1 || undefined} />
        </span>
      ))}
    </div>
  );
}

export function awardLines(a: Awards, name: (pid: string | null, side?: Side) => string, zh: boolean): { label: string; who: string; say: string }[] {
  return [
    a.said > 0 && { label: zh ? "一共接了" : "Said in all", who: "", say: zh ? `${a.said} 个` : String(a.said) },
    a.quick && { label: zh ? "最快一次" : "Quickest", who: name(a.quick.who, a.quick.side), say: zh ? `${(a.quick.ms / 1000).toFixed(1)} 秒` : `${(a.quick.ms / 1000).toFixed(1)}s` },
    a.called && { label: zh ? "被点名最多" : "Most picked on", who: name(a.called.pid), say: zh ? `${a.called.n} 次` : `${a.called.n}×` },
    a.longest > 1 && !a.called && { label: zh ? "最长一串" : "Longest run", who: "", say: zh ? `${a.longest} 个` : String(a.longest) },
  ].filter((x) => !!x);
}
export function AwardList({ lines }: { lines: ReturnType<typeof awardLines> }) {
  return (
    <dl className="sp-awards">
      {lines.map((l) => (
        <div key={l.label}>
          <dt>{l.label}</dt>
          <dd>
            {l.who} <b className="tabular">{l.say}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SharePoster({ make, zh }: { make: () => Poster; zh: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <button
      type="button"
      className="btn btn-ghost"
      data-follow="no"
      disabled={state === "busy"}
      onClick={() => {
        setState("busy");
        sfx.shutter();
        haptic(10);
        sharePoster(make())
          .then((out) => {
            if (out) trackShare("saynext");
            setState("idle");
          })
          .catch(() => setState("failed"));
      }}
    >
      <ImageDown size={18} aria-hidden="true" />
      {state === "failed" ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : state === "busy" ? (zh ? "正在画…" : "Drawing it…") : zh ? "存下这一局" : "Save the picture"}
    </button>
  );
}
