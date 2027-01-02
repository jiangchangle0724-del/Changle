import { penaltyIn } from "../games/penalties";
import type { Lang, T } from "../i18n";
import type { RoomView } from "../shared/protocol";

/** Penalties a table can take instead of drinking, ready for the host to tap (24 characters at most, as the server keeps them). */
export const TABLE_PENALTIES: T[] = [
  { zh: "十个深蹲", en: "10 squats" },
  { zh: "学一声猫叫", en: "Meow like a cat" },
  { zh: "夸右边的人", en: "Praise your neighbour" },
  { zh: "讲个冷笑话", en: "Tell a bad joke" },
];

/** What losing costs at this table, as a screen in this language reads it: one of those, or the host's own words, which have their other half a moment after they are saved (TableSheet.tsx). */
export function penaltyHere(room: RoomView, lang: Lang): string {
  const ready = TABLE_PENALTIES.find((p) => p.zh === room.penalty || p.en === room.penalty);
  return ready?.[lang] ?? room.penaltyBoth?.[lang] ?? penaltyIn(lang, room.penalty);
}
