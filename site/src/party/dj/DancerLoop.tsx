import { useEffect, useState } from "react";
import { DANCER_DIR, type Look } from "./dancer/dances";
import { FILMS_MADE } from "./film/films";

/** Made from the films by scripts/dj-dancer/film/loop.py. */
export const loopFile = (look: Look) => `${DANCER_DIR}/film/loop/${look}.webp?v=${FILMS_MADE}`;

/**
 * The dancer where her film can't be played just now (Coach.tsx): the same film as a small animated picture, one for each
 * style of song, which the browser plays by itself. Not on the song's beat, and her lights don't change with the room; but
 * it's her, on any screen.
 */
export function DancerLoop({ look }: { look: Look }) {
  const [here, setHere] = useState(false);
  // (the line was down: asked again)
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!n) return;
    const t = window.setTimeout(() => setN((x) => -x), 4000);
    return () => window.clearTimeout(t);
  }, [n]);
  return n > 0 ? null : <img key={look} className={`dj-coach-loop${here ? " is-here" : ""}`} src={`${loopFile(look)}${n ? `&n=${-n}` : ""}`} alt="" onLoad={() => setHere(true)} onError={() => setN((x) => 1 - x)} />;
}
