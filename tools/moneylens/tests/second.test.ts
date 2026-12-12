// All inputs here are invented test data. Never use real financial data or credentials.
import assert from 'node:assert/strict';
import test from 'node:test';
import { openChunk } from './second/vault';
import { newId } from '../src/core/ids';
import { sealJson } from '../src/vault/crypto';

const json = (bytes: Uint8Array | null): unknown => {
  assert.ok(bytes, 'chunk must authenticate before reading JSON');
  return JSON.parse(Buffer.from(bytes).toString('utf8'));
};

test('second opinion: independent chunk binding and corruption checks', async () => {
  const key = crypto.getRandomValues(new Uint8Array(32));
  try {
    const vault = { id: newId(), key: await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']) };
    const chunk = { id: Buffer.from('invented-chunk01').toString('base64url'), type: 'test-records' };
    const value = { synthetic: true, note: 'invented test content', count: 7 };
    const blob = await sealJson(vault, chunk, value);
    assert.deepEqual(json(openChunk(key, vault.id, chunk, blob)), value);
    assert.equal(openChunk(key, newId(), chunk, blob), null);
    assert.equal(openChunk(key, vault.id, { ...chunk, id: newId() }, blob), null);
    assert.equal(openChunk(key, vault.id, { ...chunk, type: 'other' }, blob), null);
    for (let i = 0; i < blob.length; i++) {
      const changed = blob.slice();
      changed[i] = changed[i]! ^ 1;
      assert.equal(openChunk(key, vault.id, chunk, changed), null);
    }
    for (let length = 0; length < blob.length; length++) {
      assert.equal(openChunk(key, vault.id, chunk, blob.subarray(0, length)), null);
    }
    assert.equal(openChunk(key, vault.id, chunk, Buffer.concat([blob, Buffer.of(0)])), null);
  } finally {
    key.fill(0);
  }
});
