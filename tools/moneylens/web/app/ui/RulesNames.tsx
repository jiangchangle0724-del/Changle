// The rules a person has made and the names they have given: two short lists. A rule opens to the category tiles the
// transactions have, and to taking it away; a name can only be taken away. Either is undone from the bar that says it.
// Last, what files a shop that none of them is for: the lists that cities publish (src/core/places.ts), which ask to be named.
import { useEffect, useRef, useState } from "preact/hooks";
import { changeRuleCategory, restoreRule, rulesAndNames } from "../../../src/app/rules-names";
import { removeName, saveName } from "../../../src/app/merchants";
import { takeBack, type Changed } from "../../../src/app/transactions";
import { offeredFor, type Usual } from "../../../src/app/usual";
import { toDecimalString } from "../../../src/core/amounts";
import { tidyName } from "../../../src/core/tidyname";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { CategoryPick } from "./CategoryPick";
import { IconBin } from "./aside";
import { LicenceLink } from "./MonthCard";
import { Note, Shell, SyncLine, useLang, type Sync } from "./common";
import { Chevron, Swatch } from "./glyphs";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import { Snack } from "./Snack";

type Undo = { message: Key; name: string; run: () => Changed };

export function RulesNames({ vault, back, locked, gone, signedOut }: { vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [, setVersion] = useState(0);
  const [sync, setSync] = useState<Sync>("working");
  const [undo, setUndo] = useState<Undo | null>(null);
  const [failed, setFailed] = useState(false);
  /** The rule whose categories are in sight. */
  const [open, setOpen] = useState<string | null>(null);
  const places = useRef<Usual | null>(null);
  const alive = useRef(true);
  const round = useRef(0);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };

  /** Keeps what changed on this device and sends it; and redraws, since a sync may bring records from another device. */
  const keep = (store: Store): void => {
    setVersion((v) => v + 1);
    setSync("working");
    const n = ++round.current;
    void (async () => {
      const remote = roomRemote();
      let synced: Synced | null;
      try {
        await store.flush();
        synced = await store.sync(remote);
      } catch {
        synced = null;
      }
      if (!alive.current) return;
      if (remote.signedOut !== null) return ends.current.signedOut();
      if (remote.locked) return ends.current.locked();
      if (synced && !synced.ok && synced.why === "wrong-vault") return ends.current.gone();
      setVersion((v) => v + 1);
      if (n !== round.current) return;
      const pending = store.status().pending;
      setSync(synced === null ? { why: "device" } : pending === 0 ? "done" : synced.ok ? { pending } : synced.why === "offline" ? "offline" : { why: synced.why });
    })();
  };

  // This device's copy of the vault, in step with the server first (another device may have changed the rules or names).
  useEffect(() => {
    alive.current = true;
    let held: Room | null = null;
    void (async () => {
      try {
        const opened = await openRoom(vault);
        if (!alive.current) return void (opened !== "taken" && opened.release());
        if (opened === "taken") return setRoom("taken");
        held = opened;
        setRoom(opened);
        keep(opened.store);
      } catch {
        if (alive.current) setRoom("broken");
      }
    })();
    return () => {
      alive.current = false;
      held?.release();
    };
  }, [vault]);

  const store = room && typeof room === "object" ? room.store : null;
  if (!store) return <Shell back={back} heading="rulesTitle">
    {room === "taken" || room === "broken" ? <Note tone="error">{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note> : <p class="hint" role="status">{t("working")}</p>}
  </Shell>;
  const { rules, names, categories, usual } = rulesAndNames(store);
  // (worked out once: a tile never changes places while the page is open)
  const tiles = (places.current ??= usual);
  const categoryText = (id: string) => categories.find(c => c.id === id)?.[getLang()] ?? t("uncategorized");
  const apply = (result: Changed, next: Undo | null) => {
    setFailed(!result.ok);
    if (!result.ok) return;
    setUndo(next);
    keep(store);
  };

  return <Shell back={back} heading="rulesTitle">
    {!isDemo() && <SyncLine sync={sync} />}
    {failed && <Note tone="error">{t("moveFailed")}</Note>}
    <section class="panel" aria-labelledby="rules-heading">
      <h2 class="sub" id="rules-heading">{t("rulesHeading")}</h2>
      {rules.length === 0 ? <p class="hint">{t("rulesEmpty")}</p> : <ul class="rules-list">{rules.map(({ rule, account, lines }) => {
        const name = rule.text ? tidyName(rule.text) : t("rulesAny"), on = open === rule.id, id = `rule-${rule.id}`;
        const facts = [
          categoryText(rule.category),
          t("rulesCount", { n: lines }),
          rule.off && t("rulesOff"),
          account?.name ?? rule.account,
          rule.direction && t(rule.direction === "in" ? "rulesIn" : "rulesOut"),
          rule.min !== undefined && `≥ ${toDecimalString(rule.min, account?.currency)}`,
          rule.max !== undefined && `≤ ${toDecimalString(rule.max, account?.currency)}`,
        ].filter(Boolean).join(" · ");
        return <li key={rule.id}>
          <button type="button" class="rule-row" aria-expanded={on} aria-controls={on ? id : undefined} onClick={() => setOpen(on ? null : rule.id)}>
            <Swatch category={categories.some((c) => c.id === rule.category) ? rule.category : null} />
            <span class="rule-name">{name}</span>
            <span class="rule-facts">{facts}</span>
            <Chevron />
          </button>
          {on && <div class="rule-open" id={id}>
            <CategoryPick legend={t("ledgerCategory")} usual={rule.direction === "in" ? tiles.in : tiles.out} groups={offeredFor(store, rule.direction === "in" ? 1 : -1)} current={rule.category} pick={(category) => {
              if (category !== rule.category) apply(changeRuleCategory(store, rule.id, category), {
                message: "rulesChanged", name, run: () => changeRuleCategory(store, rule.id, rule.category),
              });
            }} />
            <button type="button" class="btn btn-quiet btn-small rule-remove" onClick={() => { setOpen(null); apply(takeBack(store, rule.id), {
              message: "rulesRemoved", name, run: () => restoreRule(store, rule),
            }); }}>{t("rulesRemove")}</button>
          </div>}
        </li>;
      })}</ul>}
    </section>
    <section class="panel" aria-labelledby="names-heading">
      <h2 class="sub" id="names-heading">{t("namesHeading")}</h2>
      {names.length === 0 ? <p class="hint">{t("namesEmpty")}</p> : <ul class="rules-list">{names.map(({ alias, lines }) => <li class="rule-row" key={alias.id}>
        <Swatch category={alias.category ?? "own"} />
        <span class="rule-name">{alias.name}</span>
        <span class="rule-facts">{[alias.phrase, alias.category && categoryText(alias.category), t("namesCount", { n: lines })].filter(Boolean).join(" · ")}</span>
        <button type="button" class="name-remove" aria-label={t("namesRemove", { name: alias.name })} onClick={() => apply(removeName(store, alias.id), {
          message: "ledgerUnnamed", name: alias.name, run: () => saveName(store, alias),
        })}><IconBin /></button>
      </li>)}</ul>}
    </section>
    {!isDemo() && <section class="panel" aria-labelledby="places-heading">
      <h2 class="sub" id="places-heading">{t("placesHeading")}</h2>
      <p class="hint">{t("placesNote")}</p>
      <LicenceLink class="more-link">{t("placesFrom")}</LicenceLink>
    </section>}
    {undo && <Snack key={undo.message + undo.name} said={t(undo.message, { name: undo.name })} close={() => setUndo(null)}>
      <button type="button" onClick={() => apply(undo.run(), null)}>{t("ledgerUndo")}</button>
    </Snack>}
  </Shell>;
}
