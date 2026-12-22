// Where to eat, for the home page: an area (then it's in that area and nowhere else), or around the
// phone, and how far from there. Naming an area always means the whole of it (Steve, 2026-12-21: the
// 不限距离 from the time before used to stay on, and Richmond brought up all of Greater Vancouver).
import { useEffect, useRef, useState } from "preact/hooks";
import { NEIGHBOURHOODS, areaOf, type Center, type RangeId } from "../../engine";
import { t } from "../i18n";
import { prefs } from "../prefs";

const inVancouver = (c: Center) => c.lat > 48.9 && c.lat < 49.6 && c.lng > -123.6 && c.lng < -122.2;
/** Around the phone, until it says otherwise: ten minutes by car, about what 附近 means here. */
export const AROUND: RangeId = "drive10";

export interface Where {
  /** An area's English name, or "gps". */
  hood: string;
  gps: Center | null;
  range: RangeId;
  setRange: (r: RangeId) => void;
  /** An area, or "gps"; `then` once that's settled (a position came, or it was already there). */
  pick: (hood: string, then?: () => void) => void;
  /** Where it is, or null while we're still waiting for GPS. */
  center: () => Center | null;
  /** The same for an area or "gps" just picked, waiting for the phone's position if that's what it takes; null: it can't be had. */
  settle: (hood: string) => Promise<Center | null>;
  /** The area it's in, or was before "gps". */
  area: () => Center;
  /** True when GPS was chosen and we don't have a position yet. */
  waiting: boolean;
}

const at = (hood: string): Center | null => {
  const n = areaOf(hood);
  return n ? { lat: n.lat, lng: n.lng, label: n.en } : null;
};

/** `say` shows a message where the page shows them ("" clears it); `error`: it needs something from the person. */
export function useWhere(say: (msg: string, error?: boolean) => void): Where {
  const last = prefs.start;
  const [hood, setHood] = useState<string>(areaOf(last?.center.label)?.en ?? (last && !last.center.label ? "gps" : NEIGHBOURHOODS[0].en));
  // A saved GPS position is wherever the phone was last time: ask for a fresh one instead.
  const [gps, setGps] = useState<Center | null>(null);
  // How far, as chosen last time, but "any distance": that was for that time. A phone from before areas
  // were areas starts with all of its area.
  const kept = last && last.v === 2 && last.range !== "any" ? last.range : null;
  const [range, setRange] = useState<RangeId>(hood === "gps" ? (kept && kept !== "area" ? kept : AROUND) : (kept ?? "area"));
  // What's chosen right now, for answers that arrive later: a GPS fix (or a failure) that lands after
  // someone picked an area must not switch them back.
  const chosen = useRef(hood);
  chosen.current = hood;
  const area = useRef(hood === "gps" ? NEIGHBOURHOODS[0].en : hood);
  if (hood !== "gps") area.current = hood;
  const asking = useRef<Promise<Center | null> | null>(null);

  /** Asks for the phone's position, once at a time. */
  const locate = (): Promise<Center | null> => {
    if (asking.current) return asking.current;
    const missed = (why: "noLocation" | "outsideVancouver") => {
      if (chosen.current !== "gps") return null;
      say(t(why), true);
      setHood(area.current);
      setRange("area");
      return null;
    };
    if (!navigator.geolocation) return Promise.resolve(missed("noLocation"));
    say(t("locating"));
    asking.current = new Promise<Center | null>((done) =>
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          if (!inVancouver(c)) return done(missed("outsideVancouver"));
          say("");
          setGps(c);
          done(c);
        },
        () => done(missed("noLocation")),
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 120_000 },
      ),
    ).finally(() => (asking.current = null));
    return asking.current;
  };

  const pick = (v: string) => {
    chosen.current = v;
    setHood(v);
    if (v === "gps") {
      if (range === "area" || range === "any") setRange(AROUND);
    } else {
      setRange("area");
      say("");
    }
  };

  useEffect(() => {
    if (hood === "gps") void locate();
  }, []);

  return {
    hood,
    gps,
    range,
    setRange,
    pick: (v, then) => {
      pick(v);
      if (v !== "gps" || gps) return then?.();
      void locate().then((c) => c && then?.());
    },
    settle: (v) => {
      pick(v);
      return v === "gps" ? (gps ? Promise.resolve(gps) : locate()) : Promise.resolve(at(v));
    },
    center: () => (hood === "gps" ? gps : at(hood)),
    area: () => at(area.current)!,
    waiting: hood === "gps" && !gps,
  };
}
