import { ListTree, MapPin, MoveHorizontal, RotateCcw, Send, Users } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "../components/Sheet";
import { reduced } from "../lib/motion";
import { haptic, sfx } from "../lib/sfx";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { Arrange } from "./Arrange";
import { cityIn, keepCities, keepNames, LOCAL_TZ, readCities, readNames } from "./clock/list";
import { clockLink, MAX_CITIES, readLink } from "./clock/link";
import { slots, type Slot } from "./clock/meet";
import { Panes } from "./clock/panes";
import { PER_PIXEL, Reel, snap } from "./clock/reel";
import { aheadText, clockLine, clockText, dateText, dayText, doingText, EN_MONTH, fromNowText, two, wallAt } from "./clock/words";
import { ShareSheet } from "./ShareSheet";
import { CITIES, CITY_BY_ID, offsetAt, zonedToUtc, type City } from "./tz";

const SHOWN_HOW = "changle.clock.nudged";
/** this close to now, the time on show is now */
const NEAR = 8 * 60_000;

/**
 * 世界时间: every city is a window with its own sky, its sun or its moon where they really are, and its
 * people's windows lit or dark. Drag any of them and the whole world turns with the finger; let go and
 * it rests on a quarter of an hour. One button finds the hours when everyone is awake.
 */
export function WorldClock({ q = "" }: { q?: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";

  /* ---------- the cities ---------- */
  const link = useMemo(() => readLink(q), [q]);
  // a time someone sent shows their cities (and yours on top), and changes nothing kept on this phone
  const [sent, setSent] = useState(() => link.ids.length > 0);
  const [ids, setIds] = useState<string[]>(() => {
    if (!link.ids.length) return readCities();
    const own = cityIn(LOCAL_TZ);
    return own && !link.ids.some((id) => CITY_BY_ID[id].tz === LOCAL_TZ) ? [own, ...link.ids].slice(0, MAX_CITIES) : link.ids;
  });
  const [names, setNames] = useState(readNames);
  const change = (next: string[]) => {
    setSent(false);
    setIds(next);
    keepCities(next);
    setOffer(null);
  };
  const nameOf = useCallback((id: string) => names[id] ?? CITY_BY_ID[id][lang], [names, lang]);

  /* ---------- the time ---------- */
  const [now, setNow] = useState(() => Date.now());
  /** a chosen instant, or null for the live clock */
  const [at, setAt] = useState<number | null>(() => link.at);
  /** where it's going: what a keyboard's next step counts from while the windows are still on their way */
  const [aim, setAim] = useState<number | null>(() => link.at);
  const [moving, setMoving] = useState(false);
  const panes = useRef<Panes | null>(null);
  const hour = useRef(0);
  const reel = useRef<Reel | null>(null);
  reel.current ??= new Reel(
    {
      now: () => Date.now(),
      calm: reduced,
      frame: (f) => requestAnimationFrame(f),
      stop: (id) => cancelAnimationFrame(id),
      show(ms, on) {
        panes.current?.paint(ms, on);
        setAt(Math.abs(ms - Date.now()) < NEAR ? null : snap(ms));
        // a click for every hour that goes by, softer the faster they go
        const h = Math.floor(ms / 3_600_000);
        if (on && h !== hour.current) {
          sfx.tick(0.5);
          haptic(4);
        }
        hour.current = h;
      },
      rest(ms) {
        setAt(ms);
        setAim(ms);
        setMoving(false);
      },
    },
    link.at,
  );
  const time = reel.current;

  // the live clock: a new minute redraws the page
  useEffect(() => {
    const tick = () => {
      const t = Date.now();
      setNow((was) => (Math.floor(was / 60_000) === Math.floor(t / 60_000) ? was : t));
    };
    const id = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  const shown = at ?? now;
  useEffect(() => {
    if (!time.moving && !hold.current?.on) panes.current?.paint(time.shown);
  }, [now, time]);
  useEffect(() => () => time.halt(), [time]);

  const go = (to: number | null) => {
    setMoving(true);
    setAim(to);
    time.to(to);
  };

  /* ---------- the windows ---------- */
  const list = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const p = new Panes();
    panes.current = p;
    p.paint(time.shown);
    return () => {
      p.end();
      panes.current = null;
    };
  }, [time]);

  /* ---------- a finger on them ---------- */
  const hold = useRef<{ id: number; x: number; y: number; on: boolean; caught: boolean; trail: [number, number][] } | null>(null);
  const dragged = useRef(false);
  const down = (e: React.PointerEvent) => {
    if (!e.isPrimary || e.button) return;
    dragged.current = false;
    // a touch stops it where it is
    const caught = time.moving;
    if (caught) time.grab();
    hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, caught, trail: [[e.timeStamp, e.clientX]] };
  };
  const drag = (e: React.PointerEvent) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    const dx = e.clientX - h.x;
    if (!h.on) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - h.y)) return;
      h.on = true;
      h.x = e.clientX;
      dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      time.grab();
      setMoving(true);
      setOffer(null);
      learnt();
    }
    time.drag(e.clientX - h.x);
    h.trail.push([e.timeStamp, e.clientX]);
    if (h.trail.length > 8) h.trail.shift();
  };
  const up = (e: React.PointerEvent) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    hold.current = null;
    if (!h.on) return h.caught ? time.drop(0) : undefined;
    // the speed of its last tenth of a second; held still before letting go, none
    const recent = h.trail.filter(([t]) => e.timeStamp - t < 100);
    const [t0, x0] = recent[0] ?? [e.timeStamp, e.clientX];
    const ms = e.timeStamp - t0;
    time.drop(e.type === "pointercancel" || ms < 8 ? 0 : (e.clientX - x0) / ms);
  };
  // two fingers sideways on a trackpad turn it too
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    let pushed = 0;
    let quiet = 0;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || e.ctrlKey) return;
      e.preventDefault();
      if (!quiet) {
        pushed = 0;
        time.grab();
        setMoving(true);
        setOffer(null);
      }
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => {
        quiet = 0;
        time.drop(0);
      }, 130);
      pushed -= e.deltaX;
      time.drag(pushed);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      window.clearTimeout(quiet);
    };
  }, [time]);

  /* ---------- shown once: the world turns a little by itself ---------- */
  const [hint, setHint] = useState(() => {
    try {
      return !localStorage.getItem(SHOWN_HOW);
    } catch {
      return false;
    }
  });
  const learnt = () => {
    setHint(false);
    try {
      localStorage.setItem(SHOWN_HOW, "1");
    } catch {
      /* fine */
    }
  };
  useEffect(() => {
    if (!hint || link.at !== null || reduced()) return;
    const go1 = window.setTimeout(() => !hold.current && go(Date.now() + 100 * PER_PIXEL), 900);
    const go2 = window.setTimeout(() => !hold.current && go(null), 2300);
    return () => {
      window.clearTimeout(go1);
      window.clearTimeout(go2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- a time that suits everyone ---------- */
  const [offer, setOffer] = useState<{ all: Slot[]; i: number } | null>(null);
  const [sheet, setSheet] = useState<"cities" | "share" | null>(null);
  const [setting, setSetting] = useState<City | null>(null);
  const suggest = () => {
    if (ids.length < 2) return setSheet("cities");
    const all = slots(ids.map((id) => CITY_BY_ID[id].tz), Date.now());
    if (!all.length) return;
    setOffer({ all, i: 0 });
    go(all[0].best);
    learnt();
    sfx.settle();
    haptic(12);
  };
  const another = () => {
    if (!offer) return;
    const i = (offer.i + 1) % offer.all.length;
    setOffer({ ...offer, i });
    go(offer.all[i].best);
    sfx.pop();
  };

  /* ---------- the words ---------- */
  const today = wallAt(LOCAL_TZ, now).date;
  const hereId = ids.find((id) => CITY_BY_ID[id].tz === LOCAL_TZ) ?? ids.find((id) => offsetAt(CITY_BY_ID[id].tz, shown) === offsetAt(LOCAL_TZ, shown));
  const lines = ids.map((id) => {
    const c = CITY_BY_ID[id];
    const wall = wallAt(c.tz, shown);
    const { time: digits, half } = clockText(wall, lang);
    const doing = doingText(wall.hour + wall.minute / 60, lang);
    const here = id === hereId;
    return { id, city: c, here, name: nameOf(id), day: dayText(wall, today, lang), time: digits, half, note: [doing, here ? "" : aheadText(offsetAt(c.tz, shown) - offsetAt(LOCAL_TZ, shown), lang)].filter(Boolean).join(" · ") };
  });
  const local = wallAt(LOCAL_TZ, shown);
  const list3 = (names: string[]) => names.join(zh ? "、" : ", ");
  const slot = offer?.all[offer.i];
  const offerWords = () => {
    if (!slot) return null;
    const [a, b] = [wallAt(LOCAL_TZ, slot.from), wallAt(LOCAL_TZ, slot.to)];
    return {
      title: slot.asleep.length
        ? zh
          ? `${list3(slot.asleep.map((i) => nameOf(ids[i])))}在睡觉，别人都醒着`
          : `All awake but ${list3(slot.asleep.map((i) => nameOf(ids[i])))}`
        : zh
          ? "大家都醒着"
          : "Everyone's awake",
      range: `${zh ? "你这里" : "Your time:"} ${dayText(a, today, lang)} ${clockLine(a, lang)} – ${clockLine(b, lang)}`,
    };
  };
  const words = offerWords();

  const url = clockLink(at, ids, "friend");
  const shareText = () => {
    const head = at === null ? (zh ? "各地现在几点：" : "The time right now:") : zh ? "这个时间聊，行吗？" : "Does this time work?";
    return [head, ...lines.map((l) => `${l.name} ${dateText(wallAt(l.city.tz, shown), lang)} ${l.time}${l.half ? ` ${l.half}` : ""}`), url].join("\n");
  };

  return (
    <section className="clock" aria-labelledby="clock-title">
      <h2 id="clock-title" className="ui-visually-hidden">
        {zh ? "各地的时间" : "The time in every city"}
      </h2>
      <div className={`clock-now ${at === null ? "" : "is-set"}`}>
        {at === null ? (
          <span className="clock-live">
            <span className="live-dot" aria-hidden="true" />
            {zh ? "现在" : "Now"}
            <small>{dateText(local, lang)}</small>
          </span>
        ) : (
          <span className="clock-live">
            {fromNowText(shown, now, lang)}
            {sent && <small>{zh ? "朋友发来的时间" : "a time a friend sent"}</small>}
          </span>
        )}
        {at !== null ? (
          <button
            type="button"
            className="day-chip"
            onClick={() => {
              setOffer(null);
              go(null);
              sfx.tap();
            }}
          >
            <RotateCcw size={16} aria-hidden="true" />
            {zh ? "回到现在" : "Back to now"}
          </button>
        ) : (
          <span className={`clock-hint ${hint ? "is-new" : ""}`}>
            <MoveHorizontal size={18} aria-hidden="true" />
            {zh ? "左右拖，看别的时间" : "Drag to see other times"}
          </span>
        )}
      </div>

      <ul
        className={`windows ${moving ? "is-moving" : ""}`}
        // (held by the site's owner, it's the start of a drag, not words to edit: account/CopyEditor.tsx)
        data-copy-off=""
        ref={list}
        style={{ ["--n" as string]: ids.length, ["--half" as string]: Math.ceil(ids.length / 2) }}
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(e) => {
          // the tap at the end of a drag is the drag's
          if (dragged.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {lines.map((l) => (
          <li key={l.id} className="window">
            <Pane city={l.city} panes={panes} />
            <div className="window-words">
              <div className="window-who">
                <span className="window-name">{l.name}</span>
                <span className="window-day">
                  {l.here && <MapPin size={14} aria-label={zh ? "你在这里" : "You are here"} role="img" />}
                  {l.day}
                </span>
              </div>
              <div className="window-when">
                <button type="button" className="window-time tabular" onClick={() => setSetting(l.city)}>
                  {l.time}
                  {l.half && <small>{l.half}</small>}
                  <span className="ui-visually-hidden">{zh ? `，设置${l.name}的时间` : `, set the time in ${l.name}`}</span>
                </button>
                {l.note && <span className="window-note">{l.note}</span>}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {/* the same drag for a keyboard or a screen reader */}
      <input
        type="range"
        className="ui-visually-hidden clock-keys"
        min={-2880}
        max={2880}
        step={15}
        value={aim === null ? 0 : Math.max(-2880, Math.min(2880, Math.round((aim - now) / 900_000) * 15))}
        aria-label={zh ? "调整时间，每下一刻钟" : "Shift the time, a quarter of an hour a step"}
        aria-valuetext={aim === null ? (zh ? "现在" : "now") : `${dayText(wallAt(LOCAL_TZ, aim), today, lang)} ${clockLine(wallAt(LOCAL_TZ, aim), lang)}`}
        onChange={(e) => {
          const mins = Number(e.target.value);
          setOffer(null);
          go(mins === 0 ? null : snap(now + mins * 60_000));
        }}
      />

      <div className="day-dock">
        {words && (
          <div className="clock-offer" role="status">
            <Art set="mascot" name={slot?.asleep.length ? "blink" : "cheer"} eager />
            <span>
              <strong>{words.title}</strong>
              <small className="tabular">{words.range}</small>
            </span>
            {offer!.all.length > 1 && (
              <button type="button" className="day-chip" onClick={another}>
                {zh ? "换一个" : "Another"}
              </button>
            )}
          </div>
        )}
        <div className="day-bar">
          <button type="button" className="btn btn-primary day-main" onClick={suggest}>
            <Users size={20} aria-hidden="true" />
            {zh ? "找个都醒着的时间" : "When is everyone up?"}
          </button>
          <button type="button" className="day-tool" onClick={() => setSheet("cities")}>
            <ListTree size={22} aria-hidden="true" />
            {zh ? "城市" : "Cities"}
          </button>
          <button type="button" className="day-tool" onClick={() => setSheet("share")}>
            <Send size={22} aria-hidden="true" />
            {zh ? "分享" : "Share"}
          </button>
        </div>
      </div>

      <TimeSheet
        city={setting}
        name={setting ? nameOf(setting.id) : ""}
        at={shown}
        today={today}
        lang={lang}
        onClose={() => setSetting(null)}
        onSet={(ms) => {
          setSetting(null);
          setOffer(null);
          go(ms);
          sfx.settle();
        }}
      />
      <Arrange
        open={sheet === "cities"}
        onClose={() => setSheet(null)}
        lang={lang}
        title={zh ? "城市" : "Cities"}
        kept={ids.map((id) => ({ id, name: nameOf(id), hint: names[id] ? CITY_BY_ID[id][lang] : clockLine(wallAt(CITY_BY_ID[id].tz, shown), lang) }))}
        more={CITIES.filter((c) => !ids.includes(c.id)).map((c) => ({ id: c.id, name: c[lang], other: c[zh ? "en" : "zh"], find: `${c.zh} ${c.en}` }))}
        full={ids.length >= MAX_CITIES}
        onOrder={change}
        onRemove={(id) => change(ids.filter((x) => x !== id))}
        onAdd={(id) => change([...ids, id])}
        onRename={(id, name) => {
          const next = { ...names };
          if (name && name !== CITY_BY_ID[id][lang]) next[id] = name;
          else delete next[id];
          setNames(next);
          keepNames(next);
        }}
        words={{
          hint: zh ? "按住左边拖动换顺序。名字可以改，比如把「中国」改成「爸妈家」。" : "Hold the grip to reorder. Names can be changed: call China “Mum and Dad”.",
          add: zh ? "加城市" : "Add a city",
          find: zh ? "找城市" : "Find a city",
          none: zh ? "没有这个城市，挑一个同一时区的，再改名字。" : "Not here yet. Pick one in the same time zone and rename it.",
          full: zh ? `最多 ${MAX_CITIES} 个，去掉一个再加` : `${MAX_CITIES} at most: remove one to add another`,
        }}
      />
      <ShareSheet
        open={sheet === "share"}
        onClose={() => setSheet(null)}
        lang={lang}
        tool="clock"
        title={zh ? "发给朋友" : "Send it to a friend"}
        text={shareText()}
        make={async () =>
          (await import("./clock/poster")).clockPoster({
            lang,
            ms: shown,
            title: at === null ? (zh ? "各地现在的天空" : "The sky right now") : zh ? "这个时间聊，行吗？" : "Does this time work?",
            under: `${hereId ? nameOf(hereId) : zh ? "我这里" : "My time"} ${dateText(local, lang)} ${clockLine(local, lang)}`,
            lines,
            link: clockLink(at, ids, "poster"),
          })
        }
      />
    </section>
  );
}

/** One window's picture; `panes` draws it again whenever the time moves. */
function Pane({ city, panes }: { city: City; panes: React.RefObject<Panes | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvas.current ? panes.current?.add(canvas.current, city) : undefined), [city, panes]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

/** An exact time in one city, on one of three days: every other window follows. */
function TimeSheet({ city, name, at, today, lang, onClose, onSet }: { city: City | null; name: string; at: number; today: number; lang: "zh" | "en"; onClose: () => void; onSet: (ms: number) => void }) {
  const zh = lang === "zh";
  const [clock, setClock] = useState("20:00");
  const [day, setDay] = useState(0);
  const [base, setBase] = useState(at);
  useEffect(() => {
    if (!city) return;
    const w = wallAt(city.tz, at);
    setClock(`${two(w.hour)}:${two(w.minute)}`);
    setDay(0);
    setBase(at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);
  if (!city) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const w = wallAt(city.tz, base);
  const dateOf = (d: number) => new Date(Date.UTC(w.year, w.month - 1, w.day + d));
  const label = (d: number) => {
    const t = dateOf(d);
    const near = { zh: ["昨天", "今天", "明天", "后天"], en: ["Yesterday", "Today", "Tomorrow"] }[lang][w.date + d - today + 1];
    return near ?? (zh ? `${t.getUTCMonth() + 1}月${t.getUTCDate()}日` : `${EN_MONTH[t.getUTCMonth()]} ${t.getUTCDate()}`);
  };
  const apply = () => {
    const [h, m] = clock.split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return;
    const t = dateOf(day);
    onSet(zonedToUtc(city.tz, t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), h, m));
  };
  return (
    <Sheet open onClose={onClose} title={zh ? `${name}的时间` : `Time in ${name}`}>
      <div className="clock-exact">
        <input type="time" value={clock} onChange={(e) => setClock(e.target.value)} aria-label={zh ? "时间" : "Time"} />
        <div className="seg">
          {[-1, 0, 1].map((d) => (
            <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)}>
              {label(d)}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={apply}>
          {zh ? "看看各地是几点" : "Show every city"}
        </button>
      </div>
    </Sheet>
  );
}
