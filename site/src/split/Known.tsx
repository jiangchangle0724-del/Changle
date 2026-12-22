/**
 * The people from your other ledgers, a tap away wherever someone is added (familiar.ts), and for a
 * ledger being started (`table`) everyone from the last one at once. With nobody left to offer there
 * is nothing here.
 */
import { Users } from "lucide-react";
import { useMemo } from "react";
import { useAccount } from "../account/AccountContext";
import type { Lang } from "../i18n";
import { familiar, freshNames } from "./familiar";
import { markOf } from "./people";
import { useSaved } from "./store";
import { listed } from "./syncing";
import { say } from "./words";

export function Known({ here, room, ledger, table = false, onAdd, lang }: { here: string[]; room: number; /** the ledger they are added to, when there is one: its own people are no news */ ledger?: string; table?: boolean; onAdd: (names: string[]) => void; lang: Lang }) {
  const saved = useSaved();
  const { me: user } = useAccount();
  const account = user?.id ?? null;
  const { people, last } = useMemo(
    () => familiar(saved.ledgers.flatMap((l, i) => (l.id !== ledger && listed(saved.held[i], account) ? [{ ledger: l, me: saved.me[l.id] }] : [])), user?.name),
    [saved, account, user?.name, ledger],
  );
  // (names as they are in those ledgers: joined with what separates them, so none is taken for two)
  const fresh = (names: string[]) => freshNames(names.join(","), here, room);
  const one = fresh(people);
  const everyone = table ? fresh(last) : [];
  if (!one.length) return null;
  return (
    <div className="split-known" role="group" aria-label={say(lang, "knownPeople")}>
      {everyone.length > 1 && (
        <button type="button" className="split-known-one is-table" onClick={() => onAdd(everyone)}>
          <Users aria-hidden="true" />
          {say(lang, "sameTable")}
        </button>
      )}
      {one.map((name) => (
        <button key={name} type="button" className="split-known-one" onClick={() => onAdd([name])}>
          <span className="split-face" aria-hidden="true">
            {markOf(name)}
          </span>
          {name}
        </button>
      ))}
    </div>
  );
}
