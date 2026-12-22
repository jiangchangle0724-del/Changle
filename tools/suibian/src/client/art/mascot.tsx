// 骰子团子, the site's own little character (site/src/home/Mascot.tsx), at 随便's table: the same
// rounded die with one pink pip, with faces for what's going on. Beside words that say the same, so
// readers skip it. Shadows are shapes in the drawing, not a CSS filter: a phone draws a filter again,
// slowly, every time anything under it changes.
import type { JSX } from "preact";

/** hi: hello. look: watching something turn. think: searching. yum: here it is! oops: something's wrong. */
export type Face = "hi" | "look" | "think" | "yum" | "oops";

const INK = "#0e0c22";
const FACES: Record<Face, JSX.Element> = {
  hi: (
    <>
      <circle cx="20" cy="31" r="2.700" /><circle cx="36" cy="31" r="2.700" />
      <path d="M24 38q4 3.200 8 0" fill="none" stroke={INK} stroke-width="2" />
    </>
  ),
  look: (
    <>
      <circle cx="20" cy="33.500" r="2.900" /><circle cx="36" cy="33.500" r="2.900" />
      <circle cx="28" cy="40" r="2" />
    </>
  ),
  think: (
    <>
      <circle cx="22" cy="28.500" r="2.700" /><circle cx="38" cy="28.500" r="2.700" />
      <path d="M26 39h5" fill="none" stroke={INK} stroke-width="2" />
    </>
  ),
  yum: (
    <>
      <path d="M16.500 32q3.500-4.500 7 0M32.500 32q3.500-4.500 7 0" fill="none" stroke={INK} stroke-width="2.300" />
      <path d="M22.500 36.500h11q-.5 7-5.500 7t-5.500-7z" /><path d="M25 41.500q3-2 6 0-1 2-3 2t-3-2z" fill="#ff5fa2" />
    </>
  ),
  oops: (
    <>
      <path d="M18 29l4 2-4 2M38 29l-4 2 4 2" fill="none" stroke={INK} stroke-width="2.200" stroke-linejoin="round" />
      <path d="M24 40.500q4-3.500 8 0" fill="none" stroke={INK} stroke-width="2" />
    </>
  ),
};

export function Mascot({ face = "hi", class: c = "", arms = true }: { face?: Face; class?: string; arms?: boolean }) {
  return (
    <svg class={`mascot ${c}`} viewBox="0 0 58 58" aria-hidden="true" focusable="false" fill={INK} stroke-linecap="round">
      <g opacity=".07"><rect x="4.500" y="13" width="47" height="43.500" rx="17" /><rect x="5.500" y="12" width="45" height="42.500" rx="16" /></g>
      {arms && <path class="mascot-arm" d="M50 32q6-4 4-10" fill="none" stroke="#e6e2f4" stroke-width="5" />}
      <rect x="6" y="10" width="44" height="42" rx="15" fill="#dcd7ee" />
      <rect x="6" y="9" width="44" height="40" rx="15" fill="#fff" />
      <path d="M12 21q2-7 9-8" fill="none" stroke="#fff" stroke-width="3" />
      <circle cx="28" cy="18" r="3.200" fill="#ff5fa2" />
      <g class="mascot-face">{FACES[face]}</g>
      <g fill="#ff9cc5"><ellipse cx="14" cy="37" rx="4" ry="2.500" /><ellipse cx="42" cy="37" rx="4" ry="2.500" /></g>
    </svg>
  );
}

/** Its chopsticks, held out over the table: the dish between their tips is the one. */
export function Chopsticks({ class: c = "" }: { class?: string }) {
  return (
    <svg class={`chopsticks ${c}`} viewBox="0 0 60 60" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round">
      <g stroke={INK} stroke-width="6" opacity=".13"><path d="M21.500 6 27.500 52" /><path d="M41.500 6 35.500 52" /></g>
      <g class="stick stick-a"><path d="M20 4 26 50" stroke="#b87a3f" stroke-width="5" /><path d="M20 4l1.700 13" stroke="#c8342c" stroke-width="5" /></g>
      <g class="stick stick-b"><path d="M40 4 34 50" stroke="#dea05c" stroke-width="5" /><path d="M40 4l-1.700 13" stroke="#ef4d3a" stroke-width="5" /></g>
    </svg>
  );
}

/** The dome a dish comes out under, seen from the side: a picture everyone knows means "here it is". */
export function Cloche({ class: c = "" }: { class?: string }) {
  return (
    <svg class={`cloche ${c}`} viewBox="0 0 200 128" aria-hidden="true" focusable="false">
      <circle cx="100" cy="12" r="9" fill="#cfd5e2" /><circle cx="97" cy="9" r="3" fill="#fff" />
      <path d="M12 112C12 58 52 20 100 20s88 38 88 92z" fill="#e3e7ef" />
      <path d="M150 38c23 16 38 42 38 74h-30c4-28-1-54-8-74z" fill="#b7becd" opacity=".55" />
      <path d="M31 96c4-30 21-50 45-60" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" />
      <path d="M84 32l6-2" stroke="#fff" stroke-width="9" stroke-linecap="round" />
      <rect x="2" y="110" width="196" height="13" rx="6.500" fill="#b7becd" /><rect x="2" y="108" width="196" height="11" rx="5.500" fill="#f4f6fa" />
    </svg>
  );
}
