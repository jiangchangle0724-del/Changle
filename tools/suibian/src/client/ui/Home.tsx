// The home page: one table and one button (2026-12-21). 「吃什么？」「随便。」 — so turn the table. Tap a
// dish you'd like, or throw the table and take what stops in front of 骰子团子; then 开一桌 in the
// middle. Nothing has to be filled in or signed in to: when, where, how far and what for are already
// chosen, in four capsules that say so and can be changed.
import { KeyRound, RotateCw } from "lucide-preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { CUISINES, NEIGHBOURHOODS, OCCASIONS, RANGES, cleanAt, intentAt, isOccasion, vancouverMs, type CuisineId, type Intent, type OccasionId } from "../../engine";
import { Chopsticks, Mascot, type Face } from "../art/mascot";
import { dishName, getLang, hoodShort, t, tx, type Key } from "../i18n";
import { laid } from "../laid";
import { buzz, play } from "../motion";
import { api } from "../net";
import { identity, prefs } from "../prefs";
import { keepSession, signIn, siteSession } from "../session";
import { loadMe, toast, update, useApp } from "../store";
import { track, typedCode } from "../track";
import { dayLabel, timeLabel } from "../when";
import { Btn, DemoBanner, Message, TopBar } from "./common";
import { SayIt, keepLikes } from "./SayIt";
import { SignIn } from "./SignIn";
import { Susan, type How, type SusanHandle } from "./Susan";
import { Wishes } from "./Wishes";
import { useWhere } from "./Where";

/** Dishes on the table at once. */
const PLATES = 8;

/** What 约时间 sends along with its 「去随便挑餐厅」: the day, the time and what it's for (docs/briefs/when.md). */
function fromLink(): { at: number | null; occasion: OccasionId } {
  const q = new URLSearchParams(location.search);
  const day = q.get("date")?.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  const time = q.get("time")?.match(/^(\d\d):(\d\d)$/);
  const at = day && time ? cleanAt(vancouverMs({ y: Number(day[1]), m: Number(day[2]), d: Number(day[3]) }, Number(time[1]) * 60 + Number(time[2])), Date.now()) : null;
  const occasion = q.get("occasion");
  return { at, occasion: isOccasion(occasion) ? occasion : "casual" };
}

export function Home({ go }: { go: (path: string) => void }) {
  const { me } = useApp();
  const link = useMemo(fromLink, []);
  const [err, setErr] = useState(new URLSearchParams(location.search).get("login") === "failed" ? t("loginFailed") : "");
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const where = useWhere((text, error = false) => setNote(text ? { text, error } : null));
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState<number | null>(link.at);
  const [occasion, setOccasion] = useState<OccasionId>(link.occasion);
  const [signing, setSigning] = useState<Key | null>(null);

  // A phone that never chose a place starts from the area it seems to be in (by its network, as the
  // server sees it; nothing is kept), instead of always Downtown.
  const touched = useRef(!!prefs.start);
  useEffect(() => {
    if (!touched.current && me?.near && NEIGHBOURHOODS.some((n) => n.en === me.near)) where.pick(me.near);
  }, [me?.near]);

  // ---- the table ----
  const all = useMemo(() => laid(Date.now()), []);
  const table = useRef<CuisineId[]>(all.slice(0, PLATES));
  const kitchen = useRef<CuisineId[]>(all.slice(PLATES));
  const [picks, setPicks] = useState<CuisineId[]>([]);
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

  /** The line said: the capsules take it, and its foods come to the table. */
  const fill = (i: Intent): string[] => {
    const words: string[] = [];
    if (i.occasion) {
      setOccasion(i.occasion);
      words.push(tx(OCCASIONS[i.occasion]));
    }
    if (i.day !== undefined) {
      const when = intentAt(i, Date.now());
      setAt(when);
      words.push(when === null ? t("whenNow") : `${dayLabel(when)} ${timeLabel(when)}`);
    }
    const hood = NEIGHBOURHOODS.find((n) => n.en === i.hood);
    if (hood) {
      where.pick(hood.en);
      words.push(hoodShort(hood.en));
    }
    if (i.range) {
      where.setRange(i.range);
      words.push(tx(RANGES[i.range]));
    }
    const foods = (i.likes ?? []).filter((c): c is CuisineId => c in CUISINES).slice(0, PLATES);
    if (foods.length) {
      const missing = foods.filter((c) => !table.current.includes(c));
      const keep = table.current.filter((c) => !foods.includes(c));
      // The new ones take the places of dishes nobody asked for.
      for (const c of missing) {
        const out = keep.shift()!;
        table.current = table.current.map((x) => (x === out ? c : x));
        kitchen.current = [...kitchen.current.filter((x) => x !== c), out];
      }
      setPicks(foods);
      setState("landed");
      susan.current?.turnTo(table.current.indexOf(foods[0]));
      for (const c of foods) words.push(dishName(c));
    }
    requestAnimationFrame(() => document.querySelectorAll<HTMLElement>(".home .wish").forEach((el) => play(el, "lit")));
    return words;
  };

  const create = async () => {
    const c = where.center();
    if (!c) return setErr(t("noLocation"));
    setBusy(true);
    setErr("");
    prefs.start = { center: c, range: where.range };
    const res = await api<{ code?: string; error?: string }>("/api/rooms", { method: "POST", body: JSON.stringify({ cid: identity().cid, center: c, range: where.range, lang: getLang(), at, occasion }) });
    setBusy(false);
    if (res.ok && res.data.code) {
      keepLikes(picks);
      track("start");
      return go(`/r/${res.data.code}`);
    }
    if (res.data.error === "login") return setSigning("signNeeded");
    setErr(res.data.error === "quota" ? t("quota") : t("offline"));
  };

  // The last table, within three days: rated on its own page.
  const kept = me?.user ? me.last : prefs.last;
  const last = kept?.code && Date.now() - kept.at < 3 * 24 * 3600_000 ? kept : null;
  const askRating = last && !(me?.user && me.last?.rated) && !prefs.rated(last.code, last.name) ? last : null;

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
            <button type="button" class="start press" disabled={busy || where.waiting} onClick={() => void create()}>
              <strong>{t(busy ? "starting" : where.waiting ? "locatingShort" : "startTable")}</strong>
            </button>
          }
        >
          <Chopsticks />
        </Susan>
        <button type="button" class="btn spin-it press" onClick={() => susan.current?.spin()}><RotateCw aria-hidden="true" />{t("spinIt")}</button>
      </section>

      <Wishes at={at} setAt={setAt} where={where} range={where.range} setRange={where.setRange} occasion={occasion} setOccasion={setOccasion} note={note} />
      {note && <p class={`small center ${note.error ? "error-text" : "muted"}`} role="status">{note.text}</p>}
      {err && <Message error>{err}</Message>}
      <SayIt fill={fill} ai={!!me?.ai} />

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
          <span>{t("hi", { name: me.user.name })}</span>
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
