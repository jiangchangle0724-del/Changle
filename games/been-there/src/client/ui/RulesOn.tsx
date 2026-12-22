// The cities' rules in force (lasting.ts), where there's room to say all of it: on a phone in the sheet
// the small chips under the wallet open (ui/Hud.tsx InForce), on the big screen a line of its column.
import type { RoomView } from "../../room/protocol";
import { t, tx } from "../i18n";
import { hostOf, seatName } from "./common";
import { rulesOn, type RuleOn } from "./lasting";
import { currentNews, newsTag } from "./News";
import { WorldIcon } from "./World";
import { currentWorld } from "./worldText";

/** A die nobody counts, a typhoon, a price cut in half. */
export function RuleIcon({ city }: { city: RuleOn["city"]["id"] }) {
  const common = { class: `rule-icon ri-${city}`, viewBox: "0 0 24 24", "aria-hidden": "true" as const };
  if (city === "mexicocity")
    return (
      <svg {...common}>
        <rect x="4.5" y="4.5" width="15" height="15" rx="4" />
        <path d="M9 9h.01M12 12h.01M15 15h.01" class="ri-pips" />
        <path d="M3 21L21 3" class="ri-no" />
      </svg>
    );
  if (city === "hongkong")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="2.4" />
        <path d="M14.2 5.2A7 7 0 0 0 5 12M9.8 18.8A7 7 0 0 0 19 12M14.2 5.2L20 4M9.8 18.8L4 20" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M4 11.5L12 5l8 6.5M6.5 10v9h11v-9" />
      <path d="M9.5 17l5-5.5" class="ri-no" />
    </svg>
  );
}

export function RulesNow({ v }: { v: RoomView }) {
  return (
    <>
      {rulesOn(v.game!.s).map(({ city, by, does }) => (
        <article class="news rule-now" key={city.id}>
          <p class="pass-strip">
            <span>{tx(city.name)}</span>
            <span>{t("onUntil", { team: seatName(v, by) })}</span>
          </p>
          <div class="news-body">
            <h3>
              {tx(city.rule.title)} <b class="news-tag">{does}</b>
            </h3>
            <p class="news-rule">{tx(city.rule.text)}</p>
            <p class="news-fact">
              {tx(city.basis)}{" "}
              <a href={city.source} target="_blank" rel="noopener noreferrer">
                {t("triviaSource")} · {hostOf(city.source)}
              </a>
            </p>
          </div>
        </article>
      ))}
    </>
  );
}

/**
 * The big screen: the cities' rules that are on, big enough for the sofa, one with whose turn ends it, several
 * a few words each. The world event and the travel news have a card of their own under these, and wait
 * here (`.also`) in a few words for when the column has no room for it (ui/Fit.tsx, tv.css).
 */
export function TvOn({ v }: { v: RoomView }) {
  const s = v.game!.s;
  const rules = rulesOn(s);
  const world = currentWorld(s);
  const news = currentNews(s);
  if (!rules.length && !world && !news) return null;
  return (
    <ul class={`tv-on${rules.length > 1 ? " many" : ""}${rules.length ? "" : " also"}`}>
      {rules.map(({ city, by, does }) => (
        <li key={city.id}>
          <RuleIcon city={city.id} />
          <b>{does}</b>
          <span>{t("onUntil", { team: seatName(v, by) })}</span>
        </li>
      ))}
      {world && (
        <li class="also" key={world.item.id}>
          <WorldIcon id={world.item.id} />
          <b>{tx(world.item.title)}</b>
        </li>
      )}
      {news && (
        <li class="also" key={news.item.id}>
          <b>
            {tx(news.item.title)} {newsTag(news.item)}
          </b>
        </li>
      )}
    </ul>
  );
}
