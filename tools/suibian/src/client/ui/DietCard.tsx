// My diet card: allergies (two levels), anything else typed in, halal, vegetarian, budget.
import { Check, X } from "lucide-preact";
import { useState } from "preact/hooks";
import { ALLERGENS, BUDGETS, MAX_CUSTOM, MAX_CUSTOM_LENGTH, NO_LIMITS, type AllergenId, type AllergyLevel, type Limits } from "../../engine";
import { CUSTOM_SUGGESTIONS, getLang, t, tx } from "../i18n";
import { Btn } from "./common";

export function DietCard({ initial, onDone, saved }: { initial: Limits | null; onDone: (l: Limits) => void; saved?: boolean }) {
  const [l, setL] = useState<Limits>(initial ? { ...NO_LIMITS, ...initial, custom: initial.custom ?? [] } : NO_LIMITS);
  const [typed, setTyped] = useState("");
  // Two plain questions, each a tap that says yes or takes it back (Steve, 2026-12-03, from Codex's
  // review: no more counting taps): what don't you eat, then which of those is a severe allergy.
  const toggle = (a: AllergenId) => {
    const allergies = { ...l.allergies };
    if (allergies[a]) delete allergies[a];
    else allergies[a] = "avoid";
    setL({ ...l, allergies });
  };
  const severe = (a: AllergenId) => setL({ ...l, allergies: { ...l.allergies, [a]: l.allergies[a] === "severe" ? "avoid" : "severe" } });
  const has = (name: string) => l.custom.some((c) => c.name.toLowerCase() === name.toLowerCase());
  const add = (raw: string) => {
    const name = raw.replace(/\s+/g, " ").trim().slice(0, MAX_CUSTOM_LENGTH);
    if (name && !has(name) && l.custom.length < MAX_CUSTOM) setL({ ...l, custom: [...l.custom, { name, level: "avoid" }] });
    setTyped("");
  };
  const remove = (name: string) => setL({ ...l, custom: l.custom.filter((c) => c.name !== name) });
  const severeCustom = (name: string) =>
    setL({ ...l, custom: l.custom.map((c) => (c.name === name ? { ...c, level: (c.level === "severe" ? "avoid" : "severe") as AllergyLevel } : c)) });
  const chosen = (Object.keys(ALLERGENS) as AllergenId[]).filter((a) => l.allergies[a]);
  const empty = !Object.keys(l.allergies).length && !l.custom.length && !l.halal && !l.vegetarian && !l.budget;
  const levelText = (level: AllergyLevel) => t(level === "severe" ? "levelSevere" : "levelAvoid");
  return (
    <section class="diet">
      <h2>{t("dietCard")}</h2>
      <p class="muted small">{t("dietPrivate")}</p>
      <section class="card">
        <h3>{t("allergies")}</h3>
        <p class="muted small">{t("levelHint")}</p>
        <div class="chips">
          {(Object.keys(ALLERGENS) as AllergenId[]).map((a) => {
            const on = !!l.allergies[a];
            return (
              <button key={a} type="button" class={`chip press${on ? " avoid" : ""}`} data-allergen={a} aria-pressed={on} onClick={() => toggle(a)}>
                {on && <Check aria-hidden="true" />}
                {tx(ALLERGENS[a])}
              </button>
            );
          })}
        </div>
      </section>
      <section class="card">
        <h3>{t("custom")}</h3>
        <p class="muted small">{t("customHint")}</p>
        {l.custom.length > 0 && (
          <div class="chips">
            {l.custom.map((c) => (
              <button key={c.name} type="button" class="chip press avoid" data-custom={c.name} aria-label={t("removeItem", { name: c.name })} onClick={() => remove(c.name)}>
                {c.name}
                <X aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        {l.custom.length < MAX_CUSTOM && (
          <>
            <form
              class="joinrow"
              onSubmit={(e) => {
                e.preventDefault();
                add(typed);
              }}
            >
              <input
                value={typed}
                maxLength={MAX_CUSTOM_LENGTH}
                placeholder={t("customPlaceholder")}
                aria-label={t("custom")}
                onInput={(e) => setTyped((e.target as HTMLInputElement).value)}
              />
              <Btn disabled={!typed.trim()} onClick={() => add(typed)}>
                {t("customAdd")}
              </Btn>
            </form>
            <div class="chips">
              {CUSTOM_SUGGESTIONS[getLang()]
                .filter((s) => !has(s))
                .map((s) => (
                  <button key={s} type="button" class="chip press suggest" onClick={() => add(s)}>
                    + {s}
                  </button>
                ))}
            </div>
          </>
        )}
      </section>
      {(chosen.length > 0 || l.custom.length > 0) && (
        // Only what you picked above, so the second question stays short.
        <section class="card severe-ask">
          <h3>{t("severeAsk")}</h3>
          <p class="muted small">{t("severeHint")}</p>
          <div class="chips">
            {chosen.map((a) => {
              const on = l.allergies[a] === "severe";
              return (
                <button key={a} type="button" class={`chip press${on ? " severe" : ""}`} data-severe={a} aria-pressed={on} onClick={() => severe(a)}>
                  {tx(ALLERGENS[a])}
                  {on && <small> · {levelText("severe")}</small>}
                </button>
              );
            })}
            {l.custom.map((c) => {
              const on = c.level === "severe";
              return (
                <button key={c.name} type="button" class={`chip press${on ? " severe" : ""}`} data-severe-custom={c.name} aria-pressed={on} onClick={() => severeCustom(c.name)}>
                  {c.name}
                  {on && <small> · {levelText("severe")}</small>}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <section class="card">
        <div class="toggles">
          {/* iOS rows, each with a switch at its end (Steve, 2026-12-02: Apple's style). */}
          <label class={`check${l.halal ? " selected" : ""}`}>
            <span>{t("halal")}</span>
            <input type="checkbox" checked={l.halal} onChange={(e) => setL({ ...l, halal: (e.target as HTMLInputElement).checked })} />
            <span class="switch" aria-hidden="true" />
          </label>
          <label class={`check${l.vegetarian ? " selected" : ""}`}>
            <span>{t("vegetarian")}</span>
            <input type="checkbox" checked={l.vegetarian} onChange={(e) => setL({ ...l, vegetarian: (e.target as HTMLInputElement).checked })} />
            <span class="switch" aria-hidden="true" />
          </label>
        </div>
      </section>
      <section class="card">
        <h3>{t("budget")}</h3>
        <div class="seg">
          {BUDGETS.map((b) => (
            <button class="press" key={b} type="button" aria-pressed={l.budget === b} onClick={() => setL({ ...l, budget: b })}>
              {b ? `$${b}` : t("budgetAny")}
            </button>
          ))}
        </div>
      </section>
      <Btn kind="primary" wide onClick={() => onDone(l)}>
        {empty ? t("nothingToAvoid") : t("saveCard")}
      </Btn>
      {saved && <p class="muted small center">{t("dietSaved")}</p>}
    </section>
  );
}
