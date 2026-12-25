#!/usr/bin/env node
/**
 * 联机检查：一台主机页加两个手柄页在同一个 Chromium 里，对着本地的房间服务跑一遍。
 *   npm run dev（或 wrangler dev --port 8787）先起着，然后：
 *   BASE=http://127.0.0.1:8787 npm run link-check
 * 查：两个手柄都直连上、延迟表有数、输入到主机、角色动了；掐断一个手柄的连接 5 秒内回来、
 * 断的时候角色手不松；全部绕路（?relay=1）输入也能到；线哑了（不通了，可是没人说断了：走到 Wi-Fi 边上、Wi-Fi 换流量）
 * 自己看得出来、自己回来。需要 playwright（PLAYWRIGHT 可指定路径）。
 */
import net from 'node:net';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8787';
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
const { chromium } = pw.default ?? pw;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, every = 50) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await fn()) return Date.now() - t0;
    await sleep(every);
  }
  return -1;
}

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
async function session(relay) {
  const label = relay ? '绕路' : '直连';
  const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await hostCtx.newPage();
  const errors = [];
  host.on('pageerror', (e) => errors.push('host: ' + e.message));
  // render=0：只跑物理不画画面，CI 的机器没有显卡，Pixi 软件渲染会把主机页拖慢几百毫秒
  // fest=none：节日那几天（12 月的圣诞）开局的关会换成节日关，这里固定用平时的第一关。
  await host.goto(`${BASE}/hang-on/?render=0&fest=none${relay ? '&relay=1' : ''}`);
  await host.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden, null, { timeout: 15000 });
  const code = await host.evaluate(() => hangOn.link.code);
  console.log(`\n== ${label}：房间 ${code}`);

  const pads = [];
  for (const name of ['阿一', '阿二']) {
    const ctx = await browser.newContext({ viewport: { width: 800, height: 380 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${name}: ` + e.message));
    await page.goto(`${BASE}/hang-on/pad/?code=${code}&auto=1&name=${encodeURIComponent(name)}`);
    pads.push({ name, ctx, page });
  }
  const peers = () => host.evaluate(() => hangOn.peers().map((p) => ({ name: p.name, connected: p.connected, direct: p.direct, relayed: p.relayed, rtt: p.rtt.median(), lastInputAt: p.lastInputAt })));

  // 两个手柄都进来，且（直连模式）通道开了 / （绕路模式）标成绕路
  const t1 = await until(async () => {
    const ps = await peers();
    return ps.length === 2 && ps.every((p) => p.connected && (relay ? p.relayed : p.direct));
  }, 12000);
  check(`${label}：两个手柄都接上`, t1 >= 0, t1 >= 0 ? `${t1} ms` : JSON.stringify(await peers()));

  // 延迟表有数
  const t2 = await until(async () => (await peers()).every((p) => p.rtt !== null), 5000);
  const ps2 = await peers();
  check(`${label}：延迟表有数`, t2 >= 0, ps2.map((p) => `${p.name} ${p.rtt?.toFixed(1)} ms`).join(', '));

  // 开始：倒数 3 秒进 playing
  await until(() => host.evaluate(() => hangOn.home()?.menu.canStart), 5000);
  await host.click('#startBtn');
  const t3 = await until(() => host.evaluate(() => hangOn.phase === 'playing'), 8000);
  check(`${label}：开始后进 playing`, t3 >= 0, `${t3} ms`);

  // 手柄 1 推右下 + 双手抓：主机上 P1 抓住了地面并动了
  const x0 = await host.evaluate(() => hangOn.sim.players[0].body.x);
  await pads[0].page.evaluate(() => hangOnPad.set({ ax: 1, ay: 0.4, gl: true, gr: true }));
  const t4 = await until(() => host.evaluate(() => hangOn.sim.players[0].arms.some((a) => a.grip)), 3000);
  check(`${label}：手柄的输入到了主机，P1 抓住了`, t4 >= 0, `${t4} ms`);
  await pads[0].page.evaluate(() => hangOnPad.set({ ax: 1, ay: 0.2, gl: false, gr: false }));
  await sleep(600);
  await pads[0].page.evaluate(() => hangOnPad.set({ gl: true, gr: true }));
  await sleep(800);
  const x1 = await host.evaluate(() => hangOn.sim.players[0].body.x);
  check(`${label}：P1 往前拽动了`, x1 > x0 + 10, `${(x1 - x0).toFixed(0)} px`);

  // 手柄 2 也在发：seq 在涨（CI 的机器偶尔卡一下，最多等 2 秒）
  const seqA = await host.evaluate(() => hangOn.peers()[1].input?.seq ?? 0);
  const t5 = await until(async () => (await host.evaluate(() => hangOn.peers()[1].input?.seq ?? 0)) > seqA, 2000);
  const seqB = await host.evaluate(() => hangOn.peers()[1].input?.seq ?? 0);
  check(`${label}：手柄 2 的输入在流`, t5 >= 0 && seqB > seqA, `seq ${seqA} → ${seqB}，${t5} ms`);

  // 手柄给自己的小包：颜色、手、延迟。拽着往前的时候手会松开再抓，小包又是隔一会儿一份，绕路还要晚一百多毫秒：等到握住的那一下
  const packet = () => pads[0].page.evaluate(() => ({ direct: hangOnPad.status?.direct, rtt: hangOnPad.status?.rttMs, hold: document.querySelector('#pad .grab').classList.contains('hold') }));
  let st;
  await until(async () => (st = await packet()).hold, 4000);
  check(`${label}：手柄收到主机的小包，抓住的那只手套握成拳`, typeof st.rtt === 'number' && st.direct === !relay && st.hold, JSON.stringify(st));

  if (!relay) {
    // 掐断手柄 1 的连接（房间 WebSocket 和直连），看多久回来；断着的时候 P1 手不松
    await pads[0].page.evaluate(() => hangOnPad.set({ ax: 0.5, ay: -0.5, gl: true, gr: true }));
    await sleep(300);
    const dropAt = Date.now();
    await pads[0].page.evaluate(() => hangOnPad.link.simulateDrop());
    await sleep(700);
    const during = await host.evaluate(() => ({ grip: hangOn.sim.players[0].arms.some((a) => a.grip), dead: hangOn.sim.players[0].dead }));
    check('掐线时 P1 还抓着、没死', during.grip && !during.dead, JSON.stringify(during));
    const back = await until(async () => {
      const p = (await peers())[0];
      return p.connected && p.direct && p.lastInputAt > 0 && Date.now() - dropAt > 0 && (await host.evaluate(() => performance.now() - hangOn.peers()[0].lastInputAt < 200));
    }, 8000);
    check('掐线后 5 秒内直连回来、输入恢复', back >= 0 && back + 700 <= 5000, `${back >= 0 ? back + 700 : '没回来'} ms`);

    // 断网 2 秒（浏览器级离线）再回来
    await pads[1].ctx.setOffline(true);
    await sleep(2000);
    const onAt = Date.now();
    await pads[1].ctx.setOffline(false);
    const back2 = await until(async () => {
      const p = (await peers())[1];
      return p.connected && (await host.evaluate(() => performance.now() - hangOn.peers()[1].lastInputAt < 200));
    }, 8000);
    check('断网 2 秒再开，5 秒内输入恢复', back2 >= 0 && back2 <= 5000, `${back2 >= 0 ? back2 : '没回来'} ms，直连 ${JSON.stringify((await peers())[1].direct)}`);
  }

  check(`${label}：页面没报错`, errors.length === 0, errors.join(' | '));
  for (const p of pads) await p.ctx.close();
  await hostCtx.close();
}


/**
 * 隔在一部手机和服务器中间的一道门。关上的时候，通着的、新来的都没有人答话，也没有人说断了；再打开，以前那几条也不会活过来
 * （手机换了网就是这样），只有新来的才通。
 */
async function makeDoor() {
  const to = new URL(BASE);
  let shut = false;
  const all = new Set();
  const door = net.createServer((a) => {
    const c = { dumb: shut };
    const b = c.dumb ? null : net.connect(Number(to.port), to.hostname);
    all.add(c);
    a.on('data', (d) => c.dumb || b.write(d));
    a.on('error', () => b?.destroy());
    // 手机那头不要了，服务器那头也没人告诉它（门关过的）
    a.on('close', () => (all.delete(c), c.dumb || b.destroy()));
    b?.on('data', (d) => c.dumb || a.write(d));
    b?.on('error', () => a.destroy());
    b?.on('close', () => c.dumb || a.end());
  });
  await new Promise((r) => door.listen(0, '127.0.0.1', r));
  return {
    at: `http://127.0.0.1:${door.address().port}`,
    shut() {
      shut = true;
      for (const c of all) c.dumb = true;
    },
    open() {
      shut = false;
    },
    close: () => door.close(),
  };
}
async function mute() {
  console.log('\n== 哑了的线');
  const door = await makeDoor();
  const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await hostCtx.newPage();
  await host.goto(`${BASE}/hang-on/?render=0&fest=none&relay=1`);
  await host.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden, null, { timeout: 15000 });
  const code = await host.evaluate(() => hangOn.link.code);
  const ctx = await browser.newContext({ viewport: { width: 800, height: 380 }, isMobile: true, hasTouch: true });
  const pad = await ctx.newPage();
  const errors = [];
  pad.on('pageerror', (e) => errors.push(e.message));
  await pad.goto(`${door.at}/hang-on/pad/?code=${code}&auto=1&name=${encodeURIComponent('阿一')}`);
  await until(() => host.evaluate(() => hangOn.home()?.menu.canStart), 12000);
  await host.click('#startBtn');
  await until(() => host.evaluate(() => hangOn.phase === 'playing'), 8000);
  const flowing = () => host.evaluate(() => performance.now() - (hangOn.peers()[0]?.lastInputAt ?? -1e9) < 300);
  check('手柄在发', (await until(flowing, 5000)) >= 0);
  // 通着的那条哑了：没有人说断了，手机自己听出来
  await sleep(5000);
  door.shut();
  await sleep(2500);
  door.open();
  check('哑了以后主机收不到了', !(await flowing()));
  const back = await until(flowing, 14000);
  check('没人说断了，十来秒自己回来', back >= 0, back >= 0 ? `${back + 2500} ms` : '没回来');
  // 去连的那一下也卡住：六秒不等了，重来
  await sleep(1000);
  door.shut();
  await pad.evaluate(() => hangOnPad.link.simulateDrop());
  await sleep(4000);
  door.open();
  const again = await until(flowing, 9000);
  check('去连的那一下卡住了，六秒重来一次就进来', again >= 0, again >= 0 ? `${again + 4000} ms` : '没回来');
  check('哑了的线：页面没报错', errors.length === 0, errors.join(' | '));
  await ctx.close();
  await hostCtx.close();
  door.close();
}

await session(false);
await session(true);
await mute();
await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `\n${failed.length} 项没过` : '\n联机检查全过');
process.exit(failed.length ? 1 : 0);
