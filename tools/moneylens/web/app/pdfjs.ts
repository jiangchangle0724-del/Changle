// PDF.js for the app's page, as a script of its own: src/web/pdfload.ts loads it only when a PDF is chosen, and
// scripts/build-app.mjs builds it (with its worker) beside the app's script.
import "./older";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

(globalThis as { MoneyLensPdf?: unknown }).MoneyLensPdf = pdfjs;
