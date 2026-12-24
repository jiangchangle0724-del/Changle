import { useImperativeHandle, useRef, type ReactNode, type RefObject } from "react";
import { DareTimer } from "../../components/DareTimer";
import type { Prove } from "../../data/superlatives";
import { gsap, reduced } from "../../lib/anim";
import { durationOf } from "../../lib/duration";
import { Doll } from "./night/Cast";
import { boxIn } from "./night/place";
import { useRoom } from "./night/room";
import type { WinnerHandle, WinnerStar } from "./night/Winner";
import { Called } from "./night/Words";
import "./night/night.css";

/*
 * 来真的. Whoever wins a 特辣 title can prove it on the spot instead of drinking: done, and everybody else drinks;
 * not, and it is two sips for them. Nobody has to touch anybody who would rather not, and that is never the winner's loss.
 */

/** What the buttons under it say, asked and then judged. `you`: this phone is the winner's, or the one everybody is looking at. */
export function proveWords(zh: boolean, custom: boolean, you = true) {
  return {
    no: zh ? `${you ? "" : "TA "}不敢，${custom ? "认罚" : "喝两口"}` : custom ? "Chicken: penalty" : "Chicken: two sips",
    yes: zh ? (you ? "来真的" : "TA 来真的") : you ? "I'll prove it" : "They're doing it",
    failed: zh ? "没做到" : "Didn't count",
    done: zh ? "做到了！" : "Nailed it!",
  };
}

/** Under the ribbon, before they have said: what it would take. */
export function Offer({ dare, zh }: { dare: Prove; zh: boolean }) {
  return (
    <p className="aw-prove-offer">
      <b>{zh ? "来真的？" : "For real?"}</b> {zh ? dare.zh : dare.en}
    </p>
  );
}

/** They are at it: the dare as large as the stage takes, a clock if it names a time (`still`: none, on the big screen), and the house still in front (`children`). */
export function ProveScene({ stars, names, dare, zh, handle, still, children }: { stars: WinnerStar[]; names: string; dare: Prove; zh: boolean; handle: RefObject<WinnerHandle | null>; still?: boolean; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const seconds = still ? null : durationOf(dare);
  useRoom(root, { least: 0.45, keep: [".aw-doll", 64], again: `${names} ${dare.zh} ${zh}` });
  useImperativeHandle(handle, () => {
    const dolls = () => root.current?.querySelectorAll<HTMLElement>(".aw-doll") ?? [];
    return {
      at: () => {
        const all = dolls();
        return all.length ? boxIn(all[Math.floor(Math.random() * all.length)]) : null;
      },
      hit: () => {
        const all = dolls();
        if (!all.length || reduced()) return;
        const el = all[Math.floor(Math.random() * all.length)];
        gsap.killTweensOf(el);
        gsap.timeline().to(el, { scaleX: 1.12, scaleY: 0.88, rotate: Math.random() < 0.5 ? -7 : 7, duration: 0.07, ease: "power1.out" }).to(el, { scaleX: 1, scaleY: 1, rotate: 0, duration: 0.7, ease: "elastic.out(1.1, 0.34)" });
      },
    };
  });
  return (
    <>
      <div className="aw-prove" ref={root}>
        <div className="aw-prove-who">
          {stars.slice(0, 3).map((s) => (
            <Doll key={s.id} star={s} mood="wow" />
          ))}
        </div>
        <p className="aw-prove-name">
          <Called>{names}</Called>
        </p>
        <div className="aw-prove-card">
          <span className="aw-prove-tag">{zh ? "来真的" : "For real"}</span>
          <p className="aw-prove-do">{zh ? dare.zh : dare.en}</p>
          {dare.other && <p className="aw-prove-no">{zh ? "TA 不想，就往左换一个人；都不想，也算你做到了。" : "If they'd rather not, ask the next person on the left. If nobody wants to, it still counts."}</p>}
          {seconds !== null && <DareTimer seconds={seconds} lang={zh ? "zh" : "en"} resetKey={dare.zh} />}
        </div>
      </div>
      {children}
    </>
  );
}
