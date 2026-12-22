// People as the heads they have at the table (../people.ts): one, or a few overlapping.
import type { Person } from "../../engine";
import { initialOf, toneOf } from "../people";

export function Face({ name, tone, size = 36, class: extra = "", mine = false, i, fresh }: { name: string; tone: number; size?: number; class?: string; /** it's this phone's person: a ring, as at the table */ mine?: boolean; /** its place in the row */ i?: number; /** see `Faces` */ fresh?: Fresh }) {
  return (
    <i class={`face ${extra}`} aria-hidden="true" data-mine={mine ? "" : undefined} data-new={fresh} style={{ width: `${size}px`, height: `${size}px`, backgroundColor: toneOf(tone).head, ...(fresh === undefined ? {} : { "--i": String(i) }) }}>
      {initialOf(name)}
    </i>
  );
}

/** Heads that come in: with what they stand on ("landing"), or on their own later (""). */
export type Fresh = "landing" | "";

/** The first few of them, and how many more there are. */
export function Faces({ people, tones, most = 5, size = 36, mine, freshOf }: { people: readonly Person[]; tones: ReadonlyMap<string, number>; most?: number; size?: number; mine?: string; freshOf?: (id: string) => Fresh | undefined }) {
  const shown = people.length > most ? people.slice(0, most - 1) : people;
  return (
    <span class="faces">
      {shown.map((p, i) => (
        <Face key={p.id} name={p.name} tone={tones.get(p.id) ?? 0} size={size} mine={p.id === mine} i={i} fresh={freshOf?.(p.id)} />
      ))}
      {people.length > shown.length && (
        <i class="face face-more" aria-hidden="true" style={{ width: `${size}px`, height: `${size}px` }}>
          +{people.length - shown.length}
        </i>
      )}
    </span>
  );
}
