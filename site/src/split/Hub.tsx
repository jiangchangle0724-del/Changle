/**
 * 都转给一个人 (Steve, 2026-12-20): besides the fewest transfers, everyone can settle up with one
 * person (the ledger's `hub`): whoever owes pays them, and they pay whoever is owed, so each person
 * makes one transfer at most. Anyone in the ledger picks who, for everyone (the change "hub"); the
 * plan, its picture, the list and every phone follow (core/ledger.ts, settlement).
 */
import { Check } from "lucide-react";
import { useState } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Sheet } from "../ui/Sheet";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { balances, type Ledger, type Settlement } from "./core";
import { money } from "./format";
import { nameFor, personStands } from "./lines";
import { Face } from "./parts";
import { record } from "./syncing";
import { say } from "./words";

type Way = "fewest" | "hub";

/** The choice under the plan's heading, and the line that says who everyone pays. */
export function HubChoice({ ledger, me, lang, plan, mayChange }: { ledger: Ledger; me: string | undefined; lang: Lang; plan: Settlement; mayChange: boolean }) {
  const toast = useToast();
  const [picking, setPicking] = useState(false);
  const hub = ledger.members.find((m) => m.id === ledger.hub);
  const name = hub ? nameFor(ledger, hub.id, me, lang) : "";
  // (they pay someone on, too, unless they are the only one owed)
  const passesOn = !!hub && plan.steps.some((s) => s.from === hub.id);
  // (with two people there is nothing to choose, one pays the other either way; on a view link or a
  // locked ledger, nothing to change, so only who everyone pays, if anyone)
  if (!hub && (ledger.members.length < 3 || !mayChange)) return null;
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
          onChange={(way) => (way === "fewest" ? hub && choose(null) : setPicking(true))}
          items={[
            { key: "fewest", label: say(lang, "wayFewest") },
            { key: "hub", label: say(lang, "wayHub") },
          ]}
        />
      )}
      {hub && (
        <p className="split-hub-line">
          <span>{hub.id === me ? say(lang, passesOn ? "hubOnYou" : "hubAllYou") : say(lang, passesOn ? "hubOn" : "hubAll", { who: name })}</span>
          {mayChange && (
            <button type="button" className="split-hub-change" onClick={() => setPicking(true)}>
              {say(lang, "hubChange")}
            </button>
          )}
        </p>
      )}
      <HubPicker open={picking} onClose={() => setPicking(false)} ledger={ledger} me={me} lang={lang} onPick={(id) => (setPicking(false), id !== ledger.hub && choose(id))} />
    </div>
  );
}

/** 谁来收钱？ Everyone in the ledger, you first, each with where they stand now. */
function HubPicker({ open, onClose, ledger, me, lang, onPick }: { open: boolean; onClose: () => void; ledger: Ledger; me: string | undefined; lang: Lang; onPick: (id: string) => void }) {
  const nets = balances(ledger);
  const people = [...ledger.members].sort((a, b) => Number(b.id === me) - Number(a.id === me));
  return (
    <Sheet open={open} onClose={onClose} lang={lang} category="tool" title={say(lang, "hubPick")}>
      <p className="split-note">{say(lang, "hubPickBody")}</p>
      <ul className="split-hub-people" aria-label={say(lang, "hubPick")}>
        {people.map((m) => {
          const stands = personStands({ net: nets[m.id] ?? 0 });
          const on = ledger.hub === m.id;
          return (
            <li key={m.id}>
              <button type="button" className={`split-hub-person${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => onPick(m.id)}>
                <Face name={m.name} ledger={ledger} id={m.id} />
                <span className="split-hub-who">
                  <span className="split-hub-name">{nameFor(ledger, m.id, me, lang)}</span>
                  <span className={`split-hub-stands is-${stands.word}`}>
                    {say(lang, stands.word)}
                    {stands.amount !== null && ` ${money(stands.amount, ledger.currency, lang)}`}
                  </span>
                </span>
                {on && <Check aria-hidden="true" className="split-hub-check" />}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
