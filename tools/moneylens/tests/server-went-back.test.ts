// 全部是编造的记录，无真实财务数据。 All records are invented; no real financial data.
import assert from "node:assert/strict";
import test from "node:test";
import { MemoryCache, MemoryRemote } from "../src/vault/memory";
import { Store, type Remote, type Synced } from "../src/vault/sync";
import { SqlRemote } from "./sqlremote";
import { idOf, testVault } from "./vaulthelp";

const ok = (result: Synced): void => assert.equal(result.ok, true, JSON.stringify(result));
const older = (result: Synced): void => assert.equal(result.ok ? "ok" : result.why, "server-older");
const records = (store: Store) => store.everything().sort((a, b) => a.value.id.localeCompare(b.value.id));

for (const Server of [MemoryRemote, SqlRemote]) {
  test(`两设备恢复、保留双边记录、可重复 / two devices recover a union idempotently [${Server.name}]`, async () => {
    const vault = await testVault();
    const remote = new Server(vault.id);
    const a = await Store.open(vault, new MemoryCache(), { now: () => 100 });
    const b = await Store.open(vault, new MemoryCache(), { now: () => 200 });
    a.add("txn", "book", { id: idOf(1), invented: "共同起点 / shared start", amount: 123 });
    ok(await a.sync(remote));
    const before = remote.snapshot();
    a.change(idOf(1), { device: "编造的本机字段 / invented local field" });
    a.add("txn", "lost-chunk", { id: idOf(2), invented: "丢失的块 / lost chunk" });
    ok(await a.sync(remote));
    ok(await b.sync(remote));
    remote.restore(before as never);
    const c = await Store.open(vault, new MemoryCache(), { now: () => 300 });
    ok(await c.sync(remote));
    c.change(idOf(1), { server: "编造的服务器字段 / invented server field", amount: 456 });
    c.add("txn", "server-only", { id: idOf(3), invented: "仅服务器 / server only" });
    ok(await c.sync(remote));
    a.add("txn", "pending", { id: idOf(4), invented: "未发送 / unsent" });
    await a.flush();
    const held = records(a);
    older(await a.sync(remote));
    older(await b.sync(remote));
    assert.deepEqual(records(a), held);
    ok(await a.putBack(remote));
    assert.deepEqual(a.get(idOf(1)), { id: idOf(1), invented: "共同起点 / shared start", amount: 456, device: "编造的本机字段 / invented local field", server: "编造的服务器字段 / invented server field" });
    assert.equal(a.status().records, 4);
    const other = await b.sync(remote);
    if (!other.ok) { older(other); ok(await b.putBack(remote)); }
    ok(await a.sync(remote));
    ok(await b.sync(remote));
    assert.deepEqual(records(a), records(b));
    const settled = remote.snapshot();
    ok(await a.putBack(remote));
    ok(await a.putBack(remote));
    assert.deepEqual(remote.snapshot(), settled);
    const fresh = await Store.open(vault, new MemoryCache());
    ok(await fresh.sync(remote));
    assert.deepEqual(records(fresh), records(a));
  });

  test(`单边删除会回来 / one-sided deletions return [${Server.name}]`, async () => {
    const vault = await testVault();
    const remote = new Server(vault.id);
    const a = await Store.open(vault, new MemoryCache());
    a.add("txn", "book", { id: idOf(10), invented: "本机删除 / removed locally" });
    a.add("txn", "book", { id: idOf(11), invented: "服务器删除 / removed on server" });
    ok(await a.sync(remote));
    const old = remote.snapshot();
    a.add("txn", "book", { id: idOf(12), invented: "较新记录 / newer record" });
    ok(await a.sync(remote));
    a.remove(idOf(10));
    await a.flush();
    remote.restore(old as never);
    const c = await Store.open(vault, new MemoryCache());
    ok(await c.sync(remote));
    c.remove(idOf(11));
    ok(await c.sync(remote));
    older(await a.sync(remote));
    ok(await a.putBack(remote));
    assert.equal(a.status().records, 3);
    const fresh = await Store.open(vault, new MemoryCache());
    ok(await fresh.sync(remote));
    assert.deepEqual(records(fresh), records(a));
  });

  test(`未回退的块也恢复单边删除 / union deletions in unchanged chunks too [${Server.name}]`, async () => {
    const vault = await testVault();
    const remote = new Server(vault.id);
    const a = await Store.open(vault, new MemoryCache());
    a.add("txn", "unchanged", { id: idOf(13), invented: "未变的块 / unchanged chunk", keep: "保留字段 / keep field" });
    a.add("txn", "unchanged", { id: idOf(15), invented: "单边删字段 / field removed locally", keep: true });
    ok(await a.sync(remote));
    const old = remote.snapshot();
    a.add("txn", "missing", { id: idOf(14), invented: "回退的块 / rolled-back chunk" });
    ok(await a.sync(remote));
    a.remove(idOf(13));
    a.change(idOf(15), { keep: undefined });
    await a.flush();
    remote.restore(old as never);
    older(await a.sync(remote));
    ok(await a.putBack(remote));
    assert.equal(a.status().records, 3);
    assert.equal(a.get(idOf(15))?.keep, true);
    const fresh = await Store.open(vault, new MemoryCache());
    ok(await fresh.sync(remote));
    assert.deepEqual(records(fresh), records(a));
  });
}

test("旧的在途删除不能盖过恢复 / a late deletion cannot overwrite recovery", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const a = await Store.open(vault, new MemoryCache());
  const value = { id: idOf(20), invented: "迟到的请求 / late request" };
  a.add("txn", "book", value);
  ok(await a.sync(remote));
  a.remove(value.id);
  let late: (() => Promise<unknown>) | undefined;
  const delayed: Remote = {
    pull: (...args) => remote.pull(...args),
    push: async (...args) => { late = () => remote.push(...args); throw Error("编造的断网 / invented disconnect"); },
  };
  assert.equal((await a.sync(delayed)).ok, false);
  a.add("txn", "book", value);
  ok(await a.putBack(remote));
  assert.ok(late);
  const refusal = await late() as { ok: boolean; why: string };
  assert.equal(refusal.why, "stale");
  const fresh = await Store.open(vault, new MemoryCache());
  ok(await fresh.sync(remote));
  assert.deepEqual(fresh.get(value.id), value);
});

test("恢复的回复丢失后重新打开 / reopen after a lost recovery reply", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const before = remote.snapshot();
  const cache = new MemoryCache();
  const a = await Store.open(vault, cache);
  a.add("txn", "book", { id: idOf(30), invented: "恢复后还在 / survives recovery" });
  ok(await a.sync(remote));
  remote.restore(before);
  older(await a.sync(remote));
  const lost: Remote = {
    pull: (...args) => remote.pull(...args),
    push: async (...args) => { await remote.push(...args); throw Error("编造的丢回复 / invented lost reply"); },
  };
  assert.equal((await a.putBack(lost)).ok, false);
  const reopened = await Store.open(vault, cache);
  ok(await reopened.sync(remote));
  assert.deepEqual(records(reopened), records(a));
  assert.equal(reopened.status().pending, 0);
});

test("不覆盖无法打开的块或错误回复 / unreadable chunks and bad replies are never overwritten", async () => {
  const vault = await testVault();
  const cache = new MemoryCache();
  const remote = new MemoryRemote(vault.id);
  const a = await Store.open(vault, cache);
  a.add("txn", "book", { id: idOf(40), invented: "校验后才恢复 / validate before recovery" });
  ok(await a.sync(remote));
  const held = await cache.load();
  const values = records(a);
  remote.corrupt(remote.ids()[0]!, bytes => { bytes[bytes.length - 1]! ^= 1; return bytes; });
  const bad = remote.snapshot();
  assert.equal((await a.putBack(remote)).ok, false);
  assert.deepEqual(await cache.load(), held);
  assert.deepEqual(records(a), values);
  assert.deepEqual(remote.snapshot(), bad);
  let writes = 0;
  const lying: Remote = {
    pull: async () => ({ ok: true, cursor: 0, more: false, digest: "wrong", chunks: [] }),
    push: async () => { writes++; return { ok: false, why: "bad-request" }; },
  };
  assert.equal((await a.putBack(lying)).ok, false);
  assert.equal(writes, 0);
  assert.deepEqual(await cache.load(), held);
  const wrong = new MemoryRemote(idOf(999));
  assert.equal((await a.putBack(wrong)).ok, false);
  assert.deepEqual(await cache.load(), held);
});

test("服务器在恢复写入前改变也保留两边 / a racing server write keeps both sides", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const a = await Store.open(vault, new MemoryCache());
  a.add("txn", "book", { id: idOf(50), invented: "本机 / local" });
  ok(await a.sync(remote));
  const old = remote.snapshot();
  a.change(idOf(50), { local: true });
  ok(await a.sync(remote));
  remote.restore(old);
  const c = await Store.open(vault, new MemoryCache());
  ok(await c.sync(remote));
  c.add("txn", "book", { id: idOf(51), invented: "并发 / concurrent" });
  let once = true;
  const race: Remote = {
    pull: (...args) => remote.pull(...args),
    push: async (...args) => { if (once) { once = false; ok(await c.sync(remote)); } return remote.push(...args); },
  };
  ok(await a.putBack(race));
  assert.equal(a.status().records, 2);
});

test("采用服务器先清本机，后续保存不复活旧记录 / taking server clears locally and queued flush cannot resurrect", async () => {
  const vault = await testVault();
  const remote = new MemoryRemote(vault.id);
  const cache = new MemoryCache();
  const a = await Store.open(vault, cache);
  a.add("txn", "book", { id: idOf(60), invented: "服务器副本 / server copy" });
  ok(await a.sync(remote));
  const before = remote.snapshot();
  a.add("txn", "local", { id: idOf(61), invented: "导出后放弃 / discard after export offer" });
  await a.flush();
  let cleared = false;
  const clear = cache.clear.bind(cache);
  cache.clear = async () => { await clear(); cleared = true; };
  const checked: Remote = {
    pull: (...args) => { assert.ok(cleared); return remote.pull(...args); },
    push: async () => assert.fail("采用服务器不发送记录 / taking server must not push records"),
  };
  const taking = a.useServer(checked);
  const flushing = a.flush();
  ok(await taking);
  await flushing;
  assert.equal(a.get(idOf(61)), undefined);
  assert.equal(a.status().records, 1);
  assert.deepEqual(remote.snapshot(), before);
  const reopened = await Store.open(vault, cache);
  assert.deepEqual(records(reopened), records(a));
});

test("清缓存失败保留本机，断网后可重新取 / clear failure keeps local data; offline fetch retries", async () => {
  const vault = await testVault();
  const cache = new MemoryCache();
  const remote = new MemoryRemote(vault.id);
  const a = await Store.open(vault, cache);
  a.add("txn", "book", { id: idOf(70), invented: "不能静默丢弃 / do not silently discard" });
  await a.flush();
  const held = await cache.load();
  const clear = cache.clear.bind(cache);
  cache.clear = async () => { throw Error("编造的磁盘故障 / invented disk failure"); };
  await assert.rejects(a.useServer(remote));
  assert.deepEqual(await cache.load(), held);
  assert.equal(a.status().records, 1);
  cache.clear = clear;
  const offline: Remote = { pull: async () => { throw Error("编造的断网 / invented offline"); }, push: (...args) => remote.push(...args) };
  assert.equal((await a.useServer(offline)).ok, false);
  assert.equal(await cache.load(), null);
  assert.equal(a.status().records, 0);
  ok(await a.sync(remote));
});
