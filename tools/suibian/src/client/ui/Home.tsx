// The home page: one table and one button (2026-12-21). 「吃什么？」「随便。」 — so turn the table. Tap a
// dish you'd like, or throw the table and take what stops in front of 骰子团子; then 开一桌 in the
// middle, for friends to sit down at, or straight to the places when it's just you. Nothing has to be
// filled in or signed in to: when, where, how far and what for are already chosen, in four capsules that
// say so and can be changed. Or say it all in a line, and the arrow goes straight to the places too.
import { KeyRound } from "lucide-preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { CUISINES, HAS, NO_LIMITS, OCCASIONS, RANGES, areaOf, cleanAt, intentAt, isOccasion, mergeLimits, planUntil, shares, vancouverMs, type CantId, type Center, type CuisineId, type HasId, type Intent, type Limits, type OccasionId, type RangeId } from "../../engine";
import { askedTable, draft, keepLikes, opening } from "../draft";
import { dishName, getLang, hoodShort, t, tx, type Key } from "../i18n";
import { buzz, play, slide } from "../motion";
import { api } from "../net";
import { identity, prefs } from "../prefs";
import { keepSession, signIn, siteSession } from "../session";
import { loadMe, toast, update, useApp } from "../store";
import { along, ticketFor } from "../ticket";
import { track, typedCode } from "../track";
import { dayLabel, timeLabel, whenLabel } from "../when";
import { Btn, DemoBanner, Message, TopBar } from "./common";
import { dietWords } from "./DietCard";
import { inWords, Looking, type Ask } from "./Finding";
import { SayIt, type Heard } from "./SayIt";
import { Across } from "./Seats";
import { SignIn } from "./SignIn";
import { HomeTable, PLATES, type HomeTableHandle } from "./HomeTable";
import { Wishes } from "./Wishes";
import { AROUND, useWhere } from "./Where";

/** Everything a table starts with. A line changes some of it, and goes on with that at once, before the page has drawn it. */
interface Start {
  center: Center;
  range: RangeId;
  at: number | null;
  occasion: OccasionId;
  likes: CuisineId[];
  bans?: CuisineId[];
  words?: string;
  /** What a line said someone doesn't eat, or won't spend, for this meal. */
  limits?: Limits;
  /** Without the closed ones. */
  open?: boolean;
  /** It asked for something we can't pick by. */
  has?: HasId[];
  cant?: CantId;
}

/** What 约时间 sends along with its 「去哪吃」: the day, the time and what it's for (docs/briefs/when.md); and which ticket (../ticket.ts). */
function fromLink(): { at: number | null; occasion: OccasionId } {
  const q = new URLSearchParams(location.search);
  const day = q.get("date")?.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  const time = q.get("time")?.match(/^(\d\d):(\d\d)$/);
  const at = day && time ? cleanAt(vancouverMs({ y: Number(day[1]), m: Number(day[2]), d: Number(day[3]) }, Number(time[1]) * 60 + Number(time[2])), Date.now()) : null;
  const occasion = q.get("occasion");
  return { at, occasion: isOccasion(occasion) ? occasion : "casual" };
}

export function Home({ go }: { go: (path: string, still?: boolean) => void }) {
  const { me } = useApp();
  const link = useMemo(fromLink, []);
  const mine = useMemo(() => ticketFor(link), []);
  /** Back from the places: what was chosen is still chosen. */
  const was = useMemo(() => {
    const d = draft.get();
    return d && { ...d, at: cleanAt(d.at, Date.now()), likes: d.likes.filter((c) => c in CUISINES).slice(0, PLATES) };
  }, []);
  const [err, setErr] = useState(new URLSearchParams(location.search).get("login") === "failed" ? t("loginFailed") : "");
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const where = useWhere((text, error = false) => setNote(text ? { text, error } : null));
  /** Opening a table, or finding out where the phone is for a line that says 附近. */
  const [busy, setBusy] = useState<"table" | "places" | null>(null);
  /** Looking for places: the search is on screen from the tap on, before the table has even opened. */
  const [looking, setLooking] = useState<{ likes: CuisineId[]; ask: Ask } | null>(null);
  const [at, setAt] = useState<number | null>(link.at ?? (was ? was.at : mine && cleanAt(mine.at, Date.now())));
  const [occasion, setOccasion] = useState<OccasionId>(link.occasion !== "casual" ? link.occasion : (was?.occasion ?? mine?.occasion ?? "casual"));
  const [signing, setSigning] = useState<Key | null>(null);
  /** The time and the occasion a line set go with that line; the ones tapped stay. */
  const said = useRef(was?.said ?? { at: false, occasion: false });

  // A phone that never chose a place starts from the area it seems to be in (by its network, as the
  // server sees it; nothing is kept), instead of always Downtown.
  const touched = useRef(!!prefs.start);
  useEffect(() => {
    if (!touched.current && areaOf(me?.near)) where.pick(me!.near!);
  }, [me?.near]);

  const [picks, setPicks] = useState<CuisineId[]>(was?.likes ?? []);
  const table = useRef<HomeTableHandle | null>(null);

  /** The server's no, in words: today's tables used up, signed out, no connection. */
  const refused = (res: { status: number; data: { error?: string } }) => {
    if (res.data.error === "login") return setSigning("signNeeded");
    setErr(res.data.error === "quota" ? t("quota") : t("offline"));
  };

  /** A table for friends to sit down at: the lobby, with its code. */
  const create = async () => {
    const c = where.center();
    if (!c) return setErr(t("noLocation"));
    setBusy("table");
    setErr("");
    prefs.start = { center: c, range: where.range };
    const res = await api<{ code?: string; error?: string }>("/api/rooms", { method: "POST", body: JSON.stringify({ cid: identity().cid, center: c, range: where.range, lang: getLang(), at, occasion }) });
    setBusy(null);
    if (!res.ok || !res.data.code) return refused(res);
    keepLikes(picks);
    track("start");
    go(`/r/${res.data.code}${along(mine, at)}`);
  };

  /**
   * Straight to the places: the table opens with its search already running. The one the last line opened
   * is asked again while it's still only mine, so changing a word doesn't use up another table.
   */
  const see = async (s: Start) => {
    setErr("");
    const { limits: theirs, open, cant, ...rest } = s;
    const card = { ...NO_LIMITS, ...me?.card };
    // A line adds to what I don't eat; what it says about money is about this meal.
    const limits = theirs ? { ...mergeLimits([card, theirs]), budget: theirs.budget || card.budget } : card;
    const ask: Ask = { what: inWords(s.words, s.likes), range: s.range, area: s.center.label ?? null, at: s.at, has: s.has ?? [], limits };
    const shown = new Promise<void>((done) =>
      slide("forward", () => {
        setBusy(null);
        setLooking({ likes: s.likes, ask });
        scrollTo({ top: 0, behavior: "instant" });
        done();
      }),
    );
    prefs.start = { center: s.center, range: s.range };
    draft.set({ at: s.at, occasion: s.occasion, likes: s.likes, said: said.current });
    const { cid, key } = identity();
    const body = JSON.stringify({ cid, key, go: true, name: prefs.name, lang: getLang(), limits, ...rest });
    const sit = (code: string) => {
      Object.assign(opening, { code, openOnly: !!open, cant: cant ?? "", ask });
      go(`/r/${code}${along(mine, s.at)}`, true);
    };
    const last = askedTable.get();
    const again = !!last && (await api(`/api/rooms/${last}/ask`, { method: "POST", body })).ok;
    const res = again ? null : await api<{ code?: string; error?: string }>("/api/rooms", { method: "POST", body });
    await shown;
    if (!res) return sit(last!);
    if (!res.ok || !res.data.code) {
      return slide("back", () => {
        setLooking(null);
        refused(res);
      });
    }
    askedTable.set(res.data.code);
    track("start");
    sit(res.data.code);
  };

  /** The dishes picked on the table, and what the capsules say: straight to the places. */
  const seePicked = () => {
    const c = where.center();
    if (c) void see({ center: c, range: where.range, at, occasion, likes: picks });
    else setErr(t("noLocation"));
  };

  /** The line said: the capsules take it, its foods come to the table, and it goes on to the places. */
  const say = (i: Intent): Heard => {
    // Another day than the one they said is no answer, and now least of all.
    if (i.far) return { words: [], no: t("sayTooFar", { until: dayLabel(planUntil(Date.now()) - 1) }) };
    if (i.lost) return { words: [], no: t("sayLost", { what: i.lost }) };
    // "别去 downtown" goes by where the capsule says, unless that is downtown: then it has to be asked.
    const no = i.near ? undefined : areaOf(i.not);
    const from = no && where.center();
    if (no && from && shares(from, no)) return { words: [], no: t("sayNot", { what: hoodShort(no.en) }) };
    const words: string[] = [];
    if (i.day !== undefined) {
      const when = intentAt(i, Date.now());
      words.push(when === null ? t("whenNow") : `${dayLabel(when)} ${timeLabel(when)}`);
    }
    if (i.hood) words.push(hoodShort(i.hood));
    else if (i.near) words.push(t("nearMe"));
    if (i.not) words.push(t("dontGo", { what: hoodShort(i.not) }));
    if (i.range) words.push(tx(RANGES[i.range]));
    if (i.occasion) words.push(tx(OCCASIONS[i.occasion]));
    const foods = (i.likes ?? []).filter((c): c is CuisineId => c in CUISINES);
    if (i.words) words.push(i.words);
    else for (const c of foods.slice(0, 3)) words.push(dishName(c));
    for (const id of i.has ?? []) words.push(tx(HAS[id]));
    for (const c of i.bans ?? []) words.push(t("dontEat", { what: dishName(c) }));
    if (i.limits) words.push(dietWords(i.limits));
    if (i.open) words.push(t("openOnly"));
    if (i.any) words.push(t("sayAny"));
    if (!words.length) return { words };

    // What it doesn't say stays as the capsules have it, but the food: a line is about its own.
    const next = { at: i.day !== undefined ? intentAt(i, Date.now()) : said.current.at ? null : at, occasion: i.occasion ?? (said.current.occasion ? "casual" : occasion) };
    said.current = { at: i.day !== undefined, occasion: !!i.occasion };
    setAt(next.at);
    setOccasion(next.occasion);
    setPicks(foods.slice(0, PLATES));
    if (foods.length) table.current?.serve(foods.slice(0, PLATES));
    // "走路十分钟" with no place in it is from here, like 附近.
    const hood = i.hood ?? (i.near || i.range ? "gps" : where.hood);
    setBusy("places");
    void where.settle(hood).then((here) => {
      const c = here ?? (i.near ? null : where.area());
      if (!c) return setBusy(null);
      // A line that names how far means it; one that names an area means all of it.
      const range = i.range ?? (i.hood || !here ? "area" : i.near && where.hood !== "gps" ? AROUND : where.range);
      where.setRange(range);
      void see({ center: c, range, likes: foods, bans: i.bans, words: i.words, has: i.has, limits: i.limits, open: i.open, cant: i.cant, ...next });
    });
    requestAnimationFrame(() => document.querySelectorAll<HTMLElement>(".home .wish").forEach((el) => play(el, "lit")));
    return { words };
  };

  // The last table: when it's planned, there to look at until the meal; then, for three days, rated on its own page.
  const kept = me?.user ? me.last : prefs.last;
  const ate = kept ? Math.max(kept.at, kept.meal ?? 0) : 0;
  const last = kept?.code && Date.now() - ate < 3 * 24 * 3600_000 ? kept : null;
  const ahead = last?.meal && Date.now() < last.meal + 45 * 60_000 ? last : null;
  const askRating = last && !ahead && !(me?.user && me.last?.rated) && !prefs.rated(last.code, last.name) ? last : null;

  if (looking) {
    // The table's own searching screen (Table.tsx draws the same), so nothing changes when it's there.
    return (
      <main class="page phase-finding">
        <TopBar title="title" noBack step={1} />
        <Looking liked={looking.likes} ask={looking.ask}><Across face="think" /></Looking>
      </main>
    );
  }
  return (
    <main class="home">
      <TopBar title="title" tools />
      {me && <DemoBanner demo={me.demo} />}
      {along(mine, at) && mine?.ticket.title
        ? <p class="tagline"><b>{t("forTicket", { title: mine.ticket.title })}</b> <span>{t("forTicket2")}</span></p>
        : <p class="tagline"><b>{t("tagline")}</b> <span>{t("tagline2")}</span></p>}

      <HomeTable
        picks={picks}
        onPicks={setPicks}
        handle={table}
        start={{ label: t(busy === "table" ? "starting" : where.waiting ? "locatingShort" : "startTable"), disabled: !!busy || where.waiting, onClick: () => void create() }}
        see={{ label: t(busy === "places" ? "sayBusy" : "seePlaces"), disabled: !!busy || where.waiting, onClick: seePicked }}
      />

      <Wishes
        at={at}
        setAt={(v) => (said.current.at = false, setAt(v))}
        where={where}
        range={where.range}
        setRange={where.setRange}
        occasion={occasion}
        setOccasion={(o) => (said.current.occasion = false, setOccasion(o))}
        note={note}
      />
      {note && <p class={`small center ${note.error ? "error-text" : "muted"}`} role="status">{note.text}</p>}
      {err && <Message error>{err}</Message>}
      <SayIt ask={say} ai={!!me?.ai} busy={busy === "places"} />

      {ahead && (
        <a class="nudge press" href={`${BASE}/r/${ahead.code}`}>
          <span>{t("nextMeal", { when: whenLabel(ahead.meal), name: ahead.name })}</span>
          <b>{t("seeIt")} ›</b>
        </a>
      )}
      {askRating && (
        <a class="nudge press" href={`${BASE}/r/${askRating.code}/rate`}>
          <span>{t("lastMeal", { name: askRating.name })}</span>
          <b>{t("rateIt")} ›</b>
        </a>
      )}

      <Join go={go} />
      <Account sign={() => setSigning("signWhy")} />
      {signing && (
        <SignIn
          why={signing}
          close={() => setSigning(null)}
          done={() => {
            toast(t("signedIn"));
            void loadMe();
          }}
        />
      )}
    </main>
  );
}

/** Someone else's table: four digits, and the fourth one goes in by itself. */
function Join({ go }: { go: (path: string) => void }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const boxes = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const enter = async (c: string) => {
    const res = await api<{ exists?: boolean }>(`/api/rooms/${c}`);
    if (res.ok && res.data.exists) return typedCode(), go(`/r/${c}`);
    setErr(t(res.status === 0 ? "offline" : "noRoom"));
    setCode("");
    if (boxes.current) play(boxes.current, "nope");
    buzz([6, 30, 6]);
  };
  if (!open) return <button type="button" class="btn quiet join press" onClick={() => setOpen(true)}><KeyRound aria-hidden="true" />{t("join")}</button>;
  return (
    <div class="join-code">
      <label>
        <span class="small muted">{t("roomCode")}</span>
        <span class="boxes" ref={boxes}>
          <input
            ref={input}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            autocomplete="off"
            value={code}
            onInput={(e) => {
              const v = (e.target as HTMLInputElement).value.replace(/\D/g, "").slice(0, 4);
              setCode(v);
              setErr("");
              if (v.length === 4) void enter(v);
            }}
          />
          {[0, 1, 2, 3].map((i) => <span key={i} aria-hidden="true" class={`box num${i === code.length ? " next" : ""}`}>{code[i] ?? ""}</span>)}
        </span>
      </label>
      {err && <Message error>{err}</Message>}
    </div>
  );
}

/** Who's signed in, quietly at the foot, with the two pages about it. */
function Account({ sign }: { sign: () => void }) {
  const { me } = useApp();
  const [sure, setSure] = useState(false);
  const out = async () => {
    if (siteSession()) {
      await signIn("logout", {});
      keepSession(null);
    }
    await api("/auth/logout", { method: "POST" });
    await loadMe();
  };
  return (
    <footer class="account small">
      {me?.loginEnabled && !me.user && <Btn kind="quiet" onClick={sign}>{t("signKeep")}</Btn>}
      {me?.user && (
        <>
          {me.user.name && <span>{t("hi", { name: me.user.name })}</span>}
          <Btn kind="quiet" onClick={() => void out()}>{t("logout")}</Btn>
          <Btn
            kind="quiet"
            onClick={async () => {
              if (!sure) return setSure(true);
              await api("/api/me", { method: "DELETE" });
              update({ me: { ...me, card: null, last: null, user: me.user!.via === "site" ? me.user : null } });
              setSure(false);
              toast(t("forgotten"));
            }}
          >
            {sure ? t("forgetSure") : t("forgetMe")}
          </Btn>
        </>
      )}
      <nav class="legal-links" aria-label={`${t("privacy")} · ${t("terms")}`}>
        <a href={`${BASE}/privacy`}>{t("privacy")}</a>
        <a href={`${BASE}/terms`}>{t("terms")}</a>
      </nav>
    </footer>
  );
}
