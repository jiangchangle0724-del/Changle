// The home page's table: eight dishes to tap or to throw, 骰子团子 at its head saying what it hears, 开一桌
// in the middle. A component of its own because it's drawn again for every dish that passes the front
// while it turns, and the rest of the page has no part in that (2026-12-22: it had, and stuttered).
import { RotateCw, Search } from "lucide-preact";
import type { MutableRef } from "preact/hooks";
import { useImperativeHandle, useMemo, useRef, useState } from "preact/hooks";
import type { CuisineId } from "../../engine";
import { dishUrl } from "../art/dish";
import { Chopsticks, Mascot, type Face } from "../art/mascot";
import { dishName, t } from "../i18n";
import { laid } from "../laid";
import { buzz, play } from "../motion";
import { Susan, type How, type SusanHandle } from "./Susan";

/** Dishes on the table at once. */
export const PLATES = 8;

export interface HomeTableHandle {
  /** Foods brought to the table: the new ones take the places of dishes nobody asked for. */
  serve(foods: CuisineId[]): void;
}

const fetched = new Set<CuisineId>();

interface Go {
  label: string;
  disabled: boolean;
  onClick: () => void;
}

export function HomeTable({ picks, onPicks, start, see, handle }: {
  picks: CuisineId[];
  onPicks: (picks: CuisineId[]) => void;
  /** 开一桌. */
  start: Go;
  /** 直接看店, once something is picked. */
  see: Go;
  handle: MutableRef<HomeTableHandle | null>;
}) {
  const all = useMemo(() => [...picks, ...laid(Date.now()).filter((c) => !picks.includes(c))], []);
  const table = useRef<CuisineId[]>(all.slice(0, PLATES));
  const kitchen = useRef<CuisineId[]>(all.slice(PLATES));
  const picked = useRef(picks);
  picked.current = picks;
  const [front, setFront] = useState(0);
  const [state, setState] = useState<"idle" | "turning" | "landed">("idle");
  const susan = useRef<SusanHandle | null>(null);
  const host = useRef<HTMLSpanElement>(null);

  const onFront = (i: number, how: How) => {
    if (how === "set") return;
    setFront(i);
    setState("turning");
    // While it turns by itself, the dish at the far side is taken away and a new one set down.
    if (how !== "thrown") return;
    const far = (i + PLATES / 2) % PLATES;
    const next = kitchen.current.shift();
    if (!next) return;
    kitchen.current.push(table.current[far]);
    table.current = table.current.map((c, k) => (k === far ? next : c));
    ready();
  };
  /** The next few dishes, fetched before they're set down. */
  const ready = () => {
    for (const c of kitchen.current.slice(0, 4)) {
      if (fetched.has(c)) continue;
      fetched.add(c);
      new Image().src = dishUrl(c);
    }
  };
  const onLand = (i: number) => {
    // What stopped in front is what they get: one answer, as asked.
    onPicks([table.current[i]]);
    setState("landed");
    buzz([12, 40, 16]);
    if (host.current) play(host.current, "hop");
  };
  const tap = (i: number) => {
    const c = table.current[i];
    const on = !picked.current.includes(c);
    onPicks(on ? [...picked.current, c] : picked.current.filter((x) => x !== c));
    setState("landed");
    if (on) buzz(8);
  };
  useImperativeHandle(handle, () => ({
    serve: (foods) => {
      const keep = table.current.filter((c) => !foods.includes(c));
      for (const c of foods.filter((c) => !table.current.includes(c))) {
        const out = keep.shift()!;
        table.current = table.current.map((x) => (x === out ? c : x));
        kitchen.current = [...kitchen.current.filter((x) => x !== c), out];
      }
      setState("landed");
      susan.current?.turnTo(table.current.indexOf(foods[0]));
    },
  }), []);

  const names = picks.slice(0, 2).map(dishName).join(t("listSep")) + (picks.length > 2 ? t("andMore", { n: picks.length }) : "");
  const says = state === "turning" ? `${dishName(table.current[front])}?` : picks.length ? t("sayWant", { what: names }) : t("sayHello");
  const face: Face = state === "turning" ? "look" : picks.length ? "yum" : "hi";
  return (
    <section class="stage" aria-label={t("tableLabel")}>
      {/* (Read out when it stops, not for each dish that passes.) */}
      <p class="bubble" key={state === "turning" ? "turning" : says} role={state === "turning" ? undefined : "status"} aria-hidden={state === "turning" ? "true" : undefined}>{says}</p>
      <span class="stage-host" ref={host} aria-hidden="true"><Mascot face={face} /></span>
      <Susan
        loose
        label={t("tableLabel")}
        plates={table.current.map((c, i) => ({ key: `p${i}`, dish: c, label: dishName(c), on: picks.includes(c) }))}
        onPlate={tap}
        onFront={onFront}
        onLand={onLand}
        onHold={ready}
        handle={susan}
        hub={<button type="button" class="start press" disabled={start.disabled} onClick={start.onClick}><strong>{start.label}</strong></button>}
      >
        <Chopsticks />
      </Susan>
      <div class="table-foot">
        <button type="button" class="btn spin-it press" onClick={() => (ready(), susan.current?.spin())}><RotateCw aria-hidden="true" />{t("spinIt")}</button>
        {/* Something picked, and nobody to wait for: its restaurants, one tap away. */}
        {picks.length > 0 && state !== "turning" && (
          <button type="button" class="btn see-places press" disabled={see.disabled} onClick={see.onClick}><Search aria-hidden="true" />{see.label}</button>
        )}
      </div>
    </section>
  );
}
