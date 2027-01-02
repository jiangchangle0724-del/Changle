/**
 * 上家, 下家 (Jan 1; Steve: 左边右边都很不明确): the jack and the queen land on whoever drew just before, or whoever
 * draws next. Left and right only ever held for people sitting in a ring in the right order, and a party doesn't; who
 * went before you everyone knows. The card shows the three of them in the order they draw, and the one it lands on is
 * already drinking.
 */
import type { CSSProperties, ReactNode } from "react";
import { AV_COLORS } from "../account/Avatar";
import { usePenaltyText, useStore } from "../store";
import { seatArt } from "./rogueArt";

export type TrioOf = { before: string; drawer: string; after: string; /** whom the card lands on */ hit: "before" | "after" | "both" };

/** `nameOf` may say 你 for this phone's own (`me`: its id, for the English verb). */
export function Trio({ trio, nameOf, colorOf, me }: { trio: TrioOf; nameOf: (id: string) => string; colorOf: (id: string) => number; me?: string }) {
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const { before, drawer, after, hit } = trio;
  const one = (id: string, role: string | null, on: boolean): ReactNode => (
    <span className={`rg3-one ${on ? "is-hit" : ""} ${role ? "" : "is-drew"}`} style={{ "--tc": AV_COLORS[colorOf(id)] } as CSSProperties}>
      {role && <em>{role}</em>}
      <img src={seatArt(colorOf(id), on ? (custom ? "wow" : "drink") : "idle")} alt="" draggable={false} />
      <b>{nameOf(id)}</b>
    </span>
  );
  // (two at the table: the other one is both)
  const pair = before === after;
  const who = hit === "both" ? [...new Set([before, after])] : [hit === "before" ? before : after];
  const you = who.length === 1 && who[0] === me;
  return (
    <span className="rg3">
      <span className="rg3-row">
        {(!pair || hit !== "after") && one(before, zh ? "上家" : "Before", hit !== "after")}
        {(!pair || hit !== "after") && <i className="rg3-to" aria-hidden="true" />}
        {one(drawer, null, false)}
        {(!pair || hit === "after") && <i className="rg3-to" aria-hidden="true" />}
        {(!pair || hit === "after") && one(after, zh ? "下家" : "Next", hit !== "before")}
      </span>
      <span className="rg3-says">
        {who.map((id, i) => (
          <span key={id}>
            {i > 0 && (zh ? "、" : " & ")}
            <strong>{nameOf(id)}</strong>
          </span>
        ))}{" "}
        {zh ? (custom ? (who.length > 1 ? "都受罚" : "受罚") : who.length > 1 ? "各喝一口" : "喝一口") : custom ? (who.length > 1 || you ? "pay" : "pays") : who.length > 1 || you ? "drink" : "drinks"}
      </span>
    </span>
  );
}
