import { Share2 } from "lucide-react";
import type { Rec } from "../../data/records";
import { useStore } from "../../store";
import type { RoundLog } from "./Table";
import type { Track } from "./tracks";

/** (coming: the sheet with the poster and the challenge link) */
export function ShareButton(_: { rec: Rec; recName?: string; people: { id: string; name: string }[]; scores: Record<string, number>; log: RoundLog[]; tracks: Track[]; day: string; game: { pool: string; way: string; hard: boolean; seed: number } | null }) {
  const { lang } = useStore();
  return (
    <button type="button" className="btn btn-ghost btn-lg btn-block">
      <Share2 size={18} aria-hidden="true" />
      {lang === "zh" ? "分享" : "Share"}
    </button>
  );
}
