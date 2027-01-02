// A space tapped on the board, over the table's lower half (the space lit above it): whose it is and what
// it costs to stop there, the rent as bars that rise with every building, what this team can do about it
// (build here, or ask its owner for it), and then the place itself: its photo, its rule and the real
// thing behind it, hello, the time and the weather there.
import { useEffect } from "preact/hooks";
import { BOARD, CITY_AT, ROUTE_SPACES, canGive, groupAt, ownsSet, potOf, priceOf, rentAt } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { money, spaceName, t, tx } from "../i18n";
import { PlacePic, SetDots, otherName } from "./AskParts";
import { Btn, Sheet, seatName, teamOf } from "./common";
import { DeedActs, mayManage } from "./Deeds";
import { FaceRing } from "./Hud";
import { CityNow, LocalMoney } from "./Local";
import { SheetFrame } from "./Photo";
import { spot } from "./spot";

/** The rents of a place, one bar each, rising: the one in force ringed in gold. */
function Rents({ rents, names, now }: { rents: number[]; names: string[]; now: number | null }) {
  const most = Math.max(...rents);
  return (
    <ol class="rents" style={{ "--n": rents.length }}>
      {rents.map((r, i) => (
        <li key={i} class={i === now ? "now" : ""} style={{ "--h": (0.12 + 0.88 * Math.sqrt(r / most)).toFixed(3) }}>
          <b class="num">{r.toLocaleString("en-CA")}</b>
          <i />
          <span>{names[i]}</span>
        </li>
      ))}
    </ol>
  );
}

export function CitySheet({ v, at, onClose, onWant }: { v: RoomView; at: number; onClose: () => void; onWant?: (at: number) => void }) {
  const s = v.game!.s;
  const sp = BOARD[at];
  const city = CITY_AT[at];
  const deed = s.deeds[at];
  const grp = groupAt(at);
  const owner = deed && deed.owner >= 0 ? deed.owner : null;
  const mine = owner !== null && v.you.seats.includes(owner);
  const seat = v.you.seats.find((x) => !s.ps[x].out);
  // (lit on the board above for as long as the map looks there)
  useEffect(() => spot([at]), [at]);
  const routes = owner !== null ? ROUTE_SPACES.filter((x) => s.deeds[x]!.owner === owner).length : 0;
  const ask = !mine && owner !== null && seat !== undefined && onWant && !s.ps[owner].out && canGive(s, owner, { cash: 0, deeds: [at], cards: [] });
  return (
    <Sheet title={spaceName(at)} onClose={onClose} half tall>
      <div class={`citycard k-${sp.k}`}>
        {deed && (
          <div class="deed-head">
            <PlacePic at={at} />
            <div>
              {otherName(at) && <small class="deed-other">{otherName(at)}</small>}
              {grp !== null && <SetDots v={v} at={at} />}
              <p class="deed-owner">
                {owner !== null ? (
                  <>
                    <FaceRing color={teamOf(v, owner)?.color ?? 0} size={30} p={null} />
                    <b>{mine ? t("deedYours") : t("deedOf", { team: seatName(v, owner) })}</b>
                    <span>{deed.mort ? t("mortNote") : t(mine ? "deedEarn" : "deedStop", { rent: money(rentAt(s, at, 7)) })}</span>
                  </>
                ) : (
                  <>
                    <b>{t("deedFree", { price: money(priceOf(s, at)) })}</b>
                    <LocalMoney city={city?.id} n={priceOf(s, at)} />
                  </>
                )}
              </p>
            </div>
          </div>
        )}
        {city && (
          <Rents
            rents={s.cfg.rents[city.id]}
            names={[t("rentEmpty"), t("rentSet"), "1", "2", "3", "4", t("hotel")]}
            now={owner === null || deed!.mort ? null : deed!.houses > 0 ? deed!.houses + 1 : ownsSet(s, owner, city.group) ? 1 : 0}
          />
        )}
        {sp.k === "route" && <Rents rents={s.cfg.routeRent} names={s.cfg.routeRent.map((_, i) => t("routesN", { n: i + 1 }))} now={owner !== null && routes > 0 ? routes - 1 : null} />}
        {sp.k === "service" && <p class="buy-tip">{t("serviceRent", { a: s.cfg.serviceTimes[0], b: s.cfg.serviceTimes[1] })}</p>}
        {mine && mayManage(v, owner!) && <DeedActs v={v} seat={owner!} at={at} />}
        {ask && (
          <Btn
            kind="primary"
            wide
            onClick={() => {
              onClose();
              onWant!(at);
            }}
          >
            {t("deedAsk", { team: seatName(v, owner!) })}
          </Btn>
        )}
        {city && (
          <>
            <SheetFrame id={city.id} />
            <CityNow city={city.id} />
            <div class="deed-rule">
              <p>
                <b>{tx(city.rule.title)}</b>
                {tx(city.rule.text)}
              </p>
              <p>
                <b>{t("realBasis")}</b>
                {tx(city.basis)}{" "}
                <a href={city.source} target="_blank" rel="noopener noreferrer">
                  {t("source")}
                </a>
              </p>
            </div>
          </>
        )}
        {!deed && <p class="corner-does">{sp.k === "lounge" && s.cfg.pot ? t("potHere", { amount: money(potOf(s)) }) : t(`corner_${sp.k}` as "corner_go")}</p>}
      </div>
    </Sheet>
  );
}
