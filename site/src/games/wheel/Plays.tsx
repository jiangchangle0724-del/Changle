import { AnimatePresence, motion } from "motion/react";
import { playOf, type Ruled } from "../../data/wheelPlays";
import { useStore } from "../../store";
import { toyPic } from "./pictures";
import "./plays.css";

/*
 * 命运转盘 · 小游戏 and 立规矩 on the screen (what they are: data/wheelPlays.ts). A game comes on the wheel's card; then
 * somebody says whom it caught. A rule stands over the wheel's foot until whoever laid it down spins again, and a tap on
 * it says who has just broken it. One phone, every phone and the big screen say the same words.
 */

export const caughtWords = (zh: boolean) => ({
  none: zh ? "没人中招" : "Nobody",
  who: zh ? "谁中招了" : "Who is it?",
  ask: zh ? "谁中招了？" : "Who is it?",
  me: zh ? "我中招了" : "That's me",
  not: zh ? "不是我" : "Not me",
  more: zh ? "还有人" : "More of us",
  these: (n: number) => (zh ? (n > 1 ? `就这 ${n} 个` : "就 TA") : n > 1 ? `These ${n}` : "Just them"),
  back: zh ? "返回" : "Back",
  got: zh ? "知道了" : "Got it",
  broke: zh ? "谁犯规了？" : "Who broke it?",
  nobody: zh ? "没人犯规" : "Nobody did",
  tap: zh ? "有人犯规，就点一下转盘下面的这条规矩" : "Somebody breaks it? Tap it under the wheel",
});

/** What holds just now. `name`: whose each is, as it is said. Without `onTap` (the big screen) they only stand there. */
export function Rules({ rules, name, away = false, disabled, onTap }: { rules: readonly Ruled[]; name: (id: string) => string; /** nothing but the wheel is up just now */ away?: boolean; disabled?: boolean; onTap?: (rule: string) => void }) {
  const { tr, lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="wheel-rules" data-away={away || undefined} data-n={rules.length} role="group" aria-label={zh ? "现在的规矩" : "The rules just now"}>
      <AnimatePresence mode="popLayout" initial={false}>
        {rules.map((r) => {
          const play = playOf(r.id);
          if (!play) return null;
          const inside = (
            <>
              <img src={toyPic(play.toy)} alt="" width={34} height={34} />
              <span>
                <b>{tr(play.label)}</b>
                <small>{zh ? `管到${name(r.who)}下次转` : `till ${name(r.who)}'s next spin`}</small>
              </span>
            </>
          );
          return (
            <motion.div key={r.id} layout className="wheel-rule" initial={{ opacity: 0, y: 22, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ type: "spring", stiffness: 420, damping: 26 }}>
              {onTap ? (
                <button type="button" disabled={disabled || away} aria-haspopup="dialog" onClick={() => onTap(r.id)}>
                  {inside}
                  <i className="ui-visually-hidden">{tr(play.ask ?? { zh: caughtWords(true).broke, en: caughtWords(false).broke })}</i>
                </button>
              ) : (
                inside
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
