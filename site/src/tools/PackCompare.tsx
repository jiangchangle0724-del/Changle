import { BookmarkPlus, Camera, Check, Crown, Eraser, Plus, Share2, Undo2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type ComponentType, type CSSProperties, type MutableRefObject, type PointerEvent, type ReactNode } from "react";
import { afterTap, Tick } from "../lib/tick";
import { onShelf } from "../shared/priceBook";
import { CURRENCIES, CURRENCY_BY_CODE, isCode, type Code, type Rates } from "./money";
import { asMemo, GELS, gelOf, lowest, shopCalled, usualUnit } from "./price/book";
import { BASES, basisOf, decimalsOf, judge, level, modern, roundMoney, sharedUnit, tagUnit, TAG_UNITS, type Look } from "./price/compare";
import { Jars, tokenColor, type Face, type Pose, type RGB } from "./price/jars";
import { buzz, Chips, Keypad } from "./price/Keypad";
import { keyOf, type Key } from "./price/keys";
import { Slip, useNoted, type About, type NamerProps, type PriceBook } from "./price/noted";
import { emptyPack, example, missing, shelf, start, startWith, type At, type Shelf } from "./price/shelf";
import { aboutLine, amountParts, dayText, ems, headline, money, perWord, roundSum, say, sizeFigure, sizeText, unitName, useUpText, which, type Lang } from "./price/words";
import { keptPacks, MAX_PACKS, readPast, remember, sizeOf, type Kind, type Pack, type Past } from "./units";

const KEY = "changle.price.compare";
const PAST_KEY = "changle.price.past";
const BASIS_KEY = "changle.price.basis";
/** A comparison this recent is still the one someone is in the shop for; an older one goes to 最近比过的. */
const SAME_TRIP = 30 * 60_000;

/** Where price.css hides a tag's price per unit while the keypad is out, and how tall that line is. */
const SHORT = "(max-height: 720px)";
const PER_LINE = 28;
/** Where price.css puts the keypad beside the shelf, for good. */
const WIDE = "(min-width: 760px)";

export type PastProps = { lang: Lang; open: boolean; list: Past[]; onClose: () => void; onPick: (e: Past) => void; onClear: () => void };
/** What reading a photo came to: the tags on it, or why there are none. */
export type Read = { packs: Pack[] } | { off: "none" | "limit" | "off" | "slow" };
/** Reading photos, which is the members' (docs/membership.md): how many are left today (undefined: not known; null: no limit), and what somebody who has none is shown (the way to membership). */
export type Scan = { read: (photo: File) => Promise<Read>; left?: number | null; members?: ReactNode };
/** The comparison as it goes on a picture to send. `about`: it is of one thing out of the price book, by its name, today's price seen in this shop. */
export type Picture = { lang: Lang; packs: Pack[]; look: Look; basis: string | undefined; about?: { name: string; shop?: string } };
export type ShareProps = { lang: Lang; open: boolean; picture: Picture; onClose: () => void };

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* fine */
  }
};

/** What the phone kept: the comparison (packs a and b before 2026-11-26, a count apart before 2026-12-22), and the ones before it. */
function load(cur: Code): { shelf: Shelf; past: Past[] } {
  const past = readPast(read(PAST_KEY));
  const saved = read(KEY) as { at?: unknown; packs?: unknown; a?: unknown; b?: unknown } | null;
  if (!saved) return { shelf: example(cur), past };
  const list = (Array.isArray(saved.packs) ? saved.packs : [saved.a, saved.b]) as (Pack | undefined)[];
  const packs = list
    .filter((p): p is Pack => !!p && typeof p.price === "string" && typeof p.qty === "string" && typeof p.unit === "string")
    .slice(0, MAX_PACKS)
    .map((p) => ({ ...modern(p), cur: isCode(p.cur) ? p.cur : cur }));
  const from = packs.length && isCode(packs[0].cur) ? packs[0].cur : cur;
  if (packs.some((p) => !emptyPack(p))) {
    if (typeof saved.at === "number" && Date.now() - saved.at < SAME_TRIP) {
      const s = shelf({ ...start(from), packs }, { t: "put", packs });
      return { shelf: { ...s, at: missing(s.packs) }, past };
    }
    const look = judge(packs, null);
    if (look.verdict === "win" || look.verdict === "same") return { shelf: start(from), past: remember(past, { at: typeof saved.at === "number" ? saved.at : Date.now(), kind: look.kind, cur: from, packs: keptPacks(packs) }) };
  }
  return { shelf: start(from), past };
}

const wideNow = () => typeof matchMedia === "function" && matchMedia(WIDE).matches;
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The verdict as it stood when the typing last paused: 1, 1. and 1.9 on the way to 1.89 aren't three answers. */
function useSettled<T>(value: T, typing: boolean, ms = 600): T {
  const [kept, setKept] = useState(value);
  useEffect(() => {
    if (!typing) return setKept(value);
    const timer = window.setTimeout(() => setKept(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, typing, ms]);
  return typing ? kept : value;
}

/**
 * 比一比: things on a shelf, which one is the better buy. Each has a jar, as full as what the same money
 * buys of it, and a price tag, which is also where its price and size are typed; the keypad comes up from
 * below and goes away again once everything is filled in. The sums are in price/compare.ts, what each
 * press does in price/shelf.ts, the picture in price/jars.ts.
 */
export function PackCompare({
  lang,
  cur,
  rates,
  faces,
  scan,
  Past: PastList,
  Share: SharePicture,
  onDone,
  brought,
  book,
  Namer,
  about,
}: {
  lang: Lang;
  /** the currency a new comparison starts in, when nothing is kept yet */
  cur: Code;
  rates: Rates | null;
  faces: Partial<Record<Face, string>>;
  scan?: Scan;
  Past?: ComponentType<PastProps>;
  Share?: ComponentType<ShareProps>;
  /** a comparison of somebody's own has its answer */
  onDone?: () => void;
  /** a price from 换单位 to start with */
  brought?: MutableRefObject<Pack | null>;
  /** where prices are written down (price/BookPage.tsx) */
  book?: PriceBook;
  Namer?: ComponentType<NamerProps>;
  /** the shelf is about this one thing: what it costs today, next to the lowest price in the book */
  about?: About & { onHome: () => void; /** every price seen for it (when there are any) */ onSeen?: () => void };
}) {
  const zh = lang === "zh";
  const [from] = useState(() => {
    if (about) {
      const seen = onShelf(book?.items ?? []);
      const low = lowest({ seen: seen.find((i) => i.id === about.id)?.seen ?? [] }, rates);
      // the money the last price was in
      const last = seen.flatMap((i) => i.seen).sort((a, b) => b.at - a.at)[0]?.cur;
      return { shelf: startWith(low && asMemo(low), isCode(last) ? last : cur, usualUnit(about.name)), past: [] };
    }
    const kept = load(cur);
    const p = brought?.current;
    if (!p || !isCode(p.cur)) return kept;
    // what was on the shelf goes to 最近比过的 if it had an answer
    const old = kept.shelf.packs;
    const look = judge(old, null);
    const past = !kept.shelf.sample && (look.verdict === "win" || look.verdict === "same") ? remember(kept.past, { at: Date.now(), kind: look.kind, cur: look.cur, packs: keptPacks(old) }) : kept.past;
    return { shelf: shelf(start(p.cur, p.unit), { t: "read", packs: [p] }), past };
  });
  useEffect(() => {
    if (brought) brought.current = null;
  }, [brought]);
  const [s, act] = useReducer(shelf, from.shelf);
  const [past, setPast] = useState(from.past);
  const [showPast, setShowPast] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [basis, setBasis] = useState<Partial<Record<Kind, string>>>(() => (read(BASIS_KEY) as Partial<Record<Kind, string>> | null) ?? {});
  const [reading, setReading] = useState<{ url: string } | null>(null);
  // said once, in place of the line under the headline (or, for numbers off a photo, under it), until the next press
  const [note, setNote] = useState<string | null>(null);
  // (what it says is in the language it was said in)
  useEffect(() => setNote(null), [lang]);
  const checkIt = say(lang, "readDone");
  const { packs, at } = s;
  const n = packs.length;

  // (what is on the shelf in 比一比 stays there while one thing's price is looked at)
  useEffect(() => {
    if (!s.sample && !about) write(KEY, { at: Date.now(), packs: s.packs });
  }, [s.sample, s.packs, !about]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!about) write(PAST_KEY, past);
  }, [past, !about]); // eslint-disable-line react-hooks/exhaustive-deps

  const look = useMemo(() => judge(packs, rates), [packs, rates]);
  // while the last number is still being typed there is no answer yet ("1" on the way to "1 升" would name the
  // wrong one): the key says 看谁划算, and that is when it is told. Putting a number right, it follows along
  const sofar = useMemo(() => (at && !s.fix ? judge(packs.map((p, i) => (i === at.i ? { ...p, price: "" } : p)), rates) : look), [at, s.fix, packs, rates, look]);
  const settled = useSettled(sofar, !!at && s.fix);
  // (the settled look can be of fewer things than there are now)
  const shown = settled.per.length === n ? settled : sofar;
  const winners = shown.verdict === "win" ? shown.best : [];
  const done = !s.sample && !missing(packs);
  const gelAt = (i: number) => (about ? gelOf(about.name) : GELS[i]);
  const nameOf = (i: number) => {
    if (!about) return which(lang, i, n);
    if (packs[i].memo) return say(lang, "before");
    const k = packs.slice(0, i + 1).filter((p) => !p.memo).length;
    return say(lang, "today") + (k > 1 ? ` ${k}` : "");
  };

  /* what a price per unit is shown per, and each one's (by weight and by volume, each its own) */
  const unitOf = (l: Look, i: number) => basisOf(l.kinds[i], basis[l.kinds[i]], packs);
  const per = (l: Look, i: number) => (l.per[i] === null ? null : { price: money(lang, l.per[i]! * unitOf(l, i).size, l.cur), unit: unitName(lang, unitOf(l, i), 1) });
  const noted = useNoted({
    lang,
    book,
    about,
    packs,
    look,
    rates,
    still: done && !at,
    each: (v, i) => {
      const [p, u] = [money(lang, v * unitOf(look, i).size, look.cur), perWord(lang, unitName(lang, unitOf(look, i), 1))];
      return zh ? `${u} ${p}` : `${p} ${u}`;
    },
  });
  const { noting, shop } = noted;
  /** reading photos is the members', and this isn't one */
  const notMine = scan?.left === 0;
  const perText = (i: number) => per(shown, i) ?? { price: "", unit: "" };
  const words = about ? aboutLine(lang, about.name, shown, packs, perText, noting) : headline(lang, shown, packs, perText, !!scan && !notMine);

  /* "$5 buys 626 mL" */
  const sum = useMemo(() => {
    const prices = packs.flatMap((_, i) => (look.per[i] === null ? [] : [look.per[i]! * look.total[i]]));
    return roundMoney(prices, decimalsOf(look.cur));
  }, [packs, look]);
  const shared = sharedUnit(packs);
  const buys = (i: number) => {
    const v = look.per[i];
    return v === null || v <= 0 || look.verdict === "kinds" || look.verdict === "rates" ? null : amountParts(lang, sum / v, look.kinds[i], shared && tagUnit(shared.id).kind === look.kinds[i] ? shared : null);
  };

  /* ---------- the picture and the sheet ---------- */

  const body = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLUListElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const jars = useRef<Jars | null>(null);
  const poses = useRef<{ open: Pose; pad: number; wide: boolean; room: string } | null>(null);
  const [frame, setFrame] = useState(0);
  const out = !!at || !!reading;
  // the page opens as it is, nothing slides in
  const settledOnce = useRef(false);

  useLayoutEffect(() => {
    const style = getComputedStyle(document.documentElement);
    const scene = new Jars(canvas.current!, { ink: tokenColor("--night"), amber: tokenColor("--gel-amber"), font: style.getPropertyValue("--font-text"), faces, still: calm() });
    scene.onLand = () => buzz([14, 50, 22]);
    scene.onSheet = (v, floor) => {
      const p = poses.current;
      if (!p || !counter.current || !pad.current) return;
      counter.current.style.transform = `translate3d(0, ${floor}px, 0)`;
      pad.current.style.transform = p.wide ? "" : `translate3d(0, ${(1 - v) * p.pad}px, 0)`;
      pad.current.style.visibility = !p.wide && v < 0.002 ? "hidden" : "visible";
    };
    jars.current = scene;
    settledOnce.current = false;
    return () => {
      scene.stop();
      jars.current = null;
    };
    // (the faces are a constant of the page's)
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // measure once laid out, and again whenever the room changes
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => setFrame((x) => x + 1));
    for (const el of [body.current, tags.current, panel.current, pad.current]) if (el) watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const face: Face = shown.verdict === "kinds" ? "dizzy" : shown.verdict === "same" ? "wave" : at ? (at.i === 0 ? "left" : at.i === n - 1 ? "right" : "idle") : "idle";
  useLayoutEffect(() => {
    const scene = jars.current;
    const box = body.current;
    if (!scene || !box || !tags.current || !panel.current || !pad.current || !head.current) return;
    const wide = matchMedia(WIDE).matches;
    const stage = canvas.current!.parentElement!;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    if (!W || !H) return;
    // from the shelf's edge to the foot of the tags; a phone's browser with its bars showing puts their last line away while typing
    const row = panel.current.offsetTop;
    const line = matchMedia(SHORT).matches && !wide ? PER_LINE : 0;
    const style = getComputedStyle(head.current);
    // room for the words (price.css says how much, less with the keypad out), and over the rims
    const pose = (below: number, room: string): Pose => {
      const floor = H - below;
      return { floor, tall: Math.max(44, Math.min(W * 0.92, wide ? 460 : 380, floor - Number.parseFloat(style.getPropertyValue(room)) - Math.min(30, H * 0.045))) };
    };
    const padH = wide ? 0 : pad.current.offsetHeight;
    const shut = pose(panel.current.offsetHeight + row + (out ? line : 0), "--room");
    const open = wide ? shut : pose(padH + row - (out ? 0 : line), "--room-out");
    const room = `${W} ${H}`;
    // more to press, or less, in the same room: the shelf glides to its new height
    const glide = poses.current?.room === room;
    poses.current = { open, pad: padH, wide, room };
    counter.current!.style.minHeight = `${H - open.floor + 60}px`;
    counter.current!.style.setProperty("--tall", `${(out ? open : shut).tall}px`);
    // (a jar too short for its label keeps the drink in sight)
    counter.current!.toggleAttribute("data-low", open.tall < 92);
    scene.resize(W, Math.ceil(Math.max(shut.floor, open.floor)) + 14);
    const left = stage.getBoundingClientRect().left;
    const items = [...tags.current.children] as HTMLElement[];
    const edge = tags.current.getBoundingClientRect();
    scene.show({
      shut,
      open,
      face,
      clip: tags.current.scrollWidth > tags.current.clientWidth + 1 && edge.width < W - 1 ? [edge.left - left, edge.right - left] : undefined,
      // (one on its own: whoever watched it being written down jumps in too)
      win: winners.length ? String(winners[0]) : n === 1 && noting ? "0" : null,
      jars: items.map((el, i) => {
        const r = el.getBoundingClientRect();
        return {
          id: String(i),
          x: r.left - left + r.width / 2,
          w: Math.min(wide ? 184 : 150, r.width * 0.8),
          color: tokenColor(gelAt(i)) as RGB,
          kind: look.kinds[i],
          fill: level(look, i),
          short: look.verdict === "win" && look.per[i] !== null && !look.best.includes(i) ? say(lang, "less", { pct: Math.floor((1 - look.per[look.best[0]]! / look.per[i]!) * 100 + 1e-9) }) : undefined,
        };
      }),
    }, glide);
  }, [frame, look, face, winners.join(), n, lang, out, noting]); // eslint-disable-line react-hooks/exhaustive-deps

  // more things than fit side by side: the row scrolls, and the one being filled in is in sight, or the one to take
  const sight = at ? at.i : winners.length ? winners[0] : null;
  const opened = useRef(false);
  useLayoutEffect(() => {
    const row = tags.current;
    const first = !opened.current;
    opened.current = true;
    if (!row || sight === null || row.scrollWidth <= row.clientWidth) return;
    const el = row.children[sight] as HTMLElement;
    row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: first || calm() ? "auto" : "smooth" });
  }, [sight, n]);

  useLayoutEffect(() => {
    // the keypad goes away with the focus of whoever pressed it from a keyboard: on to what comes next
    if (!out && !poses.current?.wide && pad.current?.contains(document.activeElement)) main.current?.focus({ preventScroll: true });
    jars.current?.sheet(out ? 1 : 0);
    if (!settledOnce.current && jars.current) {
      settledOnce.current = true;
      jars.current.place(out ? 1 : 0);
    }
  }, [out]);

  // an Android phone says how it is held without being asked; an iPhone would ask, and this isn't worth a question
  useEffect(() => {
    const ask = (window as { DeviceOrientationEvent?: { requestPermission?: unknown } }).DeviceOrientationEvent;
    if (!ask || ask.requestPermission || calm()) return;
    const lean = (e: DeviceOrientationEvent) => e.gamma !== null && jars.current?.tilt(Math.max(-0.4, Math.min(0.4, e.gamma / 60)));
    window.addEventListener("deviceorientation", lean);
    return () => window.removeEventListener("deviceorientation", lean);
  }, []);

  /* ---------- what people do ---------- */

  const answered = done && (look.verdict === "win" || look.verdict === "same" || noting);
  const told = useRef(false);
  useEffect(() => {
    if (answered && !at && !told.current) {
      told.current = true;
      onDone?.();
    }
    if (!done) told.current = false;
  }, [answered, at, done, onDone]);

  const keep = () => {
    if (answered && !about) setPast((list) => remember(list, { at: Date.now(), kind: look.kind, cur: look.cur, packs: keptPacks(packs) }));
  };
  const again = () => {
    keep();
    setNote(null);
    act({ t: "clear" });
  };
  const go = () => {
    setNote(null);
    act(at ? { t: "next" } : { t: "go-on" });
  };
  /** A digit with no field picked: the next thing missing, or, with an answer on the shelf, a new comparison. */
  const type = (key: Key) => {
    setNote(null);
    if (!at) {
      if (done) again();
      else act({ t: "go-on" });
    }
    act({ t: "key", key });
  };
  const field = (to: At) => {
    setNote(null);
    act({ t: "at", at: to });
  };
  const nextUnit = (of: number) => {
    const list = BASES[look.kinds[of]];
    const i = list.findIndex((u) => u.id === unitOf(look, of).id);
    const to = { ...basis, [look.kinds[of]]: list[(i + 1) % list.length].id };
    setBasis(to);
    write(BASIS_KEY, to);
    buzz(6);
  };

  const photo = useRef<HTMLInputElement>(null);
  const camera = () => {
    if (notMine) return setNote(say(lang, "readLimit"));
    photo.current?.click();
  };
  const snap = async (file: File | undefined) => {
    if (!file || !scan) return;
    const url = URL.createObjectURL(file);
    setNote(null);
    setReading({ url });
    const got = await scan.read(file);
    URL.revokeObjectURL(url);
    setReading(null);
    if ("off" in got) return setNote(say(lang, got.off === "none" ? "readNone" : got.off === "limit" ? "readLimit" : got.off === "slow" ? "readSlow" : "readOff"));
    buzz([10, 40, 10]);
    act({ t: "read", packs: got.packs });
    setNote(got.packs.length > 1 ? checkIt : say(lang, "readOne"));
  };

  // a real keyboard types too: digits, the point, x for a multipack, Enter for the next field, Esc puts the keypad away
  const latest = useRef({ type, go, at });
  latest.current = { type, go, at };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      const el = e.target as HTMLElement;
      if (el.closest?.("input, select, textarea")) return;
      const key = keyOf(e);
      if (key) {
        latest.current.type(key);
        e.preventDefault();
      } else if (e.key === "Enter" && !el.closest?.("button, a")) latest.current.go();
      else if (e.key === "Escape" && latest.current.at) act({ t: "hide" });
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  /* the field being typed in shakes when a key can't do anything */
  const shaken = useRef(s.nudge);
  useEffect(() => {
    if (s.nudge === shaken.current) return;
    shaken.current = s.nudge;
    buzz([8, 30, 8]);
    if (calm()) return;
    tags.current?.querySelector('[data-at="true"]')?.animate([{ transform: "none" }, { transform: "translateX(-5px)" }, { transform: "translateX(4px)" }, { transform: "translateX(-2px)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
  }, [s.nudge]);

  /* a finger on the glass, and on the keypad's edge */
  const finger = useRef<{ x: number; t: number } | null>(null);
  const spot = (e: PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pull = useRef<{ y: number; from: number; last: number; t: number; v: number; moved: boolean } | null>(null);

  const curOf = (p: Pack): Code => (isCode(p.cur) ? p.cur : s.cur);
  // the keys stay as they were while they go away
  const lastAt = useRef<At>({ i: 0, f: "price" });
  if (at) lastAt.current = at;
  const pane = { i: Math.min(lastAt.current.i, n - 1), f: lastAt.current.f };
  const active = packs[pane.i];
  const tip = shown.verdict === "win" && !about ? useUpText(lang, shown, n) : null;
  const spoken = at ? `${nameOf(at.i)} ${say(lang, at.f === "price" ? "price" : "size")} ${at.f === "price" ? active.price : sizeFigure(active.qty)}` : "";

  // what is a press away whatever is on the shelf: the comparisons before this one, or everything this one thing has cost
  const corner = about?.onSeen ? { label: say(lang, "seenAll"), go: about.onSeen } : PastList && past.length > 0 && !about ? { label: say(lang, "recent"), go: () => setShowPast(true) } : null;
  const shareIt = SharePicture && answered && (
    <button type="button" className="shop-move" onClick={() => setShowShare(true)}>
      <Share2 aria-hidden="true" />
      {say(lang, "share")}
      <Tick />
    </button>
  );

  return (
    <div className="shop-body shop-compare" ref={body} data-out={out || undefined}>
      <div className="shop-stage">
        <canvas
          className="shop-jars"
          ref={canvas}
          aria-hidden="true"
          data-copy-off
          onPointerDown={(e) => {
            const { x, y } = spot(e);
            if (jars.current?.poke(x, y)) buzz(8);
            finger.current = { x, t: e.timeStamp };
          }}
          onPointerMove={(e) => {
            const was = finger.current;
            if (!was) return;
            const { x, y } = spot(e);
            const dt = Math.max(8, e.timeStamp - was.t) / 1000;
            jars.current?.stir(x, y, (x - was.x) / dt);
            finger.current = { x, t: e.timeStamp };
          }}
          onPointerUp={() => (finger.current = null)}
          onPointerCancel={() => (finger.current = null)}
        />
        {corner && (
          <button type="button" className="shop-corner" onClick={corner.go}>
            {corner.label}
            <Tick />
          </button>
        )}
        <div className="shop-say" ref={head} role="status" data-corner={!!corner || undefined}>
          {s.sample && <span className="shop-sample">{say(lang, "sample")}</span>}
          <h2 className={words.title.length < 8 && zh ? "is-big" : undefined} key={words.title}>
            {words.title}
          </h2>
          <p data-note={!!note || !!s.undo || undefined}>
            {note && note !== checkIt ? note : words.line}
            {note === say(lang, "readLimit") && scan?.members}
            {s.undo && !note && at && (
              <button type="button" className="shop-undo" onClick={() => act({ t: "undo" })}>
                <Undo2 aria-hidden="true" />
                {say(lang, "putBack")}
              </button>
            )}
          </p>
          {note === checkIt && <p className="shop-check">{note}</p>}
        </div>

        <div className="shop-counter" ref={counter}>
          <ul
            className="shop-tags"
            ref={tags}
            data-n={n}
            data-copy-off
            onScroll={(e) => {
              const from = canvas.current!.getBoundingClientRect().left;
              jars.current?.slide([...e.currentTarget.children].map((el) => {
                const r = el.getBoundingClientRect();
                return r.left - from + r.width / 2;
              }));
            }}
          >
            {packs.map((p, i) => {
              const won = winners.includes(i);
              const now = per(look, i);
              const c = curOf(p);
              const cost = p.price ? tagPrice(p.price, c) : null;
              const amount = buys(i);
              const on = (f: At["f"]) => at?.i === i && at.f === f;
              const where = p.where && shopCalled(p.where, lang);
              const name = p.memo ? `${nameOf(i)}, ${dayText(lang, p.memo)}${where ? ` ${where}` : ""}` : nameOf(i);
              // (what is remembered can't be typed over: its price and size are only to read)
              const Part = (p.memo ? "span" : "button") as "button";
              const press = (f: At["f"]) => (p.memo ? {} : { type: "button" as const, "aria-pressed": on(f), onClick: () => field({ i, f }) });
              return (
                <li key={i} className="shop-item" data-won={won || undefined} data-memo={!!p.memo || undefined}>
                  {amount && (
                    <p className="jar-label" aria-hidden="true">
                      <span>{say(lang, "buys", { sum: roundSum(lang, sum, look.cur) })}</span>
                      <b className="tabular">
                        {amount.n}
                        <small>{amount.unit}</small>
                      </b>
                    </p>
                  )}
                  {about && !i && <i className="jar-spot" aria-hidden="true" />}
                  <div className="shop-tag">
                    {about && (
                      <span className="tag-when" aria-hidden="true">
                        {p.memo ? dayText(lang, p.memo) : nameOf(i)} {p.memo ? where : shop}
                      </span>
                    )}
                    <Part {...press("price")} className="tag-price tabular" data-at={on("price")} data-fresh={(on("price") && s.fresh) || undefined}>
                      <span className="ui-visually-hidden">{`${name}, ${say(lang, "price")}${p.price ? `: ${CURRENCY_BY_CODE[c].symbol}${p.price}` : ""}`}</span>
                      <span className="tag-cur" aria-hidden="true">
                        {CURRENCY_BY_CODE[c].symbol}
                      </span>
                      {on("price") ? (
                        <span className="tag-typed" aria-hidden="true" style={{ "--len": Math.max(4, p.price.length) } as CSSProperties}>
                          {p.price}
                        </span>
                      ) : cost ? (
                        <span className="tag-figure" aria-hidden="true" style={{ "--len": p.price.length } as CSSProperties}>
                          {cost.whole}
                          {cost.cents && <sup>{cost.cents}</sup>}
                        </span>
                      ) : (
                        <span className="tag-empty" aria-hidden="true">
                          {say(lang, "price")}
                        </span>
                      )}
                      {!p.memo && <Tick />}
                    </Part>
                    <Part {...press("qty")} className="tag-size tabular" style={{ "--ems": ems(sizeText(lang, p)) } as CSSProperties} data-at={on("qty")} data-fresh={(on("qty") && s.fresh) || undefined}>
                      <span className="ui-visually-hidden">{`${name}, ${say(lang, "size")}${p.qty ? ":" : ""}`}</span>
                      {p.qty || on("qty") ? (
                        <>
                          <span className="tag-typed">{sizeFigure(p.qty)}</span>
                          <span className="tag-unit">{unitName(lang, tagUnit(p.unit), sizeOf(p.qty))}</span>
                        </>
                      ) : (
                        <span className="tag-empty" aria-hidden="true">
                          {say(lang, "size")}
                        </span>
                      )}
                      {!p.memo && <Tick />}
                    </Part>
                    {now ? (
                      <button type="button" className="tag-per tabular" onClick={() => nextUnit(i)}>
                        <span className="ui-visually-hidden">{name}, </span>
                        <span>{perWord(lang, now.unit)}</span> <b>{now.price}</b>
                        <Tick />
                      </button>
                    ) : (
                      <span className="tag-per" />
                    )}
                    {won && shown.next !== null && <span className="tag-sticker">{say(lang, "cheaper", { pct: shown.pct })}</span>}
                    {n > 2 && at?.i === i && !p.memo && (
                      <button type="button" className="tag-remove" aria-label={`${say(lang, "remove")}: ${name}`} onClick={() => act({ t: "remove", i })}>
                        <X aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="shop-panel" ref={panel} inert={out && !poses.current?.wide}>
            {tip && !s.sample && !noted.slip && (
              <p className="shop-tip">
                <i aria-hidden="true" style={{ "--part": `${shown.useUp}%` } as CSSProperties} />
                {tip}
              </p>
            )}
            <Slip lang={lang} noted={noted} about={!!about} onDrop={() => setNote(null)} />
            <div className="shop-moves">
              {scan && !done && (
                <button type="button" className="shop-move" onClick={camera}>
                  <Camera aria-hidden="true" />
                  {say(lang, "snap")}
                  {notMine && <Crown className="snap-crown" aria-hidden="true" />}
                  <Tick />
                </button>
              )}
              {!done && !s.sample && packs.some((p) => !p.memo && !emptyPack(p)) && (
                <button type="button" className="shop-move" onClick={() => (setNote(null), act({ t: "clear" }))}>
                  <Eraser aria-hidden="true" />
                  {say(lang, "clear")}
                  <Tick />
                </button>
              )}
              {done && !about && !noted.slip && (
                <>
                  {n < MAX_PACKS && (
                    <button type="button" className="shop-move" onClick={() => act({ t: "add" })}>
                      <Plus aria-hidden="true" />
                      {say(lang, "add")}
                      <Tick />
                    </button>
                  )}
                  {book && Namer && answered && (
                    <button type="button" className="shop-move" onClick={() => (noted.saved ? noted.askShop() : noted.name("price"))}>
                      {noted.saved ? <Check aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />}
                      <span className="move-text">{noted.saved ? (shop ?? say(lang, "noted")) : say(lang, "noteThis")}</span>
                      <Tick />
                    </button>
                  )}
                  {shareIt}
                </>
              )}
            </div>
            <div className="shop-last">
              {done && about && n > 1 && shareIt}
              <button type="button" className="shop-main" ref={main} onClick={() => (done ? (about ? afterTap(about.onHome) : again()) : act({ t: "go-on" }))}>
                {say(lang, s.sample ? "start" : done ? (about ? "toBook" : "again") : packs.every((p) => p.memo || emptyPack(p)) ? "type" : "carryOn")}
                <Tick />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        className="shop-pad"
        ref={pad}
        inert={!out && !poses.current?.wide}
      >
        {/* drag it down, flick it, or tap it: the keypad goes */}
        <button
          type="button"
          className="pad-grip"
          data-copy-off
          aria-label={say(lang, "hidePad")}
          onClick={() => {
            if (!pull.current?.moved) act({ t: "hide" });
            pull.current = null;
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            pull.current = { y: e.clientY, from: jars.current?.out ?? 1, last: e.clientY, t: e.timeStamp, v: 0, moved: false };
          }}
          onPointerMove={(e) => {
            const p = pull.current;
            const h = poses.current?.pad;
            if (!p || !h || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            if (Math.abs(e.clientY - p.y) > 6) p.moved = true;
            if (!p.moved) return;
            const dt = Math.max(1, e.timeStamp - p.t) / 1000;
            Object.assign(p, { v: p.v * 0.6 + ((p.last - e.clientY) / h / dt) * 0.4, last: e.clientY, t: e.timeStamp });
            jars.current?.drag(p.from + (p.y - e.clientY) / h);
          }}
          onPointerUp={() => {
            const p = pull.current;
            if (!p?.moved || !jars.current) return;
            // past a third of the way, or on its way there
            const away = jars.current.out + p.v * 0.12 < 0.66;
            jars.current.sheet(away ? 0 : 1, p.v);
            if (away) act({ t: "hide" });
          }}
          onPointerCancel={() => {
            pull.current = null;
            jars.current?.sheet(1);
          }}
        >
          <i />
        </button>
        {reading ? (
          <div className="pad-reading" role="status">
            <img src={reading.url} alt="" />
            <p>
              <b>{say(lang, "reading")}</b>
              <span>{say(lang, "readingNote")}</span>
            </p>
          </div>
        ) : (
          <Keypad
            lang={lang}
            last={pane.f === "qty" ? "×" : ".99"}
            go={say(lang, at && missing(filledAt(packs, at)) ? "next" : at && s.fix ? "done" : about ? (packs.some((p) => p.memo) ? "goodDeal" : "noteThis") : at || !wideNow() ? "see" : "next")}
            onKey={type}
            onGo={go}
            side={
              scan ? (
                <button type="button" className="pad-key pad-snap" data-members={notMine || undefined} style={{ gridArea: "side" }} onClick={camera}>
                  <Camera aria-hidden="true" />
                  <span>{say(lang, "snap")}</span>
                  {notMine && <Crown className="snap-crown" aria-hidden="true" />}
                  <Tick />
                </button>
              ) : (
                <button type="button" className="pad-key is-small" style={{ gridArea: "side" }} onClick={again}>
                  C
                  <Tick />
                </button>
              )
            }
            strip={
              pane.f === "qty" ? (
                <Chips key="unit" label={say(lang, "unit")} value={active.unit} options={TAG_UNITS.map((u) => ({ id: u.id, label: unitName(lang, u) }))} onPick={(id) => (setNote(null), act({ t: "unit", id }))} />
              ) : (
                <Chips key="cur" label={say(lang, "currency")} value={curOf(active)} options={CURRENCIES.map((c) => ({ id: c.code, label: zh ? `${c.symbol} ${c.zh}` : `${c.symbol} ${c.code}`, ...(zh ? {} : { more: c.en }) }))} onPick={(code) => act({ t: "cur", code: code as Code, all: !rates })} />
              )
            }
          />
        )}
      </div>

      <p className="ui-visually-hidden" role="status">
        {spoken}
      </p>
      {scan && <input ref={photo} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (void snap(e.target.files?.[0]), (e.target.value = ""))} />}
      {SharePicture && (
        <SharePicture
          lang={lang}
          open={showShare}
          picture={{ lang, packs, look, basis: basis[look.kind], about: about && { name: about.name, shop } }}
          onClose={() => setShowShare(false)}
        />
      )}
      {Namer && book && (
        <Namer
          lang={lang}
          open={!!noted.naming}
          what={noted.naming ?? "price"}
          items={book.items}
          onClose={() => noted.name(null)}
          onPick={(name) => (noted.naming === "shop" ? noted.pickShop(name, true) : setNote(noted.noteAs(name)))}
        />
      )}
      {PastList && (
        <PastList
          lang={lang}
          open={showPast}
          list={past}
          onClose={() => setShowPast(false)}
          onClear={() => (setPast([]), setShowPast(false))}
          onPick={(e) => {
            keep();
            setShowPast(false);
            setNote(null);
            act({ t: "put", packs: e.packs.map((p) => ({ ...modern(p), cur: isCode(p.cur) ? p.cur : e.cur })) });
          }}
        />
      )}
    </div>
  );
}

/** "12.99" as a tag prints it: the cents small and high. */
function tagPrice(text: string, cur: Code) {
  const [whole, cents] = text.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") || "0";
  return cents && cents.length === 2 && CURRENCY_BY_CODE[cur].decimals === 2 ? { whole: grouped, cents } : { whole: cents ? `${grouped}.${cents}` : grouped, cents: "" };
}

/** The packs as they'd be with the field being typed in filled: is it the last one missing? */
const filledAt = (packs: Pack[], at: At) => packs.map((p, i) => (i === at.i ? { ...p, [at.f]: p[at.f] || "1" } : p));
