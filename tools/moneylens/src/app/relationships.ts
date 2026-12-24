import type { CsvLayout } from "../core/model";
import type { Json, Value } from "../vault/records";
import { Store } from "../vault/sync";
import { sameLayout } from "./layouts";

/**
 * Is `id`'s link to `partner` a pair: named back, and neither line naming the other in `notWith`? A "no" on either line
 * outweighs a "yes" given at the same time on another device (C47, finding 3): the reconciling pass then clears the links.
 */
export function reciprocal(store: Store, id: string, partner: string): boolean {
  return partner !== id && store.kind(partner) === "txn" && store.get(partner)?.pair === id && !apart(store, id, partner);
}

/** Has the person said these two lines are not one move (`notWith`, on either of them)? */
function apart(store: Store, id: string, partner: string): boolean {
  const named = (line: string, other: string): boolean => {
    const list = store.get(line)?.notWith;
    return Array.isArray(list) && list.includes(other);
  };
  return named(id, partner) || named(partner, id);
}

export function numbers(value: Value | undefined): string[] {
  return [value?.last4, ...(Array.isArray(value?.also) ? value.also : [])]
    .filter((n): n is string => typeof n === "string" && /^\d{1,4}$/.test(n));
}

/**
 * The CSV layouts an account keeps besides its own (`own`): those of `from` (its records, and of the accounts put into
 * it: their `layout` and `layouts`), in that order, each once (`sameLayout`), none the same as `own`. Undefined when none.
 */
export function layoutsOf(own: unknown, from: readonly (Value | undefined)[]): Json[] | undefined {
  const found: Json[] = [];
  for (const value of from) {
    for (const layout of [value?.layout, ...(Array.isArray(value?.layouts) ? value.layouts : [])]) {
      if (!isLayout(layout)) continue; // (one that is not a layout, whole, is left behind)
      if (sameLayout(own, layout) || found.some((seen) => sameLayout(seen, layout))) continue;
      found.push(layout as unknown as Json);
    }
  }
  return found.length ? found : undefined;
}

/** Is it a CSV layout `whose` can compare: its delimiter, width, header, and as many column names as its width? */
function isLayout(value: unknown): value is CsvLayout {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const { delimiter, width, header, names } = value as Record<string, unknown>;
  return typeof delimiter === "string" && typeof width === "number" && typeof header === "boolean"
    && Array.isArray(names) && names.length === width && names.every((name) => typeof name === "string");
}

/** Resolve the whole graph before writing. A path entering a cycle never participates in its election. */
export function reconcileRelationships(store: Store): boolean {
  const all = new Map(store.list("account").map(a => [a.id, a]));
  const roots = new Map<string, string>();
  for (const start of all.keys()) {
    let id = start;
    const path = new Set<string>();
    while (!roots.has(id) && !path.has(id)) {
      path.add(id);
      const next = all.get(id)?.mergedInto;
      if (typeof next !== "string" || !all.has(next)) break;
      id = next;
    }
    const chain = [...path];
    const root = roots.get(id) ?? chain.slice(chain.indexOf(id)).sort()[0]!;
    for (const member of path) roots.set(member, root);
  }
  const inherited = new Map<string, Set<string>>();
  const members = new Map<string, Value[]>();
  let changed = false;
  const write = (...args: Parameters<Store["change"]>) => {
    if (!store.change(...args).ok) throw new Error("Could not reconcile account or move");
    changed = true;
  };
  for (const [id, root] of roots) {
    const account = all.get(id)!;
    if (id === root) {
      if (account.mergedInto !== undefined) write(id, { mergedInto: undefined });
      continue;
    }
    const survivor = all.get(root)!;
    const union = inherited.get(root) ?? new Set(numbers(survivor));
    for (const n of numbers(account)) union.add(n);
    inherited.set(root, union);
    members.set(root, [...(members.get(root) ?? []), account]);
  }
  for (const [id, union] of inherited) {
    const survivor = all.get(id)!;
    const also = [...union].filter(n => n !== survivor.last4).sort();
    if (JSON.stringify(also) !== JSON.stringify(survivor.also ?? [])) write(id, { also });
    // (every CSV layout of the accounts put into it, as for the numbers: two devices replacing the list lose none)
    const absorbed = [...(members.get(id) ?? [])].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const layouts = layoutsOf(survivor.layout, [survivor, ...absorbed]);
    if (JSON.stringify(layouts ?? []) !== JSON.stringify(survivor.layouts ?? [])) write(id, { layouts });
  }
  for (const { kind, value } of store.everything()) {
    if (!["txn", "import", "goal", "rule"].includes(kind)) continue;
    const root = typeof value.account === "string" && roots.get(value.account);
    if (root && root !== value.account) write(value.id, { account: root });
    if (kind === "txn" && typeof value.pair === "string" && !reciprocal(store, value.id, value.pair)) {
      write(value.id, { pair: undefined });
    }
  }
  return changed;
}

/** Attach the app's reconciliation at the vault boundary so every screen uses the same sync path. */
export async function openLedger(...args: Parameters<typeof Store.open>): Promise<Store> {
  const store = await Store.open(...args);
  if (reconcileRelationships(store)) await store.flush();
  const sync = store.sync.bind(store);
  store.sync = async remote => {
    // A failed sync can still have received edits. Keep repairs locally until the next attempt.
    for (;;) {
      const result = await sync(remote);
      if (!reconcileRelationships(store)) return result;
      await store.flush();
      if (!result.ok) return result;
    }
  };
  return store;
}
