// 去哪儿: where it is. On the ticket a line that opens it on a map; while the table in 随便 is still
// choosing, the way to it, so everyone on the ticket can have a say; and to the host, while there is
// nothing yet, the place to write it. The sheet takes a name, an address or a map's link, all in one field.
import { ChevronRight, ClipboardPaste, Link2, MapPin, MapPinHouse, MapPinPlus, Utensils } from "lucide-preact";
import { useRef, useState } from "preact/hooks";
import { eatLink, eatWhen, readSpot, sameSpot, SPOT_MAX, tableLink } from "../../engine";
import type { Named } from "../../engine";
import { spotsBefore } from "../api";
import { t } from "../i18n";
import { Sheet, useLang } from "./common";
import type { View, Where } from "./view";

const icon = { "aria-hidden": true, focusable: "false" } as const;

/** 随便 from a ticket, where the host opens the table: it starts from the day and the time that were set (the minutes, where it was set to them). Null where it can't help. */
export function eatFrom({ state: { code, places }, set, today }: View): string | null {
  return set && !places && eatWhen(set.day, today) === "open" ? eatLink({ code, day: set.day, part: set.part, from: set.from }) : null;
}

/** On the ticket. `only`: that is where this one is, and no other of those that are every week. `onAdd`: this phone's to say, while nobody has. */
export function SpotLine({ code, where, only = false, onAdd }: { code: string; where: Where | null; only?: boolean; onAdd?: () => void }) {
  useLang();
  // what changes while the ticket lies here pops, as its hours do; what was there when it was opened just is
  const says = !where ? "" : where.kind === "known" ? `at ${where.name}` : where.asked ? null : "choosing";
  const had = useRef<string | null>(null);
  const pops = useRef(false);
  if (says !== null && says !== had.current) [pops.current, had.current] = [had.current !== null, says];
  const line = { key: says, "data-changed": pops.current ? "" : undefined };

  if (!where)
    return onAdd ? (
      <button type="button" class="spot spot-add" onClick={onAdd}>
        <MapPinPlus size={20} strokeWidth={2.2} {...icon} />
        {t("spotAdd")}
      </button>
    ) : null;
  if (where.kind === "choosing")
    return where.asked ? (
      <span class="spot" aria-hidden="true">
        <span class="sk spot-wait" />
      </span>
    ) : (
      <a class="spot" href={tableLink(code, where.table)} {...line}>
        <i>
          <Utensils size={18} strokeWidth={2.2} {...icon} />
        </i>
        <span>
          <b>{t("spotChoosing")}</b>
        </span>
        <em>{t("spotVote")}</em>
        <ChevronRight size={18} strokeWidth={2.6} {...icon} />
      </a>
    );
  const Pin = where.map ? MapPin : MapPinHouse;
  const inside = (
    <>
      <i>
        <Pin size={18} strokeWidth={2.2} {...icon} />
      </i>
      <span>
        <b>{where.name}</b>
        {/* (a name that is Google's to give says whose it is) */}
        {(only || where.google) && (
          <small>
            {only && t("spotOnly")}
            {only && where.google && " · "}
            {where.google && <span translate={false}>Google Maps</span>}
          </small>
        )}
      </span>
    </>
  );
  if (!where.map)
    return (
      <p class="spot" {...line}>
        {inside}
      </p>
    );
  return (
    <a class="spot" href={where.map} target="_blank" rel="noopener" aria-label={t("spotOnMap", { place: where.name })} {...line}>
      {inside}
      <ChevronRight size={18} strokeWidth={2.6} {...icon} />
    </a>
  );
}

/** Text that came all at once (pasted, or the keyboard's own suggestion) is taken apart as soon as it's in; typing is left alone. */
const ALL_AT_ONCE = 10;
/** What was copied in a map can be had with one tap (the phone asks first, in its own words): few find the long press on an empty field. */
const canRead = (): boolean => typeof navigator.clipboard?.readText === "function";

/**
 * `now`: what the host wrote before. `onTicket`: the time is set, so it goes on the ticket. `weekly`: on this one
 * and every one after it, or on this one alone (`only`). `eat`: 随便, for whoever hasn't decided where; not
 * there where it can't help. `onClear`: there's something to take off; `usual`: and then they're where they always are.
 */
export function SpotSheet({ now, onTicket, weekly = false, usual = false, eat, onSave, onClear, onClose }: { now: Named | null; onTicket: boolean; weekly?: boolean; usual?: boolean; eat: string | null; onSave: (spot: Named, only?: boolean) => void; onClear?: () => void; onClose: () => void }) {
  useLang();
  const [text, setText] = useState(now?.name ?? "");
  const [link, setLink] = useState<string | null>(now?.link ?? null);
  /** a link came along that isn't a map's; and nothing came at all */
  const [other, setOther] = useState(false);
  const [nothing, setNothing] = useState(false);
  const [before] = useState(() => spotsBefore().filter((spot) => !sameSpot(spot, now)));
  const take = (whole: string) => {
    const said = readSpot(whole);
    setText(said.name);
    if (said.link) setLink(said.link);
    setOther(said.other);
    setNothing(false);
  };
  const typed = (event: Event) => {
    const next = (event.currentTarget as HTMLInputElement).value;
    if (next.length - text.length >= ALL_AT_ONCE && /https?:/i.test(next)) return take(next);
    setText(next);
    setOther(false);
    setNothing(false);
  };
  const read = async () => {
    const copied = await navigator.clipboard.readText().catch(() => "");
    if (copied.trim()) take(copied);
    else setNothing(true);
  };
  // (a field of one line would run a pasted address's lines into each other)
  const paste = (event: ClipboardEvent) => {
    const pasted = event.clipboardData?.getData("text") ?? "";
    if (!/[\n\r]|https?:/i.test(pasted)) return;
    event.preventDefault();
    const field = event.currentTarget as HTMLInputElement;
    take(`${text.slice(0, field.selectionStart ?? text.length)} ${pasted} ${text.slice(field.selectionEnd ?? text.length)}`);
  };
  const { name, link: late } = readSpot(text);
  const map = link ?? late;
  const spot: Named = map ? { name, link: map } : { name };
  const save = (event: Event) => {
    event.preventDefault();
    if (name) onSave(spot);
  };
  return (
    <Sheet title={t("spotTitle")} onClose={onClose}>
      {before.length > 0 && (
        <div class="field">
          <span class="field-label" id="spots-label">
            {t("spotBefore")}
          </span>
          <div class="chips" role="group" aria-labelledby="spots-label">
            {/* (where it is every week, for how many of them is still to be said) */}
            {before.map((spot) => (
              <button key={spot.name} type="button" class="chip" onClick={() => (weekly ? (setText(spot.name), setLink(spot.link ?? null), setOther(false)) : onSave(spot))}>
                <MapPin size={16} strokeWidth={2.4} {...icon} />
                <span class="spot-chip">{spot.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <form class="who-form" onSubmit={save} noValidate>
        <div class="field spot-in">
          <label class="field-label" for="spot-name">
            {t("spotHint")}
          </label>
          <input id="spot-name" type="text" data-autofocus={before.length > 0 ? undefined : ""} value={text} maxLength={SPOT_MAX} placeholder={t("spotPlaceholder")} autocomplete="off" enterkeyhint="done" onInput={typed} onPaste={paste} />
          {/* (the field keeps the keyboard it has) */}
          {!text && canRead() && (
            <button type="button" class="spot-paste" onMouseDown={(event) => event.preventDefault()} onClick={read}>
              <ClipboardPaste size={18} strokeWidth={2.4} {...icon} />
              {t("spotPaste")}
            </button>
          )}
        </div>
        <div class="spot-says" aria-live="polite">
          {map && (
            <p class="spot-linked">
              <Link2 size={18} strokeWidth={2.4} {...icon} />
              {t("spotLinked")}
              <button type="button" class="link-btn" onClick={() => (setLink(null), setText(name))}>
                {t("spotUnlink")}
              </button>
            </p>
          )}
          <p class="hint">{t(map && !name ? "spotNameIt" : other ? "spotOther" : nothing ? "spotNoPaste" : "spotSeen")}</p>
        </div>
        {weekly ? (
          <div class="pair">
            <button type="submit" class="btn btn-ink btn-lg" disabled={!name}>
              {t("spotWeekly")}
            </button>
            <button type="button" class="btn btn-quiet btn-lg" disabled={!name} onClick={() => onSave(spot, true)}>
              {t("spotThis")}
            </button>
          </div>
        ) : (
          <button type="submit" class="btn btn-ink btn-block btn-lg" disabled={!name}>
            {t(onTicket ? "spotSave" : "spotSaveEarly")}
          </button>
        )}
      </form>
      {eat && (
        <div class="rows">
          <a class="row-btn row-icon" href={eat}>
            <Utensils size={22} strokeWidth={2} {...icon} />
            <span>
              <b>{t("spotEat")}</b>
              <small>{t("spotEatWhy")}</small>
            </span>
            <ChevronRight size={22} strokeWidth={2} {...icon} />
          </a>
        </div>
      )}
      {onClear && (
        <button type="button" class="link-btn center" onClick={onClear}>
          {t(usual ? "spotUsual" : "spotClear")}
        </button>
      )}
    </Sheet>
  );
}
