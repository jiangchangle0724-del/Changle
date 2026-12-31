/**
 * 都转给一个人 (Steve, 2026-12-20): besides the fewest transfers, everyone can settle up with one
 * person (the ledger's `hub`): whoever owes pays them, and they pay whoever is owed, so each person
 * makes one transfer at most. One tap, and it is whoever it makes the most sense to pay (2026-12-24;
 * core/ledger.ts, collectors): the one owed the most, or who has been collecting. 换人 is there only
 * while somebody else would do as well. It is for everyone (the change "hub"): the plan, its picture,
 * the list and every phone follow (settlement).
 *
 * 锁定这种转法 (Steve, 2026-12-30: 作为房主是可以锁定用哪种方案结算的，别人点开链接就能看到房主选的那种): whoever started the ledger
 * can keep it the way it is (Ledger.kept). Then only they change it (the change "way", which the server takes with the
 * owner's key alone), and everybody else sees which way it is, and that it was settled for them.
 */
import { Check, Lock, LockOpen } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Sheet } from "../ui/Sheet";
import { Switch } from "../ui/Switch";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { balances, collectors, hubOf, type Collector, type Ledger, type Settlement } from "./core";
import { money } from "./format";
import { oneName, personStands } from "./lines";
import { OneFace } from "./parts";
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

/** The choice under the plan's heading, and the line that says who everyone pays. `owner`: this phone started the ledger, and can keep it one way. */
export function HubChoice({ ledger, me, lang, plan, mayChange: may, owner }: { ledger: Ledger; me: string | undefined; lang: Lang; plan: Settlement; mayChange: boolean; owner?: boolean }) {
  const toast = useToast();
  const [picking, setPicking] = useState(false);
  const hub = ledger.members.find((m) => m.id === hubOf(ledger));
  const name = hub ? (hub.id === me ? say(lang, "you") : hub.name) : "";
  useEffect(() => {
    if (hub) keepHub(ledger.id, hub.id);
  }, [ledger.id, hub?.id]);
  // (they pay someone on, too, unless they are the only one owed)
  const passesOn = !!hub && plan.steps.some((s) => s.from === hub.id);
  const kept = !!ledger.kept;
  // (kept as it is: nobody's to change but whoever started the ledger)
  const mayChange = may && (!kept || !!owner);
  // (with two people there is nothing to choose, one pays the other either way; on a view link or a
  // locked ledger, nothing to change, so only who everyone pays, if anyone, or that it was settled)
  if (!hub && (ledger.members.length < 3 || (!mayChange && !kept))) return null;
  const who = collectors(ledger);
  const nets = balances(ledger);
  const most = Math.max(...Object.values(nets));
  const why = hub && most > 0 && nets[hub.id] === most ? say(lang, "hubMost") : "";
  const others = who.filter((c) => c.id !== hub?.id);
  const choose = (member: string | null, keep = kept) => {
    if (!record(ledger.id, keep || kept ? { do: "way", member, kept: keep } : { do: "hub", member })) {
      toast(say(lang, "notSaved"));
      return;
    }
    haptic(10);
  };
  const line = hub && (hub.id === me ? say(lang, passesOn ? "hubOnYou" : "hubAllYou", { why }) : say(lang, passesOn ? "hubOn" : "hubAll", { who: name, why }));
  if (kept && !mayChange)
    return (
      <div className="split-hub">
        <p className="split-hub-kept">
          <Lock aria-hidden="true" />
          <span>
            <strong>{line || say(lang, "keptFewest")}</strong>
            <small>{say(lang, owner ? "keptByYou" : "keptByOwner")}</small>
          </span>
        </p>
      </div>
    );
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
          <span>{line}</span>
          {mayChange && others.length > 0 && (
            <button type="button" className="split-hub-change" onClick={() => setPicking(true)}>
              {say(lang, "hubChange")}
            </button>
          )}
        </p>
      )}
      {mayChange && owner && (
        <div className="split-hub-keep">
          <Switch block on={kept} onChange={(on) => choose(ledger.members.some((m) => m.id === ledger.hub) ? ledger.hub! : null, on)}>
            {kept ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
            <span>
              <strong>{say(lang, "keepWay")}</strong>
              <small>{say(lang, "keepWayNote")}</small>
            </span>
          </Switch>
        </div>
      )}
      <HubPicker open={picking} onClose={() => setPicking(false)} ledger={ledger} who={who} me={me} lang={lang} onPick={(id) => (setPicking(false), id !== hub?.id && choose(id))} />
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
          const stands = personStands({ net: nets[c.id] ?? 0 });
          const on = hubOf(ledger) === c.id;
          return (
            <li key={c.id}>
              <button type="button" className={`split-hub-person${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => onPick(c.id)}>
                <OneFace ledger={ledger} id={c.id} />
                <span className="split-hub-who">
                  <span className="split-hub-name">{oneName(ledger, c.id, me, lang)}</span>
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
