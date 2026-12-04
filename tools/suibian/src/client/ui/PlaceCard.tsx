// One restaurant on the list: its place on it, photo (with who took it), name, a short intro
// (cuisine, what it mainly serves, price), how far on foot and by car, what speaks for it and why it
// may be further down (with what can still be ordered), Google's descriptions, wait, call and map,
// and ordering it in. Round 2's cards start folded: photo, facts, wait and the votes, with the rest
// one tap away under "More" (Steve, 2026-12-02); further down a card starts without its photo (`compact`).
import { Camera, ChevronDown, ChevronUp, MapPin, Star, TriangleAlert } from "lucide-preact";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { CUISINES, DISHES, avoidTip, badgesFor, cuisinesOf, type OccasionId, type Off, type Place, type Reason } from "../../engine";
import type { CardView } from "../../room/protocol";
import { getLang, t, tx, type Key } from "../i18n";
import { serverNow } from "../store";
import { timeLabel } from "../when";
import { Message, allergenWord } from "./common";
import { Delivery } from "./Delivery";
import { enter, play } from "../motion";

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

/** "人均 $15–25", "人均 $100 起", or Google's "$$" when it gives no numbers. */
export function price(p: Place): string | undefined {
  if (p.price !== undefined && p.priceTo !== undefined) return t("priceRange", { a: p.price, b: p.priceTo });
  if (p.priceLabel) return p.priceLabel;
  if (p.price !== undefined) return t("priceFrom", { a: p.price });
  return undefined;
}

/**
 * The short intro: its cuisines (one the table liked first: "🍢 中式烧烤 · 串串、火锅"), what it
 * mainly serves (unless a cuisine already says it), price.
 */
function intro(c: CardView): string {
  const p = c.place;
  const shown = c.cuisines?.length ? c.cuisines : [p.cuisine];
  const kind = shown.map((x) => tx(CUISINES[x])).join(getLang() === "zh" ? "、" : ", ");
  const parts = [`${CUISINES[shown[0]].emoji} ${kind}`];
  const dishes = (p.dishes ?? []).flatMap((d) => (DISHES[d] ? [tx(DISHES[d])] : [])).filter((d) => !kind.toLowerCase().includes(d.toLowerCase()));
  if (dishes.length) parts.push(t("mainly", { what: dishes.join(getLang() === "zh" ? "、" : ", ") }));
  const pr = price(p);
  if (pr) parts.push(pr);
  return parts.join(" · ");
}

/** Why it is further down for this table, and what can still be ordered there. */
function notes(c: CardView, occasion?: OccasionId): { text: string; severe: boolean }[] {
  const out: { text: string; severe: boolean }[] = [];
  for (const x of c.concerns) {
    if (x.k === "allergy") {
      const what = allergenWord(x.allergen);
      if (x.level === "severe") out.push({ text: t("note_severe", { what }), severe: true });
      else out.push({ text: t("note_avoid", { what, tip: tx(avoidTip(x.allergen, cuisinesOf(c.place))) }), severe: false });
    } else if (x.k === "halal") out.push({ text: t(x.likely ? "note_halalLikely" : "note_halal"), severe: false });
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
    return why.length ? `${fits}${getLang() === "zh" ? "：" : ": "}${why.join(getLang() === "zh" ? "、" : ", ")}` : fits;
  }
  return t(`why_${r}` as Key);
}

export function PlaceCard({ c, ranked, compact, occasion, children, vetoed, matched, heat = 0, win, arrival, onOpen }: { c: CardView; ranked?: boolean; compact?: boolean; occasion?: OccasionId; children?: ComponentChildren; vetoed?: boolean; matched?: boolean; heat?: number; win?: boolean; arrival?: number; onOpen?: () => void }) {
  // Only the result shows everything at once; round 2 keeps each card short enough to vote on.
  const [open, setOpen] = useState(!!win);
  const article = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (article.current && arrival !== undefined) return enter(article.current, arrival, arrival >= 0);
  }, []);
  // One-shot moves for what changes while the card is on screen; none when it first appears.
  const heatEl = useRef<HTMLSpanElement>(null);
  const tagEl = useRef<HTMLSpanElement>(null);
  const stampEl = useRef<HTMLSpanElement>(null);
  const detailsEl = useRef<HTMLDivElement>(null);
  const was = useRef({ heat, matched, vetoed, open });
  useLayoutEffect(() => {
    const before = was.current;
    if (heat > before.heat && heatEl.current) play(heatEl.current, "bump");
    if (matched && !before.matched && tagEl.current) play(tagEl.current, "matched");
    if (vetoed && !before.vetoed && stampEl.current) play(stampEl.current, "veto", undefined, "stamp-settle");
    if (open && !before.open && detailsEl.current) play(detailsEl.current, "rise");
    was.current = { heat, matched, vetoed, open };
  }, [heat, matched, vetoed, open]);
  const p = c.place;
  const o = p.ours;
  const total = o ? o.up + o.mid + o.down : 0;
  const walk = c.walkMin > 60 ? t("walkFar") : t("walkMin", { n: c.walkMin });
  const drive = t("driveMin", { n: c.driveMin });
  // Now: minutes until last orders. Planned: when it closes then.
  const last = c.at === undefined && c.lastOrderAt !== undefined ? Math.round((c.lastOrderAt - serverNow()) / 60_000) : undefined;
  const until = c.at !== undefined ? c.closesAt : undefined;
  const lines = notes(c, occasion);
  return (
    <article ref={article} class={`place${compact ? " compact" : ""}${vetoed ? " vetoed" : ""}${matched ? " matched" : ""}${win ? " win" : ""}`} data-id={p.id} data-place={p.id} data-rank={c.rank} data-meters={c.meters}>
      {(open || !compact) && p.photo && (
        <figure class="photo">
          <img src={p.photo} alt="" loading="lazy" referrerpolicy="no-referrer" />
          {p.photoBy && (
            <figcaption>
              <Camera aria-hidden="true" />{" "}
              {p.photoBy.uri ? (
                <a href={p.photoBy.uri} target="_blank" rel="noopener">
                  {p.photoBy.name}
                </a>
              ) : (
                p.photoBy.name
              )}
            </figcaption>
          )}
        </figure>
      )}
      <div class="body">
        <div class="head">
          {ranked && (
            <span class="rank num" role="img" aria-label={t("rank", { n: c.rank })}>
              {c.rank}
            </span>
          )}
          <h3>{p.name}</h3>
        </div>
        {!!p.badges?.length && (
          <p class="badges">
            {badgesFor(p.badges, occasion).map((b, i) => {
              const label = `🏅 ${tx(b.label)}${b.year ? ` ${b.year}` : ""}`;
              return b.url ? (
                <a key={i} class="badge" href={b.url} target="_blank" rel="noopener">
                  {label}
                </a>
              ) : (
                <span key={i} class="badge">
                  {label}
                </span>
              );
            })}
          </p>
        )}
        <p class="intro">{intro(c)}</p>
        {/* Three numbers in a strip, as the App Store and Maps show them: rating, how far, the wait. */}
        <div class="facts stats">
          <p class="stat">
            <b class="num">{p.rating !== undefined ? <>{p.rating.toFixed(1)}<Star aria-hidden="true" /></> : "—"}</b>
            <small>{p.rating !== undefined ? t("ratings", { n: p.ratings ?? 0 }) : t("noRating")}</small>
          </p>
          <p class="stat">
            <b class="num"><MapPin aria-hidden="true" />{distance(c.meters)}</b>
            <small>{c.drive ? drive : walk}</small>
            <small>{c.drive ? walk : drive}</small>
          </p>
          <p class={`stat wait-${c.wait.level}`}>
            <b>{t(`waitShort${c.wait.level}` as Key)}</b>
            <small>{t("waitLabel")}</small>
          </p>
        </div>
        {/* Hours and cautions stay out of the fold on the full cards, as before it existed. */}
        {(open || !compact) && (
          <>
            {(last !== undefined || until !== undefined || p.reservable) && (
              <p class="meta">
                {last !== undefined && <span>{last > 180 ? t("closesLate") : t("lastOrder", { n: Math.max(0, last) })}</span>}
                {until !== undefined && <span>{t("openUntil", { time: timeLabel(until) })}</span>}
                {p.reservable && <span>{t("reservable")}</span>}
              </p>
            )}
            {c.open === undefined && <Message class="small">{t(c.at !== undefined ? "hoursUnknownThen" : "hoursUnknown")}</Message>}
            {c.warnings
              .filter((w) => w.k !== "allergy" && w.k !== "custom")
              .map((w, i) => (
                <Message key={i} class="small">{t(`warn_${w.k}` as Key)}</Message>
              ))}
          </>
        )}
        {/* Who wants it leads the reasons' line, so the name keeps the whole width (Codex's review, 2026-12-03). */}
        {(matched || heat > 0 || !!c.reasons.length) && (
          <p class="reasons">
            {matched ? <span class="matched-tag" ref={tagEl}>{t("matchTag")}</span> : heat > 0 && <span class="heat num" ref={heatEl}>{t("heat", { n: heat })}</span>}
            {c.reasons.map((r) => (
              <span key={r} class={`reason ${r}`}>
                {reasonText(r, c, occasion)}
              </span>
            ))}
          </p>
        )}
        {lines.map((l, i) => (
          <p key={i} class={`note small${l.severe ? " severe" : ""}`}>
            {!l.severe && <TriangleAlert aria-hidden="true" />}{l.text}
          </p>
        ))}
        {open && (
          <div class="details" ref={detailsEl}>
            <p class="wait">
              {t(waitKey(c.wait.level))}
              {c.wait.ours !== undefined && <small> {t("waitOurs", { n: c.wait.ours })}</small>}
              {c.wait.reasons.length > 0 && <small class="muted"> · {c.wait.reasons.map((r) => t(`waitWhy_${r}` as Key)).join("、")}</small>}
            </p>
            {p.about && <p class="about">{p.about}</p>}
            {p.summary && (
              <div class="summary">
                <p>{p.summary.text}</p>
                <p class="small muted">
                  ✨ {p.summary.disclosure}
                  {p.summary.flag && (
                    <>
                      {" · "}
                      <a class="flag" href={p.summary.flag} target="_blank" rel="noopener">
                        {t("flagSummary")}
                      </a>
                    </>
                  )}
                </p>
              </div>
            )}
            {o && total >= OURS_MIN && <p class="ours small">{t("oursRating", { pct: Math.round((100 * o.up) / total), n: total })}</p>}
            {p.waitQuote && (
              <blockquote class="quote">
                “{p.waitQuote.text}” <cite>— {p.waitQuote.author}, Google</cite>
              </blockquote>
            )}
            {p.recommend && (
              <div class="recommend">
                <p>
                  <b>⭐ {t("recommendBy", { by: p.recommend.by ?? "changle" })}</b> {tx(p.recommend.note)}
                </p>
                {p.recommend.links.length > 0 && (
                  <p class="rlinks">
                    {p.recommend.links.map((l, i) => (
                      <a key={i} href={l.url} target="_blank" rel="noopener">
                        {l.platform}
                        {l.title ? ` · ${l.title}` : ""} ↗
                      </a>
                    ))}
                  </p>
                )}
              </div>
            )}
            {!win && <p class="links">
              {p.phone && <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>{t("call")}</a>}
              {p.mapsUrl && (
                <a href={p.mapsUrl} target="_blank" rel="noopener">
                  {t("map")}
                </a>
              )}
            </p>}
            <Delivery name={p.name} />
          </div>
        )}
        {!win && (
          <button type="button" class="btn quiet press more" aria-expanded={open} onClick={() => { if (!open) onOpen?.(); setOpen(!open); }}>
            {t(open ? "lessInfo" : "moreInfo")}{open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          </button>
        )}
        {children}
      </div>
      {/* This phone's own veto, stamped on (Steve, 2026-12-02); nobody else's phone shows it. */}
      {vetoed && (
        <span class="veto-stamp" ref={stampEl} aria-hidden="true">
          {t("veto")}
        </span>
      )}
    </article>
  );
}
