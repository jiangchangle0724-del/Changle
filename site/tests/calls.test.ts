/** A friend called over to a table is a chat message and nothing else (src/shared/calls.ts). npx tsx tests/calls.test.ts */
import assert from "node:assert/strict";
import { callTo, tableIn } from "../src/shared/calls";
import { CODE_ALPHABET } from "../src/shared/protocol";

for (const c of CODE_ALPHABET) assert.equal(tableIn(callTo(`AB2${c}`)), `AB2${c}`);
// what people write, a sticker, a code that can't be one (no I, L, O, 0 or 1), and anything around it: just words
for (const said of ["", "KTV7", "来 KTV7 桌坐", "[table:]", "[table:KTV]", "[table:KTV77]", "[table:ktv7]", "[table:KTO7]", "[table:KTV7] 快来", " [table:KTV7]", "[toy:wave:2004001000000200]"]) assert.equal(tableIn(said), null, said);
console.log("ok   a call over to a table reads back as its code, and nothing else does");
console.log("\nall passed");
