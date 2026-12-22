import { useState, type ReactNode } from "react";
import type { Lang } from "../../i18n";
import { seatColor } from "../../account/Avatar";
import { ART } from "../../lib/art";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Guest } from "./Guest";
import "./tv-set.css";

/** as many as fit in front of it */
const MOST = 7;
const SET = `${ART}/tv/set.webp`;
const glassOf = (lang: Lang) => `${ART}/tv/lobby-${lang}.webp`;

let warm: HTMLImageElement[] = [];
/** Both pictures ahead of the sheet: a finger is on its button, or the host has had the table a while. */
export function warmTv(lang: Lang) {
  if (warm.length) return;
  warm = [SET, glassOf(lang)].map((src) => Object.assign(new Image(), { src }));
}

/**
 * A TV and the people of one table. While it waits it shows what a big screen shows, its own code (the
 * picture: scripts/tv_set_shots.py), and they stand in front of it; `on`: they jump in, one after another.
 * The TV is drawn by scripts/art/telly.py. `children`: something else in its place (the camera).
 */
export function TvSet({ seats, host, on, small, children }: { seats: SeatView[]; host: string; on: boolean; /** out of the way of a keyboard */ small?: boolean; children?: ReactNode }) {
  const { lang } = useStore();
  // (until the set itself is there, its glass would hang in the air: they stand and wait for it)
  const [come, setCome] = useState(false);
  const here = seats.filter((s) => s.on && !s.watch).slice(0, MOST);
  const row = (where: "out" | "in") => (
    <span className={`tv-set-${where}`} style={{ ["--n" as string]: here.length }}>
      {here.map((s, i) => (
        <span key={s.id} style={{ ["--i" as string]: i }}>
          {/* (outside, they look at it: the ones on the left to the right) */}
          <Guest c={seatColor(s)} hat={s.h} crown={s.id === host} mood={where === "in" ? "cheer" : here.length < 2 ? "idle" : i < (here.length - 1) / 2 ? "right" : i > (here.length - 1) / 2 ? "left" : "idle"} />
        </span>
      ))}
    </span>
  );
  return (
    <div className="tv-set" data-on={on || undefined} data-small={small || undefined} aria-hidden={children ? undefined : true}>
      {children ?? (
        <>
          <span className="tv-set-box" data-late={!come || undefined}>
            <img ref={(el) => void (el?.complete && el.naturalWidth && setCome(true))} src={SET} alt="" width={720} height={676} draggable={false} onLoad={() => setCome(true)} />
            <span className="tv-set-glass">
              <img src={glassOf(lang)} alt="" width={640} height={360} draggable={false} />
              {on && row("in")}
            </span>
          </span>
          {row("out")}
        </>
      )}
    </div>
  );
}
