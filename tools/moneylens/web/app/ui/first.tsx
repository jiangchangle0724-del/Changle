// The parts of making a vault, and of choosing its secrets again: the three steps and where a screen stands among them,
// a new passphrase's gauge, the line that says two passphrases are the same, and the card a recovery code is shown on.
// Each says only what the checks themselves say (`weakness`, the code as made); none of it keeps or sends anything.
import { useEffect, useState } from "preact/hooks";
import { MIN_LENGTH, MIN_LENGTH_WIDE, normalizePassphrase, weakness } from "../../../src/vault/passphrase";
import { t, type Key } from "../i18n";
import { CopyButton, IconCheck, IconWarn, WEAK, useLang } from "./common";

const STEPS: readonly Key[] = ["stepAgree", "stepPassphrase", "stepCode"];

/**
 * Making a vault takes three steps: agreeing, a passphrase, the recovery code. `at`: this screen's. A step before it is
 * done (agreeing always comes before a vault, whether on this visit or an earlier one).
 */
export function FirstSteps({ at }: { at: 0 | 1 | 2 }) {
  useLang();
  return (
    <ol class="steps" aria-label={t("stepsLabel")}>
      {STEPS.map((name, i) => (
        <li key={name} class={`step${i < at ? " is-done" : i === at ? " is-now" : ""}`} aria-current={i === at ? "step" : undefined}>
          {i < at && <IconCheck />}
          <span>{t(name)}</span>
          {i < at && <span class="sr-only">{t("stepDone")}</span>}
        </li>
      ))}
    </ol>
  );
}

/** (the scripts that count as wide, as `weakness` counts them: four such characters and eight are enough) */
const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
/** How long a passphrase is, as the check counts it, and how long it has to be. */
function lengthOf(text: string): { have: number; need: number } {
  const chars = [...normalizePassphrase(text)];
  return { have: chars.length, need: chars.filter((c) => WIDE.test(c)).length >= 4 ? MIN_LENGTH_WIDE : MIN_LENGTH };
}
/** How long typing has to stop before what is there is judged: a judgement that came and went at every key would only flicker. */
const PAUSE = 700;

/**
 * A new passphrase, as it is typed: a mark lit for each character until there are enough, then one line; once the typing
 * stops, whether it will do, by the same check as pressing on. Before anything is typed, what makes a good one. `id`:
 * the field's description. `told`: pressing on was refused for it, so it is judged now, and what is missing is marked.
 */
export function PassphraseGauge({ id, text, told = false }: { id: string; text: string; told?: boolean }) {
  useLang();
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), PAUSE);
    return () => clearTimeout(timer);
  }, [text]);
  if (!text)
    return (
      <p class="hint" id={id}>
        {t("passphraseHint")}
      </p>
    );
  const weak = weakness(text);
  const { have, need } = lengthOf(text);
  const short = weak === "too-short";
  const state = short ? "short" : weak === "too-long" ? "bad" : settled !== text && !told ? "long" : weak ? "bad" : "good";
  const said: Key = short ? "passphraseMore" : state === "long" ? "passphraseEnough" : state === "good" ? "passphraseGood" : WEAK[weak!];
  return (
    <div class={`gauge is-${state}${told ? " is-told" : ""}`} id={id}>
      <span class="gauge-marks" aria-hidden="true">
        {Array.from({ length: need }, (_, i) => (
          <span key={i} class={!short || i < have ? "is-on" : ""} />
        ))}
      </span>
      <p class="gauge-said">
        {state === "good" ? <IconCheck /> : (state === "bad" || told) && <IconWarn />}
        <span>{t(said, { n: Math.max(1, need - have) })}</span>
      </p>
    </div>
  );
}

/** Under the second field: said once the two are the same, and nothing before (that they differ is said on pressing on). */
export function Matches({ first, second }: { first: string; second: string }) {
  useLang();
  if (!second || second !== first) return null;
  return (
    <p class="matches">
      <IconCheck />
      <span>{t("passphraseMatch")}</span>
    </p>
  );
}

/**
 * A recovery code to write down, on a card of its own: its groups in rows of three, each numbered in the order it is
 * typed (the numbers are drawn, not part of the code: not read out, not copied), and a button that copies it.
 */
export function RecoveryCard({ code }: { code: string }) {
  useLang();
  return (
    <div class="code-card">
      <svg class="code-card-light" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <circle class="is-near" cx={96} cy={4} r={42} />
        <circle class="is-far" cx={64} cy={-12} r={26} />
      </svg>
      <p class="code-card-head">
        <span class="field-label" id="code-label">
          {t("codeLabel")}
        </span>
        <span class="code-card-brand" aria-hidden="true">
          {t("brand")}
        </span>
      </p>
      {/* (in its groups, so that a line never breaks inside one; read out and copied, it is the code as it is) */}
      <p class="code" role="group" aria-labelledby="code-label" translate={false}>
        {code.split("-").map((group, at) => (
          <span key={at}>{group}</span>
        ))}
      </p>
      <CopyButton text={code} />
    </div>
  );
}
