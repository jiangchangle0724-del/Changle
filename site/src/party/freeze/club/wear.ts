/** 木头人蹦迪 · what everyone on the floor wears: the hat they picked at the table, if a 团子 has it; the crown is the host's. */
import type { Hat } from "../../../shared/looks";
import { isXmas, propsOf, type Prop } from "../../dj/crowd/moves";

/** The hats people pick at the table (shared/looks.ts) that a 团子 on the floor has; any other, and it wears what propsOf gives it. */
const WORN: Partial<Record<Hat, Prop>> = { party: "hat", phones: "phones", shades: "shades", bow: "bow", bunny: "bunny", cat: "cat", sprout: "sprout", beanie: "cap", santa: "santa" };

export function wear(people: { id: string; hat?: Hat }[], host?: string): Prop[] {
  const given = propsOf(
    people.map((p) => p.id),
    host,
    isXmas(new Date()),
  );
  return people.map((p) => (p.id !== host && p.hat && WORN[p.hat]) || (given.get(p.id) ?? "sprout"));
}
