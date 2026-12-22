import { useState } from "react";
import { API } from "../config";
import { SEAT_COLORS, seedColor } from "../shared/looks";

/** The gel palette avatars are drawn from when someone has no photo. */
export const AV_COLORS = SEAT_COLORS;

export function initialOf(name: string) {
  const s = name.trim();
  if (!s) return "?";
  return /[㐀-鿿]/.test(s[0]) ? s[0] : s[0].toUpperCase();
}

/** A steady colour for a name or an id. */
export const colorFor = seedColor;

/** Someone at a table, by number: the seat's own colour, which nobody else there has (`c`; an older rooms server sends none). */
export const seatColor = (s: { id: string; uid?: string; ac?: number; c?: number }) => (s.c ?? (s.uid ? (s.ac ?? 0) : colorFor(s.id))) % AV_COLORS.length;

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
