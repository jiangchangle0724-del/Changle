// The 3D table's files, fetched while people are still getting ready (the lobby), so the table is there
// when the game starts and not a few seconds after: its code, how the travelers move, and the travelers
// themselves. Only where this screen will draw it; quietly, after what the page itself needs.
import { BASE } from "../base";
import { CHARACTERS } from "../art/characters";
import { world3dWanted } from "./want3d";
import { loadWorld } from "./World3D";

let warmed = false;
export function warmTable(): () => void {
  if (warmed || !world3dWanted()) return () => {};
  const id = window.setTimeout(() => {
    warmed = true;
    const files = ["anims.glb", ...CHARACTERS.map((c) => `${c.key}.glb`)].map((f) => `${BASE}/3d/${f}`);
    void loadWorld()
      .catch(() => {})
      .then(async () => {
        // (one after another: the phone's own requests go first)
        for (const url of files) await fetch(url, { priority: "low" } as RequestInit).then((r) => r.arrayBuffer()).catch(() => {});
      });
  }, 700);
  return () => clearTimeout(id);
}
