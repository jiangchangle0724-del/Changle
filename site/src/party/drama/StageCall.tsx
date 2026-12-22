import { Eye, Hand } from "lucide-react";
import { haptic } from "../../lib/sfx";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import type { Face } from "./parts";
import "./setup.css";

type Want = "act" | "watch";

/**
 * 谁上台: everyone's face in a row. On one phone, tap whoever's going on (nobody tapped: drawn by lot).
 * On everyone's own phone (`me`) each says for themselves with two buttons, and the row shows who
 * has said what.
 */
export function WhosOn({ v, ids, nameOf, face, me, onWant }: { v: DramaView; ids: string[]; nameOf: (pid: string) => string; face: Face; me?: string; onWant: (want: Want | null, who?: string) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const want = v.want ?? {};
  const n = v.next;
  const acting = ids.filter((p) => want[p] === "act").length;
  // what the next act will be, in one line
  const line = !n
    ? ""
    : !n.ok
      ? v.mode === "pk"
        ? zh ? "PK 要两个人上台" : "A duel needs two on stage"
        : zh ? "总得有一个人上台" : "Somebody has to go on"
      : n.auto
        ? zh ? "没人报名就抽签" : "No volunteers? We'll draw lots"
        : v.mode === "show" && n.lo === 1
          ? zh ? "一个人：独角戏，大家猜 TA 藏着什么" : "Just one: a monologue. Guess what they're hiding"
          : n.lo >= ids.length
            ? zh ? "全都上台：演完互相指认" : "Everyone's on: you'll point at each other"
            : acting > n.lo
              ? zh ? `上 ${n.lo} 个，演得少的先来` : `${n.lo} go on, whoever has acted least first`
              : zh ? `${n.lo} 个人上台` : `${n.lo} on stage`;
  const mine = me ? want[me] : undefined;
  return (
    <section className="dm-who" aria-labelledby="dm-who-title">
      <h3 id="dm-who-title">
        {me ? (zh ? "你要上台吗？" : "Going on stage?") : zh ? "谁先上台？点名字" : "Who's on first? Tap a name"}
        <small aria-live="polite">{line}</small>
      </h3>
      {me && (
        <div className="dm-who-me">
          <button type="button" aria-pressed={mine === "act"} className={mine === "act" ? "is-on" : ""} onClick={() => onWant(mine === "act" ? null : "act")}>
            <Hand size={20} strokeWidth={2.2} aria-hidden="true" />
            {zh ? "我要上台" : "I'll act"}
          </button>
          <button type="button" aria-pressed={mine === "watch"} className={mine === "watch" ? "is-on" : ""} onClick={() => onWant(mine === "watch" ? null : "watch")}>
            <Eye size={20} strokeWidth={2.2} aria-hidden="true" />
            {zh ? "我只看" : "Just watching"}
          </button>
        </div>
      )}
      <div className="dm-who-row" role={me ? undefined : "group"} aria-labelledby={me ? undefined : "dm-who-title"}>
        {ids.map((pid) => {
          const w = want[pid];
          const inside = (
            <>
              <span className="dm-who-face">
                {face(pid, 48)}
                {w && <i aria-hidden="true">{w === "act" ? <Hand size={13} strokeWidth={2.6} /> : <Eye size={13} strokeWidth={2.6} />}</i>}
              </span>
              <span className="dm-who-name">{nameOf(pid)}</span>
            </>
          );
          const cls = `dm-who-one ${w === "act" ? "is-on" : w === "watch" ? "is-off" : ""}`;
          return me ? (
            <span key={pid} className={cls} aria-label={`${nameOf(pid)}${w === "act" ? (zh ? "：要上台" : ": acting") : w === "watch" ? (zh ? "：只看" : ": watching") : ""}`}>
              {inside}
            </span>
          ) : (
            <button key={pid} type="button" className={cls} aria-pressed={w === "act"} onClick={() => { haptic(8); onWant(w === "act" ? null : "act", pid); }}>
              {inside}
            </button>
          );
        })}
      </div>
    </section>
  );
}
