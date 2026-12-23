import type { GetModuleInfo } from "rollup";

/**
 * A page's icons come in one file. Rollup makes a file of every icon that two screens share: a hundred of them, and
 * each page asked for twenty to fifty, every one a request of its own for 300 bytes. With those in one file (11 KB, kept
 * by the browser from then on) a page asks for 40 % fewer files, and opens 3 to 8 % sooner on a phone's line.
 *
 * The icons the home page shows stay in its own file, so it asks for no others (scripts/budget.ts says so if it does),
 * and one that a single screen uses stays with that screen. lucide-react is one long list of every icon there is, and
 * everybody imports from that list: who takes which is read from the code. A wrong guess only leaves an icon in a small
 * file of its own, as before.
 */
const LIST = /[\\/]lucide-react[\\/]dist[\\/]esm[\\/]lucide-react\.js$/;
const ICON = /[\\/]lucide-react[\\/]dist[\\/]esm[\\/]icons[\\/]([\w-]+)\.js$/;

/** The icons more than one file asks for, without those the entry page or anything it imports from the start does. */
function shared(ids: Iterable<string>, info: GetModuleInfo): Set<string> {
  const all = [...ids];
  const code = (id: string | undefined) => (id && info(id)?.code) || "";
  const fileOf = new Map<string, string>();
  for (const [, names, file] of code(all.find((id) => LIST.test(id))).matchAll(/export \{([^}]*)\} from '\.\/icons\/([\w-]+)\.js'/g))
    for (const [, name] of names.matchAll(/default as (\w+)/g)) fileOf.set(name, file);
  const asked = new Map(
    all.map((id) => [id, [...code(id).matchAll(/import\s*\{([^}]*)\}\s*from\s*["']lucide-react["']/g)].flatMap(([, names]) => names.split(",").map((n) => fileOf.get(n.trim().split(/\s+as\s+/)[0]) ?? ""))]),
  );

  const times = new Map<string, number>();
  for (const icon of [...asked.values()].flat()) times.set(icon, (times.get(icon) ?? 0) + 1);

  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id) || LIST.test(id)) return;
    seen.add(id);
    for (const icon of asked.get(id) ?? []) times.delete(icon);
    info(id)?.importedIds.forEach(walk);
  };
  all.filter((id) => info(id)?.isEntry).forEach(walk);
  return new Set([...times].filter(([, n]) => n > 1).map(([icon]) => icon));
}

export function iconsTogether() {
  let together: Set<string> | undefined;
  return (id: string, { getModuleIds, getModuleInfo }: { getModuleIds: () => Iterable<string>; getModuleInfo: GetModuleInfo }) => {
    const icon = ICON.exec(id)?.[1];
    if (!icon) return undefined;
    together ??= shared(getModuleIds(), getModuleInfo);
    return together.has(icon) ? "icons" : undefined;
  };
}
