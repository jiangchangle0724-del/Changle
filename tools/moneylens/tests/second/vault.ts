import { createDecipheriv } from 'node:crypto';

function base64(text: string, size: number): Buffer | null {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
  const bytes = Buffer.from(text, 'base64url');
  return bytes.length === size && bytes.toString('base64url') === text ? bytes : null;
}

export function openChunk(
  key: Uint8Array, vault: string, chunk: { id: string; type: string }, blob: Uint8Array,
): Uint8Array | null {
  if (key.length !== 32 || !base64(vault, 16) || !base64(chunk.id, 16)
    || !/^[a-z][a-z0-9-]{0,31}$/.test(chunk.type) || blob.length < 29 || blob[0] !== 1) return null;
  const pending: Buffer[] = [];
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, blob.subarray(1, 13), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(`moneylens/v1\n${vault}\n${chunk.id}\n${chunk.type}`, 'utf8'));
    decipher.setAuthTag(blob.subarray(blob.length - 16));
    pending.push(decipher.update(blob.subarray(13, blob.length - 16)));
    pending.push(decipher.final());
    return Buffer.concat(pending);
  } catch {
    return null;
  } finally {
    for (const bytes of pending) bytes.fill(0);
  }
}
