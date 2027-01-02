// How the game goes, in five pictures and a line each: what a new player needs before the first throw,
// and nothing they don't (the rest is said when it first happens). From the lobby and the menu.
import { useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { GROUPS, GROUP_SPACES, TARGETS, CITY_AT } from "../../engine";
import { CityPoster } from "../art/posters";
import { money, t, tx, type Key } from "../i18n";
import { DiceIcon } from "./icons";
import { FaceRing } from "./Hud";
import { Btn, Sheet } from "./common";
import { targetMore } from "../../room/setup";
import { getState } from "../store";

const pic = (id: string) => (
  <span class="place-pic poster">
    <CityPoster id={id} />
  </span>
);
/** The set the third and fourth pictures show: the first region with three cities. */
const SET = GROUPS.find((g) => GROUP_SPACES[g.id].length === 3)!;
const SET_CITIES = GROUP_SPACES[SET.id].map((at) => CITY_AT[at]!.id);

const PICTURES: ComponentChildren[] = [
  <div class="how-pic how-throw">
    <DiceIcon size={92} />
  </div>,
  <div class="how-pic how-buy">
    {pic("tokyo")}
    <b class="num">-$220</b>
  </div>,
  <div class="how-pic how-rent">
    <FaceRing color={2} size={72} p={null} mood="sad" />
    <span class="how-coins">
      <i />
      <i />
      <i />
    </span>
    <FaceRing color={0} size={72} p={null} mood="happy" />
  </div>,
  <div class="how-pic how-set" style={{ "--g": SET.color }}>
    {SET_CITIES.map((id) => (
      <span key={id}>{pic(id)}</span>
    ))}
    <b>×2</b>
  </div>,
  <div class="how-pic how-win">
    <FaceRing color={0} size={104} p={0.86} mood="happy" />
  </div>,
];

export function HowTo({ onClose }: { onClose: () => void }) {
  const list = useRef<HTMLOListElement>(null);
  const [at, setAt] = useState(0);
  const go = (i: number) => list.current?.children[i]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  const last = at >= PICTURES.length - 1;
  return (
    <Sheet title={t("howTo")} onClose={onClose}>
      <div class="how">
        <ol
          class="how-cards no-pull"
          ref={list}
          onScroll={(e) => {
            const el = e.target as HTMLElement;
            setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
          }}
        >
          {PICTURES.map((p, i) => (
            <li key={i}>
              {p}
              <h3>{t(`how_${i + 1}` as Key)}</h3>
              <p>{t(`howText_${i + 1}` as Key, { amount: money(TARGETS.more + targetMore(getState().view?.settings ?? {})), set: tx(SET.name) })}</p>
            </li>
          ))}
        </ol>
        <p class="how-dots" aria-hidden="true">
          {PICTURES.map((_, i) => (
            <i key={i} class={i === at ? "on" : ""} />
          ))}
        </p>
        <Btn kind="primary" wide onClick={() => (last ? onClose() : go(at + 1))}>
          {last ? t("howDone") : t("howNext")}
        </Btn>
      </div>
    </Sheet>
  );
}
