// Where the person has been, and what it took (src/app/trips.ts; ACC-13): the year's places on a map, its trips as
// flowers in a row, the one chosen risen out of it as the months are on the home; then what may have been paid for it
// beforehand, each of its days, and where the money went. Nothing is set up: it is found in what the slips say. The
// person can say that one is no trip, and which lines are of it. Vault lifetime follows the year report.
import type { ComponentChildren } from "preact";
import { useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import { bookOf, txns } from "../../../src/app/ledger";
import type { MonthSum } from "../../../src/app/month";
import { ownNames } from "../../../src/app/names";
import { lineTitle } from "../../../src/app/overview";
import { counted, type Shown } from "../../../src/app/transactions";
import { countAgain, countFor, dayOf, noTrip, tripAfterAll, tripsOf, type Spent, type Trip } from "../../../src/app/trips";
import { addDays, type Day } from "../../../src/core/dates";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { DayTile } from "./Ahead";
import { Blooms } from "./Bloom";
import type { Stage } from "./bloomstage";
import { categoryClass, Spend } from "./charts";
import { amountText, moneyText, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { Empty } from "./Empty";
import { Figure } from "./figure";
import { Chevron, Swatch } from "./glyphs";
import { Info } from "./Info";
import { answerLines, type LedgerPick } from "./ledger-shared";
import { MerchantName, merchantText } from "./MerchantName";
import { dayText } from "./meters";
import { Light } from "./MonthCard";
import { PeriodPick } from "./pickers";
import { isDemo, openRoom, roomRemote, useRates, type Room } from "./room";
import { screen } from "./screen";
import { Snack } from "./Snack";
import { spanText } from "./span";
import { TripMap } from "./TripMap";
import { comma, named, placeOf, tripName, whole, type Named } from "./tripname";

/** As many flowers stand in a row as a phone has room to name. */
const ROW = 6;
/** What may have been paid for it is asked about so many at a time. */
const ASKED = 3;
/** So many places of one day are named; of more, how many more. */
const MANY = 2;

const TripKeep = screen(() => import("./TripKeep"), "TripKeep", (m) => m.TripKeep, null);

const lineName = ({ txn, classified }: Shown): string => classified.merchant ?? lineTitle(txn);
/** A place, its English beside it. */
function Place({ of }: { of: Named }) {
  return <>{of.main}{of.english && <> <span class="name-english" lang="en">{of.english}</span></>}</>;
}

type Undo = { said: string; run: () => boolean };

/** `trip`: one of the lines of the one to tell (none: the latest); `picked`: another was chosen, and is the one to come back to. */
export function Trips({ vault, trip: first, picked, back, spent, locked, gone, signedOut }: { vault: OpenVault; trip?: string; picked?: (trip: string | undefined) => void; back: () => void; spent?: (pick: LedgerPick) => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [sync, setSync] = useState<Sync>("working");
  const [chosen, setChosen] = useState<string | undefined>(first);
  const choose = (trip: string | undefined): void => { setChosen(trip); picked?.(trip); };
  const [undo, setUndo] = useState<Undo | null>(null);
  const [failed, setFailed] = useState(false);
  const alive = useRef(true);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };

  /** Keeps what changed on this device and sends it; and redraws, since a sync may bring lines from another device. */
  const keep = (store: Store): void => {
    setVersion((v) => v + 1);
    setSync("working");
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
      const pending = store.status().pending;
      setSync(synced === null ? { why: "device" } : pending === 0 ? "done" : synced.ok ? { pending } : synced.why === "offline" ? "offline" : { why: synced.why });
    })();
  };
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

  const store = room && typeof room === "object" ? room.store : null, today = todayHere();
  useRates(store);
  const trips = useMemo(() => (store ? tripsOf(store) : []), [store, store?.changes, version]);
  if (!store) return <Shell back={back} heading="tripsTitle">
    {room === "taken" || room === "broken" ? <Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note> : <p class="hint" role="status">{t("working")}</p>}
  </Shell>;
  const { categories } = bookOf(store), own = ownNames(store);
  const categoryText = (id: string | null): string => { const c = categories.find((c) => c.id === id); return c ? (getLang() === "zh" ? c.zh : c.en) : t("overviewUnsorted"); };
  // (one that the person's word has changed is still the one in sight: by any of its lines)
  const shown = trips.find((x) => x.id === chosen) ?? trips.find((x) => x.lines.some((l) => l.txn.id === chosen)) ?? trips[0];
  const year = shown?.from.slice(0, 4), years = [...new Set(trips.map((x) => x.from.slice(0, 4)))], inYear = trips.filter((x) => x.from.slice(0, 4) === year);
  const did = (ok: boolean, next: Undo | null): void => { setFailed(!ok); if (!ok) return; setUndo(next); keep(store); };
  const nameOf = (row: Shown): string => merchantText(lineName(row), own);
  const yes = (row: Shown, count: boolean, said: string): void => did(countFor(store, shown!, row, count), { said, run: () => countAgain(store, row) });

  return <Shell back={back} heading="tripsTitle" aside={<Info topic="trips" title={t("tripsTitle")}>{t("tripsInfo")}</Info>}>
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && typeof room === "object" && room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {failed && <Note tone="error">{t("moveFailed")}</Note>}
    {!shown ? (isDemo() || sync !== "working") && <Empty like="travel" title={t("tripsNone")} why={t("tripsNoneWhy")} lead={!txns(store).length} /> : <>
      {years.length > 1 && <PeriodPick id="trips-year" label="reportYear" value={year!} periods={years} text={(y) => t("reportWhole", { year: y })} choose={(y) => choose(trips.find((x) => x.from.startsWith(y))!.id)} before="reportYearBefore" after="reportYearAfter" />}
      <Told key={shown.sums[0]!.currency} vault={vault} trip={shown} inYear={inYear} year={year!} choose={choose} categoryText={categoryText} own={own} today={today}
        out={(row) => yes(row, false, t("tripsOut", { name: nameOf(row) }))}
        offered={shown.offered.length > 0 && <section class="panel trip-part" aria-labelledby="trip-offered">
          <h2 class="sub" id="trip-offered">{t("tripsOffered")}</h2>
          <p class="hint">{t("tripsOfferedWhy")}</p>
          <ul class="trip-lines">{shown.offered.slice(-ASKED).map((row) => <Line key={row.txn.id} row={row} own={own} today={today} asked>
            <button type="button" class="btn btn-quiet btn-small" aria-label={t("tripsAddOne", { name: nameOf(row) })} onClick={() => yes(row, true, t("tripsAdded", { name: nameOf(row) }))}>{t("tripsAdd")}</button>
            <Out name={nameOf(row)} out={() => yes(row, false, t("tripsOut", { name: nameOf(row) }))} />
          </Line>)}</ul>
        </section>}
        spent={spent && ((rows) => {
          // (the lines themselves are kept for the open vault only, and the history step has a reference to them)
          if (!answerLines.has(vault)) answerLines.set(vault, new Map());
          const ask = `trip-${shown.id}-${rows.length}`;
          answerLines.get(vault)!.set(ask, { title: t("tripsTitle"), question: `${tripName(shown)} · ${spanText(shown)}`, ids: new Set(rows.map((r) => r.txn.id)) });
          spent({ ask });
        })} />
      <button type="button" class="btn btn-quiet trip-not" onClick={() => { const id = noTrip(store, shown); choose(undefined); did(id !== null, id === null ? null : { said: t("tripsGone", { name: tripName(shown) }), run: () => (choose(shown.id), tripAfterAll(store, id)) }); }}>{t("tripsNot")}</button>
    </>}
    {undo && <Snack key={undo.said} said={undo.said} close={() => setUndo(null)}><button type="button" onClick={() => did(undo.run(), null)}>{t("ledgerUndo")}</button></Snack>}
  </Shell>;
}

/** A line of it: what it was, on which day, and how much; with what can be done about it. `asked`: whether it is of this trip at all, so its day and its sum stand under its name. */
function Line({ row, own, today, asked = false, children }: { row: Shown; own: ReadonlySet<string>; today: Day; asked?: boolean; children: ComponentChildren }) {
  const { amount, currency } = counted(row), day = dayText(dayOf(row), today);
  return <li class={asked ? "trip-line is-asked" : "trip-line"}>
    <Swatch category={row.classified.category} size="sm" />
    <span class="trip-line-words"><span class="list-main"><MerchantName name={lineName(row)} own={own} /></span>{asked && <span class="list-sub">{day} · {amountText(Math.abs(amount), currency)}</span>}</span>
    {!asked && <span class="amount">{moneyText(amount, currency)}</span>}
    {children}
  </li>;
}

/** "Not for this trip." */
const Out = ({ name, out }: { name: string; out: () => void }) => <button type="button" class="trip-out" aria-label={t("tripsOutOne", { name })} onClick={out}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7 7 17" /></svg></button>;

/** The trip in sight: where on the map, its flower among the year's, what may be of it, its days and where it went. */
function Told({ vault, trip, inYear, year, choose, categoryText, own, today, out, offered, spent }: { vault: OpenVault; trip: Trip; inYear: readonly Trip[]; year: string; choose: (id: string) => void; categoryText: (id: string | null) => string; own: ReadonlySet<string>; today: Day; out: (row: Shown) => void; offered: ComponentChildren; spent?: ((rows: Shown[]) => void) | undefined }) {
  const [sum, ...others] = trip.sums, { currency } = sum!, place = placeOf(trip), amount = (n: number): string => amountText(n, currency);
  // (each trip as a month is: what was spent, by category. Of more than there is room for, those nearest to the one in sight)
  const at = inYear.findIndex((x) => x.id === trip.id), from = Math.max(0, Math.min(at - Math.floor(ROW / 2), inYear.length - ROW)), beside = useMemo(() => inYear.slice(from, from + ROW).reverse(), [inYear, from]);
  const months = useMemo(() => beside.map((x): MonthSum => { const s = x.sums.find((s) => s.currency === currency); return { month: x.id, spending: s?.spent ?? 0, income: 0, net: 0, lines: x.lines.length, shares: s?.shares ?? [] }; }), [beside, currency]);
  const open = spent && ((category: string | null): void => spent(trip.lines.filter((r) => r.classified.category === category || r.txn.splits?.some((p) => p.category === category))));
  const byId = new Map(beside.map((x) => [x.id, x])), [flower, setFlower] = useState<Stage | null>(null), [keeping, keep] = useState(false);
  return <>
    <article class="wallet-front trip-front" aria-labelledby="trip-name">
      <Light shares={sum!.shares} />
      <div class="trip-told">
      <div class="month-top">
        <p class="trip-year">{t("tripsYearSum", { year, n: inYear.length, days: inYear.reduce((n, x) => n + x.days, 0) })}</p>
        {flower && <button type="button" class="more-link" aria-haspopup="dialog" onPointerDown={() => void TripKeep.preload().catch(() => {})} onClick={() => keep(true)}>
          <span>{t("keepOpen")}</span><Chevron />
        </button>}
      </div>
      <TripMap trips={inYear} at={trip.id} choose={choose} label={t("tripsMap", { list: inYear.map(tripName).join(comma()) })} />
      <h2 class="trip-name" id="trip-name"><Place of={place} /></h2>
      <p class="hint">{spanText(trip)}{trip.days > 1 && ` · ${t("tripsDays", { n: trip.days })}`}</p>
      {place.also.length > 0 && <p class="hint">{(trip.lands ? (x: string) => x : (x: string) => t("tripsAlso", { places: x }))(place.also.map((a) => whole(named(a))).join(comma()))}</p>}
      <p class="wallet-amount"><Figure text={amount(sum!.spent)} value={sum!.spent} minor /></p>
      {(trip.days > 1 || others.length > 0) && <p class="month-story">{[trip.days > 1 && t("tripsPerDay", { amount: amount(Math.round(sum!.spent / trip.days)) }), ...others.map((s) => t("tripsToo", { amount: amountText(s.spent, s.currency) }))].filter(Boolean).join(getLang() === "zh" ? "，" : ", ")}</p>}
      </div>
      <Blooms of={vault.id} months={months} month={trip.id} choose={choose} currency={currency} categoryText={categoryText} open={open}
        named={(id) => { const x = byId.get(id)!; return { short: placeOf(x).main, said: `${tripName(x)}, ${spanText(x)}` }; }} lend={setFlower} />
      {keeping && <TripKeep stage={flower} trip={trip} back={() => keep(false)} />}
    </article>
    {offered}
    <Diary key={trip.id} trip={trip} currency={currency} days={sum!.days} own={own} today={today} categoryText={categoryText} out={out} />
    {sum!.shares.length > 0 && <section class="panel trip-part" aria-labelledby="trip-where">
      <h2 class="sub" id="trip-where">{t("reviewWhere")}</h2>
      <Spend rows={sum!.shares} total={sum!.spent} currency={currency} categoryText={categoryText} most={Infinity} open={open} />
      {spent && <button type="button" class="more-link trip-see" onClick={() => spent(trip.lines)}><span>{t("tripsSee")}</span><Chevron /></button>}
    </section>}
  </>;
}

/** Its days, one after the other: where, and what was spent, as a bar of its categories beside the fullest day's. Each opens to its lines; what was paid before and after it stands before and after. */
function Diary({ trip, currency, days, own, today, categoryText, out }: { trip: Trip; currency: string; days: readonly Spent[]; own: ReadonlySet<string>; today: Day; categoryText: (id: string | null) => string; out: (row: Shown) => void }) {
  const before = trip.lines.filter((r) => dayOf(r) < trip.from), after = trip.lines.filter((r) => dayOf(r) > trip.to);
  const top = Math.max(1, ...days.map((d) => d.spent));
  const sumOf = (rows: readonly Shown[]): number => rows.reduce((n, r) => { const c = counted(r); return c.currency === currency ? n - c.amount : n; }, 0);
  return <section class="panel trip-part" aria-labelledby="trip-days">
    <h2 class="sub" id="trip-days">{t("tripsByDay")}</h2>
    <ul class="trip-diary">
      {before.length > 0 && <Part name={t("tripsBefore")} amount={amountText(sumOf(before), currency)} rows={before} own={own} today={today} out={out} />}
      {days.map((d, i) => {
        const day = addDays(trip.from, i), stops = trip.stops[i]!, rows = trip.lines.filter((r) => dayOf(r) === day).reverse();
        return <Part key={day} day={day} name={stops.length ? <>{stops.slice(0, stops.length > MANY ? MANY : undefined).map((a, k) => <span key={a.id}>{k > 0 && comma()}<Place of={named(a)} /></span>)}{stops.length > MANY && t("tripsMorePlaces", { n: stops.length - MANY })}</> : t("tripsDay", { n: i + 1 })}
          amount={rows.length ? amountText(d.spent, currency) : t("tripsNothing")} rows={rows} own={own} today={today} out={out}>
          {d.spent > 0 && <Stack of={d} top={top} label={d.shares.map((s) => `${categoryText(s.category)} ${amountText(s.amount, currency)}`).join(comma())} />}
        </Part>;
      })}
      {after.length > 0 && <Part name={t("tripsAfter")} amount={amountText(sumOf(after), currency)} rows={after} own={own} today={today} out={out} />}
    </ul>
  </section>;
}

/** One part of it: a day, or what was paid before or after. */
function Part({ day, name, amount, rows, own, today, out, children }: { day?: Day; name: ComponentChildren; amount: string; rows: readonly Shown[]; own: ReadonlySet<string>; today: Day; out: (row: Shown) => void; children?: ComponentChildren }) {
  const [open, setOpen] = useState(false), id = useId();
  const words = <>
    {day ? <><DayTile day={day} today={day} /><span class="sr-only">{dayText(day, today)}</span></> : <span class="ahead-day is-far" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 8V5.6A1.6 1.6 0 0 1 10.6 4h2.8A1.6 1.6 0 0 1 15 5.6V8M5.6 8h12.8A1.6 1.6 0 0 1 20 9.6v8.3a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 17.9V9.6A1.6 1.6 0 0 1 5.6 8Z" /></svg></span>}
    <span class="trip-day-name">{name}</span>
    <span class="ahead-amount">{amount}</span>
    {children}
  </>;
  return <li class={rows.length ? "trip-day" : "trip-day is-none"}>
    {rows.length ? <button type="button" class="trip-day-row" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>{words}<Chevron /></button> : <div class="trip-day-row">{words}</div>}
    {open && <ul class="trip-lines" id={id}>{rows.map((row) => <Line key={row.txn.id} row={row} own={own} today={today}>
      <Out name={merchantText(lineName(row), own)} out={() => out(row)} />
    </Line>)}</ul>}
  </li>;
}

/** What a day went on, as one bar: each category a length of it, the largest first, beside the fullest day. */
function Stack({ of: { spent, shares }, top, label }: { of: Spent; top: number; label: string }) {
  const parts = shares.filter((s) => s.amount > 0), sum = parts.reduce((n, s) => n + s.amount, 0), long = Math.max(3, spent / top * 100), GAP = 0.7;
  let x = 0;
  return <svg class="trip-stack" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label={label}>{parts.map((s) => {
    const size = Math.max(1, s.amount / sum * long - GAP), from = x;
    x += size + GAP;
    return <rect key={s.category ?? ""} class={s.category === null ? "trip-stack-rest" : categoryClass(s.category)} x={from} width={size} height={8} />;
  })}</svg>;
}
