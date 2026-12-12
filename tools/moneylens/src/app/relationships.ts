import type { Value } from "../vault/records";
import { Store } from "../vault/sync";

export function reciprocal(store: Store, id: string, partner: string): boolean {
  return partner !== id && store.kind(partner) === "txn" && store.get(partner)?.pair === id;
}

export function numbers(value: Value | undefined): string[] {
  return [value?.last4, ...(Array.isArray(value?.also) ? value.also : [])]
    .filter((n): n is string => typeof n === "string" && /^\d{1,4}$/.test(n));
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
  }
  for (const [id, union] of inherited) {
    const survivor = all.get(id)!;
    const also = [...union].filter(n => n !== survivor.last4).sort();
    if (JSON.stringify(also) !== JSON.stringify(survivor.also ?? [])) write(id, { also });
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
