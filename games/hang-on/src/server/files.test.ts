import { describe, expect, it } from 'vitest';
import { fileOf } from '../../../../site/worker/files';

const YEAR = 'public, max-age=31536000, immutable';
const assets = (status: number) => ({ fetch: async () => new Response(status === 200 ? 'x' : null, { status, headers: { 'cache-control': YEAR, 'x-content-type-options': 'nosniff' } }) });
const ask = (status: number) => fileOf(assets(status), new Request('https://changle.ca/hang-on/assets/host-abc.js'));

describe('页面的文件', () => {
  it('有的文件：手机记一年', async () => {
    const r = await ask(200);
    expect([r.status, r.headers.get('cache-control'), await r.text()]).toEqual([200, YEAR, 'x']);
  });
  it('没有的文件：说没有，别记住（_headers 的「记一年」连 404 也盖上了，更新的那几秒里碰上就一年打不开）', async () => {
    const r = await ask(404);
    expect([r.status, r.headers.get('cache-control'), r.headers.get('x-content-type-options')]).toEqual([404, 'no-store', 'nosniff']);
  });
  it('没变过（304）照旧', async () => {
    const r = await ask(304);
    expect([r.status, r.headers.get('cache-control')]).toEqual([304, YEAR]);
  });
});
