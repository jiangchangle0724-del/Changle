import type { ShopKind } from "./types";

/** A repeatable suggestion, not a reservation. Only the server knows every shop. */
export function suggestSlug(name: string, kind: ShopKind, taken?: ReadonlySet<string>): string {
  const trimmed = name.trim();
  const words = trimmed.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g);
  let base = (words?.join("-") ?? "").slice(0, 30).replace(/-$/, "");
  if (base.length < 3) {
    // Keep short Latin names too. Four base-36 digits fit in a phone's link field.
    let hash = 0;
    for (const char of trimmed) hash = (hash * 31 + char.codePointAt(0)!) % (36 ** 4);
    base = `${base || kind}-${hash.toString(36).padStart(4, "0")}`;
  }
  let slug = base;
  for (let n = 2; taken?.has(slug); n++) {
    const suffix = `-${n}`;
    slug = base.slice(0, 30 - suffix.length).replace(/-$/, "") + suffix;
  }
  return slug;
}
