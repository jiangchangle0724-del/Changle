// 一趟问完 (T125): the database is a way off from the Worker, some tens of milliseconds there and back, and a page asks it a
// dozen things. What's asked for at the same moment goes in one trip, and what this request has asked already isn't asked
// again. For reading: a statement that writes goes by itself, as it always did, and nothing read before it counts after it.
// The one kind that writes and still comes along is a count of what's being looked at (`along`: gate.ts, `tried`).

interface Ask {
  statement: D1PreparedStatement;
  answer: (result: D1Result) => void;
  fail: (e: unknown) => void;
}
/** One of ours: the statement itself, what it says, and what it's asked with. */
interface Ours {
  statement: D1PreparedStatement;
  sql: string;
  args: unknown[];
}
const READS = /^\s*SELECT\b/i;

/** One that takes these along with whatever's read at the same moment. */
interface Together extends D1Database {
  along: (list: D1PreparedStatement[]) => Promise<D1Result[]>;
}
/** These, one after the other with nothing in between, in the same trip as what's read at the same moment: for a count that nothing read with it has to do with. */
export const along = (db: D1Database, list: D1PreparedStatement[]): Promise<D1Result[]> => ("along" in db ? (db as Together).along(list) : db.batch(list));

export function together(db: D1Database): D1Database {
  let waiting: Ask[] = [];
  const asked = new Map<string, Promise<D1Result>>();
  const ours = new WeakMap<object, Ours>();

  async function go() {
    const asks = waiting;
    waiting = [];
    if (asks.length > 1) {
      try {
        const results = await db.batch(asks.map(({ statement }) => statement));
        return asks.forEach(({ answer }, n) => answer(results[n]));
      } catch {
        // (one of them can't be answered, and that fails them all: each goes by itself, and only that one's asker hears of it)
      }
    }
    for (const { statement, answer, fail } of asks) statement.all().then(answer, fail);
  }
  const wait = (statement: D1PreparedStatement) =>
    new Promise<D1Result>((answer, fail) => {
      // (whatever else is asked for before anything else happens comes along)
      if (!waiting.length) setTimeout(() => void go(), 0);
      waiting.push({ statement, answer, fail });
    });
  function read({ statement, sql, args }: Ours): Promise<D1Result> {
    const key = `${sql}\n${JSON.stringify(args)}`;
    const had = asked.get(key);
    if (had) return had;
    const result = wait(statement);
    asked.set(key, result);
    result.catch(() => asked.delete(key));
    return result;
  }
  async function write<T>(what: () => Promise<T>): Promise<T> {
    asked.clear();
    try {
      return await what();
    } finally {
      asked.clear();
    }
  }

  const made = (one: Ours): D1PreparedStatement => {
    const { statement, sql, args } = one;
    const reads = READS.test(sql);
    const self = {
      bind: (...more: unknown[]) => made({ statement: statement.bind(...more), sql, args: [...args, ...more] }),
      all: () => (reads ? read(one) : write(() => statement.all())),
      first: (column?: string) =>
        reads
          ? read(one).then(({ results }) => {
              const row = results[0] as Record<string, unknown> | undefined;
              return (column === undefined ? row : row?.[column]) ?? null;
            })
          : write(() => (column === undefined ? statement.first() : statement.first(column))),
      run: () => write(() => statement.run()),
      raw: (options?: never) => write(() => statement.raw(options as never)),
    } as unknown as D1PreparedStatement;
    ours.set(self, one);
    return self;
  };
  return {
    prepare: (sql: string) => made({ statement: db.prepare(sql), sql, args: [] }),
    batch: (list: D1PreparedStatement[]) => {
      const all = list.map((one) => ours.get(one)!);
      return all.every(({ sql }) => READS.test(sql)) ? Promise.all(all.map(read)) : write(() => db.batch(all.map(({ statement }) => statement)));
    },
    exec: (sql: string) => write(() => db.exec(sql)),
    along: (list: D1PreparedStatement[]) => Promise.all(list.map((one) => wait(ours.get(one)!.statement))),
  } as unknown as Together;
}
