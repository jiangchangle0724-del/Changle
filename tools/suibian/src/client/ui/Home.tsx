// The home page: one table and one button (2026-12-21). 「吃什么？」「随便。」 — so turn the table. Tap a
// dish you'd like, or throw the table and take what stops in front of 骰子团子; then 开一桌 in the
// middle, for friends to sit down at, or straight to the places when it's just you. Nothing has to be
// filled in or signed in to: when, where, how far and what for are already chosen, in four capsules that
// say so and can be changed. Or say it all in a line, and the arrow goes straight to the places too.
import { KeyRound, RotateCw, Search } from "lucide-preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { CUISINES, NO_LIMITS, OCCASIONS, RANGES, areaOf, cleanAt, intentAt, isOccasion, vancouverMs, type Center, type CuisineId, type Intent, type OccasionId, type RangeId } from "../../engine";
import { Chopsticks, Mascot, type Face } from "../art/mascot";
import { askedTable, draft, keepLikes, opening } from "../draft";
import { dishName, getLang, hoodShort, t, tx, type Key } from "../i18n";
import { laid } from "../laid";
import { buzz, play, slide } from "../motion";
import { api } from "../net";
import { identity, prefs } from "../prefs";
import { keepSession, signIn, siteSession } from "../session";
import { loadMe, toast, update, useApp } from "../store";
import { track, typedCode } from "../track";
import { dayLabel, timeLabel } from "../when";
import { Btn, DemoBanner, Message, TopBar } from "./common";
import { Looking } from "./Finding";
import { SayIt } from "./SayIt";
import { Across } from "./Seats";
import { SignIn } from "./SignIn";
import { Susan, type How, type SusanHandle } from "./Susan";
import { Wishes } from "./Wishes";
import { AROUND, useWhere } from "./Where";

/** Dishes on the table at once. */
const PLATES = 8;

/** Everything a table starts with. A line changes some of it, and goes on with that at once, before the page has drawn it. */
interface Start {
  center: Center;
  range: RangeId;
  at: number | null;
  occasion: OccasionId;
  likes: CuisineId[];
  bans?: CuisineId[];
  words?: string;
  halal?: boolean;
}

/** What 约时间 sends along with its 「去随便挑餐厅」: the day, the time and what it's for (docs/briefs/when.md). */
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
  const [looking, setLooking] = useState<Start | null>(null);
  const [at, setAt] = useState<number | null>(link.at ?? was?.at ?? null);
  const [occasion, setOccasion] = useState<OccasionId>(link.occasion !== "casual" ? link.occasion : (was?.occasion ?? "casual"));
  const [signing, setSigning] = useState<Key | null>(null);
  /** The time and the occasion a line set go with that line; the ones tapped stay. */
  const said = useRef(was?.said ?? { at: false, occasion: false });

  // A phone that never chose a place starts from the area it seems to be in (by its network, as the
  // server sees it; nothing is kept), instead of always Downtown.
  const touched = useRef(!!prefs.start);
  useEffect(() => {
    if (!touched.current && areaOf(me?.near)) where.pick(me!.near!);
  }, [me?.near]);

  // ---- the table ----
  const all = useMemo(() => {
    const dishes = laid(Date.now());
    const mine = was?.likes ?? [];
    return [...mine, ...dishes.filter((c) => !mine.includes(c))];
  }, []);
  const table = useRef<CuisineId[]>(all.slice(0, PLATES));
  const kitchen = useRef<CuisineId[]>(all.slice(PLATES));
  const [picks, setPicks] = useState<CuisineId[]>(was?.likes ?? []);
  const picked = useRef(picks);
  picked.current = picks;
  const [front, setFront] = useState(0);
  const [state, setState] = useState<"idle" | "turning" | "landed">("idle");
  const susan = useRef<SusanHandle | null>(null);
  const host = useRef<HTMLSpanElement>(null);

  const onFront = (i: number, how: How) => {
    setFront(i);
    if (how === "set") return;
    setState("turning");
    // While it turns by itself, the dish at the far side is taken away and a new one set down.
    if (how !== "thrown") return;
    const far = (i + PLATES / 2) % PLATES;
    const next = kitchen.current.shift();
    if (!next) return;
    kitchen.current.push(table.current[far]);
    table.current = table.current.map((c, k) => (k === far ? next : c));
  };
  const onLand = (i: number) => {
    // What stopped in front is what they get: one answer, as asked.
    setPicks([table.current[i]]);
    setState("landed");
    buzz([12, 40, 16]);
    if (host.current) play(host.current, "hop");
  };
  const tap = (i: number) => {
    const c = table.current[i];
    const on = !picked.current.includes(c);
    setPicks(on ? [...picked.current, c] : picked.current.filter((x) => x !== c));
    setState("landed");
    if (on) buzz(8);
  };
  const names = picks.slice(0, 2).map(dishName).join(t("listSep")) + (picks.length > 2 ? t("andMore", { n: picks.length }) : "");
  const says = state === "turning" ? `${dishName(table.current[front])}?` : picks.length ? t("sayWant", { what: names }) : t("sayHello");
  const face: Face = state === "turning" ? "look" : picks.length ? "yum" : "hi";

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
    go(`/r/${res.data.code}`);
  };

  /**
   * Straight to the places: the table opens with its search already running. The one the last line opened
   * is asked again while it's still only mine, so changing a word doesn't use up another table.
   */
  const see = async (s: Start) => {
    setErr("");
    const shown = new Promise<void>((done) =>
      slide("forward", () => {
        setBusy(null);
        setLooking(s);
        scrollTo({ top: 0, behavior: "instant" });
        done();
      }),
    );
    prefs.start = { center: s.center, range: s.range };
    draft.set({ at: s.at, occasion: s.occasion, likes: s.likes, said: said.current });
    const { cid, key } = identity();
    const { halal, ...rest } = s;
    const limits = { ...NO_LIMITS, ...me?.card, ...(halal ? { halal: true } : {}) };
    const body = JSON.stringify({ cid, key, go: true, name: prefs.name, lang: getLang(), limits, ...rest });
    const sit = (code: string) => {
      opening.code = code;
      go(`/r/${code}`, true);
    };
    const mine = askedTable.get();
    const again = !!mine && (await api(`/api/rooms/${mine}/ask`, { method: "POST", body })).ok;
    const res = again ? null : await api<{ code?: string; error?: string }>("/api/rooms", { method: "POST", body });
    await shown;
    if (!res) return sit(mine!);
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
  const say = (i: Intent): string[] => {
    const words: string[] = [];
    if (i.day !== undefined) {
      const when = intentAt(i, Date.now());
      words.push(when === null ? t("whenNow") : `${dayLabel(when)} ${timeLabel(when)}`);
    }
    if (i.hood) words.push(hoodShort(i.hood));
    else if (i.near) words.push(t("nearMe"));
    if (i.range) words.push(tx(RANGES[i.range]));
    if (i.occasion) words.push(tx(OCCASIONS[i.occasion]));
    const foods = (i.likes ?? []).filter((c): c is CuisineId => c in CUISINES);
    if (i.words) words.push(i.words);
    else for (const c of foods.slice(0, 3)) words.push(dishName(c));
    for (const c of i.bans ?? []) words.push(t("dontEat", { what: dishName(c) }));
    if (!words.length) return words;

    // What it doesn't say stays as the capsules have it, but the food: a line is about its own.
    const next = { at: i.day !== undefined ? intentAt(i, Date.now()) : said.current.at ? null : at, occasion: i.occasion ?? (said.current.occasion ? "casual" : occasion) };
    said.current = { at: i.day !== undefined, occasion: !!i.occasion };
    setAt(next.at);
    setOccasion(next.occasion);
    if (foods.length) serve(foods.slice(0, PLATES));
    else setPicks([]);
    // "走路十分钟" with no place in it is from here, like 附近.
    const hood = i.hood ?? (i.near || i.range ? "gps" : where.hood);
    setBusy("places");
    void where.settle(hood).then((here) => {
      const c = here ?? (i.near ? null : where.area());
      if (!c) return setBusy(null);
      // A line that names how far means it; one that names an area means all of it.
      const range = i.range ?? (i.hood || !here ? "area" : i.near && where.hood !== "gps" ? AROUND : where.range);
      where.setRange(range);
      void see({ center: c, range, likes: foods, bans: i.bans, words: i.words, halal: i.halal, ...next });
    });
    requestAnimationFrame(() => document.querySelectorAll<HTMLElement>(".home .wish").forEach((el) => play(el, "lit")));
    return words;
  };

  /** Foods brought to the table and picked: the new ones take the places of dishes nobody asked for. */
  const serve = (foods: CuisineId[]) => {
    const keep = table.current.filter((c) => !foods.includes(c));
    for (const c of foods.filter((c) => !table.current.includes(c))) {
      const out = keep.shift()!;
      table.current = table.current.map((x) => (x === out ? c : x));
      kitchen.current = [...kitchen.current.filter((x) => x !== c), out];
    }
    setPicks(foods);
    setState("landed");
    susan.current?.turnTo(table.current.indexOf(foods[0]));
  };

  // The last table, within three days: rated on its own page.
  const kept = me?.user ? me.last : prefs.last;
  const last = kept?.code && Date.now() - kept.at < 3 * 24 * 3600_000 ? kept : null;
  const askRating = last && !(me?.user && me.last?.rated) && !prefs.rated(last.code, last.name) ? last : null;

  if (looking) {
    // The table's own searching screen (Table.tsx draws the same), so nothing changes when it's there.
    return (
      <main class="page phase-finding">
        <TopBar title="title" noBack step={1} />
        <Looking liked={looking.likes} at={looking.at}><Across face="think" /></Looking>
      </main>
    );
  }
  return (
    <main class="home">
      <TopBar title="title" tools />
      {me && <DemoBanner demo={me.demo} />}
      <p class="tagline"><b>{t("tagline")}</b> <span>{t("tagline2")}</span></p>

      <section class="stage" aria-label={t("tableLabel")}>
        <p class="bubble" key={state === "turning" ? "turning" : says} role="status">{says}</p>
        <span class="stage-host" ref={host} aria-hidden="true"><Mascot face={face} /></span>
        <Susan
          loose
          label={t("tableLabel")}
          plates={table.current.map((c, i) => ({ key: `p${i}`, dish: c, label: dishName(c), on: picks.includes(c) }))}
          onPlate={tap}
          onFront={onFront}
          onLand={onLand}
          handle={susan}
          hub={
            <button type="button" class="start press" disabled={!!busy || where.waiting} onClick={() => void create()}>
              <strong>{t(busy === "table" ? "starting" : where.waiting ? "locatingShort" : "startTable")}</strong>
            </button>
          }
        >
          <Chopsticks />
        </Susan>
        <div class="table-foot">
          <button type="button" class="btn spin-it press" onClick={() => susan.current?.spin()}><RotateCw aria-hidden="true" />{t("spinIt")}</button>
          {/* Something picked, and nobody to wait for: its restaurants, one tap away. */}
          {picks.length > 0 && state !== "turning" && (
            <button type="button" class="btn see-places press" disabled={!!busy || where.waiting} onClick={seePicked}><Search aria-hidden="true" />{t(busy === "places" ? "sayBusy" : "seePlaces")}</button>
          )}
        </div>
      </section>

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
