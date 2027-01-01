// The little pictures of a move on the television (stage/moments.ts): one from every two counts, and a clap among them
// when there's a clap. Run: npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { poseOf } from "../src/client/coach/moves";
import { momentOf, momentsOf } from "../src/client/stage/moments";
import { SONGS, songMoves } from "../src/shared/songs";

const ALL = [...new Set(SONGS.flatMap(songMoves))];
const at = (id: string, p: number) => poseOf({ kind: "move", id }, p, 0);

describe("the moments a move's pictures show", () => {
  it("are four, one from every two counts, and the one shown by itself is one of them", () => {
    for (const id of ALL) {
      const m = momentsOf(id);
      assert.equal(m.length, 4, id);
      m.forEach((p, i) => assert.ok(p >= 2 * i && p < 2 * i + 2, `${id}: ${m.join(" ")}`));
      assert.ok(m.includes(momentOf(id)), id);
    }
  });

  it("a clap is in them, and the open hands before it", () => {
    for (const id of ["cb-clap", "cs-clap", "cs-everybody", "hn-open"]) {
      const wide = momentsOf(id).map((p) => Math.hypot(...at(id, p).hR.map((v, i) => v - at(id, p).hL[i]!)));
      assert.ok(Math.min(...wide) < 0.09, `${id}: no clap`);
      assert.ok(Math.max(...wide) > 0.3, `${id}: no open hands`);
    }
  });

  it("aren't the same picture twice running, when the move has two", () => {
    for (const id of ["wm-break", "cs-dryer", "macarena-arms", "cb-clap"]) {
      const m = momentsOf(id).map((p) => at(id, p));
      for (let i = 1; i < 4; i++) {
        const far = Math.max(...(["hR", "hL"] as const).map((h) => Math.hypot(...m[i]![h].map((v, k) => v - m[i - 1]![h][k]!))));
        assert.ok(far > 0.1, `${id}: ${i} and ${i + 1}`);
      }
    }
  });
});
