// What is already stored must keep opening (the review of C39, 2026-12-12). `tests/golden.ts` kept a vault made once
// with a passphrase; C39 took passphrases out, and that file with them. What real vaults hold since D1′ is two things:
// chunks sealed with the vault key (src/vault/crypto.ts), and the vault key sealed with the server's key for the
// account (the account way, src/server/ways.ts). One of each was made once on 12 December 2026 from invented keys and is
// kept below. **Never make them again.** If one stops opening, the change that broke it would lock every vault out: a
// format changes only with a new version that still reads the old one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { open, openJson, VERSION } from "../src/vault/crypto";
import { openAccountWay } from "../src/server/ways";

/** Invented keys, the same every run: bytes start, start + 7, … */
const bytes = (start: number): Uint8Array<ArrayBuffer> => Uint8Array.from({ length: 32 }, (_, i) => (start + i * 7) & 255);
const aes = (raw: Uint8Array<ArrayBuffer>) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
const VAULT = "goldenVaultAAAAAAAAAAA";
const CHUNK = { id: "goldenChunkBBBBBBBBBBA", type: "records" };
const ACCOUNT = "ugoldaaaa1";
const PLAIN = `{"v":1,"records":[{"id":"x","note":"an invented record, kept once"}]}`;
const BLOB =
  "01d533495b253f75063240df4ba480c42c0327971d1a9d05ce073a5c4291db5d5ad61ec145f8149ebe292cb3841120ec8bc77d9359c41bc83ef26f5a52bdfde1a5fa65d2598e0d9b01b384dc8b8be4202210025cdf8f67ea905f7dfe4442465eb903";
const WAY = { account: ACCOUNT, vault: VAULT, id: "BK4fO9mX82UwgMA6ROL88w", wrapper: `{"iv":"HkySRLHOd6Kx8Vrj","sealed":"pX1-qrdRshi2gLV7xY9T2a7bckeil8WQd88EswoYv7p4VOaN5890-KbF_nolPb8h"}` };

test("a chunk sealed on 12 December 2026 still opens, as the same bytes, and only as what it was sealed as", async () => {
  const vault = { id: VAULT, key: await aes(bytes(1)) };
  const blob = Uint8Array.from(Buffer.from(BLOB, "hex"));
  assert.equal(blob[0], VERSION);
  assert.equal(new TextDecoder().decode((await open(vault, CHUNK, blob))!), PLAIN);
  assert.deepEqual(await openJson(vault, CHUNK, blob), { value: JSON.parse(PLAIN) });
  // bound to its vault, its chunk and its type, and to every byte
  assert.equal(await open({ ...vault, id: "goldenVaultCCCCCCCCCCA" }, CHUNK, blob), null);
  assert.equal(await open(vault, { ...CHUNK, id: "goldenChunkDDDDDDDDDDA" }, blob), null);
  assert.equal(await open(vault, { ...CHUNK, type: "imports" }, blob), null);
  const changed = blob.slice();
  changed[changed.length - 1]! ^= 1;
  assert.equal(await open(vault, CHUNK, changed), null);
});

test("an account way sealed on 12 December 2026 still gives the vault key, and only to its account and vault", async () => {
  const server = await aes(bytes(101));
  const opened = await openAccountWay(WAY, server);
  assert.equal(opened.key, Buffer.from(bytes(1)).toString("base64"));
  await assert.rejects(openAccountWay({ ...WAY, account: "uotheraaa1" }, server));
  await assert.rejects(openAccountWay({ ...WAY, vault: "goldenVaultCCCCCCCCCCA" }, server));
  await assert.rejects(openAccountWay(WAY, await aes(bytes(102))));
});
