/**
 * 一起认领 (2026-12-02, Steve's first of eight: as Splitwise's Itemize and the live bill splitters,
 * Tab and Fygit, and then some): an expense kept with its receipt's lines, and each one taps what
 * they had, on their own phone. Every tap is a claim of its own (changes.ts), so a table of phones
 * tapping at once all count, and each sees the others' faces turn up on the lines as they do.
 *
 * A line shared (a pot of tea for three) is tapped by each of them; one had more of it (two of the
 * six dumplings) says how many with − and +. What nobody has claimed yet is shared by everyone the
 * expense is for, so the ledger is right at every moment, and only gets more exact as people tap
 * (core/items.ts). Anyone can tap for someone else (a friend without the app), as anyone can say
 * who paid.
 *
 * ClaimList is the lines themselves, on the 记一笔 sheet (the lines as tapped there, kept when it is
 * saved) and on ClaimSheet (the expense as the ledger has it, each tap sent at once).
 */
import { Minus, Pencil, Plus } from "lucide-react";
import { haptic } from "../lib/sound";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { Button } from "../ui/Button";
import { Pill } from "../ui/Pill";
import { Sheet } from "../ui/Sheet";
import { itemPortions, MAX_PORTION, type Expense, type Item, type Ledger, type Split } from "./core";
import { calledOf } from "./lines";
import { money } from "./format";
import { holders, progressOf } from "./items";
import { Face, Rolling, Tick } from "./parts";
import { paidAmount } from "./ops";
import { record } from "./syncing";
import { say } from "./words";

/** Someone as this phone's owner says them: 你 for themselves. */
const called = (l: Ledger, id: string, me: string | undefined, lang: Lang) => (id === me ? say(lang, "you") : (l.members.find((m) => m.id === id)?.name ?? ""));

/** Whose taps they are: everyone on the roster with their face (the faces on the lines are theirs), one chosen (你 to start with). */
export function WhoPicker({ ledger, me, who, onWho, lang, wrap }: { ledger: Ledger; me: string | undefined; who: string; onWho: (id: string) => void; lang: Lang; wrap?: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  // In the Items tab, reveal just the chosen pill without scrolling the sheet or its item list.
  useLayoutEffect(() => {
    const list = row.current;
    const active = list?.querySelector('[aria-pressed="true"]');
    if (wrap || !list || !active) return;
    const reveal = () => {
      const edge = list.getBoundingClientRect();
      const pill = active.getBoundingClientRect();
      if (pill.left < edge.left) list.scrollLeft += pill.left - edge.left;
      else if (pill.right > edge.right) list.scrollLeft += pill.right - edge.right;
    };
    reveal();
    const resize = new ResizeObserver(reveal);
    resize.observe(list);
    return () => resize.disconnect();
  }, [who, wrap]);
  return (
    <div ref={row} className={wrap ? "split-claim-whos" : "split-claim-whos split-claim-strip"} role="group" aria-label={say(lang, "claimFor")}>
      <span className="split-claim-whos-label" aria-hidden="true">
        {say(lang, "claimFor")}
      </span>
      {ledger.members.map((m) => (
        <Pill key={m.id} kind="toggle" tone={who === m.id ? "tool" : "neutral"} selected={who === m.id} onToggle={() => onWho(m.id)}>
          <Face name={m.name} ledger={ledger} id={m.id} />
          {called(ledger, m.id, me, lang)}
        </Pill>
      ))}
    </div>
  );
}

/**
 * The lines, each a button that says `who` had it (pressed) or not, with the faces of whoever had
 * it; once pressed, how many they had, in the corner of the same tile (− and +, − at one takes it
 * off). Without `onSet`, only read. `currency` is what the lines were paid in.
 */
export function ClaimList({ lines, ledger, who, me, currency, lang, onSet }: { lines: Item[]; ledger: Ledger; who: string; me: string | undefined; currency: string; lang: Lang; onSet?: (item: string, portion: number) => void }) {
  return (
    <ul className="split-claims">
      {lines.map((it) => {
        const had = it.by?.[who] ?? 0;
        const them = holders(it, ledger);
        const whose = them.map((m) => (it.by![m.id] > 1 ? say(lang, "claimTimes", { who: called(ledger, m.id, me, lang), n: it.by![m.id] }) : called(ledger, m.id, me, lang))).join(say(lang, "nameAnd"));
        return (
          <li key={it.id} className={`split-claim${had ? " is-mine" : ""}${had && onSet ? " is-counted" : ""}`}>
            <button
              type="button"
              className="split-claim-tap"
              aria-pressed={had > 0}
              disabled={!onSet}
              onClick={() => {
                haptic();
                onSet?.(it.id, had ? 0 : 1);
              }}
            >
              {/* (on an iPhone, the tap is felt: parts.tsx) */}
              {onSet && <Tick />}
              <span className="split-claim-head">
                <strong>{it.name}</strong>
                <span className="split-claim-amount">{money(it.amount, currency, lang)}</span>
              </span>
              <span className="split-claim-who">
                {them.length ? (
                  them.map((m) => (
                    <span key={m.id} className="split-claim-face">
                      <Face name={m.name} ledger={ledger} id={m.id} />
                      {it.by![m.id] > 1 && <small aria-hidden="true">×{it.by![m.id]}</small>}
                    </span>
                  ))
                ) : (
                  <span className="split-claim-open">{say(lang, "claimOpen")}</span>
                )}
                {/* (the faces are only letters: who had it, read out) */}
                {!!them.length && <span className="ui-visually-hidden">{whose}</span>}
              </span>
            </button>
            {had > 0 && onSet && (
              <span className="split-claim-count" role="group" aria-label={say(lang, "claimHowMany", { item: it.name })}>
                <Button tone="icon" icon={Minus} label={say(lang, "claimLess")} onClick={() => onSet(it.id, had - 1)} />
                <span className="split-claim-n">×{had}</span>
                <Button tone="icon" icon={Plus} label={say(lang, "claimMore")} disabled={had >= MAX_PORTION} onClick={() => onSet(it.id, had + 1)} />
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * What `who` comes to (what they had, and their part of tax and tip and of what nobody has claimed
 * yet), rolling to each new figure as lines are tapped, and how far the claiming has got: in the
 * sheet's footer, so it is in sight whatever line is tapped. Read out as it settles.
 */
export function ClaimTotal({ lines, ledger, who, me, amount, split, rot, lang }: { lines: Item[]; ledger: Ledger; who: string; me: string | undefined; amount: number; split: Split; rot: number; lang: Lang }) {
  const part = itemPortions(amount, lines, split, rot, ledger.members.map((m) => m.id))[who] ?? 0;
  const { done, of } = progressOf(lines);
  return (
    <div className="split-claim-total" role="status">
      <p className="split-claim-part">
        <span>{who === me ? say(lang, "claimPartYou") : say(lang, "claimPart", { who: called(ledger, who, me, lang) })}</span>
        <strong>
          <Rolling value={part} currency={ledger.currency} lang={lang} />
        </strong>
      </p>
      <p className="split-claim-progress">
        <span className="split-claim-bar" aria-hidden="true">
          <svg viewBox={`0 0 ${Math.max(of, 1)} 1`} preserveAspectRatio="none">
            <rect width={done} height="1" />
          </svg>
        </span>
        {done === of ? say(lang, "claimAll") : say(lang, "claimProgress", { n: done, total: of })}
      </p>
    </div>
  );
}

/**
 * Under the lines: what they don't say (tax, tip, a fee), or what they come to above what was paid,
 * both shared the way the lines are; and what nobody has claimed yet, shared for now by whoever it
 * is for. `paid` and the lines are in `currency`, what was paid in. Nothing to say: nothing.
 */
export function ClaimNotes({ lines, split, paid, currency, lang }: { lines: Item[]; split: Split; paid: number; currency: string; lang: Lang }) {
  const { open } = progressOf(lines);
  const besides = paid ? paid - lines.reduce((a, it) => a + it.amount, 0) : 0;
  const sharing = split.how === "equal" ? split.among.length : split.how === "shares" ? Object.values(split.shares).filter((n) => n > 0).length : 0;
  if (!besides && !open) return null;
  return (
    <p className="split-note split-claim-notes">
      {besides !== 0 && <span>{say(lang, besides > 0 ? "itemsRest" : "itemsOver", { amount: money(Math.abs(besides), currency, lang) })}</span>}
      {open > 0 && <span>{say(lang, "claimRest", { amount: money(open, currency, lang), n: sharing })}</span>}
    </p>
  );
}

/**
 * The claiming sheet for an expense kept with its lines, as the ledger has it: each tap sent at
 * once (syncing.ts, record), and what others tap turning up as it arrives. For you to start with,
 * or for anyone tapped above the lines. 改这一笔 opens the expense itself.
 */
export function ClaimSheet({ open, onClose, ledger, entry, me, lang, onEdit }: { open: boolean; onClose: () => void; ledger: Ledger; entry: string | null; me: string | undefined; lang: Lang; onEdit?: () => void }) {
  const e = ledger.entries.find((x): x is Expense => x.id === entry && x.kind === "expense");
  const [who, setWho] = useState(me ?? e?.payer ?? ledger.members[0].id);
  // (each time it opens: for you again)
  useEffect(() => {
    if (open) setWho(me ?? e?.payer ?? ledger.members[0].id);
  }, [open, entry]);
  const locked = ledger.locked !== undefined;
  if (!e?.items) return null;
  const currency = e.paidIn?.currency ?? ledger.currency;
  const what = calledOf(e, lang) ?? say(lang, "noNote");
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "claimTitle", { what })}
      footer={
        <>
          <ClaimTotal lines={e.items} ledger={ledger} who={who} me={me} amount={e.amount} split={e.split} rot={e.rot} lang={lang} />
          {onEdit && !locked ? (
            <div className="split-pair">
              <Button tone="quiet" icon={Pencil} onClick={onEdit}>
                {say(lang, "claimEdit")}
              </Button>
              <Button onClick={onClose}>{say(lang, "ok")}</Button>
            </div>
          ) : (
            <Button block onClick={onClose}>
              {say(lang, "ok")}
            </Button>
          )}
        </>
      }
    >
      <p className="split-note">{say(lang, "claimHow", { total: money(paidAmount(e), currency, lang) })}</p>
      {!locked && <WhoPicker wrap ledger={ledger} me={me} who={who} onWho={setWho} lang={lang} />}
      <ClaimList lines={e.items} ledger={ledger} who={who} me={me} currency={currency} lang={lang} onSet={locked ? undefined : (item, portion) => record(ledger.id, { do: "claim", entry: e.id, item, member: who, portion })} />
      <ClaimNotes lines={e.items} split={e.split} paid={paidAmount(e)} currency={currency} lang={lang} />
    </Sheet>
  );
}
