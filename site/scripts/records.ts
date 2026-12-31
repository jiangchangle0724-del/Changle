/**
 * Writes 猜歌名's records from scripts/records/ids.json (scripts/song_records.py --write) and the song list:
 *   src/data/recordIds.ts       which songs each has, for the rooms server
 *   src/data/records/<id>.ts    the songs themselves, for one phone: a record is a few KB, the whole list is 1 MB
 *   src/data/mates/<id>.ts      the hard level's wrong titles: its singers' other songs
 * All in the song list's order, so a phone with only the record draws the same four titles as the server.
 *
 *   npx tsx scripts/records.ts
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LISTS } from "../src/data/records";
import { SONG_ROWS } from "../src/data/songs";
import { fromRow, matesOf } from "../src/shared/songs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, "..", "src", "data");
const ids = JSON.parse(fs.readFileSync(path.join(HERE, "records", "ids.json"), "utf8")) as Record<string, number[]>;

fs.mkdirSync(path.join(DATA, "records"), { recursive: true });
fs.mkdirSync(path.join(DATA, "mates"), { recursive: true });
const all = SONG_ROWS.map(fromRow);
const byId = new Map(all.map((s) => [s.id, s]));
const rowOf = new Map(SONG_ROWS.map((r) => [r[0], r]));
const onRecords = new Set(LISTS.flatMap((id) => ids[id] ?? []));
const head = "/** Made by scripts/records.ts from the lists in scripts/records. Don't edit by hand. */\n";
const out: string[] = [];
for (const id of LISTS) {
  const want = new Set(ids[id] ?? []);
  const rows = SONG_ROWS.filter((r) => want.has(r[0]));
  if (rows.length !== want.size) console.warn(id, "lost", want.size - rows.length, "songs that aren't in the list");
  out.push(`  ${/\W/.test(id) ? `"${id}"` : id}: [${rows.map((r) => r[0]).join(",")}],`);
  fs.writeFileSync(
    path.join(DATA, "records", `${id}.ts`),
    `${head}import type { SongRow } from "../../shared/songs";\n\nconst rows: SongRow[] = [\n${rows.map((r) => `  ${JSON.stringify(r)},`).join("\n")}\n];\nexport default rows;\n`,
  );
  const of: Record<string, number[]> = {};
  const more = new Set<number>();
  for (const r of rows) {
    const mates = matesOf(byId.get(r[0])!, all, (x) => onRecords.has(x));
    if (!mates.length) continue;
    of[r[0]] = mates.map((m) => m.id);
    for (const m of mates) if (!want.has(m.id)) more.add(m.id);
  }
  // (only what a title needs: no preview, no cover)
  const extra = [...more].map((x) => rowOf.get(x)!).map((r) => [r[0], r[1], r[2], r[3], r[4], r[5], "", "", r[8], r[9]]);
  fs.writeFileSync(
    path.join(DATA, "mates", `${id}.ts`),
    `${head}import type { SongRow } from "../../shared/songs";\n\nconst mates: { of: Record<string, number[]>; rows: SongRow[] } = {\n  of: ${JSON.stringify(of)},\n  rows: [\n${extra.map((r) => `    ${JSON.stringify(r)},`).join("\n")}\n  ],\n};\nexport default mates;\n`,
  );
  console.log(id, rows.length, "songs,", Object.keys(of).length, "with others by the singer,", rows.filter((r) => (of[r[0]]?.length ?? 0) >= 3).length, "with three");
}
fs.writeFileSync(path.join(DATA, "recordIds.ts"), `${head}import type { ListId } from "./records";\n\nexport const RECORD_IDS: Record<ListId, number[]> = {\n${out.join("\n")}\n};\n`);
