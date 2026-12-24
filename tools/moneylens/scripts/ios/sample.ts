// The statement the tour brings in: an invented month (tests/pdflayouts.ts), as a PDF. npx tsx sample.ts OUT
import { mkdirSync, writeFileSync } from "node:fs";
import { dayOnce } from "../../tests/pdflayouts";
import { makePdf } from "../../tests/pdfmake";

const out = process.argv[2] ?? "ios-out";
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/statement.pdf`, makePdf(dayOnce().map((page) => ({ runs: page.runs.map((run) => ({ text: run.text, x: run.x, y: run.y, size: run.h })) }))));
