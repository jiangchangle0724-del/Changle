/**
 * Writes 猜歌名's records from scripts/records/ids.json (scripts/song_records.py --write) and the song list:
 *   src/data/recordIds.ts       which songs each has, for the rooms server
 *   src/data/records/<id>.ts    the songs themselves, for one phone: a record is a few KB, the whole list is 1 MB
 * Both in the song list's order, so a phone with only the record draws the same four titles as the server.
 *
 *   npx tsx scripts/records.ts
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LISTS } from "../src/data/records";
import { SONG_ROWS } from "../src/data/songs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, "..", "src", "data");
const ids = JSON.parse(fs.readFileSync(path.join(HERE, "records", "ids.json"), "utf8")) as Record<string, number[]>;

fs.mkdirSync(path.join(DATA, "records"), { recursive: true });
const head = "/** Made by scripts/records.ts from the lists in scripts/records. Don't edit by hand. */\n";
const out: string[] = [];
for (const id of LISTS) {
  const want = new Set(ids[id] ?? []);
  const rows = SONG_ROWS.filter((r) => want.has(r[0]));
  if (rows.length !== want.size) console.warn(id, "lost", want.size - rows.length, "songs that aren't in the list");
  out.push(`  ${id}: [${rows.map((r) => r[0]).join(",")}],`);
  fs.writeFileSync(
    path.join(DATA, "records", `${id}.ts`),
    `${head}import type { SongRow } from "../../shared/songs";\n\nconst rows: SongRow[] = [\n${rows.map((r) => `  ${JSON.stringify(r)},`).join("\n")}\n];\nexport default rows;\n`,
  );
  console.log(id, rows.length);
}
fs.writeFileSync(path.join(DATA, "recordIds.ts"), `${head}import type { ListId } from "./records";\n\nexport const RECORD_IDS: Record<ListId, number[]> = {\n${out.join("\n")}\n};\n`);
