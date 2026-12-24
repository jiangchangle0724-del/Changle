// Where the table eats. The dome comes off the dish, the place is on it, and the stamp lands
// (2026-12-21); after a tie the lazy Susan has already said so, so the dome stays in the kitchen. Under
// the thumb: how to get there, and the poster for the group. Seen once, it doesn't perform again.
import { CalendarPlus, MapPin, Navigation, Phone, RotateCcw, Share2, Sparkles, Star, Undo2 } from "lucide-preact";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import type { CuisineId, OccasionId } from "../../engine";
import type { CardView, RoomView } from "../../room/protocol";
import { Dish } from "../art/dish";
import { Cloche, Mascot } from "../art/mascot";
import { googleCalendarUrl, ics, opensIcs, type MealEvent } from "../calendar";
import { t } from "../i18n";
import { directionsUrl } from "../maps";
import { buzz, play, reduced } from "../motion";
import { api } from "../net";
import { prefs } from "../prefs";
import { send, serverNow, useApp } from "../store";
import type { Ticket } from "../ticket";
import { track } from "../track";
import { opensLabel, whenInside, whenLabel } from "../when";
import { Btn, Dock, Message, TableLimits, atTable, colorOf, memberName } from "./common";
import { leads } from "./Lobby";
import { PlaceCard } from "./PlaceCard";
import { PosterSheet } from "./PosterSheet";

/** Allergies and typed "don't eat"s are listed once under the place, for ordering. */
const needsServer = (v: RoomView) => Object.keys(v.table.allergies).length > 0 || v.table.custom.length > 0;

/** This phone has seen this table's answer already (it was reloaded, or came back to it). */
function firstLook(v: RoomView): boolean {
  const what = `${v.code}.${v.round}.${v.result?.winner ?? ""}`;
  try {
    if (sessionStorage.getItem("suibian.seen") === what) return false;
    sessionStorage.setItem("suibian.seen", what);
  } catch { /* No storage here: it performs again, no harm. */ }
  return true;
}

/** `ticket`: the one in 约时间 this table is on: it has the answer now, for the calendar and the group. */
export function Result({ v, ticket }: { v: RoomView; home: () => void; ticket: Ticket | null }) {
  const { me } = useApp();
  const r = v.result;
  const win = v.winner ?? v.cards.find((c) => c.place.id === r?.winner);
  const [poster, setPoster] = useState(false);
  const [first] = useState(() => !!r && firstLook(v));
  // Kept so the home page can ask how it was: with the account, or on this phone.
  useEffect(() => {
    if (!win) return;
    const meal = (win.door === "closed" ? win.opensAt : v.at) ?? undefined;
    prefs.last = { code: v.code, name: win.place.name, at: Date.now(), meal };
    if (me?.user) void api("/api/me/last", { method: "POST", body: JSON.stringify({ code: v.code, name: win.place.name, meal }) });
  }, [win?.place.id, !!me?.user]);
  if (!r || !win) return <p class="muted center">{t("connecting")}</p>;

  const votes = atTable(v).length > 1 ? r.scores.find((x) => x.id === r.winner) : undefined;
  const p = win.place;
  const lead = leads(v);
  // Closed at the meal's time (they were told, and like it anyway): the meal is when it opens.
  const shut = win.door === "closed";
  const mealAt = shut ? win.opensAt : v.at;
  const meal: MealEvent | null = mealAt
    ? { uid: `${v.code}-${mealAt}@changle.ca`, title: t("calendarTitle", { name: p.name }), at: mealAt, minutes: 90, address: p.address, url: p.mapsUrl, note: t("table", { code: v.code }) }
    : null;
  const opens = shut && win.opensAt ? opensLabel(win.opensAt, serverNow()) : "";
  return (
    <Reveal key={r.winner} show={first} dish={r.tied.length > 1 ? null : win.cuisines[0] ?? p.cuisine}>
      <section class="ask center" data-reveal-move="headline">
        <h2 class="won-title">{shut ? t("winnerShut") : v.at ? t("winnerAt", { when: whenLabel(v.at) }) : t("winner")}</h2>
        {shut && <p class="won-shut">{!opens ? t("winnerShutAsk") : v.at ? t("winnerShutThen", { when: whenInside(v.at), next: opens }) : t("winnerShutNow", { when: opens })}</p>}
      </section>
      {/* What could hurt someone comes before anything nice about the place. */}
      {v.winner?.unsafe === "severe" && <Message error>{t("winnerUnsafe")}</Message>}
      <div class="won" data-reveal-move="won">
        <PlaceCard c={win} occasion={v.occasion as OccasionId} win>
          <p class="quick">
            {p.phone && <a class="btn press" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}><Phone aria-hidden="true" />{t("call")}</a>}
            {p.mapsUrl && <a class="btn press" href={p.mapsUrl} target="_blank" rel="noopener"><MapPin aria-hidden="true" />{t("map")}</a>}
            {meal && (
              // A planned meal into the calendar: iPhone and Mac open the .ics themselves, the rest get Google's page.
              <a
                class="btn press"
                href={googleCalendarUrl(meal)}
                target="_blank"
                rel="noopener"
                onClick={(e) => {
                  if (!opensIcs()) return;
                  e.preventDefault();
                  location.href = URL.createObjectURL(new Blob([ics(meal)], { type: "text/calendar" }));
                }}
              >
                <CalendarPlus aria-hidden="true" />{t("calendarAdd")}
              </a>
            )}
          </p>
        </PlaceCard>
        <span class="stamp" data-reveal-move="stamp" aria-hidden="true">{t("stamp")}</span>
        <span class="spark-burst" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} class="spark" data-reveal-move="spark" style={{ "--a": `${i * 30}deg`, "--spark-color": SPARKS[i % SPARKS.length] }} />)}</span>
      </div>
      <Diners v={v} />
      <div class="won-tail" data-reveal-move="tail">
      {ticket && (
        <a class="nudge press" href={ticket.path}>
          <span>{ticket.title ? t("onTicket", { title: ticket.title }) : t("onATicket")}</span>
          <b>{t("seeTicket")} ›</b>
        </a>
      )}
      {v.winner?.unsafe === "budget" && <Message>{t("winnerOverBudget")}</Message>}
      {needsServer(v) && (
        <div class="tell">
          <TableLimits l={v.table} />
          <p class="small">{t("tellServer")}</p>
        </div>
      )}
      {(votes || v.ratings.n > 0) && (
        <p class="muted small center">
          {votes && t("votes", { yes: votes.yes, veto: votes.vetoes })}
          {v.ratings.n > 0 && <>{votes && " · "}{t("tableScore", { n: v.ratings.liked, m: v.ratings.n })}</>}
        </p>
      )}
      <div class="after">
        <a class="btn quiet press" href={`${BASE}/r/${v.code}/rate`}><Star aria-hidden="true" />{t("rateAfter")}</a>
        {/* Steve, 2026-11-25: a way back to round 2's cards from here, to pick again. */}
        {lead && v.ratings.n === 0 && <Btn kind="quiet" onClick={() => send({ t: "back", phase: "result" })}><Undo2 aria-hidden="true" />{t("backToCards")}</Btn>}
        {lead && <Btn kind="quiet" onClick={() => { track("again"); send({ t: "again" }); }}><RotateCcw aria-hidden="true" />{t("again")}</Btn>}
        {/* The rest of changle.ca, once the question is answered: a game for the table while the food comes. */}
        <a class="btn quiet press" href="/"><Sparkles aria-hidden="true" />{t("playNext")}</a>
      </div>
      {!v.demo && <p class="google muted small center">{t("google")}</p>}
      </div>
      {/* Getting there is what everyone needs next; the poster for the group sits beside it (Codex's review, 2026-12-03). */}
      <Dock reveal>
        {p.mapsUrl && (
          <a class="btn primary press" href={directionsUrl(p, win.drive)} target="_blank" rel="noopener">
            <Navigation aria-hidden="true" />{t("directions")}
          </a>
        )}
        <Btn kind={p.mapsUrl ? "quiet" : "primary"} wide={!p.mapsUrl} class="share" onClick={() => setPoster(true)}><Share2 aria-hidden="true" />{t("shareShort")}</Btn>
      </Dock>
      {poster && <PosterSheet v={v} win={win} close={() => setPoster(false)} />}
    </Reveal>
  );
}

/** Art colors are a named palette, as for the table's avatars. */
const SPARKS = ["var(--gel-amber)", "var(--gel-coral)", "var(--gel-mint)", "var(--gel-honey)"] as const;

/**
 * The one performance: the dome shakes and comes off (when there's a dish for it), the place rises
 * out of it, the stamp lands with sparks, the faces pop in. Everything is on the page from the start
 * and can be pressed; this only decides how it arrives.
 */
function Reveal({ children, show, dish }: { children: ComponentChildren; show: boolean; dish: CuisineId | null }) {
  const root = useRef<HTMLDivElement>(null);
  const dome = !!dish && show && !reduced();
  const [served, setServed] = useState(!dome);
  useLayoutEffect(() => {
    if (!show) return;
    const clean: (() => void)[] = [];
    root.current!.querySelectorAll<HTMLElement>("[data-reveal-move]").forEach((part) => {
      const move = part.dataset.revealMove!;
      if (reduced() && (move === "spark" || move === "dome")) return;
      const stamp = move === "stamp";
      clean.push(play(part, move, stamp ? (name) => { if (name === "stamp-hit") buzz([20, 40, 30]); } : undefined, stamp ? "stamp-settle" : undefined));
    });
    // The dome leaves the page when its animation ends; whatever happens to that, it's gone by then.
    const late = setTimeout(() => setServed(true), 4000);
    clean.push(() => clearTimeout(late));
    return () => clean.forEach((stop) => stop());
  }, []);
  return (
    <div class={`result-reveal${dome ? " with-dome" : ""}`} ref={root}>
      {!served && (
        // (In a layer of its own that cuts it off at the screen's edge: a lid flying past it would make
        // some phones' pages wider for a moment.)
        <div class="dome-layer" aria-hidden="true">
          <div class="dome" data-reveal-move="dome" onAnimationEnd={(e) => e.target === e.currentTarget && setServed(true)}>
            <Dish id={dish!} big />
            <span class="dome-lid"><Cloche /></span>
            <span class="dome-host"><Mascot face="yum" /></span>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

/** Who's eating: the table's faces in a row, popping in once the stamp is down (Steve, 2026-12-02). */
function Diners({ v }: { v: RoomView }) {
  const here = atTable(v);
  const names = here.map((m) => memberName(v, m));
  if (names.length < 2) return null;
  const shown = here.slice(0, 8);
  return (
    <div class="diners" data-reveal-move="diners">
      <span class="diner-faces" aria-hidden="true">
        {shown.map((m, i) => (
          <span key={m.id} class="diner" style={`--i:${i};--who:${colorOf(v, m)}`}>{Array.from(names[i])[0]}</span>
        ))}
      </span>
      <span class="small muted">{t("posterTogether", { names: names.slice(0, 6).join(t("listSep")) + (names.length > 6 ? "…" : "") })}</span>
    </div>
  );
}

export type { CardView };
