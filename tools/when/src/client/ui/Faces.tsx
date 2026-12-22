// People as the heads they have at the table (../people.ts): one, or a few overlapping.
import type { Person } from "../../engine";
import { initialOf, toneOf } from "../people";

export function Face({ name, tone, size = 36, class: extra = "" }: { name: string; tone: number; size?: number; class?: string }) {
  return (
    <i class={`face ${extra}`} aria-hidden="true" style={{ width: `${size}px`, height: `${size}px`, backgroundColor: toneOf(tone).head }}>
      {initialOf(name)}
    </i>
  );
}

/** The first few of them, and how many more there are. */
export function Faces({ people, tones, most = 5, size = 36 }: { people: readonly Person[]; tones: ReadonlyMap<string, number>; most?: number; size?: number }) {
  const shown = people.length > most ? people.slice(0, most - 1) : people;
  return (
    <span class="faces">
      {shown.map((p) => (
        <Face key={p.id} name={p.name} tone={tones.get(p.id) ?? 0} size={size} />
      ))}
      {people.length > shown.length && (
        <i class="face face-more" aria-hidden="true" style={{ width: `${size}px`, height: `${size}px` }}>
          +{people.length - shown.length}
        </i>
      )}
    </span>
  );
}
