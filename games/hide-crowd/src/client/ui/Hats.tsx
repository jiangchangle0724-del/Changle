// 闯关's hats: a place got through (all eight of its levels) gives your 团子 the hat that goes with it. It wears
// it everywhere from then on: on the map, in friends' rooms, over the crowd and on the big screen (the room
// tells everyone: dango.ts's hatOf). dango.ts draws them; client/levels.ts says which are yours.
import { ARENAS } from "../../engine";
import { CHAPTER } from "../../room/levels";
import { HATS, type Hat } from "../dango";
import { t } from "../i18n";
import { hatName, toHat, type Records } from "../levels";
import { Icon } from "./chrome";
import { Dango } from "./Dango";

/** what a 团子 can put on: the one it has on now, and a way to change it (0: none) */
export interface Wardrobe {
  hat: Hat;
  wear: (hat: Hat) => void;
}

/** A chapter's hat, on its picture: asleep under it until it's yours, with how many levels are through. A tap shows all four. */
export function HatChip(props: { hat: Exclude<Hat, 0>; on: boolean; records: Records; seat: number; onOpen: () => void }) {
  const { hat, on } = props;
  const left = toHat(props.records, hat);
  return (
    <button type="button" class={`hat-chip${left ? " is-shut" : ""}${on ? " is-on" : ""}`} aria-label={left ? t("hatChipShut", { hat: hatName(hat), n: left }) : hatName(hat)} onClick={props.onOpen}>
      <Dango seat={props.seat} mood={left ? "asleep" : "happy"} hat={hat} />
      {left ? (
        <b class="tabular">
          {CHAPTER - left}/{CHAPTER}
        </b>
      ) : (
        on && (
          <i>
            <Icon name="check" size={14} />
          </i>
        )
      )}
    </button>
  );
}

/** All four: a tap puts one of yours on, another takes it off; the others say what's still to be got through. */
export function HatRack(props: Wardrobe & { records: Records; seat: number }) {
  return (
    <>
      <p class="sheet-text">{t("hatsWhy")}</p>
      <ul class="hat-rack">
        {HATS.map((hat, chapter) => {
          const left = toHat(props.records, hat);
          const on = props.hat === hat;
          return (
            <li key={hat}>
              <button type="button" class={`hat-card${left ? " is-shut" : ""}${on ? " is-on" : ""}`} disabled={left > 0} {...(left ? {} : { "aria-pressed": on })} onClick={() => props.wear(on ? 0 : hat)}>
                <Dango seat={props.seat} mood={left ? "asleep" : "happy"} hat={hat} />
                <strong>{hatName(hat)}</strong>
                <small>
                  {left ? (
                    <>
                      {t(ARENAS[chapter])}
                      <br />
                      {t("hatToGo", { n: left })}
                    </>
                  ) : (
                    t(on ? "hatOff" : "hatWear")
                  )}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
