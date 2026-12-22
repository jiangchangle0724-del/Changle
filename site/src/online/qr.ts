import QRCode from "qrcode";
import { useMemo } from "react";

/** A link as a QR code: an SVG to set as it is, there from the first frame (empty if it can't be drawn). */
export function useQr(link: string, dark = "#0e0c22") {
  return useMemo(() => {
    let svg = "";
    // (with a callback it's drawn there and then)
    QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark, light: "#00000000" } }, (error, drawn) => {
      if (!error) svg = drawn;
    });
    return svg;
  }, [link, dark]);
}
