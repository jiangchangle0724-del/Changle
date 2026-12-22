import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** A link as a QR code: an SVG to set as it is (empty until it's drawn, or if it can't be). */
export function useQr(link: string, dark = "#0e0c22") {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark, light: "#00000000" } })
      .then((s) => live && setSvg(s))
      .catch(() => live && setSvg(""));
    return () => {
      live = false;
    };
  }, [link, dark]);
  return svg;
}
