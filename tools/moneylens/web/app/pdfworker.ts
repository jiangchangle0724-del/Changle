// PDF.js's worker, as scripts/build-app.mjs builds it: what an older phone lacks first (older.ts), then the worker itself.
import "./older";
import "pdfjs-dist/legacy/build/pdf.worker.min.mjs";
