import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useStore } from "../../store";
import { glued, soft } from "../punchline/show/words";

const PLAIN = "sf-words is-plain";
/** what has come onto the page and hasn't been looked at yet */
const waiting = new Map<HTMLElement, { text: string; marked: string; how: string }>();

/**
 * Whose marks would take a line more goes without them. All that wait are looked at together, or an evening's pile of
 * slips would have the page laid out eighty times. It happens by itself before anything is seen; whoever measures the
 * page first (PartPage) asks for it.
 */
export function settle() {
  const all = [...waiting];
  waiting.clear();
  const say = (el: HTMLElement, text: string, how: string) => {
    el.textContent = text;
    el.className = how;
  };
  const lines = () => all.map(([el]) => el.getClientRects().length);
  for (const [el, w] of all) say(el, w.text, PLAIN);
  const least = lines();
  for (const [el, w] of all) say(el, w.marked, w.how);
  lines().forEach((n, i) => {
    if (n > least[i]) say(all[i][0], all[i][1].text, PLAIN);
  });
}

const onTurn = (go: () => void) => {
  window.addEventListener("resize", go);
  return () => window.removeEventListener("resize", go);
};

/**
 * What a card or a slip says, in Chinese: a line of it ends between two words, never inside one (生鱼沙｜拉, on a phone),
 * unless that would take a line more. The marks for it have no width and are 神回复's (punchline/show/words.ts); a browser
 * that doesn't know Chinese words shows the text as it is. English needs none of it.
 */
export function Words({ children }: { children: string }) {
  const { lang } = useStore();
  const wide = useSyncExternalStore(onTurn, () => window.innerWidth);
  const marked = lang === "zh" ? soft(children) : children;
  const how = glued(marked) ? "sf-words is-glued" : "sf-words";
  const at = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = at.current;
    if (!el) return;
    if (!waiting.size) queueMicrotask(settle);
    waiting.set(el, { text: children, marked, how });
    return () => void waiting.delete(el);
  }, [children, marked, how, wide]);
  return marked === children ? (
    <>{children}</>
  ) : (
    <span ref={at} className={how}>
      {marked}
    </span>
  );
}
