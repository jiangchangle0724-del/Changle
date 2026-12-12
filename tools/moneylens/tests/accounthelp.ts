// Invented accounts only. Prepare requests just as the Worker does, with an ephemeral server key.
import { act, prepareAccountKey, type Asked } from "../src/server/account";
import type { Db } from "../src/server/chunks";
import type { Config } from "../src/server/gate";

const server = crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
export const accountWays = () => [{ kind: "account", key: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64") }];

export async function request(db: Db, asked: Asked, now: number, config: Config) {
  const accountKey = await prepareAccountKey(db, asked, () => server);
  return act(db, { ...asked, accountKey }, now, config);
}

// These records can still appear in Devices, though the old endpoint no longer writes them.
export function oldFailure(db: Db, session: string, at: number) {
  db.sql.exec("INSERT INTO events (kind, at, session, label) VALUES ('unlock-failed', ?, ?, 'Chrome on Windows')", at, session);
}
