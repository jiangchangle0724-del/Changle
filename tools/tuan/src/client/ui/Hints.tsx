// The empty search field says what it's for, and then what there is here, a word at a time (T243, as Uber Eats' does): 猪肉水饺,
// 巴斯克蛋糕. The search key looks for the one that's shown. For the eye alone: a screen reader hears the field's own name.
import { useEffect, useState } from "preact/hooks";

/** How long each stays. */
const EACH = 3_000;

/** Which of `words` is shown; the first is the field's own. It stays while the field is in use, and where nothing may move. */
export function useHint(words: readonly string[], still: boolean): string {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (still || words.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => document.hidden || setAt((n) => n + 1), EACH);
    return () => clearInterval(timer);
  }, [still, words.length]);
  return words[at % words.length];
}

export const Hint = ({ word }: { word: string }) => (
  <span class="search-hint" aria-hidden="true">
    <span key={word}>{word}</span>
  </span>
);
