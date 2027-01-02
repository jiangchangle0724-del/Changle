/**
 * 记一笔: the whole screen while an expense is typed in. Two taps record one: the amount on the
 * keypad, then 记好了. Who paid starts as you and it starts shared equally by everyone; either opens
 * only when it needs changing. So does the currency: it is the one the last expense was paid in,
 * and the button in the corner changes it. Under who paid and who shares it, 详情: the day, what it was
 * for, where and how it was paid, the tip and tax, said on the line and changed in its sheet. Receipt
 * photos have a button at the end of that line (Photos.tsx): each goes to the server as it is chosen,
 * and the expense keeps their ids. Several chosen at once for a new expense: asked whether they are an
 * expense each (几张小票, Receipts.tsx) or this one's photos. A receipt read that looks like one
 * already recorded says so in place of the line under the amount (twins.ts).
 */
import { Camera, Check, ChevronDown, ChevronRight, CircleAlert, CopyPlus, ListChecks, MessageSquareText, Minus, Plus, Trash2, Undo2, UserPlus } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { haptic } from "../lib/sound";
import type { Lang } from "../i18n";
import { MembersAiLine } from "../member/MembersAi";
import type { FxState } from "../tools/fx";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import { Pill } from "../ui/Pill";
import { Sheet } from "../ui/Sheet";
import { Tabs } from "../ui/Tabs";
import { useToast } from "../ui/Toast";
import { MAX_FILES } from "./changes";
import { expensesOf, fromMinor, MAX_MEMBERS, MAX_SHARES, nextRot, portions, toMinor, type Decimals, type Expense, type Ledger, type Member } from "./core";
import { isKnown } from "./currencies";
import { CurrencyPills } from "./CurrencyPills";
import { abroad, amountOf, blankDraft, changed, draftLike, draftOf, draftProblem, extrasOf, extrasOver, newExpense, paidOf, payersOf, payersProblem, payIn, rated, readInto, saying, shareBy, sharers, splitOf, spreadRest, startedFrom, typeFor, withOneMore, withRest, type Draft, type How, type Kept } from "./draft";
import { currencyName, currencyShort, dayBefore, decimalsOf, localDay, money, typed } from "./format";
import { asAmountText, keyed, pickAmount, there, totalOf, type Key } from "./input";
import { allPicked, doneLeaves, enterGoesTo } from "./keys";
import { CATEGORY_WORD, dayLabel, extrasText, nameFor, namesOf, rollOf, spentOn } from "./lines";
import { DETAIL_MAX, DETAILS, isDay, NOTE_MAX, staying, type Detail } from "./ops";
import { CATEGORIES, CATEGORY_GEL, type Category } from "./categories";
import { guessed } from "./kinds";
import { Bar, Face, KIND_ICONS, Keypad, TodaysRates, useRealKeys, useSwipeDelete } from "./parts";
import { megabytes, TROUBLE_WORD, WARN_AT } from "./photos";
import { PhotoButton, PhotoPicker, PhotosSheet } from "./Photos";
import { asRateText, lastPaidIn, settled, todaysRate } from "./rates";
import { newId } from "./store";
import { ClaimList, ClaimNotes, ClaimTotal, WhoPicker } from "./Claim";
import { linesOf, progressOf, withPortion } from "./items";
import { useMember } from "./member";
import { nextPayer } from "./next";
import { expenseHistory, localCurrency, looksOff, partsNow, preview, suggestNames } from "./smart";
import { SentenceSheet } from "./Sentence";
import { AddPerson, AddPersonSheet, Sharing } from "./Sharing";
import { dropPhoto, readingOn, readItems, readPhoto, record, sendPhoto } from "./syncing";
import { joinBill, sameBill, saidOf, twinIn } from "./twins";
import { say, type Word } from "./words";

type Props = {
  ledger: Ledger;
  /** which member this phone's owner is */
  me: string | undefined;
  /** the expense being changed; a new one when there is none */
  editing?: Expense;
  /** for a new one, the expense it starts as a copy of (再记一笔), spent today */
  like?: Expense;
  /** for a new one, what 一句话 already said of it (改一改, SayIt.tsx): it starts filled in */
  told?: Draft;
  /** what stands at the top, for one that isn't opened from its ledger's own page (FromTable.tsx) */
  title?: string;
  /** while changing one: 再记一笔, a new expense like it (the same as sliding its row aside) */
  onAgain?: (e: Expense) => void;
  lang: Lang;
  onClose: () => void;
  onSaved: (id: string) => void;
  onDeleted: (id: string) => void;
  /** several photos chosen at once for a new expense, to be an expense each: 几张小票 takes them from here */
  onSeveral?: (files: File[]) => void;
  /** false: no photos can be kept with it (an example: they go to the server) */
  photos?: boolean;
  /** closed unsaved a moment ago, after something was changed: what was typed then, to start from (LedgerPage keeps it) */
  kept?: Kept | null;
  /** closed without saving or deleting: what to keep (null when nothing was changed) */
  onKeep?: (kept: Kept | null) => void;
  /** 重新来: the kept draft let go, and 记一笔 starts as it would have without it */
  onFresh?: () => void;
};


/** Two taps this close are one gesture. */
const TWICE = 400;

/** Where this phone remembers it has said an account's photos are filling up (said once, until they go back under). */
const WARNED = "changle.split.photoWarned";

export function AddExpense({ ledger, me, editing, like, told, title, lang, onClose, onSaved, onDeleted, onAgain, onSeveral, photos: withPhotos = true, kept: keptNow, onKeep, onFresh }: Props) {
  const toast = useToast();
  // (the ledger's own currency: what everything about sharing is in)
  const decimals = decimalsOf(ledger.currency);
  // What 记一笔 starts as without a kept draft: a blank one, one like another, or the expense as
  // saved; and what that was, to tell a kept draft whose expense has changed since (draft.ts, Kept).
  // Whatever amount it starts with was there already: a digit takes its place (input.ts, keyed).
  const [start] = useState(() => ({
    draft: there(editing ? draftOf(editing, ledger) : like ? draftLike(like, ledger, Date.now()) : told ?? blankDraft(ledger, me, Date.now())),
    files: editing?.files ?? [],
    from: startedFrom(editing ?? like),
  }));
  // (the kept draft as it was when this opened: the page may keep another as this one closes)
  const [kept] = useState(() => keptNow ?? null);
  const [draft, setRaw] = useState<Draft>(() => kept?.draft ?? start.draft);
  const [sheet, setSheet] = useState<"payer" | "share" | "person" | "currency" | "rate" | "details" | "sentence" | null>(null);
  // The day it was spent: today for a new one, or what it says; one that says none was spent the day
  // it was recorded. Said first on the 详情 line, which opens the sheet where it is picked (with the
  // rest of the details). A day picked here is never replaced by one read off a receipt.
  const today = localDay(Date.now());
  const day = draft.date || localDay(editing?.at ?? Date.now());
  const dayPicked = useRef(kept?.dayPicked ?? !!told?.date);
  const [fx, setFx] = useState<FxState | null>(null);
  const amount = amountOf(draft, ledger);
  const wrong = draftProblem(draft, ledger);
  const who = sharers(draft, ledger, decimals);
  const away = abroad(draft, ledger);
  // the turn for the odd cents this expense has (or will get), so the parts shown are the parts recorded
  const rot = useMemo(() => editing?.rot ?? nextRot(ledger), [ledger, editing]);
  // (whatever changes, by amounts whoever nobody typed a figure for takes up the rest: draft.ts, withRest;
  // and a picked amount is let go of)
  const setDraft = (to: Draft | ((d: Draft) => Draft)) => setRaw((d) => withRest(pickAmount(typeof to === "function" ? to(d) : to, false), ledger, rot));
  // (and whoever came in just now takes theirs up once the ledger has them)
  useEffect(() => setDraft((d) => d), [ledger.members.length]);
  // Only an editable ledger opens AddExpense. Freeze the suggestions as it opens, even across a meal boundary.
  const [suggestions] = useState(() => (editing ? [] : suggestNames(ledger, Date.now(), lang)));
  const [here, setHere] = useState(() => {
    if (editing || away) return null;
    const local = localCurrency(Intl.DateTimeFormat().resolvedOptions().timeZone);
    return local && isKnown(local.currency) && local.currency !== ledger.currency ? local : null;
  });
  // A sentence or a receipt can also change the currency. Don't suggest it again on switching back.
  useEffect(() => {
    if (away) setHere(null);
  }, [away]);
  const pickCurrency = (currency: string) => {
    setHere(null);
    setDraft((d) => payIn(d, currency, ledger, fx?.rates, Date.now()));
  };
  const showNames = suggestions.length > 0 && !draft.note.trim() && !draft.merchant.trim();
  const next = useMemo(() => nextPayer(ledger)?.id, [ledger]);
  // (按小票, changing one the ledger has: its lines are claimed on everyone's phones, so they are the ledger's)
  const asClaimed = draft.how === "items" && editing?.items ? { ...draft, items: editing.items } : draft;
  const alone = ledger.members.length === 1;
  const part = preview(asClaimed, ledger, me, rot, wrong ? null : amount);
  const partLine = part && (alone ? say(lang, "soloPart") : say(lang, part.word, { amount: money(part.amount, ledger.currency, lang) }));
  const history = useMemo(() => expenseHistory(ledger, editing?.id), [ledger, editing?.id]);
  const warning = looksOff(draft, ledger, Date.now(), editing?.id, history);
  // A duplicate can age out while the phone sits open. Wake only on its next minute boundary.
  const tick = warning?.what === "sameAgo" ? warning.at + (warning.minutes + 1) * 60_000 : null;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (tick === null) return;
    const timer = window.setTimeout(() => refresh((n) => n + 1), tick - Date.now());
    return () => window.clearTimeout(timer);
  }, [tick]);

  // Receipt photos: the ids this expense will keep. Each photo goes to the server as it is chosen.
  // One sent from this screen and never saved with the expense was never in the ledger, so it goes
  // from the server again when it is taken off or the screen closes. One the expense had stays
  // there when it is taken off (改回去 in the record brings it back): the nightly check clears
  // photos nothing uses (13c).
  const { me: account, status, openSignIn, signInOpen } = useAccount();
  const signedIn = status === "in";
  const member = useMember();
  const [files, setFiles] = useState<string[]>(() => kept?.files ?? start.files);
  const filesNow = useRef(files);
  filesNow.current = files;
  // saved, deleted, or started over: nothing to keep as it closes
  const finished = useRef(false);
  const keepNow = useRef(onKeep);
  keepNow.current = onKeep;
  const [sending, setSending] = useState(0);
  const [photos, setPhotos] = useState(false);
  // several chosen at once, waiting to be told whether they are an expense each or this one's photos
  const [several, setSeveral] = useState<File[] | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const sentHere = useRef(new Set<string>());
  const saved = useRef(false);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
      // Closed unsaved: what was typed is kept, with the photos it started with that are still on it
      // (one sent from here goes from the server, just below); nothing, when nothing was changed.
      if (!finished.current) {
        const keep = filesNow.current.filter((f) => !sentHere.current.has(f));
        const d = pickAmount(draftNow.current, false);
        keepNow.current?.(changed(d, keep, start.draft, start.files) ? { draft: d, files: keep, dayPicked: dayPicked.current, from: start.from, at: Date.now() } : null);
      }
      if (!saved.current) for (const f of sentHere.current) dropPhoto(ledger.id, f);
    };
  }, []);
  // why a photo didn't go: said in the photos' sheet while that is open (a toast would be under
  // it, out of reach), as a toast otherwise
  const [photoNote, setPhotoNote] = useState<{ word: Word; text: string } | null>(null);
  const sheetOpen = useRef(false);
  sheetOpen.current = photos;
  const tell = (word: Word, fill?: Record<string, string>) => {
    const text = say(lang, word, fill);
    if (sheetOpen.current) return setPhotoNote({ word, text });
    toast(text, { tone: "warning", ...(word === "photoSignIn" ? { action: { label: say(lang, "signIn"), onClick: () => openSignIn() } } : {}) });
  };
  // Reading a receipt: the first one sent while there is no amount yet goes to the server, which has
  // Google read what was paid; that fills the amount, its currency, an empty note, and the tip and tax
  // in it, for the person to check. Said under the amount: being read, read (until the amount is
  // changed), or nothing read (until a key is pressed). What was typed meanwhile is never replaced.
  // It is the members': for anyone else, that line says so, and is the way to membership.
  const [reading, setReading] = useState<"busy" | "none" | "members" | null>(null);
  /** what the reading put in, as "<currency> <amount>": while the draft still says it, it says where it came from */
  const [fromReceipt, setFromReceipt] = useState<string | null>(null);
  /** an amount the reading has just put in: it lights up once as it lands */
  const [justRead, setJustRead] = useState(false);
  const readAsked = useRef(false);
  const draftNow = useRef(draft);
  draftNow.current = draft;
  const fxNow = useRef(fx);
  fxNow.current = fx;
  /** not a member's to read, or not any more: said until a key is pressed; the next photo is asked about anew (someone may have become one meanwhile) */
  const theMembers = () => {
    readAsked.current = false;
    setReading(draftNow.current.text ? null : "members");
  };
  const readIt = async (file: string) => {
    if (!member) return theMembers();
    readAsked.current = true;
    setReading("busy");
    const got = await readPhoto(ledger.id, file);
    if (left.current) return;
    if (got === "member") return theMembers();
    const d = draftNow.current;
    // (not to be had on this page: nothing said, and nothing asked again)
    if (got === "off") return setReading(null);
    // (nothing read: the next photo may say more)
    if (!got) readAsked.current = false;
    if (d.text) return setReading(null);
    if (!got) return setReading("none");
    // (a total the currency can't be, like cents in yen: none)
    const filled = readInto(d, got, ledger, fxNow.current?.rates, Date.now(), dayPicked.current);
    if (!filled) return setReading("none");
    setDraft(there(filled));
    setFromReceipt(`${filled.currency} ${got.total}`);
    setJustRead(true);
    setReading(null);
  };
  // the photos of one bill (都放在这一笔): each read, then put together when they are one bill (an
  // itemized receipt and the card slip that adds the tip: twins.ts); otherwise the first one read
  const readBill = async (sent: string[]) => {
    if (!member) return theMembers();
    readAsked.current = true;
    setReading("busy");
    const got = await Promise.all(sent.map((file) => readPhoto(ledger.id, file)));
    if (left.current) return;
    if (got.includes("off")) return setReading(null);
    if (got.includes("member")) return theMembers();
    const d = draftNow.current;
    if (d.text) return setReading(null);
    const today = localDay(Date.now());
    const read = got.flatMap((g) => {
      const filled = g && typeof g !== "string" ? readInto(d, g, ledger, fxNow.current?.rates, Date.now(), dayPicked.current) : null;
      const said = filled && g && typeof g !== "string" ? saidOf(filled, today, g.time) : null;
      return filled && said ? [{ filled, said }] : [];
    });
    if (!read.length) {
      readAsked.current = false;
      return setReading("none");
    }
    const filled = read.every((r) => sameBill(r.said, read[0].said)) ? read.map((r) => r.filled).reduce(joinBill) : read[0].filled;
    setDraft(there(filled));
    setFromReceipt(`${filled.currency} ${filled.text}`);
    setJustRead(true);
    setReading(null);
  };
  const pick = async (chosen: File[], oneExpense = false) => {
    setPhotoNote(null);
    // several at once for a new expense with nothing typed or sent yet: an expense each, or all this one's?
    if (chosen.length > 1 && onSeveral && !oneExpense && !editing && !files.length && !sending && !draftNow.current.text) {
      setSeveral(chosen);
      return;
    }
    const room = MAX_FILES - files.length - sending;
    if (chosen.length > room) tell("photoMax");
    // (said to be one bill's photos: read together once they have all gone)
    const together = oneExpense && chosen.length > 1;
    const sent: string[] = [];
    for (const file of chosen.slice(0, Math.max(0, room))) {
      // a photo that is going to be read: being read from the moment it goes, not once it has got
      // there (the scan starts as the camera closes); put back if it doesn't go, or nobody waits for it
      const toRead = member && !readAsked.current && !draftNow.current.text && !editing && readingOn(ledger.id);
      if (toRead) setReading("busy");
      setSending((n) => n + 1);
      const got = await sendPhoto(ledger.id, file);
      setSending((n) => n - 1);
      // (the screen closed while it went: nothing will keep it)
      if (got.ok && left.current) {
        dropPhoto(ledger.id, got.file);
        continue;
      }
      if (!got.ok) {
        if (toRead && !together) setReading(null);
        tell(TROUBLE_WORD[got.trouble]);
        continue;
      }
      sentHere.current.add(got.file);
      setFiles((f) => [...f, got.file]);
      if (together) sent.push(got.file);
      else if (!readAsked.current && !draftNow.current.text && !editing) void readIt(got.file);
      else if (toRead) setReading(null);
      // filling up: said once, until the account is under it again
      try {
        const who = account?.id ?? "";
        if (got.used < WARN_AT) localStorage.removeItem(WARNED);
        else if (localStorage.getItem(WARNED) !== who) {
          localStorage.setItem(WARNED, who);
          tell("photoWarn", { used: megabytes(got.used) });
        }
      } catch {
        // a phone that keeps nothing says it each time it is over
      }
    }
    if (together) {
      if (sent.length && !left.current && !readAsked.current && !draftNow.current.text && !editing && readingOn(ledger.id)) void readBill(sent);
      else setReading((r) => (r === "busy" ? null : r));
    }
  };
  // the camera straight away when there is nothing to look at first; otherwise the photos
  const pressPhoto = () => (files.length || sending || !signedIn ? setPhotos(true) : picker.current?.click());
  // 登录 in the photos' sheet: the sheet gives way to the site's sign-in (which is drawn under any
  // sheet still open), and comes back once someone is signed in anew; closed without that, it doesn't
  const backAfter = useRef<{ was: typeof account } | null>(null);
  useEffect(() => {
    const wanted = backAfter.current;
    if (!wanted || signInOpen) return;
    backAfter.current = null;
    if (signedIn && account && account !== wanted.was) setPhotos(true);
  }, [account, signedIn, signInOpen]);
  const signInFromSheet = () => {
    backAfter.current = { was: account };
    setPhotos(false);
    setPhotoNote(null);
    openSignIn();
  };

  // How many keys had nowhere to go (a digit after the cents of an amount typed here): each shakes the
  // amount a little, so a key pressed is never met with nothing.
  const [stuck, setStuck] = useState(0);
  const type = (k: Key, held?: boolean) => {
    setReading((r) => (r === "none" || r === "members" ? null : r));
    setJustRead(false);
    const key = (d: Draft) => keyed(d, k, decimalsOf(d.currency), held);
    if (k !== "back" && key(draftNow.current) === draftNow.current) setStuck((n) => n + 1);
    setDraft(key);
  };
  // The amount tapped is picked, and the next key takes its place; tapped again, let go (but not by the
  // second tap of two in a row: people tap twice to pick a word). Going on to anything else lets go too.
  const isPicked = !!draft.pad?.picked;
  const pickedAt = useRef(0);
  const tapAmount = (at: number) => {
    if (isPicked && at - pickedAt.current < TWICE) return;
    pickedAt.current = at;
    setRaw((d) => pickAmount(d, !isPicked));
  };
  useEffect(() => {
    if (sheet || photos) setDraft((d) => d);
  }, [sheet, photos]);

  // a swipe across the amount deletes its last digit, as a calculator's does
  const swipe = useSwipeDelete(() => type("back"));

  // Today's rates are asked for while the currency is being picked, the rate looked at, or a rate
  // waited for; an expense in the currency and at the rate of the last one asks for nothing.
  const wantsRates = sheet === "currency" || sheet === "rate" || draft.asking;
  const noRates = !!fx && !fx.loading && (fx.error || !fx.rates);
  useEffect(() => {
    if (fx && draft.asking) setDraft((d) => rated(d, ledger, fx.rates, noRates));
  }, [fx, draft.asking]);

  useRealKeys(!sheet && !photos, type);

  const save = () => {
    const to = saying(draft, ledger);
    if (!to || sending) return;
    const id = editing ? editing.id : newId();
    // a new expense goes as it is recorded here, its turn for the odd cents included: the parts shown are the parts everyone gets
    const done = editing
      ? record(ledger.id, { do: "edit", entry: id, to: { ...to, files: files.length ? files : null } })
      : record(ledger.id, { do: "expense", expense: newExpense(to, { id, at: Date.now(), rot, files }) });
    // (refused only when the ledger changed under this screen: someone on another phone got there first)
    if (!done) return toast(say(lang, "notSaved"), { tone: "warning" });
    // (a tick you feel as it lands in the list)
    haptic(12);
    saved.current = true;
    finished.current = true;
    onSaved(id);
  };

  const shown = typed(draft.text, draft.currency, lang);
  // picked up where it was left: said under the amount while it is open, with 重新来
  const pickedUp = !!kept;
  const startOver = () => {
    finished.current = true;
    onFresh?.();
  };
  // Paid in another currency, the line under the amount says what it comes to in the ledger's, and
  // at what rate; when it can't, it says why, since that is what keeps 记好了 from being pressed.
  const rate = settled(draft.rate);
  const paid = paidOf(draft);
  // (`more` is what gives way when the two don't fit on the line: the rate, never the amount)
  const comes: { text: string; more?: string; loud?: true } | null = !away
    ? null
    : !rate
      ? draft.asking
        ? { text: say(lang, "rateAsking") }
        : { text: say(lang, "needRate"), loud: true }
      : !paid
        ? { text: `1 ${currencyShort(draft.currency, lang)} = ${rate} ${currencyShort(ledger.currency, lang)}` }
        : wrong?.what === "amount"
          ? { text: say(lang, amount === 0 ? "tooLittle" : "tooMuch"), loud: true }
          : { text: say(lang, "comesTo", { amount: money(amount ?? 0, ledger.currency, lang) }), more: say(lang, "rateIs", { rate }) };
  // The line under the amount about the receipt, only when there is no rate to say there instead:
  // being read, nothing read, read. A tip and tax the expense will keep are said there too (just read,
  // or since), and pressing that opens the receipt's sheet, where they can be put right.
  const fresh = fromReceipt === `${draft.currency} ${draft.text}`;
  // (a refund has no tip or tax)
  const extras = draft.refund ? { tip: null, tax: null } : extrasOf(draft);
  // (the first digits of an amount typed over a receipt's come to less than its tip and tax: the line keeps
  // its place, unseen, so that nothing under it moves while the rest is typed)
  const unseen = !!draft.text && !draft.refund && extrasOver(draft);
  const inPaid = (text: string) => toMinor(text, decimalsOf(draft.currency));
  const extrasSaid = unseen ? extrasText(inPaid(draft.tip), inPaid(draft.tax), draft.currency, lang) : extrasText(extras.tip, extras.tax, draft.currency, lang);
  // (a receipt going and being read while nothing has been typed: its scan is where the amount will
  // be. Something typed stands, and the reading's amount would not go in, so the scan stops there)
  const scanning = reading === "busy" && !draft.text;
  // (and the business it was bought from, before them: what was read is seen at a glance, and the
  // rest of it, the place and what paid, is in the sheet the line opens)
  const aboutSaid = [draft.merchant.trim(), extrasSaid ? say(lang, "withExtras", { extras: extrasSaid }) : ""].filter(Boolean).join(" · ");
  // (once it isn't just read, the business is on the 详情 line: under the amount, only what is in the amount)
  const amountSaid = extrasSaid ? say(lang, "withExtras", { extras: extrasSaid }) : "";
  // just read off a receipt that looks like one already recorded: said in the line's place
  // (a refund is money back, never a receipt recorded twice)
  const said = fresh && !comes && !reading && !draft.refund ? saidOf(draft, day) : null;
  const twin = said ? twinIn(ledger, said, editing?.id) : null;
  const twinLine = twin
    ? say(lang, "twinSeen", { what: [dayLabel(spentOn(twin), today, lang), twin.merchant, money(twin.paidIn?.amount ?? twin.amount, twin.paidIn?.currency ?? ledger.currency, lang)].filter(Boolean).join(" ") })
    : null;
  // amounts being added up (the keypad's +): each as typed, in the line's place, while they come to the amount
  const sumLine =
    draft.terms?.includes("+") && totalOf(draft.terms, decimalsOf(draft.currency)) === draft.text
      ? draft.terms
          .split("+")
          .map((t) => (t ? typed(t, draft.currency, lang) : ""))
          .join(" + ")
          .trim()
      : null;
  const readLine = comes || twinLine || sumLine ? null : scanning ? say(lang, "readingReceipt") : reading === "none" ? say(lang, "readNothing") : fresh && !aboutSaid ? say(lang, "readFromReceipt") : null;
  const membersLine = reading === "members" && !draft.text && !comes && !twinLine && !sumLine;
  const extrasLine = comes || reading || twinLine || sumLine ? null : fresh && aboutSaid ? say(lang, "readExtras", { what: aboutSaid }) : amountSaid ? amountSaid.charAt(0).toUpperCase() + amountSaid.slice(1) : null;
  // the 详情 line: the day, then what it was for and where and how it was paid, as far as they go
  // (its kind only when one is picked or read: one it would only count as is the sheet's to say)
  const detailsSaid = [draft.refund ? say(lang, "refund") : "", draft.note, draft.category ? say(lang, CATEGORY_WORD[draft.category]) : "", draft.merchant, draft.place, draft.payment].map((x) => x.trim()).filter(Boolean).join(" · ");
  // A new expense with nothing typed yet says a receipt can fill it in, where it can be (signed in,
  // the ledger on the server, and nothing has said reading isn't to be had here): the line opens the
  // camera, as the button at the end of the note's line does. A key pressed, and it gives way.
  // a new one with nothing typed yet: ways to fill it in at the amount's foot, a receipt's photo (read
  // for its amount, signed in) and 一句话记账 (a sentence, typed or said)
  const blank = !editing && !draft.text && !comes && !readLine && !extrasLine && !reading && !files.length && !sending;
  const hint = blank && signedIn && readingOn(ledger.id);
  // (按小票: how far the claiming has got, on the lines as the ledger has them when they are its)
  const claims = draft.how === "items" && draft.items ? progressOf(editing?.items ?? draft.items) : null;
  const onlyOne = who.length === 1 ? ledger.members.find((m) => m.id === who[0]) : undefined;
  const sharedNow = claims
    ? say(lang, "shareByItems", { n: claims.done, total: claims.of })
    : draft.how === "items"
      ? say(lang, "itemsTab")
      : !who.length
        ? say(lang, "nobody")
        : draft.how !== "equal"
          ? say(lang, draft.how === "shares" ? "byShares" : "byAmounts")
          : onlyOne
            ? onlyOne.id === me
              ? say(lang, "onlyYou")
              : say(lang, "onlyOne", { who: onlyOne.name })
            : say(lang, "someEven", { n: who.length });
  // Why 记好了 can't be pressed yet, when it is the paying or the sharing that is off (an empty amount
  // explains itself): its row has a mark, and what is wrong is said right over the button it holds back.
  const paidSeveral = payersOf(draft, ledger);
  const paidWrong = payersProblem(draft, ledger);
  const paidOff =
    paidWrong?.what === "paidAbroad"
      ? say(lang, "paidAbroad")
      : paidWrong?.what === "paidFew"
        ? say(lang, "paidFew")
        : paidWrong?.what === "paidOff"
          ? say(lang, paidWrong.off > 0 ? "whyPaidLeft" : "whyPaidOver", { amount: money(Math.abs(paidWrong.off), ledger.currency, lang) })
          : "";
  const off =
    amount && wrong?.what === "sum"
      ? say(lang, wrong.off > 0 ? "whyLeft" : "whyOver", { amount: money(wrong.off, ledger.currency, lang) })
      : amount && wrong?.what === "nobody"
        ? say(lang, "whyNobody")
        : amount && wrong?.what === "items"
          ? say(lang, draft.refund ? "itemsRefund" : "itemsFirst")
          : "";
  const why = paidOff || off;
  // what each bears, under their face (typed amounts as they are typed, adding up or not)
  const parts = draft.how === "exact" ? Object.fromEntries(Object.entries(draft.amounts).map(([id, n]) => [id, toMinor(n, decimals) ?? 0])) : partsNow(asClaimed, ledger, rot, amount);

  return (
    <div className="split-page split-add" data-typed={draft.text}>
      <Bar
        lang={lang}
        close
        onBack={onClose}
        title={title ?? say(lang, editing ? (draft.refund ? "editRefund" : "editExpense") : draft.refund ? "addRefund" : "addExpense")}
        right={
          <>
            {/* what the amount is typed in; it opens the currencies */}
            {here && !away && ledger.locked === undefined && (
              <button type="button" className="split-here" aria-label={say(lang, "hereCurrency", { place: here.place[lang], currency: currencyShort(here.currency, lang) })} onClick={() => pickCurrency(here.currency)}>
                {/* on a narrow phone only the short one shows, so the bar's title stays on one line */}
                <span className="split-here-long">{say(lang, "hereCurrency", { place: here.place[lang], currency: currencyShort(here.currency, lang) })}</span>
                <span className="split-here-short">{say(lang, "hereCurrencyShort", { currency: currencyShort(here.currency, lang) })}</span>
              </button>
            )}
            <span className={editing ? "split-currency" : "split-currency split-bar-inset"}>
              <Button tone="quiet" size="sm" onClick={() => setSheet("currency")}>
                <span className="ui-visually-hidden">{say(lang, "currency")} </span>
                {currencyShort(draft.currency, lang)}
                <ChevronDown aria-hidden="true" />
              </Button>
            </span>
            {editing && onAgain && <Button tone="icon" icon={CopyPlus} label={say(lang, "again")} onClick={() => onAgain(editing)} />}
            {editing && (
              <Button
                tone="icon"
                icon={Trash2}
                label={say(lang, "deleteExpense")}
                onClick={() => {
                  finished.current = true;
                  record(ledger.id, { do: "out", entry: editing.id, at: Date.now() });
                  onDeleted(editing.id);
                }}
              />
            )}
          </>
        }
      />
      <div className="split-add-main">
        <div className={`split-add-amount ${comes ? "is-abroad" : "is-read"}${scanning ? " is-scanning" : ""}`} {...swipe}>
          <output
            className={`split-figure ${sizeClass(shown)}${draft.text ? "" : " is-empty"}${justRead && fresh ? " is-just-read" : ""}`}
            aria-label={say(lang, "amount")}
            onAnimationEnd={() => setJustRead(false)}
          >
            {/* (drawn anew each time a key had nowhere to go, so it shakes each time) */}
            <span key={stuck} className={`split-figure-said${isPicked ? " is-picked" : ""}${stuck ? " is-stuck" : ""}`}>
              {shown}
            </span>
          </output>
          {draft.text && !scanning && <button type="button" className="split-add-pick" aria-label={say(lang, "pickAmount")} aria-pressed={isPicked} onClick={(e) => tapAmount(e.timeStamp)} />}
          {scanning && <Scanning currency={draft.currency} lang={lang} />}
          {comes && (
            // (the line is too thin a thing to press: with no amount to tap, the whole block answers; else all of it under the amount, split.css)
            <button type="button" className={`split-add-comes${comes.loud ? " is-loud" : ""}`} onClick={() => setSheet("rate")}>
              <span>
                {comes.loud && <CircleAlert aria-hidden="true" />}
                <span>{comes.text}</span>
                {comes.more && <span className="split-add-comes-more">· {comes.more}</span>}
                <span className="ui-visually-hidden"> {say(lang, "changeRate")}</span>
                <ChevronRight aria-hidden="true" />
              </span>
            </button>
          )}
          {(sumLine || partLine) && (
            <p className={`split-add-read split-add-sum${comes || readLine || twinLine || extrasLine ? " is-above" : ""}`}>
              {sumLine && <span>{sumLine}</span>}
              {sumLine && partLine && " · "}
              {partLine && <span>{partLine}</span>}
            </p>
          )}
          {readLine && <p className="split-add-read">{readLine}</p>}
          {membersLine && (
            <div className="split-add-hints is-members">
              <MembersAiLine>{say(lang, "readMembers")}</MembersAiLine>
            </div>
          )}
          {twinLine && (
            <p className="split-add-read is-twin">
              <CircleAlert aria-hidden="true" />
              <span>{twinLine}</span>
            </p>
          )}
          {extrasLine && (
            // (like the rate's line)
            <button type="button" className={`split-add-extras${unseen ? " is-unseen" : ""}`} onClick={() => setSheet("details")}>
              <span>
                <span>{extrasLine}</span>
                <span className="ui-visually-hidden"> {say(lang, "changeDetails")}</span>
                <ChevronRight aria-hidden="true" />
              </span>
            </button>
          )}
          {blank && (
            <div className="split-add-hints">
              {hint && (
                <button type="button" className="split-add-hint" onClick={pressPhoto}>
                  <span>
                    <Camera aria-hidden="true" />
                    <span>{say(lang, "readHint")}</span>
                  </span>
                </button>
              )}
              <button type="button" className="split-add-hint" onClick={() => setSheet("sentence")}>
                <span>
                  <MessageSquareText aria-hidden="true" />
                  <span>{say(lang, "sentenceOpen")}</span>
                </span>
              </button>
            </div>
          )}
        </div>
        {/* On short screens this takes the place of the name suggestions immediately below. */}
        {pickedUp && (
          <div className="split-add-back">
            <span>{say(lang, "draftBack")}</span>
            <Button tone="quiet" size="sm" onClick={startOver}>
              {say(lang, "draftFresh")}
            </Button>
          </div>
        )}
        <div className="split-fields">
          <Sharing
            ledger={ledger}
            me={me}
            lang={lang}
            paid={{
              label: say(lang, draft.refund ? "payerRefund" : "payer"),
              now: paidSeveral ? namesOf(ledger, paidSeveral, me, lang).replace(/^./, (c) => c.toUpperCase()) || say(lang, "nobody") : nameFor(ledger, draft.payer, me, lang),
              off: !!paidOff,
            }}
            shared={{ label: say(lang, "sharedBy"), now: sharedNow, off: !!off }}
            payers={paidSeveral ? Object.keys(paidSeveral) : [draft.payer]}
            next={editing || draft.refund ? undefined : next}
            sharers={who}
            parts={parts}
            even={draft.how === "equal"}
            onPaid={() => setSheet("payer")}
            onShared={() => setSheet("share")}
            onPayer={(id) => setDraft((d) => ({ ...d, payer: id }))}
            // (kept in the roster's order: the odd cents go round it)
            onSharer={(id) => setDraft((d) => ({ ...d, among: d.among.includes(id) ? d.among.filter((x) => x !== id) : ledger.members.map((m) => m.id).filter((x) => x === id || d.among.includes(x)) }))}
            onAdd={() => setSheet("person")}
          />
          {/* 详情: the day, what it was for, where and how it was paid (all in its sheet); a name to take in one
              tap while there is none; and its receipt photos at the end of the line */}
          <div className="split-note-row">
            <button type="button" className={`split-field split-details-line${showNames ? " is-short" : ""}`} onClick={() => setSheet("details")}>
              <span>{say(lang, "details")}</span>
              <strong>
                <span className="split-details-said">
                  {dayLabel(day, today, lang)}
                  {detailsSaid ? ` · ${detailsSaid}` : !showNames && <span className="split-details-empty"> · {say(lang, "noteHint")}</span>}
                </span>
              </strong>
              <ChevronRight aria-hidden="true" />
            </button>
            {showNames && (
              <div className="split-suggestions">
                {suggestions.map(({ name, category }) => {
                  const Icon = KIND_ICONS[category];
                  return (
                    <button key={name} type="button" className={`split-kind-choice ${CATEGORY_GEL[category]}`} onClick={() => setDraft((d) => ({ ...d, note: name, category }))}>
                      <Icon aria-hidden="true" />
                      <span>{name}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {withPhotos && <PhotoButton ledger={ledger.id} files={files} sending={sending > 0} scanning={scanning} lang={lang} onPress={pressPhoto} />}
            <PhotoPicker input={picker} onPick={(chosen) => void pick(chosen)} />
          </div>
        </div>
        <span className="ui-visually-hidden" role="status">
          {comes?.loud ? comes.text : sending ? say(lang, "photoSending") : (readLine ?? (membersLine ? say(lang, "readMembers") : null) ?? twinLine ?? (fresh && extrasLine ? extrasLine : ""))}
        </span>
      </div>
      <div className="split-dock">
        <Keypad onKey={type} decimals={decimalsOf(draft.currency)} lang={lang} />
        <div className="split-check-line" role="status">
          {(why || warning) && (
            <p className="split-caution">
              <CircleAlert aria-hidden="true" />
              {why || (warning?.what === "extraDigit" ? say(lang, "extraDigit") : warning?.minutes === 0 ? say(lang, "sameNow") : say(lang, "sameAgo", { n: warning?.minutes ?? 0 }))}
            </p>
          )}
        </div>
        <Button size="lg" block disabled={!!wrong || sending > 0} onClick={save}>
          {say(lang, editing ? "saveChanges" : "done")}
        </Button>
      </div>
      <PayerSheet
        open={sheet === "payer"}
        onClose={() => setSheet(null)}
        ledger={ledger}
        me={me}
        next={next}
        lang={lang}
        title={say(lang, draft.refund ? "payerRefund" : "payer")}
        draft={draft}
        onChange={setDraft}
      />
      <ShareSheet open={sheet === "share"} onClose={() => setSheet(null)} ledger={ledger} me={me} lang={lang} decimals={decimals} rot={rot} draft={draft} onChange={setDraft} photo={files[0] ?? null} canRead={signedIn && readingOn(ledger.id)} member={member} live={editing?.items ? editing : undefined} />
      <SentenceSheet
        open={sheet === "sentence"}
        onClose={() => setSheet(null)}
        ledger={ledger}
        me={me}
        lang={lang}
        draft={draft}
        rates={fx?.rates}
        onFill={(d) => {
          // (a day said is a day picked: a receipt read afterwards doesn't change it)
          if (d.date !== draft.date) dayPicked.current = true;
          setDraft(d.text === draft.text ? d : there(d));
          setSheet(null);
        }}
      />
      <AddPersonSheet open={sheet === "person"} onClose={() => setSheet(null)} ledger={ledger} lang={lang} onAdded={(ids) => setDraft((d) => ids.reduce(withOneMore, d))} />
      <CurrencySheet open={sheet === "currency"} onClose={() => setSheet(null)} ledger={ledger} lang={lang} value={draft.currency} onPick={pickCurrency} />
      <RateSheet open={sheet === "rate" && away} onClose={() => setSheet(null)} ledger={ledger} lang={lang} draft={draft} fx={fx} onChange={setDraft} />
      <DetailsSheet
        open={sheet === "details"}
        onClose={() => setSheet(null)}
        lang={lang}
        draft={draft}
        day={day}
        today={today}
        onDay={(date) => {
          dayPicked.current = true;
          setDraft((d) => ({ ...d, date }));
        }}
        onExtras={(to) => setDraft((d) => ({ ...d, ...to }))}
        onLines={(to) => setDraft((d) => ({ ...d, ...to }))}
        onNote={(note) => setDraft((d) => ({ ...d, note }))}
        onKind={(category) => setDraft((d) => ({ ...d, category }))}
        onRefund={(refund) => setDraft((d) => ({ ...d, refund }))}
      />
      {/* several photos chosen at once: an expense each (几张小票), or all of them this one's */}
      <Sheet open={!!several} onClose={() => setSeveral(null)} lang={lang} category="tool" title={say(lang, "severalTitle", { n: several?.length ?? 0 })}>
        <div className="split-form">
          <p className="split-note">{say(lang, "severalLead")}</p>
          <Button
            block
            onClick={() => {
              const chosen = several ?? [];
              setSeveral(null);
              onSeveral?.(chosen);
            }}
          >
            {say(lang, "severalApart", { n: several?.length ?? 0 })}
          </Button>
          <Button
            tone="quiet"
            block
            onClick={() => {
              const chosen = several ?? [];
              setSeveral(null);
              void pick(chosen, true);
            }}
          >
            {say(lang, "severalOne")}
          </Button>
        </div>
      </Sheet>
      {wantsRates && <TodaysRates onChange={setFx} />}
      <PhotosSheet
        open={photos}
        onClose={() => {
          setPhotos(false);
          setPhotoNote(null);
        }}
        ledger={ledger.id}
        files={files}
        sending={sending > 0}
        // (the server said the sign-in has run out: as signed out, with 登录)
        signedIn={signedIn && photoNote?.word !== "photoSignIn"}
        note={photoNote?.text ?? null}
        lang={lang}
        onPick={(chosen) => void pick(chosen)}
        onRemove={(f) => {
          setFiles((now) => now.filter((x) => x !== f));
          // (sent from here and never saved: nothing can bring it back, so it goes now)
          if (sentHere.current.delete(f)) dropPhoto(ledger.id, f);
        }}
        onSignIn={signInFromSheet}
      />
    </div>
  );
}

/**
 * A receipt going and being read: where the amount will be is a scanner's window for that while.
 * Four corners of the light frame it, a band of the light sweeps down through it, and the digits of
 * an amount roll there until the reading comes back (Steve, 2026-11-18: 看起来有科技感). Screen
 * readers hear the line under it instead. With reduced motion nothing sweeps or rolls: the corners
 * stand round the amount as it is.
 */
function Scanning({ currency, lang }: { currency: string; lang: Lang }) {
  // an amount's shape in this currency: its sign, and digits where the read ones will go
  const shape = typed(decimalsOf(currency) ? "88.88" : "8888", currency, lang);
  let n = 0;
  return (
    <span className={`split-figure split-scan ${sizeClass(shape)}`} aria-hidden="true">
      {[...shape].map((c, i) =>
        /\d/.test(c) ? (
          // a digit's room (sized by an 8 no one sees), and the ten digits rolling through it, each
          // starting somewhere else
          <span key={i} className="split-scan-digit">
            <span>8</span>
            <span>{ROLL[n++ % ROLL.length]}</span>
          </span>
        ) : (
          c
        ),
      )}
    </span>
  );
}
const ROLL = [0, 7, 3, 5, 1, 9].map((k) => Array.from({ length: 10 }, (_, j) => (k + j) % 10).join("\n"));

/** What it was paid in: the ledger's own currency first, then what was paid in before (the latest first) and the one of where the phone is, then the others. One tap picks and closes. */
function CurrencySheet({ open, onClose, ledger, lang, value, onPick }: { open: boolean; onClose: () => void; ledger: Ledger; lang: Lang; value: string; onPick: (currency: string) => void }) {
  const before = expensesOf(ledger).flatMap((e) => (e.paidIn ? [e.paidIn.currency] : [])).reverse();
  const there = localCurrency(Intl.DateTimeFormat().resolvedOptions().timeZone)?.currency;
  return (
    <Sheet open={open} onClose={onClose} lang={lang} category="tool" title={say(lang, "paidInTitle")}>
      <div className="split-form">
        <CurrencyPills
          first={[ledger.currency, ...before, there, value].filter(isKnown)}
          value={value}
          lang={lang}
          label={say(lang, "paidInTitle")}
          onPick={(code) => {
            onPick(code);
            onClose();
          }}
        />
        <p className="split-note">{say(lang, "paidInNote", { currency: currencyShort(ledger.currency, lang) })}</p>
      </div>
    </Sheet>
  );
}

/** A day as a rate's date is said: "11月10日", "Nov 10". */
const dayOf = (at: number, lang: Lang) => new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-CA", { month: "short", day: "numeric" }).format(at);
/** Rates are a day's: older than a day and a half, they are called by their date, not "today's". */
const STALE = 36 * 60 * 60 * 1000;

/** The rate for this expense: typed, or today's, or the last one's. What the amount comes to shows as it changes. */
function RateSheet({ open, onClose, ledger, lang, draft, fx, onChange }: { open: boolean; onClose: () => void; ledger: Ledger; lang: Lang; draft: Draft; fx: FxState | null; onChange: (d: Draft) => void }) {
  const rate = settled(draft.rate);
  const today = todaysRate(fx?.rates, draft.currency, ledger.currency);
  const last = lastPaidIn(ledger, draft.currency)?.rate ?? "";
  const paid = paidOf(draft);
  const amount = amountOf(draft, ledger);
  const set = (to: string) => onChange({ ...draft, rate: to, asking: false });
  const status = rate
    ? paid && amount !== null
      ? say(lang, "comesToFrom", { paid: money(paid, draft.currency, lang), amount: money(amount, ledger.currency, lang) })
      : ""
    : !fx || fx.loading
      ? say(lang, "rateAsking")
      : today
        ? say(lang, "rateType")
        : say(lang, "rateNone");
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "rate")}
      footer={
        <Button block onClick={onClose}>
          {say(lang, "ok")}
        </Button>
      }
    >
      <div className="split-form">
        <div className="split-rate">
          <span aria-hidden="true">1 {currencyShort(draft.currency, lang)} =</span>
          <span className="field">
            <input
              inputMode="decimal"
              value={draft.rate}
              onChange={(e) => set(asRateText(e.target.value))}
              onFocus={allPicked}
              onKeyDown={doneLeaves}
              placeholder={today || "0"}
              aria-label={say(lang, "rateFor", { from: currencyName(draft.currency, lang), to: currencyName(ledger.currency, lang) })}
              aria-describedby="split-rate-note"
              autoComplete="off"
              enterKeyHint="done"
            />
          </span>
          <span aria-hidden="true">{currencyShort(ledger.currency, lang)}</span>
        </div>
        {(status || rate) && (
          <p className={`split-note${rate ? "" : " is-off"}`} id="split-rate-note" role="status">
            {status}
          </p>
        )}
        {((today && today !== rate) || (last && last !== rate && last !== today)) && (
          <div className="split-rate-picks">
            {today && today !== rate && (
              <Button tone="quiet" size="sm" onClick={() => set(today)}>
                {fx && Date.now() - fx.at > STALE ? say(lang, "useDated", { date: dayOf(fx.at, lang), rate: today }) : say(lang, "useToday", { rate: today })}
              </Button>
            )}
            {last && last !== rate && last !== today && (
              <Button tone="quiet" size="sm" onClick={() => set(last)}>
                {say(lang, "useLast", { rate: last })}
              </Button>
            )}
          </div>
        )}
        <p className="split-note">{say(lang, "rateKeeps")}</p>
      </div>
    </Sheet>
  );
}

/**
 * 详情: what it was for (the note), the day it was spent (the phone's own date picker; no day after
 * today), where it was bought and how it was paid (the business, the place, what paid: read off its
 * receipt, or typed, each may stay empty), and the tip and tax in what was paid, in the currency it
 * was paid in, to type or put right. Says when together they come to more than the expense, so they
 * won't be kept.
 */
function DetailsSheet({
  open,
  onClose,
  lang,
  draft,
  day,
  today,
  onDay,
  onExtras,
  onLines,
  onNote,
  onKind,
  onRefund,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  draft: Draft;
  day: string;
  today: string;
  onDay: (day: string) => void;
  onExtras: (to: { tip?: string; tax?: string }) => void;
  onLines: (to: Partial<Pick<Draft, Detail>>) => void;
  onNote: (note: string) => void;
  onKind: (kind: Category | null) => void;
  onRefund: (refund: boolean) => void;
}) {
  const over = extrasOver(draft);
  const guess = guessed(draft);
  // what most expenses never need is folded, and open when some of it is already filled in (off a receipt, or before)
  const filled = DETAILS.some((k) => !!draft[k].trim()) || !!draft.tip || !!draft.tax || draft.refund;
  const [more, setMore] = useState(filled);
  useEffect(() => {
    if (open) setMore(filled);
  }, [open]);
  /** the text fields in the order shown (备注, then where and how it was paid): 下一项 goes down them, the last one's key is 完成 */
  const lines = useRef<(HTMLInputElement | null)[]>([]);
  const last = DETAILS.length;
  const enterIn = (i: number) => (more && i < last ? enterGoesTo(() => lines.current[i + 1]) : doneLeaves);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "details")}
      footer={
        <Button block onClick={onClose}>
          {say(lang, "ok")}
        </Button>
      }
    >
      <div className="split-details">
        <label className="split-field">
          <span>{say(lang, "note")}</span>
          <input ref={(el) => void (lines.current[0] = el)} value={draft.note} onChange={(e) => onNote(e.target.value)} onKeyDown={enterIn(0)} maxLength={NOTE_MAX} placeholder={say(lang, "noteHint")} enterKeyHint={more ? "next" : "done"} autoComplete="off" />
        </label>
        {/* 分类: one of the seven, or none (then its words say which it counts as, kinds.ts); the one picked is let go with a second tap */}
        <div className="split-kinds" role="group" aria-labelledby="split-kinds-head">
          <h3 className="split-subhead" id="split-kinds-head">
            {say(lang, "category")}
          </h3>
          <div className="split-pills">
            {CATEGORIES.map((k) => (
              <span key={k} className={`split-kind-choice ${CATEGORY_GEL[k]}`}>
                <Pill kind="toggle" tone={draft.category === k ? "tool" : "neutral"} selected={draft.category === k} icon={KIND_ICONS[k]} onToggle={(on) => onKind(on ? k : null)}>
                  {say(lang, CATEGORY_WORD[k])}
                </Pill>
              </span>
            ))}
          </div>
          <p className="split-note">{draft.category ? say(lang, "categoryUnpick") : say(lang, guess ? "categoryGuess" : "categoryNone", { kind: say(lang, CATEGORY_WORD[guess ?? "other"]) })}</p>
        </div>
        {/* the day: today and yesterday in one tap, any other in the phone's own picker */}
        <div className="split-field split-day-line">
          <span id="split-day-head">{say(lang, "spentDay")}</span>
          <div className="split-pills" role="group" aria-labelledby="split-day-head">
            {[today, dayBefore(today)].map((d) => (
              <Pill key={d} kind="toggle" tone={day === d ? "tool" : "neutral"} selected={day === d} onToggle={() => onDay(d)}>
                {dayLabel(d, today, lang)}
              </Pill>
            ))}
          </div>
          <input type="date" aria-labelledby="split-day-head" value={day} min="2000-01-01" max={today} onChange={(e) => isDay(e.target.value) && e.target.value <= today && onDay(e.target.value)} />
        </div>
        <button type="button" className="split-field split-more" aria-expanded={more} aria-controls="split-more" onClick={() => setMore(!more)}>
          <span>{say(lang, "moreDetails")}</span>
          <strong>{more ? "" : say(lang, "moreDetailsHint")}</strong>
          <ChevronDown aria-hidden="true" />
        </button>
        <div className="split-more-lines" id="split-more" hidden={!more}>
          {/* where it was bought and how it was paid: read off its receipt, or typed; each may stay empty */}
          {DETAILS.map((k, i) => (
            <label key={k} className="split-field">
              <span>{say(lang, LINE_WORDS[k][0])}</span>
              <input
                ref={(el) => void (lines.current[i + 1] = el)}
                value={draft[k]}
                onChange={(e) => onLines({ [k]: e.target.value })}
                onKeyDown={enterIn(i + 1)}
                maxLength={DETAIL_MAX}
                placeholder={say(lang, LINE_WORDS[k][1])}
                enterKeyHint={i + 1 < last ? "next" : "done"}
                autoComplete="off"
              />
            </label>
          ))}
          <div className="split-extras" hidden={draft.refund}>
            {(["tip", "tax"] as const).map((k) => (
              <label key={k} className="split-field">
                <span>{say(lang, k === "tip" ? "extrasTip" : "extrasTax")}</span>
                <input
                  value={draft[k]}
                  onChange={(e) => onExtras({ [k]: asAmountText(e.target.value, decimalsOf(draft.currency)) })}
                  onFocus={allPicked}
                  onKeyDown={doneLeaves}
                  inputMode="decimal"
                  enterKeyHint="done"
                  autoComplete="off"
                  placeholder={money(0, draft.currency, lang)}
                />
              </label>
            ))}
            {over && (
              <p className="split-note is-off" role="status">
                <CircleAlert aria-hidden="true" />
                {say(lang, "extrasOver")}
              </p>
            )}
          </div>
          {/* 退款: money that came back, shared the other way round (core/types.ts, refund); it has no tip or tax */}
          <div className="split-refund">
            <Pill kind="toggle" tone={draft.refund ? "tool" : "neutral"} selected={draft.refund} icon={Undo2} onToggle={onRefund}>
              {say(lang, "refundToggle")}
            </Pill>
            <p className="split-note">{say(lang, "refundNote")}</p>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

/** The names of the business, place and what-paid lines in the sheet, and what each says while empty. */
const LINE_WORDS: Record<Detail, [Word, Word]> = { merchant: ["merchant", "merchantHint"], place: ["place", "placeHint"], payment: ["paidWith", "paidWithHint"] };

/** Who paid: one tap picks and closes. */
/**
 * Who paid (or got it back): one, picked with a tap that closes the sheet; or 几个人, each with
 * what they paid typed (in the ledger's currency), and a line saying whether that comes to it.
 */
function PayerSheet({ open, onClose, ledger, me, next, lang, title, draft, onChange }: { open: boolean; onClose: () => void; ledger: Ledger; me: string | undefined; next?: string; lang: Lang; title: string; draft: Draft; onChange: (d: Draft) => void }) {
  const several = !!draft.payers;
  const decimals = decimalsOf(ledger.currency);
  const amount = amountOf(draft, ledger);
  const wrong = payersProblem(draft, ledger);
  const status = !several
    ? ""
    : wrong?.what === "paidAbroad"
      ? say(lang, "paidAbroad")
      : !amount
        ? say(lang, "payTypeFirst")
        : wrong?.what === "paidFew"
          ? say(lang, "paidFew")
          : wrong?.what === "paidOff"
            ? say(lang, wrong.off > 0 ? "paidLeft" : "over", { amount: money(Math.abs(wrong.off), ledger.currency, lang) })
            : say(lang, "addsUp");
  // (谁该付下一笔: whoever owes the most is tagged, the same on every phone)
  const label = (m: Member) => (
    <span className="split-person-name">
      {m.name}
      {m.id === me && <small>{say(lang, "you")}</small>}
      {m.id === next && <small className="split-next-tag">{say(lang, "nextTag")}</small>}
    </span>
  );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={title}
      footer={
        several && (
          <>
            <p className={`split-note split-amount-status${!amount || wrong?.what === "paidAbroad" ? "" : wrong ? " is-off" : " is-good"}`} role="status">
              {amount && !wrong && <Check aria-hidden="true" />}
              {status}
            </p>
            <Button block onClick={onClose}>
              {say(lang, "ok")}
            </Button>
          </>
        )
      }
    >
      <Tabs<"one" | "several">
        variant="segmented"
        label={title}
        value={several ? "several" : "one"}
        // (several to start with: whoever paid, the whole of it; one again: whoever it was before)
        onChange={(way) => onChange({ ...draft, payers: way === "several" ? { [draft.payer]: abroad(draft, ledger) ? "" : fromMinor(amount ?? 0, decimals).replace(/^0(\.0+)?$/, "") } : null })}
        items={[
          { key: "one", label: say(lang, "payOne") },
          { key: "several", label: say(lang, "paySeveral") },
        ]}
      />
      {several ? (
        <ul className="split-people split-amounts">
          {rollOf(ledger).map((m) => (
            <li key={m.id} className={`split-person${toMinor(draft.payers?.[m.id] ?? "", decimals) ? "" : " is-out"}`}>
              <Face name={m.name} ledger={ledger} id={m.id} />
              {label(m)}
              {wrong?.what === "paidOff" && wrong.off > 0 && !toMinor(draft.payers?.[m.id] ?? "", decimals) && (
                <Button tone="quiet" size="sm" onClick={() => onChange({ ...draft, payers: { ...draft.payers, [m.id]: fromMinor(wrong.off, decimals) } })}>
                  <span aria-hidden="true">{say(lang, "theRest")}</span>
                  <span className="ui-visually-hidden">{say(lang, "theRestFor", { who: m.name, amount: money(wrong.off, ledger.currency, lang) })}</span>
                </Button>
              )}
              <span className="field split-person-field">
                <input
                  inputMode={decimals ? "decimal" : "numeric"}
                  value={draft.payers?.[m.id] ?? ""}
                  onChange={(e) => onChange({ ...draft, payers: { ...draft.payers, [m.id]: asAmountText(e.target.value, decimals) } })}
                  onFocus={allPicked}
                  onKeyDown={doneLeaves}
                  placeholder="0"
                  aria-label={say(lang, "paidFor", { who: m.name })}
                  autoComplete="off"
                  enterKeyHint="done"
                />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="split-people" role="radiogroup" aria-label={title}>
          {rollOf(ledger).map((m) => (
            <button
              key={m.id}
              type="button"
              className="split-person"
              role="radio"
              aria-checked={m.id === draft.payer}
              onClick={() => {
                onChange({ ...draft, payer: m.id });
                onClose();
              }}
            >
              <Face name={m.name} ledger={ledger} id={m.id} />
              {label(m)}
              <span className="split-check" aria-hidden="true">
                <Check />
              </span>
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/**
 * Shared by whom, and how: evenly, by shares, by typed amounts, or 按小票 (一起认领: by its
 * receipt's lines, read off its photo, who had each tapped here and, once it is saved, by each on
 * their own phone: Claim.tsx). What each one bears shows as it changes.
 */
function ShareSheet({
  open,
  onClose,
  ledger,
  me,
  lang,
  decimals,
  rot,
  draft,
  onChange,
  photo,
  canRead,
  member,
  live,
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  me: string | undefined;
  lang: Lang;
  decimals: Decimals;
  rot: number;
  draft: Draft;
  onChange: (d: Draft) => void;
  /** its first receipt photo, and whether it can be read: 按小票 is offered with one */
  photo: string | null;
  canRead: boolean;
  /** reading its lines is the members' */
  member: boolean;
  /** the expense being changed, as the ledger has it, when it is kept with its lines: a tap on a line is a claim sent at once (as on ClaimSheet), and the lines show everyone's */
  live?: Expense;
}) {
  const everyone = ledger.members.map((m) => m.id);
  /** 全选: everybody who is still counted */
  const counted = staying(ledger);
  const amount = amountOf(draft, ledger);
  // 按小票: whose taps they are (you, to start with), and how asking for the lines went
  const [who, setWho] = useState(me ?? draft.payer);
  const [asking, setAsking] = useState<"busy" | "none" | "off" | "member" | null>(null);
  /** 加人: somebody who isn't in the ledger yet, in place of the list (Steve, 2026-12-30: 分给谁这里应该还可以加新玩家) */
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (open) setWho(me ?? draft.payer);
    else setAsking(null);
    setAdding(false);
    // (each time it opens: for you again)
  }, [open]);
  // back from it: whoever came in comes last of those who are counted, and the list goes there
  const list = useRef<HTMLUListElement>(null);
  const came = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (adding || !came.current) return;
    const last = list.current?.children[rollOf(ledger).findIndex((m) => m.id === came.current)];
    came.current = null;
    last?.scrollIntoView({ block: "nearest" });
    last?.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
  }, [adding]);
  const askItems = async () => {
    if (!photo) return;
    setAsking("busy");
    const got = await readItems(ledger.id, photo);
    if (!got || typeof got === "string") return setAsking(got || "none");
    // (each line an id of its own; a line read with no name is called by its place)
    const read = linesOf(got.items, decimalsOf(draft.currency), (n) => say(lang, "itemNamed", { n }));
    setAsking(read.length ? null : "none");
    if (read.length) onChange({ ...shareBy(draft, "items", ledger, decimals, rot), items: read });
  };
  // 按小票: the lines as the ledger has them when they are its (live), else as tapped here
  const lines = draft.how === "items" ? (live?.items ?? draft.items) : null;
  const claim = (item: string, portion: number) => {
    if (live) return void record(ledger.id, { do: "claim", entry: live.id, item, member: who, portion });
    onChange({ ...draft, items: (draft.items ?? []).map((it) => (it.id === item ? withPortion(it, who, portion) : it)) });
  };
  const offerItems = (!!photo && canRead) || !!draft.items || draft.how === "items";
  const wrong = draftProblem(draft, ledger);
  const spread = wrong?.what === "sum" && wrong.off > 0 ? spreadRest(draft, ledger) : null;
  const taking = sharers(draft, ledger, decimals);
  const parts = amount && (draft.how === "equal" || draft.how === "shares") ? portions(amount, splitOf(draft, decimals), rot, everyone) : {};
  const part = (id: string) => (parts[id] !== undefined ? money(parts[id], ledger.currency, lang) : "");
  const label = (m: { id: string; name: string }) => (
    <span className="split-person-name">
      {m.name}
      {m.id === me && <small>{say(lang, "you")}</small>}
    </span>
  );
  const status =
    draft.how !== "exact"
      ? ""
      : !amount
        ? say(lang, wrong?.what === "rate" ? "needRate" : "typeAmountFirst")
        : wrong?.what === "sum"
          ? say(lang, wrong.off > 0 ? "left" : "over", { amount: money(wrong.off, ledger.currency, lang) })
          : wrong
            ? say(lang, "nobody")
            : say(lang, "addsUp");

  // (the same sheet, which stays where it is)
  if (adding)
    return (
      <Sheet
        open={open}
        onClose={onClose}
        lang={lang}
        category="tool"
        title={say(lang, "addPerson")}
        footer={
          <Button tone="quiet" block onClick={() => setAdding(false)}>
            {say(lang, "back")}
          </Button>
        }
      >
        <AddPerson
          open
          ledger={ledger}
          lang={lang}
          onAdded={(ids) => {
            haptic(10);
            onChange(ids.reduce(withOneMore, draft));
            came.current = ids.at(-1)!;
            setAdding(false);
          }}
        />
      </Sheet>
    );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "sharedBy")}
      footer={
        <>
          {draft.how === "exact" && (
            <p className={`split-note split-amount-status${!amount ? "" : wrong ? " is-off" : " is-good"}`} role="status">
              {amount && !wrong && <Check aria-hidden="true" />}
              {status}
            </p>
          )}
          {lines && !!amount && <ClaimTotal lines={lines} ledger={ledger} who={who} me={me} amount={amount} split={splitOf(draft, decimals)} rot={rot} lang={lang} />}
          {/* (at the thumb, however long the list is) */}
          <div className="split-adjust-ends">
            {everyone.length < MAX_MEMBERS && (
              <Button tone="quiet" icon={UserPlus} onClick={() => setAdding(true)}>
                {say(lang, "addOne")}
              </Button>
            )}
            <Button block onClick={onClose}>
              {say(lang, "ok")}
            </Button>
          </div>
        </>
      }
    >
      <Tabs<How>
        variant="segmented"
        label={say(lang, "how")}
        value={draft.how}
        onChange={(how) => onChange(shareBy(draft, how, ledger, decimals, rot))}
        items={[
          { key: "equal", label: say(lang, "evenly") },
          { key: "shares", label: say(lang, "shares") },
          { key: "exact", label: say(lang, "amounts") },
          ...(offerItems ? [{ key: "items" as const, label: say(lang, "itemsTab") }] : []),
        ]}
      />
      {/* paid in another currency: the parts under here are in the ledger's, so say what they are parts of */}
      {abroad(draft, ledger) && !!amount && <p className="split-note split-shared-on">{say(lang, "sharedOn", { amount: money(amount, ledger.currency, lang) })}</p>}
      {draft.how === "equal" && (
        <>
          <ul className="split-people" ref={list}>
            {rollOf(ledger).map((m) => {
              const inIt = draft.among.includes(m.id);
              return (
                <li key={m.id}>
                  <button type="button" className="split-person" role="checkbox" aria-checked={inIt} onClick={() => onChange({ ...draft, among: inIt ? draft.among.filter((x) => x !== m.id) : [...draft.among, m.id] })}>
                    <Face name={m.name} ledger={ledger} id={m.id} />
                    {label(m)}
                    <span className="split-person-part">{part(m.id)}</span>
                    <span className="split-check" aria-hidden="true">
                      <Check />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {counted.some((id) => !draft.among.includes(id)) && (
            <Button tone="quiet" size="sm" onClick={() => onChange({ ...draft, among: everyone.filter((id) => counted.includes(id) || draft.among.includes(id)) })}>
              {say(lang, "everyone")}
            </Button>
          )}
        </>
      )}
      {draft.how === "shares" && (
        <>
          <ul className="split-people" ref={list}>
            {rollOf(ledger).map((m) => {
              const n = draft.shares[m.id] ?? 0;
              const set = (to: number) => onChange({ ...draft, shares: { ...draft.shares, [m.id]: Math.max(0, Math.min(MAX_SHARES, to)) } });
              return (
                <li key={m.id} className={`split-person${n > 0 ? "" : " is-out"}`}>
                  <Face name={m.name} ledger={ledger} id={m.id} />
                  {/* the stepper takes a third of the line: what they bear goes under the name, not beside it */}
                  <span className="split-person-text">
                    {label(m)}
                    <span className="split-person-part">{part(m.id)}</span>
                  </span>
                  <span className="split-stepper">
                    <Button tone="icon" icon={Minus} label={say(lang, "fewer", { who: m.name })} disabled={n <= 0} onClick={() => set(n - 1)} />
                    <output aria-label={say(lang, "sharesOf", { n })}>{n}</output>
                    <Button tone="icon" icon={Plus} label={say(lang, "oneMore", { who: m.name })} disabled={n >= MAX_SHARES} onClick={() => set(n + 1)} />
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="split-note">{say(lang, "sharesHint")}</p>
        </>
      )}
      {draft.how === "exact" && (
        <ul className="split-people split-amounts" ref={list}>
          {rollOf(ledger).map((m) => (
            <li key={m.id} className={`split-person${taking.includes(m.id) ? "" : " is-out"}`}>
              <Face name={m.name} ledger={ledger} id={m.id} />
              {label(m)}
              <span className="field split-person-field">
                <input
                  inputMode={decimals ? "decimal" : "numeric"}
                  // (a figure nobody typed is there as a hint: what the rest comes to for them)
                  value={draft.rest?.includes(m.id) ? "" : (draft.amounts[m.id] ?? "")}
                  onChange={(e) => onChange(typeFor(draft, m.id, asAmountText(e.target.value, decimals)))}
                  onFocus={allPicked}
                  onKeyDown={doneLeaves}
                  placeholder={(draft.rest?.includes(m.id) && draft.amounts[m.id]) || "0"}
                  aria-label={say(lang, "amountFor", { who: m.name })}
                  autoComplete="off"
                  enterKeyHint="done"
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {draft.how === "exact" && (
        <>
          {spread && (
            <Button tone="quiet" size="sm" onClick={() => onChange(spread)}>
              {say(lang, "spreadRest", { amount: wrong?.what === "sum" ? money(wrong.off, ledger.currency, lang) : "" })}
            </Button>
          )}
          <p className="split-note">{say(lang, "restHint")}</p>
        </>
      )}
      {draft.how === "items" &&
        (!lines ? (
          // 按小票, its lines not read yet: read them off its photo (the photo is taken with 详情's camera)
          <div className="split-items-ask">
            <p className="split-note">{say(lang, asking === "none" ? "itemsNone" : asking === "off" ? "itemsOff" : photo && canRead ? "itemsHint" : "itemsPhotoFirst")}</p>
            {photo &&
              canRead &&
              (member && asking !== "member" ? (
                <Button tone="quiet" icon={ListChecks} busy={asking === "busy"} onClick={() => void askItems()}>
                  {say(lang, "itemsButton")}
                </Button>
              ) : (
                <MembersAiLine>{say(lang, "itemsMembers")}</MembersAiLine>
              ))}
          </div>
        ) : (
          <>
            <p className="split-note">{say(lang, live ? "itemsLive" : "itemsCount", { n: lines.length })}</p>
            <WhoPicker ledger={ledger} me={me} who={who} onWho={setWho} lang={lang} />
            <ClaimList lines={lines} ledger={ledger} who={who} me={me} currency={draft.currency} lang={lang} onSet={claim} />
            <ClaimNotes lines={lines} split={splitOf(draft, decimals)} paid={paidOf(draft) ?? 0} currency={draft.currency} lang={lang} />
          </>
        ))}
    </Sheet>
  );
}
