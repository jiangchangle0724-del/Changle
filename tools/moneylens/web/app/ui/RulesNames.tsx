import { useEffect, useRef, useState } from "preact/hooks";
import { changeRuleCategory, restoreRule, rulesAndNames } from "../../../src/app/rules-names";
import { removeName, saveName } from "../../../src/app/merchants";
import { takeBack, type Changed } from "../../../src/app/transactions";
import { toDecimalString } from "../../../src/core/money";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { Note, Shell, SyncLine, useLang, type Sync } from "./common";
import { isDemo, openRoom, roomRemote, type Room } from "./room";

type Undo = { message: Key; name: string; run: () => Changed };

export function RulesNames({ vault, back, locked, gone, signedOut }: { vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [, setVersion] = useState(0);
  const [sync, setSync] = useState<Sync>("working");
  const [undo, setUndo] = useState<Undo | null>(null);
  const [failed, setFailed] = useState(false);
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
  const { rules, names, categories } = rulesAndNames(store);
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
    {undo && <div class="panel rules-undo">
      <Note tone="done">{t(undo.message, { name: undo.name })}</Note>
      <button class="btn btn-quiet" onClick={() => apply(undo.run(), null)}>{t("ledgerUndo")}</button>
    </div>}
    <h2>{t("rulesHeading")}</h2>
    {!rules.length && <p class="hint">{t("rulesEmpty")}</p>}
    {rules.map(({ rule, account, lines }) => {
      const name = rule.text || t("rulesAny");
      const conditions = [
        rule.off && t("rulesOff"),
        account?.name ?? rule.account,
        rule.direction && t(rule.direction === "in" ? "rulesIn" : "rulesOut"),
        rule.min !== undefined && `≥ ${toDecimalString(rule.min, account?.currency)}`,
        rule.max !== undefined && `≤ ${toDecimalString(rule.max, account?.currency)}`,
      ].filter(Boolean).join(" · ");
      return <article class="panel rule-entry" key={rule.id}>
        <h3>{name}</h3>
        {conditions && <p>{conditions}</p>}
        <p class="hint">{t("rulesCount", { n: lines })}</p>
        <label class="field">{t("rulesCategory")}
          <select value={rule.category} onChange={e => {
            const category = e.currentTarget.value;
            if (category !== rule.category) apply(changeRuleCategory(store, rule.id, category), {
              message: "rulesChanged", name, run: () => changeRuleCategory(store, rule.id, rule.category),
            });
          }}>
            {!categories.some(c => c.id === rule.category) && <option disabled value={rule.category}>{t("uncategorized")}</option>}
            {categories.map(c => <option key={c.id} value={c.id}>{categoryText(c.id)}</option>)}
          </select>
        </label>
        <button class="btn btn-quiet" onClick={() => apply(takeBack(store, rule.id), {
          message: "rulesRemoved", name, run: () => restoreRule(store, rule),
        })}>{t("rulesRemove")}</button>
      </article>;
    })}
    <h2>{t("namesHeading")}</h2>
    {!names.length && <p class="hint">{t("namesEmpty")}</p>}
    {names.map(({ alias, lines }) => <article class="panel rule-entry" key={alias.id}>
      <h3>{alias.name}</h3>
      <p>{alias.phrase}</p>
      {alias.category && <p>{categoryText(alias.category)}</p>}
      <p class="hint">{t("namesCount", { n: lines })}</p>
      <button class="btn btn-quiet" onClick={() => apply(removeName(store, alias.id), {
        message: "ledgerUnnamed", name: alias.name, run: () => saveName(store, alias),
      })}>{t("namesRemove")}</button>
    </article>)}
  </Shell>;
}
