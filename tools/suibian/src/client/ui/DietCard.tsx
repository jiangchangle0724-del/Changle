// My diet card, as a sheet: what I don't eat, which of those is a severe allergy, halal, vegetarian,
// and what I'd spend. Most people never open it: 都能吃 is one tap at the table (2026-12-21).
import { Check, X } from "lucide-preact";
import { useRef, useState } from "preact/hooks";
import { ALLERGENS, BUDGETS, MAX_CUSTOM, MAX_CUSTOM_LENGTH, NO_LIMITS, noLimits, type AllergenId, type AllergyLevel, type Limits } from "../../engine";
import { CUSTOM_SUGGESTIONS, getLang, t, tx } from "../i18n";
import { Btn, allergenWord, foodWord } from "./common";
import { Sheet } from "./Sheet";

export const nothing = (l: Limits | null | undefined) => !l || noLimits(l);

/** My card in a few words, for me: "不吃花生、香菜 · 清真 · $35 以内". */
export function dietWords(l: Limits | null): string {
  if (!l || nothing(l)) return t("nothingToAvoid");
  const foods = [...(Object.keys(l.allergies) as AllergenId[]).map(allergenWord), ...l.custom.map((c) => foodWord(c.name))];
  return [
    foods.length ? t("dontEat", { what: foods.slice(0, 2).join(t("listSep")) + (foods.length > 2 ? t("andMore", { n: foods.length }) : "") }) : "",
    l.halal ? t("halalShort") : "",
    l.vegetarian ? t("vegetarian") : "",
    l.budget ? t("budgetUpTo", { n: l.budget }) : "",
  ].filter(Boolean).join(" · ");
}

export function DietSheet({ initial, onDone, close, saved }: { initial: Limits | null; onDone: (l: Limits) => void; close: () => void; saved?: boolean }) {
  const [l, setL] = useState<Limits>(initial ? { ...NO_LIMITS, ...initial, custom: initial.custom ?? [] } : NO_LIMITS);
  const [typed, setTyped] = useState("");
  const leave = useRef<(() => void) | null>(null);
  // Two plain questions, each a tap that says yes or takes it back (Steve, 2026-12-03): what don't you
  // eat, then which of those is a severe allergy.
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
  const done = () => {
    // What was typed and not added yet counts too.
    const name = typed.replace(/\s+/g, " ").trim().slice(0, MAX_CUSTOM_LENGTH);
    onDone(name && !has(name) && l.custom.length < MAX_CUSTOM ? { ...l, custom: [...l.custom, { name, level: "avoid" }] } : l);
    leave.current?.();
  };
  return (
    <Sheet title={t("dietCard")} class="diet" close={close} leave={leave} foot={<Btn kind="primary" wide class="diet-done" onClick={done}>{t(nothing(l) && !typed.trim() ? "nothingToAvoid" : "done")}</Btn>}>
      <p class="muted small center">{t("dietPrivate")}</p>
      <section>
        <h3>{t("allergies")}</h3>
        <div class="chips">
          {(Object.keys(ALLERGENS) as AllergenId[]).map((a) => {
            const on = !!l.allergies[a];
            return (
              <button key={a} type="button" class={`chip press${on ? " on" : ""}`} data-allergen={a} aria-pressed={on} onClick={() => toggle(a)}>
                {on && <Check aria-hidden="true" />}
                {tx(ALLERGENS[a])}
              </button>
            );
          })}
          {l.custom.map((c) => (
            <button key={c.name} type="button" class="chip press on" data-custom={c.name} aria-label={t("removeItem", { name: c.name })} onClick={() => remove(c.name)}>
              {c.name}
              <X aria-hidden="true" />
            </button>
          ))}
          {l.custom.length < MAX_CUSTOM && CUSTOM_SUGGESTIONS[getLang()].filter((s) => !has(s)).map((s) => (
            <button key={s} type="button" class="chip press suggest" onClick={() => add(s)}>{s}</button>
          ))}
        </div>
        {l.custom.length < MAX_CUSTOM && (
          <form
            class="add-row"
            onSubmit={(e) => {
              e.preventDefault();
              add(typed);
            }}
          >
            <input value={typed} maxLength={MAX_CUSTOM_LENGTH} enterKeyHint="done" placeholder={t("customPlaceholder")} aria-label={t("custom")} onInput={(e) => setTyped((e.target as HTMLInputElement).value)} />
            {typed.trim() && <Btn onClick={() => add(typed)}>{t("customAdd")}</Btn>}
          </form>
        )}
      </section>
      {(chosen.length > 0 || l.custom.length > 0) && (
        // Only what you picked above, so the second question stays short.
        <section class="severe-ask">
          <h3>{t("severeAsk")}</h3>
          <p class="muted small">{t("severeHint")}</p>
          <div class="chips">
            {chosen.map((a) => {
              const on = l.allergies[a] === "severe";
              return (
                <button key={a} type="button" class={`chip press${on ? " severe" : ""}`} data-severe={a} aria-pressed={on} onClick={() => severe(a)}>
                  {on && <Check aria-hidden="true" />}{tx(ALLERGENS[a])}
                </button>
              );
            })}
            {l.custom.map((c) => {
              const on = c.level === "severe";
              return (
                <button key={c.name} type="button" class={`chip press${on ? " severe" : ""}`} data-severe-custom={c.name} aria-pressed={on} onClick={() => severeCustom(c.name)}>
                  {on && <Check aria-hidden="true" />}{c.name}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <section class="toggles">
        {/* iOS rows, each with a switch at its end (Steve, 2026-12-02: Apple's style). */}
        <label class="check">
          <span>{t("halal")}</span>
          <input type="checkbox" checked={l.halal} onChange={(e) => setL({ ...l, halal: (e.target as HTMLInputElement).checked })} />
          <span class="switch" aria-hidden="true" />
        </label>
        <label class="check">
          <span>{t("vegetarian")}</span>
          <input type="checkbox" checked={l.vegetarian} onChange={(e) => setL({ ...l, vegetarian: (e.target as HTMLInputElement).checked })} />
          <span class="switch" aria-hidden="true" />
        </label>
      </section>
      <section>
        <h3>{t("budget")}</h3>
        <div class="budgets">
          {/* One said in a line ("人均30以内") is among them. */}
          {[...new Set([...BUDGETS, initial?.budget ?? 0])].sort((a, b) => a - b).map((b) => (
            <button class="minute press" key={b} type="button" data-budget={b} aria-pressed={l.budget === b} onClick={() => setL({ ...l, budget: b })}>
              <b>{b ? `$${b}` : t("budgetAny")}</b>
            </button>
          ))}
        </div>
      </section>
      {saved && <p class="muted small center">{t("dietSaved")}</p>}
    </Sheet>
  );
}
