import { useState } from "react";
import { API } from "../config";
import { AV_COLORS, initialOf } from "../lib/people";

export { AV_COLORS, initialOf };

/** A seat's color: its account's own, its place on this phone's list (one-phone games), or one worked out from its id. */
export const seatHue = (s: { id: string; uid?: string; ac?: number }) => AV_COLORS[(s.ac ?? (s.uid ? 0 : colorFor(s.id))) % AV_COLORS.length];

export function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h % AV_COLORS.length;
}

/**
 * A round face: the profile photo when there is one, otherwise the first letter on a gel color.
 * `uid` + `av` (avatar version) point at the photo; `ac` picks the color.
 */
export function Avatar({ uid, name, av = 0, ac, size = 40, className = "", frame }: { uid?: string; name: string; av?: number; ac?: number; size?: number; className?: string; frame?: string }) {
  const [broken, setBroken] = useState(false);
  // (a reward frame: "gold" for someone whose wished-for game went live)
  if (frame === "gold") className = `${className} avatar-gold`;
  const color = AV_COLORS[(ac ?? colorFor(uid || name)) % AV_COLORS.length];
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42), ["--av" as string]: color } as React.CSSProperties;
  if (uid && av > 0 && !broken)
    return (
      <span className={`avatar ${className}`} style={style}>
        <img src={`${API}/avatar/${uid}?v=${av}`} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setBroken(true)} />
      </span>
    );
  return (
    <span className={`avatar avatar-letter ${className}`} style={style} aria-hidden="true">
      {initialOf(name)}
    </span>
  );
}
