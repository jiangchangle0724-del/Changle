// A field that looks things up as it's typed in (T231). A Chinese keyboard puts a word's letters in the field before the word
// ("zhu rou", then 猪肉), and looked for as they came, every list was empty at each of them, and said 没找到. So letters that are
// still being put together wait: for the word, or till they've rested a while (an Android keyboard holds an English word so too,
// and pinyin somebody stops at is what they're after).
import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { getLang } from "../i18n";

/** What a Chinese word is put together from: letters, with what parts the syllables, and the signs of 注音. */
const SOUNDS = /^[a-z'’\s\u3100-\u312f\u02c7\u02ca\u02cb\u02d9]+$/i;
/** How long they rest before they're looked for as they are. */
const rested = (): number => (getLang() === "zh" ? 1500 : 300);

type Props = Omit<JSX.IntrinsicElements["input"], "value" | "type" | "onInput" | "onCompositionEnd"> & { value: string; onType: (text: string) => void; onComposed?: () => void };
export function SearchInput({ value, onType, onComposed, ...more }: Props) {
  /** what's in the field and isn't looked for yet; null: it's what is */
  const [held, setHeld] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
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
        if (!event.isComposing || !SOUNDS.test(event.data ?? "")) return put(text);
        clearTimeout(timer.current);
        setHeld(text);
        timer.current = setTimeout(() => put(text), rested());
      }}
      onCompositionEnd={(event) => {
        put(event.currentTarget.value);
        onComposed?.();
      }}
    />
  );
}
