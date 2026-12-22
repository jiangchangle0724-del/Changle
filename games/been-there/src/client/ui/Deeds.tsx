// A team's cities, the way they're collected: a shelf for each set it has a part of, with every city of
// the set on it, the ones it has in colour, the ones it hasn't a pale outline with the face of whoever
// has them. A full set builds with one button (where the next building goes is worked out: evenly, as
// the rules want); a card tapped opens for the rest: building here, selling, mortgaging. (ui/Assets.tsx
// for this team's own; a rival's, to look at, ui/Game.tsx RivalSheet.)
import { useRef, useState } from "preact/hooks";
import {
  BOARD,
  GROUPS,
  GROUP_SPACES,
  ROUTE_SPACES,
  buildCost,
  canBuild,
  canMortgage,
  canSell,
  groupAt,
  houseCostAt,
  nextBuild,
  ownsSet,
  priceOf,
  rentAt,
  unmortgageCost,
  whyNoBuild,
} from "../../engine";
import type { RoomView } from "../../room/protocol";
import { Lot, tint, type Gone } from "../art/RoundBoard";
import { groupName, money, spaceName, t } from "../i18n";
import { reducedMotion } from "../motion";
import { send } from "../store";
import { PlacePic } from "./AskParts";
import { Btn, seatName, teamOf } from "./common";
import { FaceRing } from "./Hud";
import { spot } from "./spot";

type Manage = "build" | "sell" | "mortgage" | "unmortgage";

/** What stands on each city as this list last drew it: one built since comes up out of the ground in its
 * place, one sold sinks (art/RoundBoard.tsx Lot). With reduced motion it's simply there, or gone. */
function useLots(v: RoomView, seat: number) {
  const s = v.game!.s;
  const kept = useRef<{ map: Map<number, { n: number; from: number; gone?: Gone }>; k: number } | null>(null);
  const mine = s.deeds.flatMap((d, at) => (d && d.owner === seat ? [{ at, n: d.houses }] : []));
  kept.current ??= { map: new Map(mine.map(({ at, n }) => [at, { n, from: n }])), k: 0 };
  const lot = kept.current;
  const still = reducedMotion();
  for (const { at, n } of mine) {
    const was = lot.map.get(at) ?? { n: 0, from: 0 };
    if (n === was.n) continue;
    lot.map.set(at, {
      n,
      from: still ? n : n > was.n ? was.n : was.n >= 5 && n > 0 ? 0 : n,
      gone: n < was.n && !still ? { was: was.n, n, key: ++lot.k } : undefined,
    });
  }
  return lot.map;
}

/** Whether team `seat` may manage its cities just now: its own turn, before the throw or at the end. */
export function mayManage(v: RoomView, seat: number): "all" | "debt" | null {
  const pd = v.game!.s.pending;
  if (!pd || !("who" in pd) || pd.who !== seat || !v.you.seats.includes(seat)) return null;
  return pd.k === "debt" ? "debt" : pd.k === "roll" || pd.k === "end" ? "all" : null;
}

/** What team `seat` can do with a place of its own just now: build here, sell, mortgage, pay it off; or
 * why nothing. */
export function DeedActs({ v, seat, at }: { v: RoomView; seat: number; at: number }) {
  const s = v.game!.s;
  const d = s.deeds[at]!;
  const may = mayManage(v, seat);
  const manage = (k: Manage) => {
    spot([at]);
    send({ t: "manage", k, at, seat });
  };
  const acts = may
    ? [
        may === "all" && canBuild(s, seat, at) && (
          <Btn key="b" onClick={() => manage("build")}>
            {t("buildHere", { cost: money(buildCost(s, at)) })}
          </Btn>
        ),
        canSell(s, seat, at) && (
          <Btn key="s" onClick={() => manage("sell")}>
            {t("sell", { cost: money(Math.round(houseCostAt(s, at) / 2)) })}
          </Btn>
        ),
        canMortgage(s, seat, at) && (
          <Btn key="m" onClick={() => manage("mortgage")}>
            {t("mortgage", { amount: money(priceOf(s, at) / 2) })}
          </Btn>
        ),
        may === "all" && d.mort && (
          <Btn key="u" disabled={s.ps[seat].cash < unmortgageCost(s, at)} onClick={() => manage("unmortgage")}>
            {t("unmortgage", { amount: money(unmortgageCost(s, at)) })}
          </Btn>
        ),
      ].filter(Boolean)
    : [];
  return acts.length > 0 ? <div class="choices deed-acts">{acts}</div> : <p class="hint">{may ? t("nothingHere") : t("onlyYourTurn")}</p>;
}

/** `onWant`: ask the team that has this city for it (the trade sheet opens with it on the table). */
export function Deeds({ v, seat, onWant }: { v: RoomView; seat: number; onWant?: (at: number) => void }) {
  const g = v.game!;
  const s = g.s;
  const me = s.ps[seat];
  const own = v.you.seats.includes(seat);
  const may = mayManage(v, seat);
  const lots = useLots(v, seat);
  const [open, setOpen] = useState<number | null>(null);
  const manage = (k: Manage, at: number) => {
    spot([at]);
    send({ t: "manage", k, at, seat });
  };
  const has = (at: number) => s.deeds[at]!.owner === seat;
  const shelves = GROUPS.map((grp) => ({ grp, spaces: GROUP_SPACES[grp.id], n: GROUP_SPACES[grp.id].filter(has).length, full: ownsSet(s, seat, grp.id) }))
    .filter((x) => x.n > 0)
    // (full sets first, then the ones nearest to it)
    .sort((a, b) => Number(b.full) - Number(a.full) || a.spaces.length - a.n - (b.spaces.length - b.n) || a.grp.id - b.grp.id);
  const others = s.deeds.flatMap((d, at) => (d && d.owner === seat && groupAt(at) === null ? [at] : []));
  const routes = others.filter((at) => ROUTE_SPACES.includes(at));
  const services = others.filter((at) => !ROUTE_SPACES.includes(at));

  /** One place's card: what it is, what it brings in, what stands on it. */
  const card = (at: number) => {
    const d = s.deeds[at]!;
    const mine = has(at);
    const holder = d.owner >= 0 && !mine ? d.owner : null;
    const l = mine ? lots.get(at) : undefined;
    const grp = groupAt(at);
    const color = grp !== null ? GROUPS.find((x) => x.id === grp)!.color : null;
    return (
      <li key={at} class={`deed${mine ? "" : " missing"}${d.mort && mine ? " mort" : ""}`}>
        <button
          type="button"
          aria-pressed={mine && own ? open === at : undefined}
          aria-label={`${spaceName(at)}${holder !== null ? ` · ${seatName(v, holder)}` : ""}`}
          onClick={() => {
            spot([at]);
            if (mine && own) setOpen(open === at ? null : at);
          }}
        >
          <span class="deed-pic">
            <PlacePic at={at} />
            {mine && d.houses > 0 && l && (
              <Lot at={at} n={d.houses} from={l.from} gone={l.gone} color={color ? tint(color, 0.45) : undefined} />
            )}
            {mine && d.houses === 0 && l?.gone && <Lot at={at} n={0} from={0} gone={l.gone} color={color ? tint(color, 0.45) : undefined} />}
            {holder !== null && <FaceRing color={teamOf(v, holder)?.color ?? 0} size={30} p={null} />}
          </span>
          <b>{spaceName(at)}</b>
          <small class={mine && !d.mort ? "num" : ""}>
            {!mine ? (holder !== null ? seatName(v, holder) : money(priceOf(s, at))) : d.mort ? t("mortgaged") : t("rentShort", { rent: money(rentAt(s, at, 7)) })}
          </small>
        </button>
      </li>
    );
  };

  /** What can be done with the card that's open, under its shelf. */
  const drawer = (spaces: number[]) => {
    if (open === null || !spaces.includes(open) || !has(open) || !own) return null;
    const d = s.deeds[open]!;
    return (
      <div class="deed-open" key={open}>
        <p>
          <b>{spaceName(open)}</b>
          <span>{d.mort ? t("mortNote") : d.houses === 5 ? t("hotel") : d.houses > 0 ? t("houses", { n: d.houses }) : t("rentNow", { rent: money(rentAt(s, open, 7)) })}</span>
        </p>
        <DeedActs v={v} seat={seat} at={open} />
      </div>
    );
  };

  return (
    <div class="deeds">
      {shelves.map(({ grp, spaces, n, full }) => {
        const next = own && may === "all" ? nextBuild(s, seat, grp.id) : null;
        const why = own && may === "all" && full ? whyNoBuild(s, seat, grp.id) : null;
        const missing = spaces.filter((at) => !has(at));
        // (one city short, and a team has it: it can be asked for)
        const want = own && !full && onWant && missing.length === 1 && s.deeds[missing[0]]!.owner >= 0 && !me.out ? missing[0] : null;
        return (
          <section key={grp.id} class={`shelf${full ? " full" : ""}`} style={{ "--g": grp.color }}>
            <header>
              <span class="set-name">{groupName(grp.id)}</span>
              <span class="shelf-n num">
                {n}/{spaces.length}
              </span>
              {full ? (
                <em>{t("setFull")}</em>
              ) : want !== null ? (
                <Btn class="slim" title={spaceName(want)} onClick={() => onWant!(want)}>
                  {t("askFor")}
                </Btn>
              ) : (
                own && missing.length === 1 && <em class="soon">{t("oneMissing")}</em>
              )}
            </header>
            <ul>{spaces.map(card)}</ul>
            {drawer(spaces)}
            {next !== null && (
              <Btn kind="primary" wide class="build-next" onClick={() => manage("build", next)}>
                <span class="two">
                  <span>{t("buildNext", { cost: money(buildCost(s, next)) })}</span>
                  <small>{s.deeds[next]!.houses === 4 ? t("buildHotelAt", { space: spaceName(next) }) : t("buildAt", { space: spaceName(next) })}</small>
                </span>
              </Btn>
            )}
            {why && <p class="hint shelf-why">{why.why === "cash" ? t("whyCash", { amount: money(why.short) }) : t(`why_${why.why}` as const)}</p>}
            {full && own && !may && <p class="hint shelf-why">{t("buildYourTurn")}</p>}
          </section>
        );
      })}
      {(
        [
          ["route", routes, ROUTE_SPACES.length],
          ["service", services, BOARD.filter((x) => x.k === "service").length],
        ] as const
      ).map(
        ([k, spaces, all]) =>
          spaces.length > 0 && (
            <section key={k} class={`shelf k-${k}`}>
              <header>
                <span class="set-name">{t(`shelf_${k}` as const)}</span>
                <span class="shelf-n num">
                  {spaces.length}/{all}
                </span>
                <em class="soon">{t(`shelfNote_${k}` as const)}</em>
              </header>
              <ul>{spaces.map(card)}</ul>
              {drawer(spaces)}
            </section>
          ),
      )}
    </div>
  );
}
