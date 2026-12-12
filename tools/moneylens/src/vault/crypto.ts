import { MAX_CHUNK_BYTES } from "./sizes";
import { isId } from "../core/ids";

/** The format of blobs. A reader that meets a larger number must not guess. */
export const VERSION = 1;
const CONTEXT = `moneylens/v${VERSION}`;
export { MAX_CHUNK_BYTES };
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

/** An unlocked vault: its id and its key. The key cannot be exported and lives only in memory. */
export type OpenVault = { id: string; key: CryptoKey };

/** What a chunk is, for the server and for authentication: its random id and its type. */
export type ChunkName = { id: string; type: string };

const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
const isType = (s: unknown): s is string => typeof s === "string" && /^[a-z][a-z0-9-]{0,31}$/.test(s);

/** What is authenticated along with a chunk: the format and its version, the vault, the chunk's id and its type. */
function associated(vault: OpenVault, chunk: ChunkName): Uint8Array {
  if (!isId(vault.id) || !isId(chunk.id) || !isType(chunk.type)) throw new RangeError("vault: not a chunk name");
  // VAULT-3: the key in use is never an exportable one, whoever built the vault object
  if (vault.key.extractable) throw new RangeError("vault: the key in use must not be exportable");
  return utf8(`${CONTEXT}\n${vault.id}\n${chunk.id}\n${chunk.type}`);
}

/** Seals a chunk's contents: version byte, a fresh random nonce, ciphertext and tag. */
export async function seal(vault: OpenVault, chunk: ChunkName, plaintext: Uint8Array): Promise<Uint8Array> {
  if (plaintext.length > MAX_CHUNK_BYTES) throw new RangeError("vault: chunk too large");
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource, additionalData: associated(vault, chunk) as BufferSource, tagLength: TAG_BYTES * 8 }, vault.key, plaintext as BufferSource));
  const blob = new Uint8Array(1 + NONCE_BYTES + sealed.length);
  blob[0] = VERSION;
  blob.set(nonce, 1);
  blob.set(sealed, 1 + NONCE_BYTES);
  return blob;
}

/**
 * Opens a sealed chunk. Null when it doesn't open: the wrong vault key, a blob that was changed
 * or cut, or one that belongs to another chunk, type or vault. There is never a partial result.
 */
export async function open(vault: OpenVault, chunk: ChunkName, blob: Uint8Array): Promise<Uint8Array | null> {
  const also = associated(vault, chunk);
  if (blob.length < 1 + NONCE_BYTES + TAG_BYTES || blob.length > 1 + NONCE_BYTES + MAX_CHUNK_BYTES + TAG_BYTES || blob[0] !== VERSION) return null;
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: blob.subarray(1, 1 + NONCE_BYTES) as BufferSource, additionalData: also as BufferSource, tagLength: TAG_BYTES * 8 }, vault.key, blob.subarray(1 + NONCE_BYTES) as BufferSource));
  } catch {
    return null;
  }
}

/**
 * Does this blob claim a newer format than this code reads? Its first byte is not protected, so
 * this is a hint for wording ("the app may be out of date"), never a reason to trust the blob.
 */
export const isNewer = (blob: Uint8Array): boolean => blob.length > 0 && blob[0]! > VERSION;

/** Seals a value as JSON. */
export const sealJson = (vault: OpenVault, chunk: ChunkName, value: unknown): Promise<Uint8Array> => seal(vault, chunk, utf8(JSON.stringify(value)));

/** Opens a chunk sealed with `sealJson`: `{ value }`, or null when it doesn't open or isn't JSON. */
export async function openJson(vault: OpenVault, chunk: ChunkName, blob: Uint8Array): Promise<{ value: unknown } | null> {
  const plain = await open(vault, chunk, blob);
  if (!plain) return null;
  try {
    return { value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(plain)) as unknown };
  } catch {
    return null;
  }
}
