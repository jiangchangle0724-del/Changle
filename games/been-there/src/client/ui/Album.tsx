// 我的护照 · My passport (album.ts: the cities this phone's player has been to, over all their games), on the page: the
// little book by the lobby's top, and the book itself: how far it's filled, the dice it has earned, and a page for each
// region with its stamps, the ones still to get there faintly. A stamp that's new since it was last open comes down as its
// page comes into view. In a game, a pair of dice just earned tumbles in over the table; at the end, what the trip put in,
// and what's nearest. Nothing here stops the game or asks for a thing.
import { useEffect, useRef, useState } from "preact/hooks";
import { CITIES, GROUPS } from "../../engine";
import { DICE, type DiceId, type RoomView, type TeamView } from "../../room/protocol";
import { album, citiesOf, earned, filled, gained, lookedAt, myTeams, nextUp, noteGame, pickDice, useAlbum, type Album } from "../album";
import { Dice } from "../art/dice";
import { INK_OF, Stamp } from "../art/stamps";
import { file } from "../base";
import { BUZZ, buzz } from "../controls";
import { DICE_LOOKS, DICE_OF } from "../diceLooks";
import { getLang, t, tx } from "../i18n";
import { reducedMotion } from "../motion";
import { sfx } from "../sound";
import { send } from "../store";
import { GroupIcon, Sheet } from "./common";

const ALL = CITIES.length;
const nameOf = (id: string) => tx(CITIES.find((c) => c.id === id)!.name);
/** A pair's name inside a sentence (in English, without its capital). */
const diceName = (id: DiceId) => (getLang() === "en" ? DICE_LOOKS[id].name.en.replace(/^./, (x) => x.toLowerCase()) : DICE_LOOKS[id].name.zh);
const groupOf = (dice: DiceId) => GROUPS.find((g) => DICE_OF[g.id] === dice);
/** A stamp's own tilt: the same each time the book is opened. */
const tilt = (id: string) => (([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) % 21) - 10) * 1.1;

/** A picture of a pair (scripts/toys/dice.ts). */
function DicePic({ id, size }: { id: DiceId; size: number }) {
  return <img class="dice-pic" src={file(`flat/dice-${id}.webp`)} width={size} height={Math.round(size * 0.72)} alt="" draggable={false} decoding="async" />;
}

/** By a team's face, everywhere people get ready: the dice it throws, if they're a pair somebody earned. */
export function TeamDice({ team, size = 34 }: { team: TeamView; size?: number }) {
  if (team.bot || team.dice === "ivory") return null;
  return (
    <i class="team-dice" title={tx(DICE_LOOKS[team.dice].name)}>
      <DicePic id={team.dice} size={size} />
    </i>
  );
}

/** The book, shut: what opens it. */
function Cover({ size }: { size: number }) {
  return (
    <svg class="album-book" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M8 3h16a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H8z" fill="#8f1f30" />
      <path d="M8 3h2.6v26H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="#651321" />
      <g fill="none" stroke="#f6cf6d" stroke-width="1.5" stroke-linecap="round">
        <circle cx="18.6" cy="13.4" r="5.1" />
        <path d="M13.5 13.4h10.2M18.6 8.3c-3 3-3 7.2 0 10.2M18.6 8.3c3 3 3 7.2 0 10.2M14.8 23.4h7.6" />
      </g>
    </svg>
  );
}

/** By the lobby's top once there's a stamp in it. */
export function AlbumButton() {
  const a = useAlbum();
  const [open, setOpen] = useState(false);
  if (!a.been.length) return null;
  return (
    <>
      <button type="button" class="btn ghost album-open" aria-label={`${t("passTitle")} ${a.been.length}/${ALL}`} onClick={() => setOpen(true)}>
        <Cover size={26} />
        <b class="num">{a.been.length}</b>
        {a.been.some((x) => !a.seen.includes(x)) && <i class="dot" />}
      </button>
      {open && <AlbumSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** What to go for next, in words, with the dice it would give. */
function Next({ a }: { a: Album }) {
  const next = nextUp(a);
  const dice: DiceId | null = next ? DICE_OF[next.group] : a.own.length < ALL ? "gold" : null;
  const say = next
    ? t(next.missing.length > 2 ? "passNext3" : next.missing.length > 1 ? "passNext2" : "passNext", { a: nameOf(next.missing[0]), b: next.missing[1] ? nameOf(next.missing[1]) : "", c: next.missing[2] ? nameOf(next.missing[2]) : "", dice: diceName(DICE_OF[next.group]) })
    : dice
      ? t("passNextGold", { n: ALL - a.own.length, dice: diceName("gold") })
      : t("passAll");
  return (
    <p class="album-next">
      {dice && <DicePic id={dice} size={56} />}
      <span>{say}</span>
    </p>
  );
}

/** How far it's filled: a dot for each city, region by region. */
function Dots({ a }: { a: Album }) {
  return (
    <ol class="album-dots" aria-hidden="true">
      {GROUPS.map((g) => (
        <li key={g.id} class={filled(a, g.id) ? "full" : ""} style={{ "--group": g.color }}>
          {citiesOf(g.id).map((c) => (
            <i key={c.id} class={a.been.includes(c.id) ? "on" : ""} />
          ))}
        </li>
      ))}
    </ol>
  );
}

export function AlbumSheet({ onClose }: { onClose: () => void }) {
  const a = useAlbum();
  // (what's new as it's opened: those stamps come down as their page is seen)
  const fresh = useRef(a.been.filter((x) => !a.seen.includes(x))).current;
  const had = earned(a);
  const [asked, setAsked] = useState<DiceId>(a.dice);
  useEffect(lookedAt, []);
  const pick = (id: DiceId) => {
    setAsked(id);
    if (!had.includes(id)) return sfx.tap();
    if (id === a.dice) return;
    choose(id);
    sfx.dice();
    buzz(BUZZ.tap);
  };
  const g = groupOf(asked);
  const note = had.includes(asked) ? t("passUsing") : g ? t("passLocked", { group: tx(g.name), n: citiesOf(g.id).filter((c) => !a.been.includes(c.id)).length }) : t("passLockedGold", { n: ALL - a.own.length });
  return (
    <Sheet title={t("passTitle")} onClose={onClose}>
      <div class="album">
        <section class="album-cover">
          <p class="album-count">
            <b class="num">{a.been.length}</b>
            <span class="num">/{ALL}</span>
          </p>
          <p class="album-what">{t("passCities")}</p>
          <Dots a={a} />
          <Next a={a} />
        </section>
        <section class="album-dice">
          <h3>{t("passDice")}</h3>
          <div class="album-tray">
            {DICE.map((id) => {
              const got = had.includes(id);
              return (
                <button key={id} type="button" class={`${got ? "got" : "not"}${id === a.dice ? " on" : ""}${id === asked ? " asked" : ""}`} aria-pressed={id === a.dice} aria-label={`${tx(DICE_LOOKS[id].name)}${got ? "" : `, ${t("passNotYet")}`}`} onClick={() => pick(id)}>
                  <DicePic id={id} size={58} />
                </button>
              );
            })}
          </div>
          <p class="album-say" role="status">
            <b>{tx(DICE_LOOKS[asked].name)}</b> {note}
          </p>
        </section>
        <div class="album-pages">
          {GROUPS.map((x) => (
            <Page key={x.id} a={a} group={x.id} fresh={fresh} />
          ))}
        </div>
        <p class="album-note">{t("passKept")}</p>
      </div>
    </Sheet>
  );
}

/** A region's page: its stamps, and the dice it gives. */
function Page({ a, group, fresh }: { a: Album; group: number; fresh: string[] }) {
  const g = GROUPS.find((x) => x.id === group)!;
  const cities = citiesOf(group);
  const full = filled(a, group);
  const lang = getLang();
  const mine = cities.filter((c) => fresh.includes(c.id));
  const el = useRef<HTMLElement>(null);
  const seen = useSeen(el, mine.length > 0);
  // (each with its thump, as it touches the page)
  useEffect(() => {
    if (seen && mine.length && !reducedMotion()) mine.forEach((_, i) => sfx.stamp(AT + i * EACH));
  }, [seen]);
  return (
    <section ref={el} class={`album-page${full ? " full" : ""}${seen ? " seen" : ""}`} style={{ "--group": g.color, "--ink-of": INK_OF[g.id] }}>
      <header>
        <GroupIcon group={g.id} size={18} />
        <h3>{tx(g.name)}</h3>
        <small class="num">
          {cities.filter((c) => a.been.includes(c.id)).length}/{cities.length}
        </small>
        <span class={`album-prize${full ? " got" : ""}`} title={tx(DICE_LOOKS[DICE_OF[g.id]].name)}>
          <DicePic id={DICE_OF[g.id]} size={54} />
        </span>
      </header>
      <ul>
        {cities.map((c) => {
          const been = a.been.includes(c.id);
          const own = a.own.includes(c.id);
          const nth = mine.indexOf(c);
          return (
            <li key={c.id} class={!been ? "not" : nth >= 0 ? "new" : ""} style={nth >= 0 ? { "--at": `${AT + nth * EACH}s` } : undefined} aria-label={`${tx(c.name)}: ${t(own ? "passOwn" : been ? "passBeen" : "passNotYet")}`}>
              <Stamp id={c.id} size={100} turn={been ? tilt(c.id) : 0} lang={lang} />
              {own && <b class="album-own">{t("passOwnShort")}</b>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
/** A page's first new stamp comes down this long after it's seen, and each one after it this much later (s). */
const AT = 0.3;
const EACH = 0.28;

/** Whether the page has been on the screen yet (most of it). */
function useSeen(el: { current: HTMLElement | null }, want: boolean): boolean {
  const [seen, setSeen] = useState(!want);
  useEffect(() => {
    if (seen || !el.current) return;
    if (typeof IntersectionObserver === "undefined") return setSeen(true);
    const o = new IntersectionObserver((l) => l.some((x) => x.isIntersecting) && setSeen(true), { threshold: 0.6 });
    o.observe(el.current);
    return () => o.disconnect();
  }, [seen]);
  return seen;
}

// ---------- telling the room, and what a game puts in ----------

/** The dice earned and not shown yet, and who's waiting to show them. */
const waiting: DiceId[] = [];
const bells = new Set<() => void>();
const ring = () => bells.forEach((f) => f());
function useBells() {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    bells.add(f);
    return () => void bells.delete(f);
  }, []);
}
/** What the room has been told already: with two phones in a team the last to come in says it once, not over and over. */
const told = new Set<string>();
/** Picked by hand since the page was opened: ivory is only said then (it's what a team has anyway). */
let picked = false;
function choose(id: DiceId) {
  picked = true;
  told.clear();
  pickDice(id);
}

/** On a player's phone, for every view: what's new in the game goes into the album, and the room hears which dice this
 * phone's team throws (a phone that several people share: all of theirs). */
export function usePassport(v: RoomView | null) {
  const a = useAlbum();
  const p = v?.you.role === "player" ? v : null;
  useBells();
  useEffect(() => {
    const dice = p && noteGame(p)?.dice;
    // (shown in the game, or not at all: its end, or the album, shows them too)
    if (p?.phase === "playing" ? !dice?.length : !waiting.length) return;
    if (p?.phase === "playing") waiting.push(...dice!);
    else waiting.length = 0;
    ring();
  }, [p]);
  const off = p ? myTeams(p).flatMap((x) => (x.dice === a.dice ? [] : [x.id])).join() : "";
  // (a pair just earned is thrown once it's been shown: the throw that earned it is still in the air)
  const shown = !waiting.length;
  useEffect(() => {
    if (!p || !off || !shown || (a.dice === "ivory" && !picked)) return;
    const key = `${p.code}|${off}|${a.dice}`;
    if (told.has(key)) return;
    told.add(key);
    send({ t: "team", op: "dice", dice: a.dice });
  }, [off, shown, a.dice, p?.code]);
}

/** How long a pair just earned is up (ms). */
const UP = 3600;
/** A pair just earned, tumbling in over the table once the table is free (`hold`: it isn't yet). A tap sends it off. */
export function NewDice({ hold }: { hold: boolean }) {
  const [up, setUp] = useState<DiceId | null>(null);
  useBells();
  const due = waiting[0];
  useEffect(() => {
    if (up || hold || !due) return;
    const soon = setTimeout(() => {
      setUp(waiting.shift() ?? null);
      ring();
      sfx.earned();
      buzz(BUZZ.set);
    }, 700);
    return () => clearTimeout(soon);
  }, [up, hold, due]);
  useEffect(() => {
    if (!up) return;
    const gone = setTimeout(() => setUp(null), UP);
    return () => clearTimeout(gone);
  }, [up]);
  if (!up) return null;
  const g = groupOf(up);
  return (
    <div class="dice-won" key={up} role="status" style={{ "--up": `${UP}ms`, "--group": g?.color ?? "#ffcf3f" }} onClick={() => setUp(null)}>
      <i class="dice-won-rays" />
      {reducedMotion() ? <DicePic id={up} size={150} /> : <Dice dice={[6, 6]} seed={DICE.indexOf(up) + 3} size={58} look={up} />}
      <p>
        <small>{g ? t("passFilled", { group: tx(g.name) }) : t("passOwnAll")}</small>
        <b>{t("passGot", { dice: tx(DICE_LOOKS[up].name) })}</b>
        <span>{t("passFromNow")}</span>
      </p>
    </div>
  );
}

/** Whether the city is new to the album in the game that's on, and which one it is there ("15 of 22"); null: it isn't. */
export function nthCity(id: string): number | null {
  const a = album();
  return gained(a).been.includes(id) ? a.been.indexOf(id) + 1 : null;
}

/** The end of a game: where this phone's team has been, what of it is new to the album, and what's nearest now. `from`: the
 * winner has been called by then (s from now: the new stamps come down after it). */
export function Trip({ v, from, onOpen }: { v: RoomView; from: number; onOpen: () => void }) {
  const a = useAlbum();
  const start = useRef(Date.now() + Math.max(0, from) * 1000).current;
  const ids = [...new Set(myTeams(v).flatMap((x) => (x.seat === null ? [] : (v.game!.s.ps[x.seat]?.stamps ?? []))))];
  const el = useRef<HTMLElement>(null);
  const got = a.game?.at === v.game!.startedAt ? gained(a).been.filter((x) => ids.includes(x)) : [];
  const seen = useSeen(el, got.length > 0);
  const first = useRef<number | null>(null);
  if (seen && first.current === null) first.current = AT + Math.max(0, (start - Date.now()) / 1000);
  useEffect(() => {
    if (seen && got.length && !reducedMotion()) got.forEach((_, i) => i < 8 && sfx.stamp(first.current! + i * EACH));
  }, [seen]);
  if (!ids.length) return null;
  const won = a.game ? earned(a).filter((x) => !earned(a.game!).includes(x)) : [];
  const lang = getLang();
  return (
    <section ref={el} class={`fin-trip${seen ? " seen" : ""}`}>
      <h2>
        {got.length ? t("passTrip", { n: got.length }) : t("passport")}
        <small class="num">
          {a.been.length}/{ALL}
        </small>
      </h2>
      <p class="fin-stamps">
        {ids.map((id) => {
          const nth = got.indexOf(id);
          return (
            <span key={id} class={nth >= 0 ? "new" : ""} style={nth >= 0 ? { "--at": `${((first.current ?? AT) + Math.min(nth, 8) * EACH).toFixed(2)}s` } : undefined}>
              <Stamp id={id} size={64} turn={tilt(id)} lang={lang} />
              {nth >= 0 && <b>{t("passNew")}</b>}
            </span>
          );
        })}
      </p>
      {won.map((x) => (
        <p key={x} class="album-next won">
          <DicePic id={x} size={64} />
          <b>{t("passGot", { dice: tx(DICE_LOOKS[x].name) })}</b>
        </p>
      ))}
      <Next a={a} />
      <button type="button" class="btn ghost fin-album" onClick={onOpen}>
        <Cover size={22} /> {t("passOpen")}
      </button>
    </section>
  );
}
