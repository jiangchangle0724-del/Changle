import { useEffect, useState } from "react";
import { reduced } from "../../lib/motion";
import type { Mood } from "../../online/table/Guest";
import { Someone, Stand, type Look, type Stander } from "../stand/Stand";

/** How somebody is doing: not a muscle, about to go, gone; the Stone Face of the night; or not on their guard yet. */
export type Doing = "calm" | "strain" | "burst" | "stone" | "off";
const LOOK: Record<Doing, Look | undefined> = { calm: "face-stone", strain: "face-hold", burst: "face-burst", stone: "face-stone", off: undefined };
/** (arms: up when they have won, or laugh their head off) */
const MOOD: Record<Doing, Mood> = { calm: "idle", strain: "idle", burst: "laugh", stone: "idle", off: "happy" };

/** One of 憋住别笑's people as themselves, with the face they have right now. */
export const FaceOf = ({ who, doing }: { who: Stander; doing: Doing }) => (
  <span className="ck-one" data-doing={doing}>
    <Someone who={who} look={LOOK[doing]} mood={MOOD[doing]} wear={doing === "stone" ? "crown" : undefined} />
  </span>
);

/** All of them on a stand. `cheer`: who has just won. */
export function Row({ people, doing, cheer, color, me }: { people: Stander[]; doing: (id: string) => Doing; cheer?: (id: string) => boolean; color?: string; me?: { id: string; name: string } }) {
  return <Stand people={people} color={color} me={me} is={doing} look={(id) => LOOK[doing(id)]} mood={(id) => (cheer?.(id) ? "cheer" : MOOD[doing(id)])} wear={(id) => (doing(id) === "stone" ? "crown" : undefined)} />;
}

/** Before it, on one phone: straight faces all round, until one of them goes. */
export function Holding({ people }: { people: Stander[] }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const id = window.setInterval(() => setT((n) => n + 1), 900);
    return () => window.clearInterval(id);
  }, []);
  // (three beats each: it wobbles, it goes, and everybody pulls themselves together)
  const [turn, beat] = [Math.floor(t / 3), t % 3];
  const at = people[(turn * 2 + 1) % people.length]?.id;
  return <Row people={people} doing={(id) => (id !== at || beat === 2 ? "calm" : beat ? "burst" : "strain")} />;
}
