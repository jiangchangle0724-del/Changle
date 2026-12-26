// 大家都在哪？: the cities of a call between places, picked by whoever makes it (engine/places.ts).
// The one this phone is in is in it already. With every city tapped the line at the foot says at
// once when everybody is awake, by the clock here: those are the hours the call will ask about.
import { ChevronDown, MapPin, Search } from "lucide-preact";
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { awakeThere, CITY_BY_ID, cityAreas, clock, findCities, homeCity, hoursSaid, PLACES_MAX, readerZone, usualPlaces } from "../../engine";
import type { Day, Lang } from "../../engine";
import { t } from "../i18n";
import { IconClose, Keep, Sheet, useLang } from "./common";

const DAY = 1440;

/** The cities on this phone's world clock, if its owner has chosen any (site/src/tools/clock/list.ts keeps them, at the same address as this). */
function clockCities(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem("changle.clock.cities") ?? "null");
    return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** "温哥华、中国、多伦多", and past four of them how many there are. */
export function placeNames(places: readonly string[], lang: Lang): string {
  const names = places.map((id) => CITY_BY_ID[id][lang]);
  const few = names.slice(0, names.length > 4 ? 3 : 4).join(lang === "zh" ? "、" : ", ");
  return names.length > 4 ? t("callPlaces", { names: few, n: names.length }) : few;
}
/** "7–8 点、16–23 点"; "7–8 am and 4–11 pm". */
const listed = (parts: string[], lang: Lang): string => (lang === "zh" ? parts.join("、") : [parts.slice(0, -1).join(", "), parts[parts.length - 1]].filter(Boolean).join(" and "));

/** When everybody in these places is awake, by the clock here: "你这边 21–23 点，大家都醒着"; or that there's no such hour. */
export function awakeSaid(places: readonly string[], days: readonly Day[], lang: Lang): string {
  const { spans, all } = awakeThere(places, days, readerZone([], days));
  return all ? t("whereAwake", { hours: listed(spans.map((span) => hoursSaid(span, lang)), lang) }) : t("whereLate");
}

/** `places`: as they were; `days`: the ones to be asked about; `send`: it was asked on the way to being sent. `onDone` gets the cities, or none when everybody is here. */
export function CitySheet({ places, days, send, onDone, onClose }: { places: readonly string[]; days: readonly Day[]; send: boolean; onDone: (places: string[]) => void; onClose: () => void }) {
  const lang = useLang();
  const [home] = useState(() => homeCity(days, places));
  const [picked, setPicked] = useState<readonly string[]>(() => places.filter((id) => id !== home));
  // (as they stood when it opened: they don't change places under a finger)
  const [first, setFirst] = useState<readonly string[]>(() => usualPlaces(home, picked, clockCities()));
  const [whole, setWhole] = useState(false);
  const [words, setWords] = useState("");
  const [typing, setTyping] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const all = home ? [home, ...picked] : [...picked];
  const full = all.length >= PLACES_MAX;
  const found = useMemo(() => (words.trim() ? findCities(words) : null), [words]);
  const own = useMemo(() => readerZone([], days), [days]);
  const { spans } = awakeThere(all, days, own);
  // (as an attribute: written like the others below, Preact turns it on)
  useLayoutEffect(() => void field.current?.setAttribute("autocorrect", "off"), []);
  // what's found begins under the field, wherever the list had been scrolled to
  useLayoutEffect(() => void field.current?.closest(".sheet-body")?.scrollTo(0, 0), [found]);

  const toggle = (id: string) => {
    // (a phone's keyboard goes: what came of it, and the button, are behind it)
    field.current?.blur();
    if (picked.includes(id)) return setPicked(picked.filter((x) => x !== id));
    setPicked([...picked, id]);
    if (!found) return;
    // found by typing: it stands first among the others now
    setFirst([id, ...first.filter((x) => x !== id)]);
    setWords("");
  };
  const chip = (id: string) =>
    id === home ? (
      <span key={id} class="chip city-me">
        <MapPin size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />
        {CITY_BY_ID[id][lang]}
        <small>{t("whereMe")}</small>
      </span>
    ) : (
      <button key={id} type="button" class="chip" aria-pressed={picked.includes(id)} disabled={full && !picked.includes(id)} onClick={() => toggle(id)}>
        {CITY_BY_ID[id][lang]}
      </button>
    );
  const chips = (label: string, ids: readonly string[]) => (
    <div class="chips" role="group" aria-label={label}>
      {ids.map(chip)}
    </div>
  );

  return (
    <Sheet
      class={typing ? "cities cities-typing" : "cities"}
      title={t("whereTitle")}
      sub={picked.length > 0 ? placeNames(all, lang) : t("whereHint")}
      onClose={onClose}
      footer={
        <>
          <div class="city-day">
            <div class="city-strip" aria-hidden="true">
              {all.length > 0 &&
                spans
                  .flatMap(({ from, to }) => (to > DAY ? [[from, DAY], [0, to - DAY]] : [[from, to]]))
                  .map(([from, to]) => <i key={`${from}-${to}`} style={{ left: `${(from / DAY) * 100}%`, width: `${((to - from) / DAY) * 100}%` }} />)}
            </div>
            <p class="city-marks" aria-hidden="true">
              {[6, 12, 18].map((hour) => (
                <span key={hour}>{clock(hour * 60, lang)}</span>
              ))}
            </p>
            <p class="hint" aria-live="polite">
              {all.length < 2 ? t("whereFew") : <Keep text={awakeSaid(all, days, lang)} />}
            </p>
          </div>
          {all.length > 1 ? (
            <button type="button" class="btn btn-ink btn-block btn-lg" onClick={() => onDone(all)}>
              {t(send ? "make" : "timeDone")}
            </button>
          ) : (
            // (a phone where the list has no city, and one picked: that's not between two places yet)
            <button type="button" class="btn btn-quiet btn-block btn-lg" disabled={picked.length > 0} onClick={() => onDone([])}>
              {t(picked.length > 0 ? "whereMore" : home === "vancouver" ? "whereHere" : "whereVan")}
            </button>
          )}
        </>
      }
    >
      <div class="city-find">
        <Search size={20} strokeWidth={2.4} aria-hidden="true" focusable="false" />
        <input
          ref={field}
          type="text"
          inputMode="search"
          enterkeyhint="search"
          autocomplete="off"
          spellcheck={false}
          maxLength={24}
          value={words}
          placeholder={t("whereFind")}
          aria-label={t("whereFind")}
          onFocus={() => setTyping(true)}
          // (after the tap that took the focus has landed: the button coming back moves the list)
          onBlur={() => setTimeout(() => setTyping(document.activeElement === field.current), 80)}
          onInput={(e) => {
            // pinyin on its way to being characters finds nothing, and that's nothing to say
            if (!(e.isComposing && findCities(e.currentTarget.value).length === 0)) setWords(e.currentTarget.value);
          }}
          onCompositionEnd={(e) => setWords(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.isComposing) return;
            // (the page's form isn't sent from here)
            e.preventDefault();
            if (found?.length === 1 && found[0].id !== home && !picked.includes(found[0].id) && !full) toggle(found[0].id);
            else e.currentTarget.blur();
          }}
        />
        {words && (
          <button type="button" class="icon-btn" aria-label={t("whereClear")} onClick={() => (setWords(""), field.current?.focus())}>
            <IconClose size={18} />
          </button>
        )}
      </div>
      {full && <p class="hint">{t("whereMax", { n: PLACES_MAX })}</p>}
      {/* what's found stands over the usual ones, which keep their room: the sheet doesn't jump with every letter */}
      <div class="city-lists">
        <div class="city-list" data-away={found ? "" : undefined}>
          <div class="chips" role="group" aria-label={t("whereUsual")}>
            {home && chip(home)}
            {first.map(chip)}
            {!whole && (
              <button type="button" class="chip chip-plain" onClick={() => setWhole(true)}>
                {t("whereWhole")}
                <ChevronDown size={18} strokeWidth={2.4} aria-hidden="true" focusable="false" />
              </button>
            )}
          </div>
          {whole &&
            !found &&
            cityAreas(lang).map(({ name, cities }) => (
              <section key={name}>
                <h3 class="list-title">
                  {name}
                  {cities[0].tz === "Asia/Shanghai" && <small>{t("whereChina")}</small>}
                </h3>
                {chips(name, cities.map((city) => city.id))}
              </section>
            ))}
        </div>
        {found && <div class="city-list">{found.length > 0 ? chips(t("whereFound"), found.map((city) => city.id)) : <p class="hint" role="status">{t("whereNone")}</p>}</div>}
      </div>
    </Sheet>
  );
}
