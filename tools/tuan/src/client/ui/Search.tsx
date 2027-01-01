// A field that looks things up as it's typed in (T231). A Chinese keyboard puts a word's letters in the field before the word
// ("zhu rou", then 猪肉), and looked for as they came, every list was empty at each of them, and said 没找到. So letters that are
// still being put together wait: for the word, or till they've rested a while (an Android keyboard holds an English word so too,
// and pinyin somebody stops at is what they're after).
import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { getLang } from "../i18n";

/** A word still being put together: it ends in letters ("zhu rou", "猪rou") or the signs of 注音, or is the parts 仓颉 and 速成 go by and nothing else. */
const UNDONE = /[a-z'’\u3100-\u312f\u02c7\u02ca\u02cb\u02d9]\s*$|^[日月金木水火土竹戈十大中一弓人心手口尸廿山女田卜難]+$/i;
/** How long they rest before they're looked for as they are. */
const rested = (): number => (getLang() === "zh" ? 1500 : 300);

type Props = Omit<JSX.IntrinsicElements["input"], "value" | "type" | "onInput" | "onCompositionStart" | "onCompositionEnd"> & { value: string; onType: (text: string) => void; /** a word is being put together, or is done */ onComposing?: (on: boolean) => void };
export function SearchInput({ value, onType, onComposing, ...more }: Props) {
  /** what's in the field and isn't looked for yet; null: it's what is */
  const [held, setHeld] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  // (kept here: before iOS 16.4 an input event doesn't say that it's part of a word)
  const composing = useRef(false);
  const latest = useRef({ value, onType });
  latest.current = { value, onType };
  const put = (text: string) => {
    clearTimeout(timer.current);
    setHeld(null);
    if (text !== latest.current.value) latest.current.onType(text);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <input
      {...more}
      type="search"
      value={held ?? value}
      onInput={(event) => {
        const text = event.currentTarget.value;
        if (!composing.current || !UNDONE.test(event.data ?? "")) return put(text);
        clearTimeout(timer.current);
        setHeld(text);
        timer.current = setTimeout(() => put(text), rested());
      }}
      // (by the events' own names: Preact takes onCompositionStart to be for one called "CompositionStart", and there's none)
      {...{
        oncompositionstart: () => {
          composing.current = true;
          onComposing?.(true);
        },
        oncompositionend: (event: { currentTarget: HTMLInputElement }) => {
          composing.current = false;
          put(event.currentTarget.value);
          onComposing?.(false);
        },
      }}
    />
  );
}
