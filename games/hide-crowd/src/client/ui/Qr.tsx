// A code to scan, drawn as one shape: on the big screen's lobby, and on a phone's invitation.
import qrcode from "qrcode-generator";
import { useMemo } from "preact/hooks";

export function Qr({ text }: { text: string }) {
  const path = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let d = "";
    for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) if (qr.isDark(row, col)) d += `M${col + 2} ${row + 2}h1v1h-1z`;
    return { d, size: count + 4 };
  }, [text]);
  return (
    <svg class="qr" viewBox={`0 0 ${path.size} ${path.size}`} role="img" aria-label={text} shape-rendering="crispEdges">
      <rect width={path.size} height={path.size} class="qr-paper" />
      <path d={path.d} class="qr-ink" />
    </svg>
  );
}
