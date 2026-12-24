// The other side's pages, ahead of time (T107): a merchant goes from their own pages to their shop's as its buyers see it,
// and back, all day. Each side is an app of its own, so the first time after every new version the scripts of the one
// they go to weren't here, and there was a blank between the two. Now the side that's open brings the other's usual
// pages in once the phone has nothing else to do, and says that they're here (src/client/has.ts). What they are,
// scripts/build.mjs writes down (assets/side-<build>.json), and names in the page.
import { BASE } from "../base";
import { readHas } from "../engine/has";
import { hasPages } from "./has";

interface Side {
  pages: string[];
  files: string[];
}

export async function bringOther(): Promise<void> {
  const build = document.querySelector<HTMLMetaElement>('meta[name="other-side"]')?.content;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  if (!build || connection?.saveData || connection?.effectiveType?.includes("2g")) return;
  try {
    const side = (await (await fetch(`${BASE}/assets/side-${build}.json`)).json()) as Side;
    if (side.pages.every((page) => readHas(document.cookie).get(build)?.has(page))) return;
    // (one after another: nothing here is waited for)
    for (const file of side.files) {
      const res = await fetch(`${BASE}/assets/${file}`, { priority: "low" } as RequestInit);
      if (!res.ok) return;
      await res.arrayBuffer();
    }
    hasPages(side.pages, build);
  } catch {
    // (no network just then: the other side comes as it's gone to)
  }
}
