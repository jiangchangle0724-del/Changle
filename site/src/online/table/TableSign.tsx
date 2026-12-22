import { ART } from "../../lib/art";

/** 桌号牌: the table's number standing on the hub, as in a restaurant. On a phone a tap shows the QR code. */
export function TableSign({ code, onTap, label }: { code: string; onTap?: () => void; label: string }) {
  const El = onTap ? "button" : "span";
  return (
    <El type={onTap ? "button" : undefined} data-tap="" className="rt-sign" onClick={onTap} aria-label={onTap ? label : undefined}>
      <img src={`${ART}/table/sign.webp`} alt="" width={384} height={384} decoding="sync" draggable={false} />
      {/* (an M or a W is half as wide again as the rest) */}
      <span className="rt-sign-code" style={{ ["--wide" as string]: (code.match(/[MWQ]/g) ?? []).length }} aria-hidden={onTap ? "true" : undefined}>
        {code}
      </span>
    </El>
  );
}
