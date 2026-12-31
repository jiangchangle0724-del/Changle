import { useEffect, useMemo, useState } from "react";
import type { DramaReadKind, DramaView } from "../../shared/protocol";
import type { Mood } from "./puppetArt";
import { onHit } from "./scape";

/** `MOODS` (data/drama.ts), in order, as the puppets' faces; slow motion is a sleepy one. */
const MOOD_FACE: Mood[] = ["cry", "laugh", "angry", "shy", "scared", "love", "drunk", "sleepy"];

/** The moods called from the house that are still up, on the actors' faces (the latest wins). */
export function moodFaces(live: NonNullable<DramaView["calls"]>): Record<string, Mood> {
  const out: Record<string, Mood> = {};
  for (const c of live) if (c.kind === "mood" && c.to && MOOD_FACE[c.mood]) out[c.to] = MOOD_FACE[c.mood];
  return out;
}

/** While 剧情反转 is being told everybody looks guilty (by their place on the stage: it gives nobody away). */
const GUILTY: Mood[] = ["scared", "sly", "shy", "sad"];
export const twistFaces = (cast: DramaView["cast"]): Record<string, Mood> => Object.fromEntries(cast.map((c, i) => [c.pid, GUILTY[i % GUILTY.length]]));

/** 朗读: how a reader looks by the way it's read... */
const READ_FACE: Record<DramaReadKind, Mood> = { cry: "sad", deadpan: "calm", breakup: "sad", court: "calm", anchor: "calm", rant: "angry", melodrama: "proud", sell: "laugh", sorry: "sad", voice: "proud", deep: "shy" };
/** (read with a straight face: nothing moves it) */
const STRAIGHT: DramaReadKind[] = ["deadpan", "anchor"];
/** ...and for a moment, at what they've just said: its sound says what that was (data/dramaReadStaging.ts). */
export const HEARD_FACE: Record<string, Mood> = Object.fromEntries(
  (
    [
      ["cry", "sob sniff whine"],
      ["sad", "sigh sadtrombone deflate hangup gust"],
      ["angry", "thunder slam doorslam pound glassbreak cathiss error alarmclock slap stamp"],
      ["scared", "gasp gasps dundun scream screamfar siren alarm thunderfar tyres wolf bodyfall powerdown"],
      ["laugh", "laughs laughter giggle badum burp childlaugh babylaugh boing crunch slurp crisps sizzle boil puppy cat goose"],
      ["love", "heartbeat kiss churchbell choir shimmer musicbox birdcall"],
      ["sleepy", "yawn snore"],
      ["proud", "register coinspill fanfare applause crowdcheer cheer clap airhorn cameras camera gong snap heels"],
      ["shy", "cough gulp throat sneeze awkward knock doorbell fart stomach"],
      ["sly", "witch sword lock purr whoosh"],
    ] as [Mood, string][]
  ).flatMap(([mood, names]) => names.split(" ").map((x) => [x, mood])),
);
/** The reader's face, on whichever screen has the stage: it goes with their words. */
export function useReaderFace(v: Pick<DramaView, "mode" | "phase" | "round" | "cast" | "read">): Record<string, Mood> | undefined {
  const who = v.mode === "read" && v.phase === "act" ? v.cast[0]?.pid : undefined;
  const kind = v.read?.kind;
  const [heard, setHeard] = useState<Mood | null>(null);
  useEffect(() => {
    if (!who || !kind || STRAIGHT.includes(kind)) return;
    let id = 0;
    const off = onHit((name, soft) => {
      const mood = soft ? undefined : HEARD_FACE[name];
      if (!mood) return;
      setHeard(mood);
      window.clearTimeout(id);
      id = window.setTimeout(() => setHeard(null), 3200);
    });
    return () => {
      off();
      window.clearTimeout(id);
      setHeard(null);
    };
  }, [who, kind, v.round]);
  return useMemo(() => (who && kind ? { [who]: heard ?? READ_FACE[kind] } : undefined), [who, kind, heard]);
}

/** Faces at the reveal: nervous through the drum roll, then the culprit smug or in tears, the best proud. */
export function revealMoods(v: Pick<DramaView, "cast" | "mode" | "result">, step: number): Record<string, Mood> {
  const r = v.result;
  if (!r) return {};
  const out: Record<string, Mood> = {};
  for (const { pid } of v.cast) out[pid] = step === 0 ? "scared" : "calm";
  if (step >= 1 && r.culprit && v.mode === "show" && !r.quiet) out[r.culprit] = r.caught ? "cry" : "sly";
  if (step >= 3) for (const pid of r.best) if (pid !== r.culprit || !r.caught) out[pid] = "proud";
  return out;
}
