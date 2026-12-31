// PDF.js's worker once more, for a PDF that turned out to be a scan: with what opens the kinds of picture scanners write
// (JBIG2 and a fax's coding; JPEG 2000), which PDF.js would otherwise fetch (scripts/spelled.mjs). It is asked for only
// then (src/web/pdfload.ts), so an ordinary PDF costs no more than it did.
import "./older";
import jbig2 from "pdfjs-dist/wasm/jbig2_nowasm_fallback.js";
import openjpeg from "pdfjs-dist/wasm/openjpeg_nowasm_fallback.js";
import "pdfjs-dist/legacy/build/pdf.worker.min.mjs";

(globalThis as { MoneyLensScans?: unknown }).MoneyLensScans = { "jbig2_nowasm_fallback.js": jbig2, "openjpeg_nowasm_fallback.js": openjpeg };
