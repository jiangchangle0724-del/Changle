/** A zip opened for the statements in it, with the password it asks for (src/core/zip.ts, src/core/zippass.ts). Invented files only (SEC-12). */
import assert from "node:assert/strict";
import { createCipheriv, createHash, createHmac, pbkdf2Sync } from "node:crypto";
import { test } from "node:test";
import { answer } from "../src/app/readerjob";
import { unzip } from "../src/core/zip";
import { aes, crcOf, hmac, sha1, stretched } from "../src/core/zippass";
import { alipayFile, wechatFile, type Row } from "./walletsamples";
import { zipOf, type Packed } from "./workbook";

const text = "交易时间,金额\n2026-12-22,25.50\n".repeat(40), named = (bytes: Uint8Array, password?: string): string[] => { const opened = unzip(bytes, password); return opened.is === "files" ? opened.files.map((f) => f.name) : [opened.is, ...(opened.is === "locked" ? [String(opened.wrong)] : [])]; };
const chance = (seed: number) => (): number => ((seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648), seed / 2_147_483_648);
const bytes = (next: () => number, length: number): Uint8Array => new Uint8Array(length).map(() => Math.floor(next() * 256));

test("the statements in a zip, by their kind of file: whatever folder they are in, and nothing else that is", () => {
  const inside: Packed[] = [{ name: "bills/", from: "" }, { name: "bills/a.csv", from: text }, { name: "b.XLSX", from: "x" }, { name: "deep/er/c.pdf", from: "%PDF", stored: true }, { name: "__MACOSX/bills/._a.csv", from: "x" }, { name: ".hidden.csv", from: "x" }, { name: "read me.docx", from: "x" }, { name: "photo.jpg", from: "x" }];
  assert.deepEqual(named(zipOf(inside)), ["a.csv", "b.XLSX", "c.pdf"]);
  const opened = unzip(zipOf(inside));
  assert.ok(opened.is === "files" && new TextDecoder().decode(opened.files[0]!.bytes) === text);
  assert.deepEqual(named(zipOf([{ name: "photo.jpg", from: "x" }])), ["none"]);
  assert.deepEqual(named(zipOf([])), ["none"]);
  assert.deepEqual(named(new Uint8Array([1, 2, 3])), ["none"]);
});

test("one with a password: asked for, told when it is wrong, and opened with it, however it was locked", () => {
  for (const bits of [undefined, 128, 192, 256] as const) for (const stored of [false, true]) for (const password of ["123456", "Aa 9!中文"]) {
    const zip = zipOf([{ name: "支付宝交易明细(20261201-20261224).csv", from: text, stored, lock: { password, ...(bits ? { bits } : {}) } }]), way = `${bits} ${stored} ${password}`;
    assert.deepEqual(named(zip), ["locked", "false"], way);
    for (const wrong of ["", "12345", "1234567", "123457", "aa 9!中文"]) assert.deepEqual(named(zip, wrong), ["locked", "true"], `${way} / ${wrong}`);
    const opened = unzip(zip, password);
    assert.ok(opened.is === "files", way);
    assert.equal(new TextDecoder().decode(opened.files[0]!.bytes), text, way);
  }
});

test("no other password opens the old kind of lock, though one in 256 gets past its first look", () => {
  const zip = zipOf([{ name: "a.csv", from: text, lock: { password: "482913" } }]), short = zipOf([{ name: "a.csv", from: "a", stored: true, lock: { password: "482913" } }]);
  for (let n = 0; n < 1500; n++) for (const one of [zip, short]) assert.deepEqual(named(one, String(100_000 + n * 7)), ["locked", "true"], String(n));
});

test("a damaged one, locked or not, is refused or asks again, and is never waited for", () => {
  const next = chance(11), start = Date.now();
  for (const lock of [undefined, { password: "123456" }, { password: "123456", bits: 256 as const }]) {
    const whole = zipOf([{ name: "a.csv", from: text, ...(lock ? { lock } : {}) }, { name: "b.csv", from: text.slice(0, 90), stored: true }]);
    for (let i = 0; i < 150; i++) {
      const damaged = whole.slice(0, i % 3 ? whole.length : Math.floor(next() * whole.length));
      for (let n = 0; n <= i % 4; n++) damaged[Math.floor(next() * damaged.length)] = Math.floor(next() * 256);
      assert.ok(["files", "locked", "none"].includes(unzip(damaged, lock?.password).is));
    }
  }
  assert.ok(Date.now() - start < 20_000);
  // (a file in it that says it is larger than any statement taken is not unpacked)
  assert.deepEqual(named(zipOf([{ name: "a.csv", from: text, size: 11 * 1024 * 1024 }])), ["none"]);
});

test("the sums behind it are the standard ones", () => {
  const next = chance(5);
  assert.equal(crcOf(new TextEncoder().encode("123456789")), 0xcbf43926);
  for (let i = 0; i < 200; i++) {
    const data = bytes(next, i), key = bytes(next, (i * 3) % 140);
    assert.deepEqual(Buffer.from(sha1(data)), createHash("sha1").update(data).digest(), `sha1 ${i}`);
    assert.deepEqual(Buffer.from(hmac(key)(data)), createHmac("sha1", key).update(data).digest(), `hmac ${i}`);
    for (const length of [16, 24, 32]) {
      const by = bytes(next, length), block = bytes(next, 16);
      assert.deepEqual(Buffer.from(aes(by)(block)), createCipheriv(`aes-${length * 8}-ecb`, by, null).setAutoPadding(false).update(block), `aes ${length} ${i}`);
    }
  }
  for (const [length, times] of [[20, 1], [34, 3], [50, 10], [66, 1000]] as const) {
    const password = bytes(next, 9), salt = bytes(next, 16);
    assert.deepEqual(Buffer.from(stretched(password, salt, times, length)), pbkdf2Sync(password, salt, times, length, "sha1"));
  }
});

test("the worker's answer: what the two apps email, opened with its password and read; and a zip of nothing that can be", () => {
  const rows: Row[] = [{ at: "2026-12-23 18:22:10", kind: "餐饮美食", who: "一碗半米粉", what: "到店消费", way: "支出", yuan: 18 }], hints = { currency: "CAD", today: "2026-12-24" };
  for (const [name, from, bits] of [["alipay_record.csv", alipayFile(rows), undefined], ["微信支付账单流水文件.xlsx", wechatFile(rows), 256]] as const) {
    const opened = answer({ op: "unzip", bytes: zipOf([{ name, from, lock: { password: "482913", ...(bits ? { bits } : {}) } }]), password: "482913" });
    assert.ok(opened.is === "files");
    const read = answer({ op: "file", bytes: opened.files[0]!.bytes, hints });
    assert.deepEqual(read.is === "read" && read.statements.map((s) => [s.account.wallet, s.off, s.lines.map((l) => [l.posted, l.amount, l.description])]), [[name.endsWith("csv") ? "alipay" : "wechat", 0, [["2026-12-23", -1800, "一碗半米粉"]]]]);
  }
  assert.deepEqual(answer({ op: "unzip", bytes: zipOf([{ name: "photo.jpg", from: "x" }]) }), { is: "refused", why: "archive" });
});
