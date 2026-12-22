// This team's things, in a sheet: its cities on their shelves (ui/Deeds.tsx), the cards it holds, its
// passport, and what else is on it (a permit, a policy, jet lag).
import { CITIES, GROUPS } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { PassportBook } from "../art/Passport";
import { cardById, getLang, t, tx } from "../i18n";
import { GroupIcon } from "./common";
import { Deeds } from "./Deeds";

export function Assets({ v, seat, onWant }: { v: RoomView; seat: number; onWant?: (at: number) => void }) {
  const s = v.game!.s;
  const me = s.ps[seat];
  const none = !s.deeds.some((d) => d && d.owner === seat);
  const regions = GROUPS.map((grp) => ({ grp, got: me.stamps.some((id) => CITIES.find((c) => c.id === id)?.group === grp.id) }));
  const notes = [me.permits > 0 && t("permits", { n: me.permits }), me.policy && t("policyHeld"), me.jetlag && t("jetlag")].filter(Boolean);
  return (
    <div class="assets">
      {none ? <p class="none-yet">{t("noCities")}</p> : <Deeds v={v} seat={seat} onWant={onWant} />}
      {me.keep.length > 0 && (
        <section class="held">
          <h3>{t("cards")}</h3>
          <ul>
            {me.keep.map((id, i) => {
              const c = cardById(id);
              return (
                <li key={i}>
                  <b>{c ? tx(c.title) : id}</b>
                  {c && <span>{tx(c.text)}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {notes.length > 0 && <p class="assets-notes">{notes.join(" · ")}</p>}
      <section class="held">
        <h3>
          {t("passport")}
          <small>{t("stampsOf", { n: regions.filter((x) => x.got).length })}</small>
        </h3>
        <p class="stamps">
          {regions.map(({ grp, got }) => (
            <span key={grp.id} class={got ? "got" : ""} title={tx(grp.name)}>
              <GroupIcon group={grp.id} size={18} />
            </span>
          ))}
        </p>
        <PassportBook ids={me.stamps} lang={getLang()} empty={t("passportEmpty")} />
      </section>
    </div>
  );
}
