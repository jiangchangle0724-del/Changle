// Pictures of a payment app's bill on the import page (pictures.ts): the way in; the picture as it is read, each thing
// found on it marked; what the bill itself says to check it by; and each payment beside the part of the picture it was
// read from, to be put right there and then. A picture stays in the page's memory while its lines are looked at, and goes
// with them.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { isDay, type Day } from "../../../src/core/dates";
import type { ParsedLine, ParsedStatement } from "../../../src/core/model";
import { parseAmount, toDecimalString } from "../../../src/core/amounts";
import { missingOf, type Piece, type Where } from "../../../src/core/shots";
import { moneyOf, toldOn } from "../../../src/app/onemoney";
import type { Store } from "../../../src/vault/sync";
import { drawPart } from "../../../src/web/part";
import { getLang, t } from "../i18n";
import { monthName } from "./charts";
import { amountText, Note, todayHere } from "./common";
import { WayIn } from "./Dashboard";
import { MARK } from "./marks";
import type { ShotNotes, Went } from "./pictures";
import { currencyName, ratesFor } from "./rates";

/** A row under the picker: the phone's pictures open at once. */
export function ShotsEntry({ chosen }: { chosen: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return <>
    <WayIn sign={MARK.phone} said={t("shotsEntry")} why={t("shotsEntryWhy")} go={() => input.current?.click()} />
    <input ref={input} id="bill-pictures" type="file" accept="image/*" multiple hidden onChange={(e) => {
      const files = [...(e.currentTarget.files ?? [])];
      e.currentTarget.value = "";
      if (files.length) chosen(files);
    }} />
  </>;
}

/** Most dots a copy of a picture has: a phone's browser refuses a larger canvas. */
const DOTS = 12e6;

/** The picture, going up as it is read, with what was found on it marked. */
function Page({ picture, pieces, fall }: { picture: ImageBitmap | null; pieces: readonly Piece[]; fall: Went["fall"] }) {
  const canvas = useRef<HTMLCanvasElement>(null), now = useRef({ copy: null as HTMLCanvasElement | null, dark: false, pieces, fall, at: 0, since: [] as number[] });
  now.current.pieces = pieces;
  now.current.fall = fall;
  useLayoutEffect(() => {
    const view = canvas.current!, sharp = Math.min(2, devicePixelRatio || 1);
    view.width = Math.round(view.clientWidth * sharp);
    view.height = Math.round(view.clientHeight * sharp);
    Object.assign(now.current, { copy: null, at: 0, since: [] });
    if (!picture?.width) return;
    // (a copy as large as it is shown: the picture itself is let go of as soon as it is read)
    const copy = document.createElement("canvas"), width = Math.min(view.width, Math.sqrt((DOTS * picture.width) / picture.height));
    copy.width = Math.round(width);
    copy.height = Math.round((width * picture.height) / picture.width);
    try {
      const drawn = copy.getContext("2d")!;
      drawn.drawImage(picture, 0, 0, copy.width, copy.height);
      // (a page in the dark takes a stronger mark; its left edge is its ground)
      now.current.dark = drawn.getImageData(2, copy.height >> 1, 1, 1).data[1]! < 90;
      now.current.copy = copy;
    } catch { /* (it was read before it was ever drawn) */ }
  }, [picture]);
  useEffect(() => {
    const view = canvas.current!, draw = view.getContext("2d")!, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const paint = (time: number): void => {
      frame = requestAnimationFrame(paint);
      const { copy, dark, pieces: read, fall: leans, since } = now.current, { width, height } = view;
      draw.clearRect(0, 0, width, height);
      if (!copy) return;
      const tall = (copy.height * width) / copy.width, last = read.reduce((most, p) => Math.max(most, p.y1), 0);
      const to = Math.max(0, Math.min(tall - height, last * width - height * 0.7));
      now.current.at = still ? to : now.current.at + (to - now.current.at) * 0.08;
      draw.drawImage(copy, 0, -now.current.at, width, tall);
      draw.fillStyle = getComputedStyle(view).color;
      read.forEach((p, i) => {
        // (it lights up as it is read, and stays marked)
        const age = still ? 1 : Math.min(1, (time - (since[i] ??= time)) / 500), over = width * 0.008;
        draw.globalAlpha = dark ? 0.8 - 0.5 * age : 0.5 - 0.32 * age;
        // (on a page that leans, as the line does)
        const [x, x1, y, y1] = [p.x * width - over, p.x1 * width + over, p.y * width - now.current.at - over, p.y1 * width - now.current.at + over], down = leans ? ((leans.by + (leans.more * (p.y + p.y1)) / 2) * (x1 - x)) / 2 : 0;
        draw.beginPath();
        draw.moveTo(x, y - down), draw.lineTo(x1, y + down), draw.lineTo(x1, y1 + down), draw.lineTo(x, y1 - down);
        draw.fill();
      });
      draw.globalAlpha = 1;
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas class="shots-page" ref={canvas} aria-hidden="true" />;
}

/** The pictures being read, one after the other. */
export function ShotsReading({ now, stop }: { now: Went | null; stop: () => void }) {
  const { n, of, part, fetching, picture, pieces, fall, found } = now ?? { n: 1, of: 1, part: 0, fetching: 0, picture: null, pieces: [], fall: undefined, found: 0 };
  // (what reads them comes from the browser's own copy after the first time, and nothing is said of it then)
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const later = setTimeout(() => setSlow(true), 700);
    return () => clearTimeout(later);
  }, []);
  return <section class="panel shots">
    <h2 class="sub">{of > 1 ? t("shotsReading", { n, of }) : t("shotsReadingOne")}</h2>
    <Page picture={picture} pieces={pieces} fall={fall} />
    <svg class="shots-bar" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><rect width={100 * (fetching ?? (n - 1 + part) / of)} height="1" /></svg>
    <p class="hint" role="status">{fetching !== null ? slow ? t("shotsFetching") : t("working") : found > 0 ? t("shotsFound", { n: found }) : t("shotsHere")}</p>
    <button type="button" class="btn btn-quiet btn-block" onClick={stop}>{t("shotsStop")}</button>
  </section>;
}

/** What there is to say of a bill read from pictures: how it stands against the app's own sums, and what is not in it. `lines`: the account's, with what is about to be saved. */
export function ShotsFacts({ statement, notes, bill, lines }: { statement: ParsedStatement; notes: ShotNotes; bill: NonNullable<ShotNotes["bill"]>; lines: readonly ParsedLine[] }) {
  const { currency } = statement.account, amount = (fen: number): string => amountText(fen, currency), doubt = [...notes.where.values()].filter((w) => w.unsure).length;
  const checked = (statement.months ?? []).flatMap((said) => (said.out === undefined ? [] : [{ said, off: missingOf(said, lines, bill.returned[said.month] ?? 0) }]));
  const right = checked.filter((c) => c.off === null), off = checked.filter((c) => c.off !== null);
  return <>
    {right.length > 0 && <Note tone="done">{t("shotsMonthRight", { months: right.map(({ said }) => `${monthName(said.month)} ${amount(said.out!)}`).join(getLang() === "zh" ? "、" : ", ") })}</Note>}
    {off.map(({ said, off: by }) => <Note key={said.month} tone={by! < 0 ? "warn" : "plain"}>{t(by! < 0 ? "shotsMonthOver" : "shotsMonthShort", { month: monthName(said.month), said: amount(said.out!), amount: amount(Math.abs(by!)) })}</Note>)}
    {doubt > 0 && <Note tone="warn">{t("shotsDoubt", { n: doubt })}</Note>}
    {statement.unread > 0 && <div class="unread">
      <Note>{t("shotsCut", { n: statement.unread })}</Note>
      {!!statement.unreadWords?.length && <ul class="unread-words">{statement.unreadWords.map((words, i) => <li key={i}>{words}</li>)}</ul>}
    </div>}
    {bill.back > 0 && <p class="hint">{t("shotsBack", { n: bill.back })}</p>}
  </>;
}

/** What the new payments come to, and about what that is in the currency everything is told in. */
export function ShotsSum({ store, spent }: { store: Store; spent: readonly ParsedLine[] }) {
  const [, redraw] = useState(0), { main } = moneyOf(store), days = spent.map((line) => line.posted).sort(), first = days[0], last = days.at(-1);
  useEffect(() => {
    if (!first || main === "CNY") return;
    const again = (): void => redraw((n) => n + 1);
    addEventListener("rates", again);
    void ratesFor(store, first).then(() => ratesFor(store, last));
    return () => removeEventListener("rates", again);
  }, [first, last]);
  if (!spent.length) return null;
  const told = spent.map((line) => (main === "CNY" ? null : toldOn(-line.amount, "CNY", main, line.posted)));
  return <span>{t("shotsSpent", { amount: amountText(spent.reduce((sum, line) => sum - line.amount, 0), "CNY") })}{!told.includes(null) && <>{" "}<strong>{t("fxAbout", { amount: amountText(told.reduce<number>((sum, one) => sum + one!, 0), main) })}</strong></>}</span>;
}

/** Room between two parts of a row put side by side, and the least of a picture's width that is shown: less would be larger than it needs to be. In widths of it. */
const BETWEEN = 0.012, LEAST = 0.36;

/** The part of a picture a payment was read from; of a sheet's row only what has something on it, side by side, so that it can be read. */
export function Strip({ files, where }: { files: readonly File[]; where: Where }) {
  const canvas = useRef<HTMLCanvasElement>(null), tall = where.y1 - where.y, cuts = where.cuts?.length ? where.cuts : [[0, 1] as const];
  const across = Math.max(LEAST, cuts.reduce((sum, [x, x1]) => sum + x1 - x, BETWEEN * (cuts.length - 1)));
  useEffect(() => {
    let gone = false;
    void createImageBitmap(files[where.shot]!).then((picture) => {
      const view = canvas.current, { width } = picture, wide = Math.round(Math.min(width * across * 2, 1200)), by = wide / across;
      if (!gone && view) {
        view.width = wide;
        view.height = Math.round(by * tall);
        const draw = view.getContext("2d")!;
        let at = 0;
        for (const [x, x1] of cuts) {
          // (each part from where the row is there: a page that leans is put level again)
          const y = where.y + (where.lean ?? 0) * ((x + x1) / 2 - 0.5);
          drawPart(draw, picture, [x * width, y * width, (x1 - x) * width, tall * width], [at * by, 0, (x1 - x) * by, view.height]);
          at += x1 - x + BETWEEN;
        }
      }
      picture.close();
    }).catch(() => undefined);
    return () => { gone = true; };
  }, [files, where]);
  // (as tall from the start as it will be, so that nothing moves when it comes)
  return <canvas class="shot-strip" ref={canvas} width={300} height={Math.round((300 * tall) / across)} role="img" aria-label={t("shotPicture")} />;
}

/**
 * Under a line read from a picture: that part of the picture, where it was read with doubt or is being looked at, and
 * what it was read as, to be put right or left out. The whole line is the button that opens it.
 */
export function ShotLine({ line, at, currency, name, notes, left, put, leave }: {
  line: ParsedLine; /** what it is kept by among the pictures' lines (`keyOf`) */ at: string; currency: string; name: string; notes: ShotNotes; /** left out by the person */ left: boolean;
  put: (to: { posted: Day; amount: number; description: string }) => void; leave: () => void;
}): ComponentChildren {
  const [open, setOpen] = useState(false), where = notes.where.get(at);
  const [words, setWords] = useState(line.description), [size, setSize] = useState(""), [into, setInto] = useState(false), [day, setDay] = useState<string>(line.posted), [wrong, setWrong] = useState(false);
  const show = (): void => {
    setWords(line.description), setSize(toDecimalString(Math.abs(line.amount), currency)), setInto(line.amount > 0), setDay(line.posted), setWrong(false);
    setOpen(!open);
  };
  if (!where) return null;
  const id = `shot-${at.replace(/\W+/g, "-")}`;
  return <>
    <button type="button" class="shot-open" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={t("shotOpen", { name })} onClick={show} />
    {(open || where.unsure) && <div class="shot-look" id={id}>
      <Strip files={notes.files} where={where} />
      {where.reckoned && <p class="hint">{t("shotReckoned")}</p>}
      {open && <form class="shot-edit" noValidate autoComplete="off" onSubmit={(e) => {
        e.preventDefault();
        const read = parseAmount(size, currency);
        if (!read || !isDay(day) || day > todayHere()) return setWrong(true);
        setOpen(false);
        put({ posted: day, amount: into ? Math.abs(read) : -Math.abs(read), description: words.trim() || line.description });
      }}>
        <div class="field"><label class="field-label" for={`${id}-name`}>{t("shotName")}</label><input id={`${id}-name`} value={words} maxLength={80} onInput={(e) => setWords(e.currentTarget.value)} /></div>
        <div class="field"><label class="field-label" for={`${id}-size`}>{t("ledgerAmount", { currency: currency === "CNY" ? "¥" : currencyName(currency) })}</label><input id={`${id}-size`} inputMode="decimal" value={size} maxLength={20} aria-invalid={wrong} onInput={(e) => { setSize(e.currentTarget.value); setWrong(false); }} /></div>
        <div class="field"><label class="field-label" for={`${id}-day`}>{t("columnDate")}</label><input id={`${id}-day`} type="date" max={todayHere()} value={day} onInput={(e) => { setDay(e.currentTarget.value); setWrong(false); }} /></div>
        <label class="check"><input type="checkbox" checked={into} onChange={(e) => setInto(e.currentTarget.checked)} /><span>{t("shotInto")}</span></label>
        {wrong && <Note tone="error">{t("shotWrong")}</Note>}
        <div class="shot-ways">
          <button type="submit" class="btn btn-primary btn-small">{t("shotPut")}</button>
          <button type="button" class="btn btn-quiet btn-small" onClick={() => { setOpen(false); leave(); }}>{t(left ? "shotTake" : "shotLeave")}</button>
        </div>
      </form>}
    </div>}
  </>;
}
