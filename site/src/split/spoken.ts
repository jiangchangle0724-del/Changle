/**
 * Come from another tool's page (table.ts), which was being read in this language: 两清 goes on in it, from
 * its first frame. What is chosen here afterwards stands.
 */
import { useLayoutEffect } from "react";
import type { Lang } from "../i18n";
import { useStore } from "../store";

export function useSpoken(lang: Lang | undefined) {
  const { lang: now, setLang } = useStore();
  useLayoutEffect(() => {
    if (lang && lang !== now) setLang(lang);
    // (once, as the page opens)
  }, []);
}
