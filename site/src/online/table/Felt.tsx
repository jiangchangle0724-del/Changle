import { art } from "../../lib/art";
import type { Feel } from "../../shared/loud";
import { Bits } from "./Bits";
import { CHANGED } from "./feel";
import "./felt.css";

/**
 * The mood somebody has put on (feel.ts), over a body that a game draws itself (谁是卧底's Puppet, 真心话大冒险's Dumpling): the same toy under
 * the same light as Guest.tsx's, so the lobby's pictures fit it. `className` puts them where the lobby's picture of them would be.
 * `skin` goes on their body, under their face; `face` in place of their face; `off` is what flies off them, over everything.
 */
export function FeltSkin({ f, className }: { f: Feel; className: string }) {
  return CHANGED.includes(f) ? <img key={f} className={`${className} felt-skin`} src={art("guest", `body-${f}`)} alt="" width={360} height={360} draggable={false} decoding="async" /> : null;
}
export function FeltFire({ f, className }: { f: Feel; className: string }) {
  return f === "rage" ? <img className={className} src={art("guest", "feel-flames")} alt="" width={360} height={360} draggable={false} decoding="async" /> : null;
}
export function FeltFace({ f, className }: { f: Feel; className: string }) {
  return <img key={f} className={`${className} felt-face`} src={art("guest", `face-${f}`)} alt="" width={360} height={360} draggable={false} decoding="async" />;
}
export function FeltOff({ f, className }: { f: Feel; className: string }) {
  return (
    <span className={className}>
      <Bits f={f} />
    </span>
  );
}
