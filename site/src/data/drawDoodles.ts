import type { T } from "../i18n";

/**
 * Drawings 团子 has ready (传画): when somebody's phone has gone before the first drawing was begun, their book starts with one of
 * these instead, so whoever comes next has something to look at. By people who played Quick, Draw! (Google, CC BY 4.0), as letters
 * (shared/inkCode.ts).
 */
export const DOODLES: readonly (T & { ink: string })[] = [
  { zh: "长颈鹿", en: "Giraffe", ink: "U2sfThCBYd38Zm1J7mS89UhKuNLQlJEew4eCVAEAwwszZw70ZTaM7GkUAmQIcHF5FJ8kNANc" },
  { zh: "杯子", en: "Cup", ink: "VX6t1XCp94gxXiUWolYQkRaRu0qPXM_piR4TkaEP11I2R5IJd7fA6FGS4kNAKKhWTlI21FLm_Rt12sA_1AdI" },
  { zh: "鸭子", en: "Duck", ink: "U36uS4IxtJ0Imj50HvSpp2f0H-Pw3-GTWbSCuA7m9jw9A8ayCu7v3vP1-5WJCFDCDxbsC0XYyBnKJSwF8lVjv1A7e" },
  { zh: "笑脸", en: "Smiley face", ink: "U1h9XbNGmVCfUHrJhdI1pQ9JExmxwK_rXTdGo7WMLxXzTAufr7ABz9fHf3YqIN9VfJr72qp6SoGj7Bf-grnGpgMJYYckBqXrWpAiy4a3QnO" },
  { zh: "篮球", en: "Basketball", ink: "Un6uxbn6_x992bUgmq0_gPeHjKFoCieI-YteUNim2kzRjJPb6KJz-Dl8O_o-3_gPfDPtjnydf-jH0n8UO7_0upnwWCoY8" },
  { zh: "企鹅", en: "Penguin", ink: "VWlfU2y4ZWhI0J_js-yHnLXqNugPqKFDAWqaGBaKsg7T0P0RoA8F64m98JbIdvpNnc_JQSvEN5xIJ72DTlIaoN" },
  { zh: "雨伞", en: "Umbrella", ink: "Vn6u5iLjUzfXgugqAjOe06f3vaB-xw5rQZNV3dPv8JWpbL3WMFhn3Umt1AYC" },
  { zh: "梯子", en: "Ladder", ink: "Um9_Fzn-qt8k_iSnsj36Fy2e-y4Pqr2-3YPphjoz2_0zgHgg-_0rgmnyY4Bf6SpmuBaAy" },
  { zh: "马", en: "Horse", ink: "UnWSNBv9ERBrKGaQ3uB0ZwC54JmPZCyQjRMKj1Q30JogteFfZLGT9QTr0QoIY6VMRubiaQcZnBbOA6DB3vAmcRNK7qBNMGvkCulA5d" },
  { zh: "秋千", en: "Swing", ink: "VH6r-pkPjkDkTOqKw3ff1c8TQ6iGigDWJpRnXwSwzy_29_Uhh8Ehc0vi33Gh8GAczvrr_SPgWLdsMbDo2K" },
  { zh: "仙人掌", en: "Cactus", ink: "VHWPilvyKlGwtiBHImWJeX3YDq4ZWiRs5a8JuFbKkxC9C0ItYx9RLT-hGThrMG5aIweUtSw1sZGtOQlMfVOYKDKnHMq3n" },
  { zh: "电风扇", en: "Fan", ink: "VXC_o9U3ZrGVhyNDLcu6pTVRAFWnYom0hj4RYsLqXvUgbX3TIM9GbMAHaUWCkpUL1fnooVZICYy5RGVUyGluob3iyE_xINykYIoTEOORaOmJ2RaK9xo0zLIDZjtxRHMad3ShJ0luiZctW7y33v-UZ0BxRkhWnDUzCzM7nQvg" },
];
