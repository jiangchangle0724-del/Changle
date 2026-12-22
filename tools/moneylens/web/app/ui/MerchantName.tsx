// A merchant's name in a heading or a list: on a Chinese page its Chinese name, then, quieter, the English it was
// translated from (Steve, 2026-12-20: 「所有翻译成中文的都要保留原始英文」). Sentences and labels use `shownName`,
// the same words as one string.
import { nameParts } from "../../../src/app/names";
import { getLang } from "../first-words";
import { isDemo } from "./room";

/** An account's or a goal's name: as the person wrote it; the demo's, invented in both languages, in the page's. */
export const heldName = (name: string): string => (isDemo() ? name.split(" · ")[getLang() === "zh" ? 0 : 1] : undefined) ?? name;

export function MerchantName({ name, own }: { name: string; own?: ReadonlySet<string> }) {
  const parts = nameParts(name, getLang(), own);
  return parts.english === undefined ? <>{parts.name}</> : <>{parts.name} <span class="name-english" lang="en">{parts.english}</span></>;
}
