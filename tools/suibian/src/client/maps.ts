// Getting there: directions from wherever the phone is (Codex's review, 2026-12-03).
import type { Place } from "../engine/types";

/** Google Maps' directions to the place, walking or driving as the table goes there; any phone opens it. */
export function directionsUrl(p: Pick<Place, "id" | "name" | "address" | "lat" | "lng">, drive: boolean): string {
  // A made-up place (the demo) has no Google place: its point on the map instead.
  const real = !p.id.startsWith("demo-");
  const q = new URLSearchParams({
    api: "1",
    destination: real ? [p.name, p.address].filter(Boolean).join(", ") : `${p.lat},${p.lng}`,
    ...(real ? { destination_place_id: p.id } : {}),
    travelmode: drive ? "driving" : "walking",
  });
  return `https://www.google.com/maps/dir/?${q}`;
}
