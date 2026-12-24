/**
 * The two ways a zip is locked with a password, opened with it (zip.ts): the old one (ZipCrypto), which most programs
 * write, and AES as WinZip has it. Alipay and WeChat Pay send a person their own bill locked so, and tell them the
 * password in the app: on a phone there is often nothing that opens it.
 *
 * This is a file format's, and keeps nothing of MoneyLens's safe: the vault's own lock is src/vault/crypto.ts, on the
 * browser's own cryptography, and shares nothing with this. (The browser's is no use here: it has no ZipCrypto, counts
 * AES's blocks from the other end, and answers later, where the readers answer at once.)
 */

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crcStep = (crc: number, byte: number): number => TABLE[(crc ^ byte) & 255]! ^ (crc >>> 8);
/** A CRC-32, as a zip has one of each file. */
export const crcOf = (data: Uint8Array): number => { let crc = -1; for (const byte of data) crc = crcStep(crc, byte); return ~crc >>> 0; };

/** ZipCrypto: 12 bytes go first, the last of which is one of `checks`. Null when it is not: another password. */
export function cryptoOpened(data: Uint8Array, password: Uint8Array, checks: readonly number[]): Uint8Array | null {
  let a = 0x12345678, b = 0x23456789, c = 0x34567890;
  const step = (byte: number): void => {
    a = crcStep(a, byte);
    b = (Math.imul(b + (a & 255), 134_775_813) + 1) | 0;
    c = crcStep(c, b >>> 24);
  };
  password.forEach(step);
  const plain = data.map((byte) => {
    const word = (c | 2) & 0xffff, out = byte ^ ((Math.imul(word, word ^ 1) >>> 8) & 255);
    step(out);
    return out;
  });
  return plain.length >= 12 && checks.includes(plain[11]!) ? plain.subarray(12) : null;
}

const turned = (n: number, by: number): number => (n << by) | (n >>> (32 - by));
const START = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0], words = new Int32Array(80);
/** SHA-1 (RFC 3174): one block of 64 bytes more. */
function block(h: readonly number[], view: DataView, at: number): number[] {
  let [a, b, c, d, e] = h as [number, number, number, number, number];
  for (let i = 0; i < 80; i++) {
    words[i] = i < 16 ? view.getInt32(at + i * 4) : turned(words[i - 3]! ^ words[i - 8]! ^ words[i - 14]! ^ words[i - 16]!, 1);
    const mix = i < 20 ? ((b & c) | (~b & d)) + 0x5a827999 : i < 40 ? (b ^ c ^ d) + 0x6ed9eba1 : i < 60 ? ((b & c) | (b & d) | (c & d)) + 0x8f1bbcdc : (b ^ c ^ d) + 0xca62c1d6;
    const next = (turned(a, 5) + mix + e + words[i]!) | 0;
    e = d;
    d = c;
    c = turned(b, 30);
    b = a;
    a = next;
  }
  return [a, b, c, d, e].map((n, i) => (n + h[i]!) | 0);
}
/** SHA-1 of `data`, after `done` bytes (whole blocks) that `from` stands for. */
export function sha1(data: Uint8Array, from: readonly number[] = START, done = 0): Uint8Array {
  const whole = new Uint8Array(((data.length + 72) >> 6) << 6), view = new DataView(whole.buffer), out = new Uint8Array(20);
  whole.set(data);
  whole[data.length] = 128;
  view.setUint32(whole.length - 8, Math.floor((done + data.length) / 2 ** 29));
  view.setUint32(whole.length - 4, ((done + data.length) * 8) >>> 0);
  let h = [...from];
  for (let at = 0; at < whole.length; at += 64) h = block(h, view, at);
  h.forEach((n, i) => new DataView(out.buffer).setInt32(i * 4, n));
  return out;
}
/** HMAC-SHA1 (RFC 2104) with one key: what is the same for everything it is asked of is worked out once. */
export function hmac(key: Uint8Array): (data: Uint8Array) => Uint8Array {
  const first = new Uint8Array(64);
  first.set(key.length > 64 ? sha1(key) : key);
  const [inside, outside] = [0x36, 0x5c].map((by) => block(START, new DataView(first.map((n) => n ^ by).buffer), 0));
  return (data) => sha1(sha1(data, inside, 64), outside, 64);
}
/** PBKDF2 (RFC 8018) with it. */
export function stretched(password: Uint8Array, salt: Uint8Array, times: number, length: number): Uint8Array {
  const mac = hmac(password), out = new Uint8Array(length);
  for (let n = 1, at = 0; at < length; n++, at += 20) {
    let one = mac(new Uint8Array([...salt, 0, 0, n >> 8, n & 255]));
    const all = one.slice();
    for (let i = 1; i < times; i++) {
      one = mac(one);
      for (let j = 0; j < 20; j++) all[j]! ^= one[j]!;
    }
    out.set(all.subarray(0, length - at), at);
  }
  return out;
}

/** AES's table of bytes (FIPS 197): each one's inverse, stirred. */
const SBOX = new Uint8Array(256);
const twice = (n: number): number => ((n << 1) ^ (n & 128 ? 0x11b : 0)) & 255;
for (let p = 1, q = 1, first = true; first || p !== 1; first = false) {
  p ^= twice(p);
  for (const by of [1, 2, 4]) q ^= (q << by) & 255;
  if (q & 128) q ^= 9;
  SBOX[p] = q ^ ((q << 1) | (q >> 7)) ^ ((q << 2) | (q >> 6)) ^ ((q << 3) | (q >> 5)) ^ ((q << 4) | (q >> 4)) ^ 0x63;
}
SBOX[0] = 0x63;
/** AES locking one block of 16 bytes, over and over with one key. */
export function aes(key: Uint8Array): (data: Uint8Array) => Uint8Array {
  const rounds = key.length / 4 + 6, keys = new Uint8Array(16 * (rounds + 1));
  keys.set(key);
  for (let at = key.length, more = 1; at < keys.length; at += 4) {
    let last = [...keys.subarray(at - 4, at)];
    if (at % key.length === 0) {
      last = [SBOX[last[1]!]! ^ more, SBOX[last[2]!]!, SBOX[last[3]!]!, SBOX[last[0]!]!];
      more = twice(more);
    } else if (key.length > 24 && at % key.length === 16) last = last.map((n) => SBOX[n]!);
    for (let i = 0; i < 4; i++) keys[at + i] = keys[at + i - key.length]! ^ last[i]!;
  }
  const now = new Uint8Array(16), was = new Uint8Array(16);
  return (data) => {
    for (let i = 0; i < 16; i++) now[i] = data[i]! ^ keys[i]!;
    for (let round = 1; round <= rounds; round++) {
      // (each byte by the table, and each row turned by its number)
      for (let i = 0; i < 16; i++) was[i] = SBOX[now[(i + 4 * (i % 4)) % 16]!]!;
      for (let i = 0; i < 16; i++) {
        const c = i & 12, mixed = round === rounds ? was[i]! : twice(was[i]! ^ was[c + ((i + 1) & 3)]!) ^ was[c + ((i + 1) & 3)]! ^ was[c + ((i + 2) & 3)]! ^ was[c + ((i + 3) & 3)]!;
        now[i] = mixed ^ keys[round * 16 + i]!;
      }
    }
    return now;
  };
}

/**
 * WinZip's AES: salt, two bytes that say whether the password is right, what is locked, and ten bytes of an HMAC of it.
 * `strength`: 1, 2 or 3, for a key of 16, 24 or 32 bytes. Null when either does not agree: another password.
 */
export function aesOpened(data: Uint8Array, password: Uint8Array, strength: number): Uint8Array | null {
  const length = 8 + strength * 8, salted = length / 2;
  if (data.length < salted + 12) return null;
  const keys = stretched(password, data.subarray(0, salted), 1000, length * 2 + 2), inside = data.slice(salted + 2, -10), said = data.subarray(-10);
  if (keys[length * 2] !== data[salted] || keys[length * 2 + 1] !== data[salted + 1]) return null;
  const mac = hmac(keys.subarray(length, length * 2))(inside);
  if (said.some((byte, i) => byte !== mac[i])) return null;
  const lock = aes(keys.subarray(0, length)), count = new Uint8Array(16), left = new DataView(count.buffer);
  for (let at = 0, n = 1; at < inside.length; at += 16, n++) {
    left.setUint32(0, n, true);
    const by = lock(count);
    for (let i = at; i < Math.min(at + 16, inside.length); i++) inside[i]! ^= by[i - at]!;
  }
  return inside;
}
