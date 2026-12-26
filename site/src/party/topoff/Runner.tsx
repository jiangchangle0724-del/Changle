import type { Trip } from "../../shared/topoff/rules";
import { Sitter, type Sits } from "../../online/table/Sitter";
import { worn } from "../stand/Stand";

/** Whoever is on the way to the tub, with their glass: how it goes, and how it went. */
export function Runner({ seat, end, going }: { seat: Sits | undefined; end?: Trip["end"]; going: boolean }) {
  if (!seat) return null;
  const spilt = !!end && end !== "home";
  return (
    <span className="tio-runner" data-going={(going && !end) || undefined}>
      <Sitter seat={seat} on={worn(spilt ? "glass-over" : "glass")} mood={spilt ? "dizzy" : end ? "cheer" : going ? "squeeze" : "idle"} />
    </span>
  );
}
