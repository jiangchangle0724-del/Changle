/** For tests that run the hub (worker/hub.ts) on Node: what the Workers runtime would give it. */
import { DatabaseSync } from "node:sqlite";

type Row = Record<string, unknown>;

/** a Durable Object's state, as much of it as the hub uses, over one SQLite database */
export function state(db = new DatabaseSync(":memory:"), alarm: number | null = null) {
  const later: Promise<unknown>[] = [];
  let ready: Promise<unknown> = Promise.resolve();
  const bind = (a: unknown) => (a === undefined ? null : typeof a === "boolean" ? Number(a) : a instanceof ArrayBuffer ? new Uint8Array(a) : a);
  const cursor = (rows: Row[], written: number) => ({
    toArray: () => rows,
    one: () => {
      if (rows.length !== 1) throw new Error(`one(): ${rows.length} rows`);
      return rows[0];
    },
    rowsWritten: written,
    [Symbol.iterator]: () => rows[Symbol.iterator](),
  });
  const sql = {
    exec(q: string, ...args: unknown[]) {
      // (several statements at once, as the hub's set-up sends some)
      if (!args.length && /;\s*\S/.test(q.trim().replace(/;\s*$/, ""))) {
        db.exec(q);
        return cursor([], 0);
      }
      const rows = db.prepare(q).all(...(args.map(bind) as never[])) as Row[];
      const written = /^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(q) ? Number((db.prepare("SELECT changes() AS c").get() as Row).c) : 0;
      return cursor(rows, written);
    },
  };
  const ctx = {
    storage: {
      sql,
      getAlarm: async () => alarm,
      setAlarm: async (t: number | Date) => void (alarm = Number(t)),
      deleteAlarm: async () => void (alarm = null),
    },
    blockConcurrencyWhile: (f: () => Promise<unknown>) => (ready = f()),
    waitUntil: (p: Promise<unknown>) => void later.push(p),
    getWebSockets: () => [],
    acceptWebSocket: () => {},
  };
  return {
    db,
    ctx,
    alarm: () => alarm,
    clearAlarm: () => void (alarm = null),
    ready: () => ready,
    /** everything the hub handed to waitUntil, finished */
    settled: async () => {
      while (later.length) await Promise.allSettled(later.splice(0));
    },
  };
}
