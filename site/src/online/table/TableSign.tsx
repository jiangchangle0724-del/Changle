import { ART } from "../../lib/art";

/** How long the number runs, in ems of the display type: a W is half as wide again as a 7. (scripts/openings.ts counts the same way.) */
export const runOf = (code: string) => [...code].reduce((sum, c) => sum + (c === "W" ? 1.4 : c === "M" ? 1.26 : "ACDGHNQVY".includes(c) ? 0.98 : 0.9), 0);

/** 桌号牌: the table's number standing on the hub, as in a restaurant. On a phone a tap shows the QR code. */
export function TableSign({ code, onTap, label }: { code: string; onTap?: () => void; label: string }) {
  const El = onTap ? "button" : "span";
  return (
    <El type={onTap ? "button" : undefined} data-tap="" className="rt-sign" onClick={onTap} aria-label={onTap ? label : undefined}>
      <img src={`${ART}/table/sign.webp`} alt="" width={384} height={384} decoding="sync" draggable={false} />
      <span className="rt-sign-code" style={{ ["--run" as string]: runOf(code).toFixed(2) }} aria-hidden={onTap ? "true" : undefined}>
        {code}
      </span>
    </El>
  );
}
