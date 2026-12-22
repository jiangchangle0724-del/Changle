import { art, type ArtSet } from "../lib/art";

/** A game's or a tool's 3D picture. Decoration: its name is always beside it, so a screen reader hears nothing. */
export function Art({ name, set = "thumb", eager, className }: { name: string; set?: ArtSet; eager?: boolean; className?: string }) {
  return <img className={className ? `ui-art ${className}` : "ui-art"} src={art(set, name)} alt="" width={288} height={288} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />;
}
