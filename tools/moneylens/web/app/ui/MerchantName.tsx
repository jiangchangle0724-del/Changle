// A merchant's name in a heading or a list: on a Chinese page its Chinese name, then, quieter, the English it was
// translated from (Steve, 2026-12-20: 「所有翻译成中文的都要保留原始英文」). Sentences and labels use `merchantText`,
// the same words as one string.
import { nameParts } from "../../../src/app/names";
import { getLang } from "../first-words";
import { isDemo } from "./room";

/** An account's or a goal's name: as the person wrote it; the demo's, invented in both languages, in the page's. */
export const heldName = (name: string): string => (isDemo() ? name.split(" · ")[getLang() === "zh" ? 0 : 1] : undefined) ?? name;

/** A statement's words; the demo's, on an English page, without the Chinese its shops go by as well. */
export const asWorded = (words: string): string =>
  isDemo() && getLang() !== "zh" ? words.replace(/^\p{Script=Han}[^A-Za-z]*(?=[A-Za-z])/u, "") : words;

/** A line as its statement words it, with what stands under it. */
export const wording = (line: { description: string; memo?: string }): string =>
  line.memo ? `${asWorded(line.description)} · ${line.memo}` : asWorded(line.description);

/** (the demo's shops are invented in both languages too: an English page has the English) */
function partsOf(name: string, own?: ReadonlySet<string>): { name: string; english?: string } {
  if (!isDemo()) return nameParts(name, getLang(), own);
  const both = nameParts(name, "zh");
  return getLang() === "zh" ? both : { name: both.english ?? both.name };
}

export const merchantText = (name: string, own?: ReadonlySet<string>): string => {
  const parts = partsOf(name, own);
  return parts.english === undefined ? parts.name : `${parts.name} ${parts.english}`;
};

export function MerchantName({ name, own }: { name: string; own?: ReadonlySet<string> }) {
  const parts = partsOf(name, own);
  return parts.english === undefined ? <>{parts.name}</> : <>{parts.name} <span class="name-english" lang="en">{parts.english}</span></>;
}
