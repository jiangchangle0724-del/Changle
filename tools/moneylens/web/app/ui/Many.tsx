// Several statements at once (C80; src/app/batch.ts): a month's files chosen together, a file with more than one
// account in it, or all that waits in the inbox. They stand under their accounts, oldest first, each shown as it is
// read: what it covers and what is new in it. Those with nothing to ask go in with one press; one with something open
// says what, and is opened and saved from there. A file's name is said only where nothing else tells which file it was,
// and is never kept.
import type { ComponentChildren } from "preact";
import { askedOnce, isOpen, isPlain, lookOf, nameOf, nothingNew, spanOf, type FoundItem, type Item, type Look } from "../../../src/app/batch";
import type { Refusal } from "../../../src/app/importing";
import { accounts } from "../../../src/app/ledger";
import type { Store } from "../../../src/vault/sync";
import { t, type Key } from "../i18n";
import { accountColour } from "./Accounts";
import { MaybeHeld } from "./MaybeHeld";
import { heldName } from "./MerchantName";
import { IconCheck, Note, sentences } from "./common";
import { Chevron } from "./glyphs";
import { spanText } from "./span";

const LOOKS: Record<Look, Key> = { failed: "manyFailed", asks: "manyAsks", whose: "manyWhose", guessed: "manyGuessed", mismatch: "manyMismatch", unread: "manyUnreadLines", doubt: "manyDoubt", likely: "manyLikely" };

type Of = FoundItem | (Item & { at: "saved" });
/** An account and its statements: one the vault holds, or a new one, with the colour its card has or will have. */
type Group = { key: string; name: string; colour: string; fresh: boolean; items: Of[] };

const daysOf = (item: Of): { from?: string; to?: string } => (item.at === "saved" ? item : spanOf(item.statement));

function groupsOf(store: Store, items: readonly Item[]): Group[] {
  const held = accounts(store).filter((account) => !account.closed), groups = new Map<string, Group>();
  let made = 0;
  for (const item of items) {
    if (item.at !== "saved" && item.at !== "found") continue;
    const id = item.at === "saved" ? item.account : "held" in item.target ? item.target.held.id : undefined;
    const name = id === undefined ? nameOf((item as FoundItem).target) : held.find((account) => account.id === id)?.name ?? "";
    const key = id ?? `new ${name}`;
    const group = groups.get(key) ?? { key, name, fresh: id === undefined, colour: accountColour(id === undefined ? held.length + made++ : Math.max(0, held.findIndex((account) => account.id === id))), items: [] };
    groups.set(key, { ...group, items: [...group.items, item] });
  }
  const first = (item: Of): string => daysOf(item).from ?? "";
  return [...groups.values()].map((group) => ({ ...group, items: group.items.sort((a, b) => (first(a) < first(b) ? -1 : first(a) > first(b) ? 1 : a.key - b.key)) }));
}

export function Many({ items, reading, done, store, refused, look, settle, keep, finish, other }: {
  items: Item[];
  /** which of them is being read, while they are */
  reading?: { n: number; of: number };
  /** what of them is in so far */
  done: { statements: number; added: number };
  store: Store;
  /** why a file was not read, in words */
  refused: Record<Refusal, Key>;
  look: (item: Item) => void;
  /** the account these are of, by its id, or `NEW`: asked once for all of them */
  settle: (of: readonly Item[], into: string) => void;
  keep: () => void;
  finish: () => void;
  other: () => void;
}) {
  const plain = items.filter(isPlain), open = items.filter(isOpen);
  const groups = groupsOf(store, items).map((group) => ({ ...group, asked: reading ? null : askedOnce(group.items) }));
  /** those that wait for their account's answer, and not to be looked at each */
  const waits = groups.reduce((n, { asked, items: of }) => n + (asked ? of.filter((item) => item.at === "found" && lookOf(item) === "whose").length : 0), 0);
  const lines = plain.reduce((n, item) => n + item.shown.counts.fresh, 0), fills = plain.reduce((n, item) => n + item.shown.fills.length, 0);
  /** a row: its words, what it waits for at its end, and pressed where there is something to look at */
  const row = (item: Item, main: ComponentChildren, sub: ComponentChildren, end: ComponentChildren) => {
    const words = <><span class="many-words"><span>{main}</span>{sub && <span class="hint facts">{sub}</span>}</span>{end}</>;
    return <li key={`${item.key}-${item.at}`} class="many-come">
      {!reading && (item.at === "found" || item.at === "unclear") ? <button type="button" class="many-row" data-statement={item.key} onClick={() => look(item)}>{words}<Chevron /></button> : <div class="many-row">{words}</div>}
    </li>;
  };
  const check = <span class="many-check">{t("manyCheck")}</span>;
  /** Those of a new account's that go in with the first of them once it is looked at (kin.ts): one is to be looked at, not each. */
  const following = (group: Group): ReadonlySet<number> => new Set(group.fresh ? group.items.filter((item) => item.at === "found" && !nothingNew(item) && lookOf(item) === "guessed").slice(1).map((item) => item.key) : []);
  /** `asked`: whose it is stands over it, for all of the account's at once. `follows`: it waits for the one above. */
  const statement = (item: Of, asked: boolean, follows: boolean) => {
    if (item.at === "saved") return row(item, spanText(item), null, <span class="many-in"><IconCheck />{item.added > 0 || (!item.filled && !item.noted) ? t("manySaved", { n: item.added }) : item.filled > 0 ? t("manyFilled", { n: item.filled }) : t("manyNoted")}</span>);
    const { counts } = item.shown;
    if (nothingNew(item)) return row(item, spanText(daysOf(item)), null, <span class="many-none">{t("manyAllHeld")}</span>);
    if (follows) return row(item, spanText(daysOf(item)), null, <span class="many-none">{t("manyFresh", { n: counts.fresh })}</span>);
    const looks = lookOf(item), why = asked && looks === "whose" ? null : looks, gone = item.shown.heard?.gone.length ?? 0, held = (counts.exact > 0 || gone > 0) && <>{counts.exact > 0 && <span>{t("manyHeld", { n: counts.exact })}</span>}{gone > 0 && <span>{t("manyGone", { n: gone })}</span>}</>;
    return why
      ? row(item, spanText(daysOf(item)), <><span class="many-why">{t(why === "unread" && item.read.from === "shots" ? "manyCut" : why === "mismatch" && item.statement.off ? "manySumsOff" : why === "whose" && "fresh" in item.target ? "manyWhoseHeld" : LOOKS[why], { n: why === "unread" ? item.statement.unread : counts.likely })}</span>{held}</>, check)
      : row(item, spanText(daysOf(item)), held, <strong class="many-count">{counts.fresh > 0 ? t("manyFresh", { n: counts.fresh }) : item.shown.fills.length > 0 ? t("manyFills", { n: item.shown.fills.length }) : t("manyDue")}</strong>);
  };
  const files = items.filter((item) => item.at === "unclear" || item.at === "refused");
  const waiting = items.filter((item) => item.at === "reading").length;
  return (
    <>
      <section class="panel many" aria-labelledby="many-title" aria-busy={!!reading}>
        <div role="status"><h2 class="sub" id="many-title">{reading ? t("manyReading", { n: reading.n, of: reading.of }) : t("manyTitle", { n: items.length })}</h2></div>
        {done.statements > 0 && <Note tone="done">{t("manyDone", { n: done.statements, added: done.added })}</Note>}
        {groups.map((group) => ({ ...group, follow: following(group) })).map((group) => (
          <section class="many-account" key={group.key} aria-label={group.name}>
            <h3 class="many-name"><span class={`statement-card ${group.colour}`} aria-hidden="true" /><span>{heldName(group.name)}{group.fresh && <> <span class="many-new">{t("manyNewAccount")}</span></>}</span></h3>
            {group.asked && <MaybeHeld target={group.asked} say={(into) => settle(group.items, into)} />}
            {group.follow.size > 0 && !reading && <p class="hint many-follow">{t("manyFollow", { n: group.follow.size })}</p>}
            <ul class="many-list">{group.items.map((item) => statement(item, !!group.asked, group.follow.has(item.key)))}</ul>
          </section>
        ))}
        {files.length > 0 && <ul class="many-list">
          {files.map((item) => item.at === "unclear" ? row(item, item.name || t("manyFile"), <span class="many-why">{t("manyColumns")}</span>, check)
            : item.at === "refused" && row(item, item.name || t("manyFile"), <span class="many-why is-refused">{t(refused[item.why])}</span>, null))}
        </ul>}
        {waiting > 0 && <div class="many-waits" aria-hidden="true">{Array.from({ length: Math.min(waiting, 4) }, (_, n) => <span key={n} class="skeleton many-wait" />)}</div>}
        {!reading && (waits > 0 || (plain.length > 0 && open.length > 0)) && <p class="hint">{sentences(...(open.length > waits && plain.length > 0 ? [t("manyLead")] : []), ...(waits > 0 ? [t("manyAskLead")] : []))}</p>}
      </section>
      {/* (over a phone's bar while the list is longer than the screen) */}
      {!reading && (plain.length > 0
        ? <div class="import-go"><button type="button" class="btn btn-primary btn-block" onClick={keep}>{lines > 0 ? t("manySave", { n: lines }) : fills > 0 ? t("previewFill", { n: fills }) : t("previewDueKeep")}</button></div>
        : open.length === 0 && <button type="button" class="btn btn-primary btn-block" onClick={finish}>{t("importDone")}</button>)}
      {!reading && done.statements === 0 && <button type="button" class="btn btn-quiet btn-block" onClick={other}>{t("manyOther")}</button>}
      {!reading && done.statements > 0 && open.length + plain.length > 0 && <button type="button" class="btn btn-quiet btn-block" onClick={finish}>{t("manyLater")}</button>}
    </>
  );
}
