/**
 * 都转给一个人 (Steve, 2026-12-20): besides the fewest transfers, everyone can settle up with one
 * person (the ledger's `hub`): whoever owes pays them, and they pay whoever is owed, so each person
 * makes one transfer at most. One tap, and it is whoever it makes the most sense to pay (2026-12-24;
 * core/ledger.ts, collectors): the one owed the most, or who has been collecting. 换人 is there only
 * while somebody else would do as well. It is for everyone (the change "hub"): the plan, its picture,
 * the list and every phone follow (settlement).
 */
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Sheet } from "../ui/Sheet";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { balances, collectors, type Collector, type Ledger, type Settlement } from "./core";
import { money } from "./format";
import { nameFor, personStands } from "./lines";
import { Face } from "./parts";
import { record } from "./syncing";
import { say } from "./words";

type Way = "fewest" | "hub";

/**
 * Whom everyone paid the last time this phone saw them do, by ledger: 最少几笔 and back again is back to them, not to
 * whoever is owed the most (Steve, 2026-12-30: 我点了一下最少几笔，再回来就又变成另一个人了).
 */
const lastKey = (ledger: string) => `changle.split.hub.${ledger}`;
/** (also here, for a phone that keeps nothing) */
const lastNow = new Map<string, string>();
const lastHub = (ledger: string): string | undefined => {
  try {
    return lastNow.get(ledger) ?? localStorage.getItem(lastKey(ledger)) ?? undefined;
  } catch {
    return undefined;
  }
};
function keepHub(ledger: string, who: string) {
  if (lastHub(ledger) === who) return;
  lastNow.set(ledger, who);
  try {
    localStorage.setItem(lastKey(ledger), who);
  } catch {
    // This visit only, on a phone that can't keep it.
  }
}

/** The choice under the plan's heading, and the line that says who everyone pays. */
export function HubChoice({ ledger, me, lang, plan, mayChange }: { ledger: Ledger; me: string | undefined; lang: Lang; plan: Settlement; mayChange: boolean }) {
  const toast = useToast();
  const [picking, setPicking] = useState(false);
  const hub = ledger.members.find((m) => m.id === ledger.hub);
  const name = hub ? nameFor(ledger, hub.id, me, lang) : "";
  useEffect(() => {
    if (hub) keepHub(ledger.id, hub.id);
  }, [ledger.id, hub?.id]);
  // (they pay someone on, too, unless they are the only one owed)
  const passesOn = !!hub && plan.steps.some((s) => s.from === hub.id);
  // (with two people there is nothing to choose, one pays the other either way; on a view link or a
  // locked ledger, nothing to change, so only who everyone pays, if anyone)
  if (!hub && (ledger.members.length < 3 || !mayChange)) return null;
  const who = collectors(ledger);
  const nets = balances(ledger);
  const most = Math.max(...Object.values(nets));
  const why = hub && most > 0 && nets[hub.id] === most ? say(lang, "hubMost") : "";
  const others = who.filter((c) => c.id !== ledger.hub);
  const choose = (member: string | null) => {
    if (!record(ledger.id, { do: "hub", member })) {
      toast(say(lang, "notSaved"));
      return;
    }
    haptic(10);
  };
  return (
    <div className="split-hub">
      {mayChange && (
        <Tabs<Way>
          variant="segmented"
          label={say(lang, "settleWay")}
          value={hub ? "hub" : "fewest"}
          // (back to whoever it was before, while it still makes sense to pay them)
          onChange={(way) => (way === "fewest" ? hub && choose(null) : !hub && who.length > 0 && choose((who.find((c) => c.id === lastHub(ledger.id)) ?? who[0]).id))}
          items={[
            { key: "fewest", label: say(lang, "wayFewest") },
            { key: "hub", label: say(lang, "wayHub") },
          ]}
        />
      )}
      {hub && (
        <p className="split-hub-line">
          <span>{hub.id === me ? say(lang, passesOn ? "hubOnYou" : "hubAllYou", { why }) : say(lang, passesOn ? "hubOn" : "hubAll", { who: name, why })}</span>
          {mayChange && others.length > 0 && (
            <button type="button" className="split-hub-change" onClick={() => setPicking(true)}>
              {say(lang, "hubChange")}
            </button>
          )}
        </p>
      )}
      <HubPicker open={picking} onClose={() => setPicking(false)} ledger={ledger} who={who} me={me} lang={lang} onPick={(id) => (setPicking(false), id !== ledger.hub && choose(id))} />
    </div>
  );
}

/** 谁来收钱？ Those it makes sense to pay, the best first, each with what they are owed, or how many have paid them already. */
function HubPicker({ open, onClose, ledger, who, me, lang, onPick }: { open: boolean; onClose: () => void; ledger: Ledger; who: Collector[]; me: string | undefined; lang: Lang; onPick: (id: string) => void }) {
  const nets = balances(ledger);
  return (
    <Sheet open={open} onClose={onClose} lang={lang} category="tool" title={say(lang, "hubPick")}>
      <p className="split-note">{say(lang, "hubPickBody")}</p>
      <ul className="split-hub-people" aria-label={say(lang, "hubPick")}>
        {who.map((c, i) => {
          const m = ledger.members.find((x) => x.id === c.id)!;
          const stands = personStands({ net: nets[m.id] ?? 0 });
          const on = ledger.hub === m.id;
          return (
            <li key={m.id}>
              <button type="button" className={`split-hub-person${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => onPick(m.id)}>
                <Face name={m.name} ledger={ledger} id={m.id} />
                <span className="split-hub-who">
                  <span className="split-hub-name">{nameFor(ledger, m.id, me, lang)}</span>
                  {c.has ? (
                    <span className="split-hub-stands">{say(lang, "hubHas", { n: c.has })}</span>
                  ) : (
                    <span className={`split-hub-stands is-${stands.word}`}>
                      {say(lang, stands.word)}
                      {stands.amount !== null && ` ${money(stands.amount, ledger.currency, lang)}`}
                    </span>
                  )}
                </span>
                {i === 0 && who.length > 1 && <span className="split-hub-best">{say(lang, "hubBest")}</span>}
                {on && <Check aria-hidden="true" className="split-hub-check" />}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
