/**
 * The inbox's seal (assessment 1.33). A statement sent to MoneyLens by email or from a phone's share sheet is sealed
 * on arrival to the public half of a key pair whose private half only the person's vault holds (`src/app/inbox.ts`).
 * ECDH on P-256 with a key pair made for that one file, HKDF-SHA-256 over the shared secret (its salt: both public
 * keys), AES-256-GCM with the drop's id as additional data. The server seals (`sealDrop`) and keeps nothing that
 * opens; a device with the vault open opens (`openDrop`). WebCrypto only: the same code runs in the Worker, the
 * browser and Node.
 *
 * What is sealed: a head (how it came, when, the file's name, who sent it) and the file. Laid out as the version
 * (one byte), the file's own public key (65 bytes), the IV (12), then AES-GCM's output over the head's length (four
 * bytes, big-endian), the head (JSON) and the file.
 */
import { base64url } from "./ids";

export const SEAL_VERSION = 1;
/** A P-256 public key, uncompressed: 0x04 and two 32-byte numbers. */
export const PUBLIC_BYTES = 65;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const INFO = new TextEncoder().encode("moneylens-inbox-v1");
const CURVE = { name: "ECDH", namedCurve: "P-256" } as const;

/** How it came: a file by email or from a Shortcut, or a notice of a payment that a Shortcut passed on (1.39). */
export type Via = "email" | "shortcut" | "notice";
export type DropHead = { v: 1; via: Via; at: number; name?: string; from?: string };

/** The longest name and sender kept in a head. */
export const NAME_CHARS = 120;
export const FROM_CHARS = 254;

/** The inbox's secret: 20 random bytes, in lower-case base32 (it is also an email address's local part). */
export const isInboxToken = (s: unknown): s is string => typeof s === "string" && /^[a-z2-7]{32}$/.test(s);

export function newInboxToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  let bits = 0, value = 0, out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) out += alphabet[(value >>> (bits -= 5)) & 31];
  }
  bytes.fill(0);
  return out;
}

/** What the server keeps of the secret: its SHA-256, in base64url. Null for what is not a secret. */
export async function inboxHash(token: unknown): Promise<string | null> {
  if (!isInboxToken(token)) return null;
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
}
export const isInboxHash = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9_-]{43}$/.test(s);

/** A P-256 public key as the server keeps it: uncompressed, 65 bytes. */
export const isPublicKey = (bytes: Uint8Array): boolean => bytes.length === PUBLIC_BYTES && bytes[0] === 4;

/** Does it start as a PDF does? */
export const isPdf = (bytes: Uint8Array): boolean => bytes.length > 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;

function joined(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) out.set(part, (at += part.length) - part.length);
  return out;
}

const additional = (id: string): Uint8Array<ArrayBuffer> => new Uint8Array(new TextEncoder().encode(`moneylens-inbox-v1:${id}`));
/** ECDH with their public key (as an object both the browser's and the Worker's typings take). */
const ecdh = (theirs: CryptoKey) => ({ name: "ECDH", public: theirs }) as unknown as Parameters<SubtleCrypto["deriveBits"]>[0];

async function aesKey(shared: ArrayBuffer, salt: Uint8Array<ArrayBuffer>, use: "encrypt" | "decrypt"): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt, info: INFO }, base, { name: "AES-GCM", length: 256 }, false, [use]);
}

/** Seals a file to `recipient` (a public key as `isPublicKey`), for the drop `id`. */
export async function sealDrop(recipient: Uint8Array, id: string, head: DropHead, file: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  if (!isPublicKey(recipient)) throw new Error("public key");
  const to = joined(recipient);
  const theirs = await crypto.subtle.importKey("raw", to, CURVE, false, []);
  const mine = (await crypto.subtle.generateKey(CURVE, true, ["deriveBits"])) as CryptoKeyPair;
  const own = new Uint8Array((await crypto.subtle.exportKey("raw", mine.publicKey)) as ArrayBuffer);
  const shared = await crypto.subtle.deriveBits(ecdh(theirs), mine.privateKey, 256);
  const key = await aesKey(shared, joined(own, to), "encrypt");
  const told = new TextEncoder().encode(JSON.stringify(head));
  const plain = new Uint8Array(4 + told.length + file.length);
  new DataView(plain.buffer).setUint32(0, told.length);
  plain.set(told, 4);
  plain.set(file, 4 + told.length);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  try {
    const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: additional(id) }, key, plain));
    return joined(new Uint8Array([SEAL_VERSION]), own, iv, sealed);
  } finally {
    plain.fill(0);
  }
}

const isHead = (x: unknown): x is DropHead => {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return false;
  const h = x as Record<string, unknown>;
  return h.v === 1 && (h.via === "email" || h.via === "shortcut" || h.via === "notice") && typeof h.at === "number" && Number.isSafeInteger(h.at) && h.at >= 0
    && (h.name === undefined || (typeof h.name === "string" && h.name.length <= NAME_CHARS))
    && (h.from === undefined || (typeof h.from === "string" && h.from.length <= FROM_CHARS));
};

/** Opens what `sealDrop` sealed, with the private key and its public half. Null for anything that does not open. */
export async function openDrop(privateKey: CryptoKey, publicKey: Uint8Array, id: string, bytes: Uint8Array): Promise<{ head: DropHead; file: Uint8Array } | null> {
  const body = 1 + PUBLIC_BYTES + IV_BYTES;
  if (bytes.length < body + 4 + TAG_BYTES || bytes[0] !== SEAL_VERSION || !isPublicKey(publicKey)) return null;
  const sealed = joined(bytes);
  const own = sealed.subarray(1, 1 + PUBLIC_BYTES);
  try {
    const theirs = await crypto.subtle.importKey("raw", own, CURVE, false, []);
    const shared = await crypto.subtle.deriveBits(ecdh(theirs), privateKey, 256);
    const key = await aesKey(shared, joined(own, publicKey), "decrypt");
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.subarray(1 + PUBLIC_BYTES, body), additionalData: additional(id) }, key, sealed.subarray(body)));
    const told = new DataView(plain.buffer).getUint32(0);
    if (4 + told > plain.length) return null;
    const head: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(plain.subarray(4, 4 + told)));
    return isHead(head) ? { head, file: plain.subarray(4 + told) } : null;
  } catch {
    return null;
  }
}
