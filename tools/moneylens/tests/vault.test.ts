import assert from "node:assert/strict";
import { testVault } from "./vaulthelp";
import { seal, open, sealJson, openJson, VERSION, MAX_CHUNK_BYTES, isNewer } from "../src/vault/crypto";
import test from "node:test";
import { newId } from "../src/core/ids";

const hex = (bytes: ArrayBuffer | Uint8Array): string => Buffer.from(bytes as Uint8Array).toString("hex");
const unhex = (text: string) => new Uint8Array(Buffer.from(text, "hex"));
const utf8 = (text: string) => new TextEncoder().encode(text);
const subtle = crypto.subtle;

const chunk = () => ({ id: newId(), type: "txns" });
test("known answers: AES-256-GCM (McGrew and Viega, test cases 13 to 16)", async () => {
  const gcm = async (key: string, iv: string, plaintext: string, aad = "") => {
    const k = await subtle.importKey("raw", unhex(key), "AES-GCM", false, ["encrypt"]);
    return hex(await subtle.encrypt({ name: "AES-GCM", iv: unhex(iv), additionalData: unhex(aad), tagLength: 128 }, k, unhex(plaintext)));
  };
  const K = "feffe9928665731c6d6a8f9467308308feffe9928665731c6d6a8f9467308308";
  const P = "d9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b391aafd255";
  const C = "522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662898015ad";
  assert.equal(await gcm("00".repeat(32), "00".repeat(12), ""), "530f8afbc74536b9a963b4f1c4cb738b");
  assert.equal(await gcm("00".repeat(32), "00".repeat(12), "00".repeat(16)), "cea7403d4d606b6e074ec5d3baf39d18d0d1c8a799996bf0265b98b5d48ab919");
  assert.equal(await gcm(K, "cafebabefacedbaddecaf888", P), `${C}b094dac5d93471bdec1a502270e3cc6c`);
  assert.equal(await gcm(K, "cafebabefacedbaddecaf888", P.slice(0, 120), "feedfacedeadbeeffeedfacedeadbeefabaddad2"), `${C.slice(0, 120)}76fc6ece0f4e1768cddf8853bb2d551b`);
});

test("sealing: every blob is different, and it opens only as the chunk it was sealed as", async () => {
  const vault = await testVault();
  const name = chunk();
  const plaintext = utf8("the same words twice");
  const [a, b] = [await seal(vault, name, plaintext), await seal(vault, name, plaintext)];
  assert.notEqual(hex(a), hex(b), "a fresh nonce each time");
  assert.notEqual(hex(a.subarray(1, 13)), hex(b.subarray(1, 13)));
  assert.deepEqual(await open(vault, name, a), plaintext);
  assert.deepEqual(await open(vault, name, b), plaintext);
  assert.deepEqual(await open(vault, name, await seal(vault, name, new Uint8Array(0))), new Uint8Array(0));
  // moved to another chunk, another type, or another vault: it doesn't open
  assert.equal(await open(vault, { id: newId(), type: name.type }, a), null);
  assert.equal(await open(vault, { id: name.id, type: "rules" }, a), null);
  assert.equal(await open({ id: newId(), key: vault.key }, name, a), null);
  const stranger = await subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  assert.equal(await open({ id: vault.id, key: stranger }, name, a), null);
  // names that aren't names are an error, not a silent pass
  await assert.rejects(seal(vault, { id: "short", type: "txns" }, plaintext), RangeError);
  await assert.rejects(seal(vault, { id: name.id, type: "Has\nNewline" }, plaintext), RangeError);
  await assert.rejects(open(vault, { id: name.id, type: "" }, a), RangeError);
  await assert.rejects(seal(vault, name, new Uint8Array(MAX_CHUNK_BYTES + 1)), RangeError);
  assert.equal((await seal(vault, name, new Uint8Array(MAX_CHUNK_BYTES))).length, 1 + 12 + MAX_CHUNK_BYTES + 16);
});

test("a key that could be exported is never used, whoever built the vault object (VAULT-3)", async () => {
  const vault = await testVault();
  const name = chunk();
  const blob = await seal(vault, name, utf8("hello"));
  const exportable = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  await assert.rejects(seal({ id: vault.id, key: exportable }, name, utf8("hello")), RangeError);
  await assert.rejects(open({ id: vault.id, key: exportable }, name, blob), RangeError);
});

test("tampering: one flipped bit anywhere, a cut, or an added byte, and it doesn't open", async () => {
  const vault = await testVault();
  const name = chunk();
  const blob = await seal(vault, name, utf8("opening balance 1029.92, closing balance 1234.56"));
  for (let at = 0; at < blob.length; at++) {
    const changed = blob.slice();
    changed[at] = changed[at]! ^ (1 << (at % 8));
    assert.equal(await open(vault, name, changed), null, `byte ${at}`);
  }
  assert.equal(await open(vault, name, blob.subarray(0, blob.length - 1)), null);
  assert.equal(await open(vault, name, blob.subarray(1)), null);
  assert.equal(await open(vault, name, Uint8Array.of(...blob, 0)), null);
  assert.equal(await open(vault, name, new Uint8Array(0)), null);
  assert.equal(await open(vault, name, new Uint8Array(28)), null);
  // a blob that claims a later version is not read, and says what it claims
  const later = blob.slice();
  later[0] = VERSION + 1;
  assert.ok(isNewer(later) && !isNewer(blob) && !isNewer(new Uint8Array(0)));
  assert.equal(await open(vault, name, later), null);
});

test("JSON in a chunk", async () => {
  const vault = await testVault();
  const name = chunk();
  const value = { txns: [{ id: "a", amount: -8437, description: "大统华 T&T" }], n: null };
  assert.deepEqual(await openJson(vault, name, await sealJson(vault, name, value)), { value });
  assert.deepEqual(await openJson(vault, name, await sealJson(vault, name, null)), { value: null });
  assert.equal(await openJson(vault, name, await seal(vault, name, utf8("{not json"))), null);
  assert.equal(await openJson(vault, name, await seal(vault, name, Uint8Array.of(0xff, 0xfe, 0x7b))), null);
  assert.equal(await openJson(vault, { id: newId(), type: "txns" }, await sealJson(vault, name, value)), null);
});
