import { Footprints, Shirt } from "lucide-react";
import { useEffect, useState } from "react";
import { useRoom } from "../../../online/RoomContext";
import { haptic } from "../../../lib/sfx";
import { CLOSER } from "../../../shared/dj/types";
import type { DjView } from "../../../shared/protocol";
import type { G } from "./ask";

/** Whether `ms` haven't gone by yet since `at` (the room's clock), looked at again when they have. */
function useSince(at: number, ms: number): boolean {
  const { now } = useRoom();
  const left = at ? at + ms - now() : 0;
  const [, again] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = window.setTimeout(() => again((n) => n + 1), Math.min(left, ms) + 50);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
  return left > 0;
}

/**
 * 叫她过来 and 换一套 (Jan 1, Steve: "感觉人物像是能走出屏幕撩你的感觉"): anyone at the table calls the TV's dancer up to the glass, or has her put on
 * something else. Not there while she's off, or from a rooms server that doesn't know them yet. A video over the whole TV has no room for her walk: said so.
 */
export function DancerCard({ v, g, zh }: { v: DjView; g: G; zh: boolean }) {
  const walking = useSince(v.closer ?? 0, CLOSER.gapMs);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (!changed) return;
    const t = window.setTimeout(() => setChanged(false), CLOSER.wearGapMs);
    return () => window.clearTimeout(t);
  }, [changed]);
  if (v.closer === undefined || v.dancer === false || v.phase === "wait" || v.phase === "end") return null;
  const song = v.deck.song;
  const wide = v.full && !!song;
  const can = !!song && !song.out && !wide && !v.deck.paused && !song.sing;
  return (
    <section className="djr-her" aria-label={zh ? "电视上的舞者" : "The dancer on the TV"}>
      <button
        type="button"
        className="djr-her-key is-come"
        disabled={!can || walking}
        onClick={() => {
          haptic(14);
          g("closer");
        }}
      >
        <Footprints size={24} aria-hidden="true" />
        <span>
          <b>{zh ? (walking ? "她来了" : "叫她过来") : walking ? "On her way" : "Call her over"}</b>
          <small>{wide ? (zh ? "视频缩回小窗才行" : "Needs the small video") : zh ? "走到屏幕前来找你" : "She walks up to the glass"}</small>
        </span>
      </button>
      <button
        type="button"
        className="djr-her-key is-wear"
        disabled={changed}
        onClick={() => {
          haptic(10);
          setChanged(true);
          g("wear");
        }}
      >
        <Shirt size={24} aria-hidden="true" />
        <span>
          <b>{zh ? "换一套" : "New outfit"}</b>
          <small>{zh ? "让她换身衣服跳" : "She changes and dances on"}</small>
        </span>
      </button>
    </section>
  );
}
