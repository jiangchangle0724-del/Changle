// One restaurant (2026-12-21): its picture first, big, with its place on the list, and 已关门 on it when
// it is; then its name and stars, a short intro (cuisine, price, how far or its street), what matters
// now as small facts (when it opens, the wait, minutes on foot and by car, last orders), what speaks for
// it and why it may be further down, with what can still be ordered. The rest (Google's words, Steve's
// pick, phone, map, ordering in) is one tap away. Without a photo it wears its cuisine's dish. Further
// down the list a card starts small, the picture beside the words (`compact`).
import { Accessibility, Ban, Bike, Camera, Car, ChevronDown, ChevronUp, CircleParking, Clock, Dog, Flame, Footprints, Heart, MapPin, Music, Phone, Star, TriangleAlert, Tv, Umbrella, Hourglass, CalendarCheck, type LucideIcon } from "lucide-preact";
import { Fragment, type ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { CUISINES, DISHES, HAS, PARKING, avoidTip, badgesFor, cuisinesOf, parkingOf, streetOf, type CuisineId, type HasId, type OccasionId, type Off, type Place, type Reason, type Said } from "../../engine";
import type { CardView } from "../../room/protocol";
import { Dish } from "../art/dish";
import { copyText } from "../copy";
import { ELSEWHERE } from "../elsewhere";
import { getLang, t, tx, type Key } from "../i18n";
import { buzz, enter, fillFrom, flyTo, play } from "../motion";
import { serverNow, toast } from "../store";
import { agoLabel, clockLabel, opensLabel, timeLabel } from "../when";
import { Message, allergenWord, foodWord, kept } from "./common";
import { Delivery } from "./Delivery";

export function waitKey(level: number): Key {
  return level === 2 ? "wait2" : level === 1 ? "wait1" : "wait0";
}

/** How many of our own post-meal ratings before we show them on the card. */
const OURS_MIN = 3;

/** "650 米", "1.2 公里", "18 公里". */
export function distance(m: number): string {
  if (m < 1000) return t("distM", { n: m });
  return t("distKm", { n: m < 10_000 ? (m / 1000).toFixed(1) : Math.round(m / 1000) });
}

/** Where it is, in a few words: how far, or in an area its street (with the city when it's outside). */
export const whereIs = (c: CardView): string => (c.area && (c.place.far ? c.place.address : streetOf(c.place.address))) || distance(c.meters);

/** "人均 $15–25", "人均 $100 起", or Google's "$$" when it gives no numbers. */
export function price(p: Place): string | undefined {
  if (p.price !== undefined && p.priceTo !== undefined) return t("priceRange", { a: p.price, b: p.priceTo });
  if (p.priceLabel) return p.priceLabel;
  if (p.price !== undefined) return t("priceFrom", { a: p.price });
  return undefined;
}

/** Its cuisines, one the table liked first. */
export const cuisinesOn = (c: CardView): CuisineId[] => (c.cuisines?.length ? c.cuisines : [c.place.cuisine]);

/**
 * The short intro: its cuisines ("中式烧烤 · 串串、火锅"), the price, how far or which street, what it
 * mainly serves (unless a cuisine already says it). In the order they matter: a folded card has one line
 * for it.
 */
function intro(c: CardView): { text: string; whole?: boolean }[] {
  const p = c.place;
  const sep = t("listSep");
  const kind = cuisinesOn(c).map((x) => tx(CUISINES[x])).join(sep);
  // No price matters to who set a budget, and is nothing to warn anyone about.
  const pr = price(p) ?? (c.warnings.some((w) => w.k === "priceUnknown") ? t("warn_priceUnknown") : undefined);
  // "2.1 公里" and "人均 $15–25" never break across lines; a street may.
  const where = { text: whereIs(c), whole: !c.area };
  const parts: { text: string; whole?: boolean }[] = [{ text: kind }, ...(c.area ? [{ text: pr ?? "", whole: true }, where] : [where, { text: pr ?? "", whole: true }])].filter((x) => x.text);
  const dishes = (p.dishes ?? []).flatMap((d) => (DISHES[d] ? [tx(DISHES[d])] : [])).filter((d) => !kind.toLowerCase().includes(d.toLowerCase()));
  if (dishes.length) parts.push({ text: t("mainly", { what: dishes.join(sep) }) });
  return parts;
}

/** Why it is further down for this table, and what can still be ordered there. */
function notes(c: CardView, occasion?: OccasionId): { text: string; severe: boolean }[] {
  const out: { text: string; severe: boolean }[] = [];
  for (const x of c.concerns) {
    if (x.k === "allergy") {
      const what = allergenWord(x.allergen);
      if (x.level === "severe") out.push({ text: t("note_severe", { what }), severe: true });
      else out.push({ text: t("note_avoid", { what, tip: tx(avoidTip(x.allergen, cuisinesOf(c.place))) }), severe: false });
    } else if (x.k === "food") out.push({ text: t(x.level === "severe" ? "note_foodSevere" : "note_food", { what: foodWord(x.name) }), severe: x.level === "severe" });
    else if (x.k === "halal") out.push({ text: t(x.likely ? "note_halalLikely" : "note_halal"), severe: false });
    else out.push({ text: t(x.known ? "note_vegNone" : "note_vegUnsure"), severe: false });
  }
  if (c.bans > 0) out.push({ text: c.bans === 1 ? t("note_ban1") : t("note_banN", { n: c.bans }), severe: false });
  const off = c.fit?.off;
  if (off) out.push({ text: offText(off, occasion), severe: false });
  return out;
}

/** Why a place plainly isn't for the occasion or the meal. */
function offText(off: Off, occasion?: OccasionId): string {
  if (off.k === "early") return t("off_early");
  if (off.k === "meal") {
    if (off.meal === "lunch") return t("off_noLunch");
    return off.kind ? t("off_breakfastAtDinner", { kind: t(`kind_${off.kind}` as Key) }) : t("off_noDinner");
  }
  return t("off_kind", { occasion: t(`occFor_${occasion ?? "casual"}` as Key), kind: t(`kind_${off.kind}` as Key) });
}

/** A reason as words: how many liked it, or what occasion it suits and why ("适合商务宴请：可订位、有酒"). */
function reasonText(r: Reason, c: CardView, occasion?: OccasionId): string {
  if (r === "liked") return c.likes === 1 ? t("why_liked1") : t("why_likedN", { n: c.likes });
  if (r === "fits") {
    const why = (c.fit?.why ?? []).map((w) => t(`fitWhy_${w}` as Key));
    const fits = t(`fits_${occasion ?? "casual"}` as Key);
    return why.length ? `${fits}${getLang() === "zh" ? "：" : ": "}${why.join(t("listSep"))}` : fits;
  }
  return t(`why_${r}` as Key);
}

/** Art colors are a named palette: a soft tablecloth under each kind of dish. */
const CLOTH = ["var(--gel-honey)", "var(--gel-mint)", "var(--gel-rose)", "var(--gel-cyan)", "var(--gel-lemon)", "var(--gel-vermilion)", "var(--gel-periwinkle)"] as const;
const clothOf = (c: CuisineId) => CLOTH[Math.max(0, Object.keys(CUISINES).indexOf(c)) % CLOTH.length];

/** Its picture: Google's photo with who took it, or its cuisine's dish on a cloth (kept under the photo, so nothing jumps while it loads). */
export function Cover({ c, children, eager, small, links = true }: {
  c: CardView; children?: ComponentChildren; eager?: boolean;
  /** A small card's. */
  small?: boolean;
  /** Inside a button there can be no link: the photographer's name alone. */
  links?: boolean;
}) {
  const p = c.place;
  const dish = cuisinesOn(c)[0];
  /** Its photo is there: faded in when it comes while someone looks, or simply there. */
  const [seen, setSeen] = useState<"" | " seen" | " seen fades">("");
  const came = (el: HTMLImageElement) => {
    const r = el.getBoundingClientRect();
    setSeen(r.top < innerHeight && r.bottom > 0 ? " seen fades" : " seen");
  };
  return (
    <figure class={`cover${p.photo ? " has-photo" : ""}${seen}`} style={`--cloth:${clothOf(dish)}`}>
      <Dish id={dish} big={!p.photo && !small} lazy={!eager} />
      {p.photo && <img src={p.photo} alt="" class={`photo${seen}`} loading={eager ? "eager" : "lazy"} decoding="async" referrerpolicy="no-referrer" draggable={false} onLoad={(e) => came(e.currentTarget)} ref={(el) => { if (el?.complete && el.naturalWidth && !seen) setSeen(" seen"); }} />}
      {p.photo && p.photoBy && (
        <figcaption>
          <Camera aria-hidden="true" />{" "}
          {p.photoBy.uri && links ? <a href={p.photoBy.uri} target="_blank" rel="noopener">{p.photoBy.name}</a> : p.photoBy.name}
        </figcaption>
      )}
      {children}
    </figure>
  );
}

/** "1,300": made once, as in when.ts. */
const COUNT = new Intl.NumberFormat("en-CA");

export const Stars = ({ p }: { p: Place }) => (
  <span class="stars num">
    {p.rating !== undefined ? (
      <>
        <Star aria-hidden="true" /><b>{p.rating.toFixed(1)}</b> <small aria-label={t("ratings", { n: p.ratings ?? 0 })}>({COUNT.format(p.ratings ?? 0)})</small>
      </>
    ) : <small>{t("noRating")}</small>}
  </span>
);

/** Minutes to last orders from which a card says so in amber. */
const SOON = 60;

/** Closed at the meal's time, or about to: on the picture, where nobody misses it (Steve, 2026-12-21). */
export function DoorTag({ c }: { c: CardView }) {
  if (c.door !== "closed" && c.door !== "closing") return null;
  return <span class={`door ${c.door}`}>{t(c.door === "closing" ? "closingSoon" : c.at === undefined ? "shutNow" : "shutThen")}</span>;
}

/** What a line can ask of a place (engine/has.ts), each with its sign. */
const HAS_SIGN: Record<HasId, LucideIcon> = { parking: CircleParking, patio: Umbrella, dogs: Dog, sports: Tv, music: Music, access: Accessibility };
export function HasSign({ id }: { id: HasId }) {
  const Sign = HAS_SIGN[id];
  return <Sign aria-hidden="true" />;
}

/** What was asked of the place and it has, parking by its easiest kind: "免费停车场". */
const Asked = ({ c }: { c: CardView }) => <>{c.has?.map((id) => <li key={id} class="has"><HasSign id={id} />{tx(id === "parking" ? PARKING[parkingOf(c.place)[0]] : { zh: HAS[id].zh, en: HAS[id].tag })}</li>)}</>;

/** What matters now, each with its icon: when it opens, the wait, how to get there, how long the kitchen is open, booking. */
export function Facts({ c }: { c: CardView }) {
  if (c.door === "closed" || c.door === "closing") {
    // Nobody waits at a closed door: when it opens is what there is to know, and how to get there.
    const time = c.door === "closed" ? c.opensAt : c.closesAt;
    return (
      <ul class="facts">
        {time !== undefined && <li class="soon"><Clock aria-hidden="true" />{c.door === "closed" ? t("opensAt", { when: opensLabel(time, serverNow()) }) : t("closesAt", { time: timeLabel(time) })}</li>}
        <Trip c={c} />
        <Asked c={c} />
      </ul>
    );
  }
  // Now: until when the kitchen takes orders. Planned: when it closes then.
  const last = c.at === undefined && c.lastOrderAt !== undefined ? Math.round((c.lastOrderAt - serverNow()) / 60_000) : undefined;
  const until = c.at !== undefined ? c.closesAt : undefined;
  return (
    <ul class="facts">
      <li class={`wait-${c.wait.level}`}><Hourglass aria-hidden="true" />{t(`waitShort${c.wait.level}` as Key)}</li>
      <Trip c={c} />
      {c.door === "unknown" && <li class="soon"><Clock aria-hidden="true" />{t("hoursNone")}</li>}
      {last !== undefined && <li class={last <= SOON ? "soon" : undefined}><Clock aria-hidden="true" />{last > 180 ? t("closesLate") : t("lastOrderBy", { time: clockLabel(c.lastOrderAt!) })}</li>}
      {until !== undefined && <li><Clock aria-hidden="true" />{t("openUntil", { time: timeLabel(until) })}</li>}
      {/* Booking matters for a meal planned ahead; for one right now it's in the details. */}
      {c.place.reservable && c.at !== undefined && <li><CalendarCheck aria-hidden="true" />{t("reservable")}</li>}
      <Asked c={c} />
    </ul>
  );
}

/** Minutes on foot and by car, the table's own way first. In an area they'd be from its middle, where nobody is. */
function Trip({ c }: { c: CardView }) {
  if (c.area) return null;
  const walk = <li key="walk"><Footprints aria-hidden="true" /><span class="sr">{t("rangeWalk")}</span>{c.walkMin > 60 ? t("overHour") : t("minutesN", { n: c.walkMin })}</li>;
  const drive = <li key="drive"><Car aria-hidden="true" /><span class="sr">{t("rangeDrive")}</span>{t("minutesN", { n: c.driveMin })}</li>;
  return <>{c.drive ? [drive, walk] : [walk, drive]}</>;
}

/** What speaks for it, in a line. */
export function Reasons({ c, occasion, children }: { c: CardView; occasion?: OccasionId; children?: ComponentChildren }) {
  if (!children && !c.reasons.length) return null;
  return (
    <p class="reasons">
      {children}
      {c.reasons.map((r) => <span key={r} class={`reason ${r}`}>{reasonText(r, c, occasion)}</span>)}
    </p>
  );
}

/** Cautions, and why it's further down. `full`: opened, or where the table eats. */
export function Cautions({ c, occasion, full }: { c: CardView; occasion?: OccasionId; full?: boolean }) {
  return (
    <>
      {full && c.door === "unknown" && <Message class="small">{t(c.at !== undefined ? "hoursUnknownThen" : "hoursUnknown")}</Message>}
      {c.warnings.filter((w) => w.k === "unknownCuisine").map((w, i) => <Message key={i} class="small">{t(`warn_${w.k}` as Key)}</Message>)}
      {notes(c, occasion).map((l, i) => (
        <p key={i} class={`note small${l.severe ? " severe" : ""}`}><TriangleAlert aria-hidden="true" /><span>{l.text}</span></p>
      ))}
    </>
  );
}

/** Who said it: their picture on Google, or their first letter. */
const Face = ({ s }: { s: Said }) => <span class="face" aria-hidden="true">{s.face ? <img src={s.face} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" draggable={false} /> : [...s.by][0]}</span>;

/** On a folded card, the first thing people say of it, in a line. The rest, and who said it, once it's opened. */
function Voice({ s }: { s: Said }) {
  return <p class="voice"><Face s={s} /><span><span class="sr">{s.by}: </span>{s.text}</span></p>;
}

/**
 * What people say of it on Google, each with who said it and when and the way to it (its terms), and how to see
 * the rest; then where else to look. (Steve, 2026-12-22: 「把所有能用到的网络上的餐厅评论点评分数都加进来…列在餐厅卡片上」:
 * the others' ratings can't be shown here, README, "Cards".)
 */
function Voices({ p }: { p: Place }) {
  return (
    <section class="voices">
      {!!p.said?.length && <>
        <h4>{t("saidTitle")} <small>{t("saidOrder")}</small></h4>
        {p.said.map((s, i) => {
          const when = s.at !== undefined ? agoLabel(s.at, serverNow()) : t("saidTitle");
          return (
            <figure key={i} class="said">
              <figcaption>
                <Face s={s} />
                {s.uri ? <a href={s.uri} target="_blank" rel="noopener noreferrer">{s.by}</a> : <b>{s.by}</b>}
                {s.stars !== undefined && <span class="stars num" role="img" aria-label={t("saidStars", { n: s.stars })}><Star aria-hidden="true" /><b>{s.stars}</b></span>}
                <small>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{when}</a> : when}{s.translated && ` · ${t("saidTranslated")}`}</small>
              </figcaption>
              <blockquote>{s.text}</blockquote>
            </figure>
          );
        })}
      </>}
      <p class="rlinks">
        {!!p.said?.length && p.mapsUrl && <a href={p.mapsUrl} target="_blank" rel="noopener noreferrer">{t("saidAll", { n: COUNT.format(p.ratings ?? 0) })}</a>}
      </p>
      <h4>{t("elsewhere")}</h4>
      <p class="rlinks">
        {ELSEWHERE.map((x) => (
          <a key={x.id} data-site={x.id} href={x.href(p)} target="_blank" rel="noopener noreferrer" onClick={x.copy && (() => void copyText(x.copy!(p)).then((ok) => ok && toast(t("nameCopied"))))}>{tx(x.label)}</a>
        ))}
      </p>
    </section>
  );
}

/** The rest: why the wait, phone and map, Google's words, our own numbers, Steve's pick, what people say, ordering in. */
export function Details({ c, links = true }: { c: CardView; links?: boolean }) {
  const p = c.place;
  const o = p.ours;
  const total = o ? o.up + o.mid + o.down : 0;
  return (
    <>
      {c.door !== "closed" && <p class="wait">
        {t(waitKey(c.wait.level))}
        {c.wait.ours !== undefined && <small> {t("waitOurs", { n: c.wait.ours })}</small>}
        {c.wait.reasons.length > 0 && <small class="muted"> · {c.wait.reasons.map((r) => t(`waitWhy_${r}` as Key)).join(t("listSep"))}</small>}
        {p.reservable && c.at === undefined && !c.wait.reasons.includes("reservable") && <small class="muted"> · {t("reservable")}</small>}
      </p>}
      {parkingOf(p).length > 0 && <p class="parking small"><HasSign id="parking" />{t("parkingIs", { what: parkingOf(p).map((k) => tx(PARKING[k])).join(t("listSep")) })}</p>}
      {links && (p.phone || p.mapsUrl) && (
        <p class="links">
          {p.phone && <a class="btn quiet press" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}><Phone aria-hidden="true" />{t("call")}</a>}
          {p.mapsUrl && <a class="btn quiet press" href={p.mapsUrl} target="_blank" rel="noopener"><MapPin aria-hidden="true" />{t("map")}</a>}
        </p>
      )}
      {p.about && <p class="about">{p.about}</p>}
      {p.summary && (
        <div class="summary">
          <p>{p.summary.text}</p>
          <p class="small muted">
            {p.summary.disclosure}
            {p.summary.flag && <>{" · "}<a class="flag" href={p.summary.flag} target="_blank" rel="noopener">{t("flagSummary")}</a></>}
          </p>
        </div>
      )}
      {o && total >= OURS_MIN && <p class="ours small">{t("oursRating", { pct: Math.round((100 * o.up) / total), n: total })}</p>}
      {p.recommend && (
        <div class="recommend">
          <p><b><Star aria-hidden="true" />{t("recommendBy", { by: p.recommend.by ?? "changle" })}</b> {tx(p.recommend.note)}</p>
          {p.recommend.links.length > 0 && (
            <p class="rlinks">
              {p.recommend.links.map((l, i) => <a key={i} href={l.url} target="_blank" rel="noopener">{l.platform}{l.title ? ` · ${l.title}` : ""} ↗</a>)}
            </p>
          )}
        </div>
      )}
      <Voices p={p} />
      {p.waitQuote && !p.said?.some((s) => s.queue) && <blockquote class="quote">“{p.waitQuote.text}” <cite>— {p.waitQuote.author}, Google</cite></blockquote>}
      <Delivery name={p.name} icon={<Bike aria-hidden="true" />} />
    </>
  );
}

/** The lists it's on, and since when it's been open: each a link to the page that says so. */
export function Badges({ c, occasion }: { c: CardView; occasion?: OccasionId }) {
  const { badges, since } = c.place;
  if (!badges?.length && !since) return null;
  const all = badgesFor(badges, occasion).map((b) => ({ label: `${tx(b.label)}${b.year ? ` ${b.year}` : ""}`, url: b.url, kind: "badge" }));
  if (since) all.push({ label: t("openSince", { year: since.year }), url: since.url, kind: "badge old" });
  return (
    <p class="badges">
      {all.map((b, i) => (b.url ? <a key={i} class={b.kind} href={b.url} target="_blank" rel="noopener">{b.label}</a> : <span key={i} class={b.kind}>{b.label}</span>))}
    </p>
  );
}

/** "3 人想去", or that everyone does: on the picture's corner. */
export function Heat({ matched, heat, tagRef }: { matched?: boolean; heat: number; tagRef?: { current: HTMLSpanElement | null } }) {
  if (!matched && heat <= 0) return null;
  return (
    <span class={`heat num${matched ? " all" : ""}`} ref={tagRef}>
      {matched ? <Heart aria-hidden="true" /> : <Flame aria-hidden="true" />}{matched ? t("matchTag") : t("heat", { n: heat })}
    </span>
  );
}

/** Its place on the list. */
export const Rank = ({ n }: { n: number }) => <span class="rank num" role="img" aria-label={t("rank", { n })}>{n}</span>;

export type Vote = (id: string, action: "approve" | "veto") => void;

/** A place's two answers, in words: 想去 fills up and its heart flies to 好了; 否决 is one a person. */
function Votes({ id, yes, no, spent, onVote }: { id: string; yes: boolean; no: boolean; spent: boolean; onVote: Vote }) {
  return (
    <div class="votes">
      <button
        type="button"
        class="vote approve press"
        aria-pressed={yes}
        onClick={(e) => {
          if (!yes) {
            fillFrom(e.currentTarget, e);
            const heart = e.currentTarget.querySelector<SVGElement>("svg");
            if (heart) flyTo(heart, document.querySelector<HTMLElement>(".dock .btn.primary"));
            buzz(10);
          }
          onVote(id, "approve");
        }}
      >
        <span class="approve-fill" aria-hidden="true" /><Heart aria-hidden="true" /><span>{t("approve")}</span>
      </button>
      <button
        type="button"
        class="vote veto press"
        aria-pressed={no}
        disabled={spent && !no}
        onClick={() => {
          if (!no) buzz([20, 40, 20]);
          onVote(id, "veto");
        }}
      >
        <Ban aria-hidden="true" /><span>{t(no ? "vetoed" : "veto")}</span>
      </button>
    </div>
  );
}

export const PlaceCard = kept(function PlaceCard({ c, ranked, compact, occasion, children, onVote, yes = false, vetoed = false, spent = false, matched, heat = 0, arrival, onOpen, plain, open: always, win }: {
  c: CardView; ranked?: boolean; compact?: boolean; occasion?: OccasionId; children?: ComponentChildren; matched?: boolean; heat?: number; arrival?: number; onOpen?: (id: string) => void;
  /** Its two answers are asked: this phone's 想去 and 否决 on it, and whether the one 否决 is used up somewhere. */
  onVote?: Vote; yes?: boolean; vetoed?: boolean; spent?: boolean;
  /** In the deck: nothing to open, the whole card moves. */
  plain?: boolean;
  /** On its own, in a sheet: everything is there from the start. */
  open?: boolean;
  /** Where the table eats. */
  win?: boolean;
}) {
  const [asked, setOpen] = useState(false);
  const open = !!always || asked;
  const small = compact && !open;
  const article = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    // (Not when the whole screen is coming in: the card comes with it.)
    if (article.current && arrival !== undefined && !document.documentElement.dataset.nav) return enter(article.current, arrival, arrival >= 0);
  }, []);
  // One-shot moves for what changes while the card is on screen; none when it first appears.
  const heatEl = useRef<HTMLSpanElement>(null);
  const stampEl = useRef<HTMLSpanElement>(null);
  const detailsEl = useRef<HTMLDivElement>(null);
  const was = useRef({ heat, matched, vetoed, open });
  useLayoutEffect(() => {
    const before = was.current;
    if ((heat > before.heat || (matched && !before.matched)) && heatEl.current) play(heatEl.current, "bump");
    if (vetoed && !before.vetoed && stampEl.current) play(stampEl.current, "veto", undefined, "stamp-settle");
    if (open && !before.open && detailsEl.current) play(detailsEl.current, "rise");
    was.current = { heat, matched, vetoed, open };
  }, [heat, matched, vetoed, open]);
  const p = c.place;
  return (
    <article ref={article} class={`place${small ? " compact" : ""}${open || win ? " opened" : ""}${vetoed ? " vetoed" : ""}${matched ? " matched" : ""}${win ? " win" : ""}${c.door === "closed" ? " shut" : ""}`} data-id={p.id} data-place={p.id} data-rank={c.rank} data-meters={c.meters}>
      <Cover c={c} eager={c.rank <= 2 || win || always} small={small}>
        {ranked && <Rank n={c.rank} />}
        <Heat matched={matched} heat={heat} tagRef={heatEl} />
        <DoorTag c={c} />
        {/* This phone's own veto, stamped on (Steve, 2026-12-02); nobody else's phone shows it. */}
        {vetoed && <span class="veto-stamp" ref={stampEl} aria-hidden="true">{t("veto")}</span>}
      </Cover>
      <div class="body">
        <div class="head">
          <h3>{p.name}</h3>
          <Stars p={p} />
        </div>
        <p class="intro">{intro(c).map((x, i) => <Fragment key={i}>{i > 0 && " · "}<span class={x.whole ? "whole" : undefined}>{x.text}</span></Fragment>)}</p>
        <Badges c={c} occasion={occasion} />
        <Facts c={c} />
        <Reasons c={c} occasion={occasion} />
        {!small && !open && !win && p.said?.[0] && <Voice s={p.said[0]} />}
        <Cautions c={c} occasion={occasion} full={open || win} />
        {open && <div class="details" ref={detailsEl}><Details c={c} /></div>}
      </div>
      <div class="foot">
        {children}
        {onVote && <Votes id={p.id} yes={yes} no={vetoed} spent={spent} onVote={onVote} />}
        {!plain && !always && (
          <button type="button" class="btn more press" aria-expanded={open} onClick={() => { if (!open) onOpen?.(p.id); setOpen(!open); }}>
            {t(open ? "lessInfo" : "moreInfo")}{open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          </button>
        )}
      </div>
    </article>
  );
});
