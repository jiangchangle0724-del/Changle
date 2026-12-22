// The rules, as the sheet behind the top bar's question mark and the menu show them: how to hide in three
// films, then each thing there is to play with its own, then the details for whoever wants them.
import { ARENAS, MATCH_MS, SCORE_TO_WIN } from "../../engine";
import { currentLang, t, type Key } from "../i18n";
import { Icon } from "./chrome";
import { Frames } from "./Frames";
import { ModeFilm, PLAYS } from "./ModeCard";
import { MODE_HOW, PLAY_NAME } from "./modes";

export function Rules({ custom }: { custom: string }) {
  return (
    <div class="rules-text">
      <Frames />
      <ul class="rules-plays">
        {PLAYS.map((play) => (
          <li key={play} class={`is-${play}`}>
            {play === "gauntlet" ? (
              <span class="play-mark">
                <Icon name="cup" size={34} />
              </span>
            ) : (
              <ModeFilm mode={play} />
            )}
            <p>
              <strong>{t(PLAY_NAME[play])}</strong>
              {/* (混战 is what the three films above show: here, how it's scored) */}
              {play === "gauntlet" ? t("rulesGauntlet") : play === "classic" ? `${t("rule3")}${currentLang() === "en" ? " " : ""}${t("rule4", { n: SCORE_TO_WIN, m: MATCH_MS / 60_000 })}` : t(MODE_HOW[play])}
            </p>
          </li>
        ))}
      </ul>
      <ul class="rules-list">
        <li>{t(custom ? "rulePenaltyCustom" : "rulePenalty")}</li>
        <li>{t(custom ? "rulePenaltyOthersCustom" : "rulePenaltyOthers")}</li>
      </ul>
      <details class="rules-more">
        <summary>{t("rulesMore")}</summary>
        <p>{t("rule1")}</p>
        <p>{t("rule2")}</p>
        <p>{t("ruleDistract")}</p>
        {ARENAS.map((arena) => (
          <p key={arena}>
            <strong>{t(arena)}</strong>
            {t(`${arena}Rule` as Key)}
          </p>
        ))}
        <p>{t("ruleScreen")}</p>
        <p class="rules-small">{t("ruleControls")}</p>
      </details>
    </div>
  );
}
