// 推广 (T179, src/server/top.ts), for the site's owner: every good a shop has at the top of home or under goods like it, from
// today on, what came of it, and taking one down. (What a shop sees and does of it: MyTop.tsx.) Nothing promoted: one line at
// the foot of the page.
import { useState } from "preact/hooks";
import type { PromosPage } from "../../api";
import { BASE } from "../../base";
import { SPOTS } from "../../engine/top";
import { ApiFail, dropPromo, photoUrl } from "../api";
import { said, slotDayWords, t } from "../i18n";

const SHOWN = 6;

export function Promos({ page, onPage }: { page: PromosPage; onPage: (page: PromosPage) => void }) {
  const [asking, setAsking] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { goods, today } = page;
  const on = (place: PromosPage["goods"][number]["place"]) => goods.filter((one) => one.place === place && one.days.includes(today)).length;
  // (what's there today first, those most opened first)
  const sorted = [...goods].sort((a, b) => Number(b.days.includes(today)) - Number(a.days.includes(today)) || b.opened - a.opened || b.seen - a.seen);
  async function drop({ place, offerId, name }: PromosPage["goods"][number]) {
    setBusy(true);
    setProblem(null);
    try {
      onPage(await dropPromo(place, offerId, name));
      setAsking(null);
    } catch (e) {
      setProblem(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"));
    }
    setBusy(false);
  }
  return (
    <section class="panel" aria-labelledby="ads-title">
      <h2 class="panel-title" id="ads-title">
        {t("adsTitle")} <span class="home-count">{goods.length}</span>
      </h2>
      <p class="hint">{t("adsToday", { n: on("home"), of: SPOTS, m: on("near") })}</p>
      <ul class="up-list">
        {sorted.slice(0, all ? sorted.length : SHOWN).map((one) => {
          const key = `${one.place}\n${one.offerId}\n${one.name}`;
          const first = one.days[0];
          return (
            <li key={key} class="up-one">
              <a class="good-pic" href={`${BASE}/t/${one.offerId}/${one.itemId}`} aria-label={said(one.name)}>
                {one.photo ? <img src={photoUrl(one.photo, true)} alt="" loading="lazy" decoding="async" /> : null}
              </a>
              <div class="up-said">
                <strong>{said(one.name)}</strong>
                <span class="hint">
                  {said(one.shop.name)} · {t(one.place === "home" ? "adsHome" : "adsNear")} · {first === today ? t("adsDays", { n: one.days.length }) : t("adsFrom", { day: slotDayWords(first, today).date, n: one.days.length })}
                </span>
                <span class="up-numbers">{t("upNumbers", { seen: one.seen, opened: one.opened, sold: one.sold })}</span>
                {asking === key ? (
                  <span class="row">
                    <button type="button" class="btn btn-quiet btn-sm" disabled={busy} aria-busy={busy ? "true" : undefined} onClick={() => void drop(one)}>
                      {t("upTakeSure")}
                    </button>
                    <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => setAsking(null)}>
                      {t("upKeep")}
                    </button>
                  </span>
                ) : (
                  <button type="button" class="link-btn" onClick={() => setAsking(key)}>
                    {t("upTake")}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!all && goods.length > SHOWN && (
        <button type="button" class="link-btn" onClick={() => setAll(true)}>
          {t("upAll", { n: goods.length })}
        </button>
      )}
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
      <p class="hint">{t("upCounted")}</p>
    </section>
  );
}
