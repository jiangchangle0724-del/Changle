#!/usr/bin/env node
/**
 * iPhone 的 Safari 是另一套引擎，有的排法只在它那儿坏（12-22：「晒一下」的键被挤出纸外、二维码成了长条、物理下了两遍，
 * Chrome 里都看不出来）。这里用同一个引擎（Playwright 的 WebKit），照 iPhone 的大小把每个界面走一遍：
 * 键不能出画面、不能被切掉、不能被别的东西盖住，页面不能报错，大文件只下一遍。
 * 最后装作网站刚更新、旧文件没了：打不开的页面自己重开，晚下的那块（加入的手机的画面）自己再要一次。
 *
 *   npx playwright install webkit      # 头一次
 *   npm run dev                        # 另一个终端
 *   npm run safari-check               # ONLY=lesson 只走叫陪练那一样
 *
 * 截图留在系统的临时目录。真的 iPhone 上手指、声音、震动这些它看不出来。
 */
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8787';
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(BASE).hostname), 'Use the local npm run dev server.');
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
const { webkit, devices } = pw.default ?? pw;
const out = await mkdtemp(join(tmpdir(), 'hang-on-safari-'));
const failures = [];
/** ONLY=lesson,daily：只走这几样（改一处的时候不用等全套）。 */
const only = process.env.ONLY?.split(',');
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures.push(name);
};

/**
 * 拍一张。CI 上的 WebKit 偶尔有一张怎么也拍不成（12-24：等了 30 秒；同一个画面本地连拍 14 次，每次 0.2 秒）：
 * 页面还活着就再拍，三次都不行才算坏；页面没反应了马上算坏，那是真的卡死。
 */
async function snap(p, path) {
  for (let n = 1; ; n++) {
    try {
      return await p.screenshot({ path, timeout: 12000 });
    } catch (e) {
      const alive = await Promise.race([p.evaluate(() => true).catch(() => false), new Promise((r) => setTimeout(() => r(false), 6000))]);
      console.log(`     （第 ${n} 次没拍成，页面${alive ? '还活着，再拍' : '没反应了'}：${path}）`);
      if (!alive || n === 3) throw e;
    }
  }
}

/** 看得见的键里，出了画面的、被外面的框切掉的、中心点不到的。横着能滑的一排（玩法、帽子）滑得到就不算。 */
const trouble = () => {
  const top = [...document.querySelectorAll('.sheet')].pop();
  const bad = [];
  const seen = [];
  // 招牌：整个露出来，不压着旁边的卡片
  const sign = top ? null : [...document.querySelectorAll('.brand h1')].find((e) => e.getClientRects().length);
  if (sign) {
    const s = sign.getBoundingClientRect();
    if (s.left < -2 || s.top < -2 || s.right > innerWidth + 2) bad.push(`招牌被切掉 ${[s.left, s.top, s.right].map(Math.round)}`);
    for (const c of document.querySelectorAll('.join-card, .join-lang, .level-card, .joinbox')) {
      const b = c.getBoundingClientRect();
      if (b.width && s.right > b.left + 2 && s.left < b.right - 2 && s.bottom > b.top + 2 && s.top < b.bottom - 2) bad.push(`招牌压着 ${c.className}`);
    }
  }
  for (const e of (top ?? document.body).querySelectorAll('button, a[href], input')) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || r.right < -500 || e.closest('[hidden]') || getComputedStyle(e).visibility === 'hidden') continue;
    const name = `${e.id || e.className} ${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 12)}`;
    let slides = false;
    let cut = '';
    for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) {
      const s = getComputedStyle(q);
      const b = q.getBoundingClientRect();
      if ((/auto|scroll/.test(s.overflowX) && q.scrollWidth > q.clientWidth + 1) || (/auto|scroll/.test(s.overflowY) && q.scrollHeight > q.clientHeight + 1)) slides = true;
      else if (/auto|scroll|hidden|clip/.test(s.overflow) && (r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - 2 || r.bottom > b.bottom + 2)) cut ||= String(q.className || q.id);
    }
    if (slides) continue;
    // 两个键叠在一起：圆的按圆算（两只手套挨着放），别的按方块算
    const round = Math.abs(r.width - r.height) < 2 && parseFloat(getComputedStyle(e).borderRadius) >= Math.min(50, r.width / 2 - 2);
    for (const o of seen) {
      if (o.e.contains(e) || e.contains(o.e)) continue;
      const w = Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left);
      const h = Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top);
      if (w <= 3 || h <= 3) continue;
      const far = Math.hypot(r.left + r.width / 2 - o.r.left - o.r.width / 2, r.top + r.height / 2 - o.r.top - o.r.height / 2);
      if (round && o.round && far > (r.width + o.r.width) / 2 - 4) continue;
      bad.push(`${name} 和 ${o.name} 叠了 ${Math.round(w)}×${Math.round(h)}`);
    }
    seen.push({ e, r, round, name });
    if (cut) bad.push(`${name}：被 ${cut} 切掉`);
    else if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad.push(`${name}：出了画面 ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
    else {
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (hit && !e.disabled && !e.contains(hit) && !hit.contains(e)) bad.push(`${name}：被 ${hit.id || hit.className} 盖住`);
    }
  }
  return bad;
};

let browser = await webkit.launch();
console.log(`WebKit ${browser.version()}，截图在 ${out}`);
/**
 * 走一样。半路断了（CI 上的 WebKit 偶尔拍着拍着整页没反应，本地怎么也弄不出来，12-24）：换一个浏览器从头再走这一样，
 * 两遍都断才算坏——真卡死的，再走一遍还是卡死。
 */
async function part(name, walk, ...args) {
  if (only && !only.includes(name)) return;
  const had = failures.length;
  try {
    await walk(...args);
  } catch (e) {
    console.log(`     （${name} ${args.join(' ')} 半路断了，换一个浏览器再走一遍：${String(e.message).split('\n')[0]}）`);
    failures.length = had;
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
    browser = await webkit.launch();
    await walk(...args);
  }
}
/** full：每张纸都打开看；不是的话只看大厅、邀请、玩和结算。 */
async function walk(device, full, lang = 'zh') {
  const who = lang === 'zh' ? device : `${device} 英文`;
  const ctx = await browser.newContext({ ...devices[device], deviceScaleFactor: 1, locale: lang === 'zh' ? 'zh-CN' : 'en-CA' });
  await ctx.addInitScript(() => localStorage.setItem('hang-on:taught', '1'));
  const p = await ctx.newPage();
  const errors = [];
  const asked = new Map();
  let shot = 0;
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('request', (r) => asked.set(r.url(), (asked.get(r.url()) ?? 0) + 1));
  const see = async (name) => {
    await snap(p, join(out, `${device.replaceAll(' ', '-')}-${lang}-${String(++shot).padStart(2, '0')}.png`));
    const bad = await p.evaluate(trouble);
    check(`${who}：${name}`, !bad.length, bad.join('；'));
  };
  const tap = async (sel, wait = 600) => {
    await p.locator(sel).first().tap();
    await p.waitForTimeout(wait);
  };
  const closeTop = async () => {
    await p.locator('.sheet > header > .disc').last().tap();
    await p.waitForTimeout(350);
  };
  const picture = () => p.waitForFunction(() => document.querySelector('.card-img')?.naturalWidth > 1000, null, { timeout: 20000 });
  await p.goto(`${BASE}/hang-on/?lang=${lang}&fest=none`);
  await p.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 40000 });
  await p.waitForTimeout(1200);
  await see('大厅');
  const twice = [...asked].filter(([u, n]) => n > 1 && /\/assets\//.test(u)).map(([u]) => u.split('/').pop());
  check(`${who}：打开的时候大文件只下一遍`, !twice.length, twice.join(' '));
  await tap('#inviteBtn');
  await see('邀请');
  const qr = await p.evaluate(() => { const r = document.querySelector('.inv .qr').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  check(`${who}：二维码那一块是方的`, Math.abs(qr[0] - qr[1]) <= 2, qr.join('×'));
  await tap('#invitePic');
  await picture();
  await see('邀请图');
  await closeTop();
  await closeTop();
  if (full) {
    for (const [id, name] of [['levelCard', '选一关'], ['meBtn', '换装'], ['itemBtn', '道具'], ['gachaBtn', '扭蛋机'], ['achvBtn', '成就'], ['settingsBtn', '设置']]) {
      await tap(`#${id}`);
      await see(name);
      await closeTop();
    }
  }
  await tap('#startBtn', 0);
  await p.waitForFunction(() => hangOn.phase === 'playing', null, { timeout: 40000 });
  await p.waitForTimeout(700);
  await see('玩的时候');
  // 顶上那一条装满：几分钟、三个红包、摔了十几次，绳子不能压在牌子上（12-22 Steve 的截图里摔了几次看不见）
  const top = await p.evaluate(async () => {
    const s = hangOn.sim;
    s.time = 226.7;
    s.players.forEach((q) => (q.deaths = 17));
    await new Promise((ok) => setTimeout(ok, 400));
    // 竖着拿的时候画面是转过来的，照这一条自己的左右量
    const falls = document.querySelector('.hud3 .falls');
    const rope = document.querySelector('.hud3 .trail');
    return { falls: falls.offsetLeft + falls.offsetWidth, wide: falls.offsetWidth, env: document.querySelectorAll('.hud3 .env > *').length, rope: rope.offsetLeft, end: rope.offsetLeft + rope.offsetWidth, emote: document.getElementById('emoteBtn').offsetLeft };
  });
  check(`${who}：顶上那一条装满了也不叠`, top.wide > 40 && top.env === 3 && top.rope - 12 >= top.falls && top.end + 13 <= top.emote, JSON.stringify(top));
  await tap('#pauseBtn');
  await see('暂停');
  await tap('.sheet .key.sun', 300);
  await p.evaluate(() => { const g = hangOn.sim.level.goal; hangOn.sim.players.forEach((_, i) => hangOn.sim.teleport(i, g.x + g.w / 2 - 50, g.y + g.h - 34)); });
  await p.waitForFunction(() => hangOn.phase === 'results' && !document.getElementById('results').hidden, null, { timeout: 30000 });
  // 解锁了什么的条子收掉以后再量
  await p.waitForTimeout(4200);
  await see('结算');
  await tap('#cardBtn');
  await picture();
  await see('晒一下');
  await p.goto(`${BASE}/hang-on/pad/?lang=${lang}`);
  await p.waitForSelector('#joinBtn');
  await p.waitForTimeout(900);
  await see('加入那页');
  if (full) {
    await p.goto(`${BASE}/hang-on/editor/?lang=${lang}`);
    await p.waitForTimeout(2500);
    await see('关卡编辑器');
  }
  check(`${who}：页面没报错`, !errors.length, errors.slice(0, 3).join('；'));
  await ctx.close();
}
await part('walk', walk, 'iPhone 15 Pro landscape', true);
await part('walk', walk, 'iPhone SE landscape', false);
await part('walk', walk, 'iPhone 15 Pro', false);
// 英文的字长，也走一遍
await part('walk', walk, 'iPhone 15 Pro landscape', true, 'en');
await part('walk', walk, 'iPhone SE landscape', false, 'en');
await part('walk', walk, 'iPhone 15 Pro', false, 'en');

/** 掉到下面几层、又没摔死（12-22 Steve 的第二张截图，汤圆填渠）：底下冒一个键，点一下回检查点，不压着别的键。 */
async function fell(device, lang) {
  const who = lang === 'zh' ? device : `${device} 英文`;
  const ctx = await browser.newContext({ ...devices[device], deviceScaleFactor: 1, locale: lang === 'zh' ? 'zh-CN' : 'en-CA' });
  await ctx.addInitScript(() => localStorage.setItem('hang-on:taught', '1'));
  const p = await ctx.newPage();
  await p.goto(`${BASE}/hang-on/?lang=${lang}&fest=none&level=kitchen-26`);
  await p.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 40000 });
  await p.locator('#startBtn').tap();
  await p.waitForFunction(() => hangOn.phase === 'playing', null, { timeout: 40000 });
  await p.evaluate(() => { hangOn.sim.checkpoint = 3; hangOn.sim.teleport(0, 3150, 2030); });
  await p.waitForTimeout(3000);
  const soon = await p.locator('#fellBtn').isVisible();
  const shown = await p.waitForFunction(() => !document.getElementById('fellBtn').hidden, null, { timeout: 15000 }).then(() => true, () => false);
  check(`${who}：掉到最底下，过几秒问要不要回检查点`, shown && !soon, soon ? '一掉下来就问' : '');
  if (shown) {
    await p.waitForTimeout(500);
    await snap(p, join(out, `${device.replaceAll(' ', '-')}-${lang}-fell.png`));
    const bad = await p.evaluate(trouble);
    check(`${who}：问的那个键不压着别的键`, !bad.length, bad.join('；'));
    await p.locator('#fellBtn').tap();
    const back = await p.waitForFunction(() => { const q = hangOn.sim.players[0]; return q.deaths === 1 && !q.dead && Math.hypot(q.body.x - 400, q.body.y - 896) < 160 && document.getElementById('fellBtn').hidden; }, null, { timeout: 8000 }).then(() => true, () => false);
    check(`${who}：点一下就回到检查点，算摔一次，键收起来`, back);
  }
  await ctx.close();
}
await part('fell', fell, 'iPhone 15 Pro landscape', 'zh');
await part('fell', fell, 'iPhone SE landscape', 'en');

/** 叫陪练（12-24）：在一个地方摔了三次，他从屏幕底下探头问；点了他做一遍，放完换你。 */
async function lesson(device, lang) {
  const who = lang === 'zh' ? device : `${device} 英文`;
  const ctx = await browser.newContext({ ...devices[device], deviceScaleFactor: 1, locale: lang === 'zh' ? 'zh-CN' : 'en-CA' });
  await ctx.addInitScript(() => localStorage.setItem('hang-on:taught', '1'));
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const see = async (name, k) => {
    await snap(p, join(out, `${device.replaceAll(' ', '-')}-${lang}-lesson-${k}.png`));
    const bad = await p.evaluate(trouble);
    check(`${who}：${name}`, !bad.length, bad.join('；'));
  };
  await p.goto(`${BASE}/hang-on/?lang=${lang}&fest=none&level=table-04`);
  await p.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 40000 });
  await p.locator('#startBtn').tap();
  await p.waitForFunction(() => hangOn.phase === 'playing' && hangOn.teacher.can, null, { timeout: 40000 });
  for (let k = 0; k < 3; k++) {
    await p.evaluate(() => hangOn.sim.teleport(0, hangOn.sim.level.spawn.x, hangOn.sim.level.deathY + 30));
    await p.waitForFunction((k) => hangOn.sim.players[0].deaths > k && !hangOn.sim.players[0].dead, k, { timeout: 20000 });
  }
  const asks = await p.waitForFunction(() => !document.getElementById('askCoach').hidden, null, { timeout: 8000 }).then(() => true, () => false);
  check(`${who}：摔了三次，陪练探头问`, asks);
  if (asks) {
    await p.waitForTimeout(700);
    await see('他探头问，不压着别的键', 'ask');
    await p.locator('.ask-coach .say').tap();
    const on = await p.waitForFunction(() => hangOn.teacher.lesson && document.querySelector('.zones.demo .cue.on'), null, { timeout: 8000 }).then(() => true, () => false);
    check(`${who}：点了他就做一遍，拇指画在键上`, on);
    await see('他正做着', 'show');
    const done = await p.waitForFunction(() => !hangOn.teacher.lesson && hangOn.stage.prints.length > 0, null, { timeout: 60000 }).then(() => true, () => false);
    check(`${who}：放完回到自己这一局，墙上留着手印`, done && (await p.locator('.lesson').isHidden()));
    await p.waitForTimeout(900);
    await see('看完接着玩', 'after');
  }
  check(`${who}：页面没报错`, !errors.length, errors.slice(0, 3).join('；'));
  await ctx.close();
}
await part('lesson', lesson, 'iPhone 15 Pro landscape', 'zh');
await part('lesson', lesson, 'iPhone SE landscape', 'en');
await part('lesson', lesson, 'iPhone 15 Pro', 'zh');

/** 派对夜（12-23）：大厅的卡片、记分板、领奖台、出的图。rounds：打几局（5 是一晚打完，看得到领奖台）。 */
async function evening(device, lang, rounds) {
  const who = `${device}${lang === 'zh' ? '' : ' 英文'}：派对夜`;
  const ctx = await browser.newContext({ ...devices[device], deviceScaleFactor: 1, locale: lang === 'zh' ? 'zh-CN' : 'en-CA' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hang-on:taught', '1');
    localStorage.setItem('hang-on:name', '小糯米');
  });
  const errors = [];
  const page = async (url) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`${BASE}${url}`);
    return p;
  };
  const host = await page(`/hang-on/?lang=${lang}&fest=none`);
  await host.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 40000 });
  const pad = await page(`/hang-on/pad/?render=0&lang=${lang}&code=${await host.evaluate(() => hangOn.link.code)}`);
  const see = async (p, name) => {
    await snap(p, join(out, `${device.replaceAll(' ', '-')}-${lang}-night-${name}.png`));
    const bad = await p.evaluate(trouble);
    check(`${who}：${name}`, !bad.length, bad.join('；'));
  };
  await host.locator('#partyBtn').waitFor({ state: 'visible', timeout: 20000 });
  await host.waitForTimeout(900);
  await see(host, '来了人的大厅');
  await host.locator('#partyBtn').tap();
  await host.waitForFunction(() => hangOn.home()?.menu.party?.on && hangOn.home().menu.canStart, null, { timeout: 15000 });
  await host.waitForTimeout(700);
  await see(host, '选上了');
  await host.locator('#startBtn').tap();
  for (let n = 1; n <= rounds; n++) {
    await host.waitForFunction(() => hangOn.phase === 'playing', null, { timeout: 30000 });
    await host.evaluate(() => {
      const s = hangOn.sim;
      if (s.rain) Object.assign(s.rain, { caught: [2, 7], left: 0.3 });
      else if (hangOn.mode === 'last') s.teleport(1, 640, 1200);
      else {
        if (s.gold) s.gold.holdT[0] = 6;
        else s.teleport(0, s.level.checkpoints[0].x, s.level.checkpoints[0].y);
        setTimeout(() => (s.time = 179.6), 200);
      }
    });
    await host.waitForFunction(() => hangOn.phase === 'results' && document.querySelector('#nextBtn') && !document.querySelector('#nextBtn').disabled, null, { timeout: 30000 });
    if (n === 1) {
      await host.waitForTimeout(500);
      await see(host, '记分板');
      await see(pad, '加入的手机上的记分板');
    }
    if (n < rounds) await host.locator('#nextBtn').tap();
  }
  if (rounds === 5) {
    await host.waitForFunction(() => document.querySelector('.pt.fin .said, .pt.fin h2.said'), null, { timeout: 15000 });
    // 冠军的成就条收掉以后再量
    await host.waitForTimeout(7000);
    await see(host, '领奖台');
    await host.locator('#cardBtn').tap();
    await host.waitForFunction(() => document.querySelector('.card-img')?.naturalWidth > 1000, null, { timeout: 20000 });
    await see(host, '领奖台的图');
  }
  check(`${who}：页面没报错`, !errors.length, errors.slice(0, 3).join('；'));
  await ctx.close();
}
await part('evening', evening, 'iPhone 15 Pro landscape', 'zh', 5);
await part('evening', evening, 'iPhone SE landscape', 'en', 1);
await part('evening', evening, 'iPhone 15 Pro', 'zh', 1);

/** 来追我（12-24）：到顶、起名字、出图；朋友点开链接、看谁追过、追完、回敬的图；发的人回来看到有人追过。 */
async function chase(device, lang) {
  const who = `${device}${lang === 'zh' ? '' : ' 英文'}：来追我`;
  const errors = [];
  const phone = async (name) => {
    const ctx = await browser.newContext({ ...devices[device], deviceScaleFactor: 1, locale: lang === 'zh' ? 'zh-CN' : 'en-CA' });
    await ctx.addInitScript((name) => {
      localStorage.setItem('hang-on:taught', '1');
      if (name) localStorage.setItem('hang-on:name', name);
    }, name);
    const open = async (url) => {
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(`${BASE}${url}`);
      await p.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot') && hangOn.home()?.menu.canStart, null, { timeout: 40000 });
      await p.waitForTimeout(900);
      return p;
    };
    return { ctx, open };
  };
  let n = 0;
  const see = async (p, name) => {
    await snap(p, join(out, `${device.replaceAll(' ', '-')}-${lang}-chase-${++n}.png`));
    const bad = await p.evaluate(trouble);
    check(`${who}：${name}`, !bad.length, bad.join('；'));
  };
  const tap = async (p, sel, wait = 600) => {
    await p.locator(sel).first().tap();
    await p.waitForTimeout(wait);
  };
  const top = async (p, key, seconds) => {
    await p.locator(key).tap();
    await p.waitForFunction((t) => hangOn.phase === 'playing' && hangOn.sim.time > t, seconds, { timeout: 60000 });
    await p.evaluate(() => { const g = hangOn.sim.level.goal; hangOn.sim.teleport(0, g.x + g.w / 2 - 50, g.y + g.h - 34); });
    await p.waitForFunction(() => hangOn.phase === 'results' && !document.getElementById('results').hidden, null, { timeout: 30000 });
    // 解锁了什么的条子收掉以后再量
    await p.waitForTimeout(4200);
  };
  const picture = (p) => p.waitForFunction(() => document.querySelector('.card-img')?.naturalWidth > 1000 && !document.querySelector('.card-lead').hidden, null, { timeout: 20000 });
  const A = await phone('');
  const a = await A.open(`/hang-on/?lang=${lang}&fest=none&level=van-07`);
  await top(a, '#startBtn', 6);
  await see(a, '到顶以后能发给朋友');
  await tap(a, '#chaseBtn');
  await see(a, '朋友看到的名字');
  await tap(a, '#chaseNameOk', 0);
  await picture(a);
  await see(a, '发出去的那一张');
  const id = await a.evaluate(() => JSON.parse(localStorage.getItem('hang-on:sent'))[0].id);
  await a.close();
  const B = await phone(lang === 'zh' ? '小糯米' : 'Dumpling');
  const b = await B.open(`/hang-on/c/${id}?lang=${lang}`);
  await see(b, '点开链接的大厅');
  check(`${who}：他的影子站在旁边`, await b.evaluate(() => hangOn.stage.ghost?.stand === true));
  await tap(b, '#levelCard');
  await see(b, '谁追过');
  await tap(b, '.sheet > header > .disc', 350);
  await top(b, '#startBtn', 3.4);
  await see(b, '追上了');
  await tap(b, '#chaseBtn', 0);
  await picture(b);
  await see(b, '回敬的那一张');
  const back = await A.open(`/hang-on/?lang=${lang}&fest=none`);
  await back.locator('#chaseNews').waitFor({ state: 'visible', timeout: 15000 });
  await back.waitForTimeout(500);
  await see(back, '有人来追过的大厅');
  check(`${who}：页面没报错`, !errors.length, errors.slice(0, 3).join('；'));
  await A.ctx.close();
  await B.ctx.close();
}
await part('chase', chase, 'iPhone 15 Pro landscape', 'zh');
await part('chase', chase, 'iPhone SE landscape', 'en');
await part('chase', chase, 'iPhone 15 Pro', 'zh');

/** 追今天的第一名（12-24）：大厅那一条、陪练带路的卡片、坐上第一、排行榜、有第一名的卡片、没追上。榜是假的（真的归 daily-check 管）。 */
async function daily(device, lang) {
  const who = `${device}${lang === 'zh' ? '' : ' 英文'}：每日一关`;
  const errors = [];
  let n = 0;
  const see = async (p, name) => {
    await snap(p, join(out, `${device.replaceAll(' ', '-')}-${lang}-daily-${++n}.png`));
    const bad = await p.evaluate(trouble);
    check(`${who}：${name}`, !bad.length, bad.join('；'));
  };
  for (const taken of [false, true]) {
    const ctx = await browser.newContext({ ...devices[device], deviceScaleFactor: 1, locale: lang === 'zh' ? 'zh-CN' : 'en-CA' });
    // 12 月 28 日是碗沿小缝：没有照钟走的机关，陪练会停下来等
    await ctx.addInitScript((name) => {
      const off = Date.parse('2026-12-28T20:00:00Z') - Date.now();
      const D = Date;
      globalThis.Date = class extends D {
        constructor(...a) {
          if (a.length) super(...a);
          else super(D.now() + off);
        }
        static now() {
          return D.now() + off;
        }
      };
      localStorage.setItem('hang-on:taught', '1');
      if (name) localStorage.setItem('hang-on:name', name);
    }, taken ? (lang === 'zh' ? '小糯米' : 'Dumpling') : '');
    const solo = taken ? [{ names: [lang === 'zh' ? '芝麻汤圆' : 'Marshmallow'], players: 1, seconds: 5.5, falls: 0, at: 1 }, { names: ['Jo'], players: 1, seconds: 99.9, falls: 4, at: 2, assist: true }] : [];
    const board = () => ({ day: '2026-12-28', level: 'table-02', solo, multi: [], count: { solo: solo.length, multi: 0 }, mine: { solo: solo.findIndex((e) => e.me) + 1 || null, multi: null } });
    await ctx.route('**/hang-on/api/daily*', (r) => {
      if (r.request().method() !== 'POST') return r.fulfill({ json: board() });
      const q = r.request().postDataJSON();
      const me = { names: q.names, players: 1, seconds: q.seconds, falls: q.falls, at: 3, look: q.look, me: true };
      solo.push(me);
      solo.sort((a, b) => a.seconds - b.seconds);
      return r.fulfill({ json: { side: 'solo', rank: solo.indexOf(me) + 1, of: solo.length, best: true, solo, fastest: q.seconds } });
    });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`${BASE}/hang-on/?lang=${lang}&fest=none`);
    await p.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot') && hangOn.home()?.menu.canStart, null, { timeout: 40000 });
    await p.waitForFunction((kind) => hangOn.home().strip?.kind === kind, taken ? 'first' : 'empty', { timeout: 15000 });
    await p.waitForTimeout(700);
    await see(p, taken ? '大厅那一条：第一名是谁' : '大厅那一条：第一名还空着');
    await p.locator('#todayStrip').tap();
    await p.waitForFunction(() => hangOn.level.id === 'table-02' && hangOn.stage.ghost?.stand && hangOn.home().menu.canStart, null, { timeout: 15000 });
    await p.waitForTimeout(900);
    await see(p, taken ? '第一名在旁边等' : '陪练在旁边等');
    await p.locator('#startBtn').tap();
    await p.waitForFunction(() => hangOn.phase === 'playing' && hangOn.sim.time > 6.5, null, { timeout: 60000 });
    if (!taken) check(`${who}：陪练走在前面，停下来等`, await p.evaluate(() => hangOn.stage.ghost?.stand === true && hangOn.stage.ghost.p.body.x - hangOn.sim.players[0].body.x > 100));
    await p.evaluate(() => { const g = hangOn.sim.level.goal; hangOn.sim.teleport(0, g.x + g.w / 2 - 50, g.y + g.h - 34); });
    await p.waitForFunction(() => hangOn.phase === 'results' && !document.getElementById('results').hidden, null, { timeout: 30000 });
    // 解锁了什么的条子收掉以后再量
    await p.waitForTimeout(4200);
    check(`${who}：${taken ? '没追上写差几秒' : '第一个到顶就是第一名'}`, await p.evaluate((taken) => !!document.querySelector('#winTitle .crown') !== taken && document.querySelectorAll('#deathList li').length === (taken ? 3 : 1), taken), await p.locator('#winTitle').textContent());
    await see(p, taken ? '没追上' : '今天你第一');
    if (!taken) {
      await p.locator('#dailyBoardBtn').tap();
      await p.locator('.sheet.board .faces li').first().waitFor({ state: 'visible', timeout: 8000 });
      await p.waitForTimeout(500);
      await see(p, '今天的排行榜');
      await p.locator('.sheet > header > .disc').last().tap();
      await p.waitForTimeout(350);
      await p.locator('#lobbyBtn2').tap();
      await p.waitForFunction(() => hangOn.phase === 'lobby' && hangOn.home()?.menu.daily.today?.top?.me && hangOn.home().menu.canStart, null, { timeout: 15000 });
      await p.waitForTimeout(900);
      await see(p, '自己是第一名的大厅');
    }
    await ctx.close();
  }
  check(`${who}：页面没报错`, !errors.length, errors.slice(0, 3).join('；'));
}
await part('daily', daily, 'iPhone 15 Pro landscape', 'zh');
await part('daily', daily, 'iPhone SE landscape', 'en');
await part('daily', daily, 'iPhone 15 Pro', 'zh');

/** 网站刚更新：前面放一个小代理，头 `left` 次要 `re` 的都说没有（不用 page.route：WebKit 里它拦过的会自己记着）。 */
async function updated() {
  const miss = { re: /^$/, left: 0 };
  const to = new URL(BASE);
  const head = (q) => ({ ...q.headers, host: to.host, ...(q.headers.origin ? { origin: to.origin } : {}) });
  const door = http.createServer((q, s) => {
    if (miss.re.test(q.url) && miss.left > 0) {
      miss.left--;
      s.writeHead(404, { 'cache-control': 'no-store' });
      return s.end();
    }
    const r = http.request({ host: to.hostname, port: to.port, path: q.url, method: q.method, headers: head(q) }, (a) => {
      s.writeHead(a.statusCode, a.headers);
      a.pipe(s);
    });
    r.on('error', () => s.destroy());
    q.pipe(r);
  });
  door.on('upgrade', (q, sock, first) => {
    const up = net.connect(Number(to.port), to.hostname, () => {
      up.write(`${q.method} ${q.url} HTTP/1.1\r\n${Object.entries(head(q)).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`);
      up.write(first);
      up.pipe(sock);
      sock.pipe(up);
    });
    up.on('error', () => sock.destroy());
    sock.on('error', () => up.destroy());
  });
  await new Promise((r) => door.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${door.address().port}`;
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro landscape'], deviceScaleFactor: 1, locale: 'zh-CN' });
  await ctx.addInitScript(() => localStorage.setItem('hang-on:taught', '1'));
  const visit = async (url, re, left) => {
    Object.assign(miss, { re, left });
    const p = await ctx.newPage();
    await p.goto(at + url);
    return p;
  };
  const opens = (p) => p.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 30000 }).then(() => true, () => false);
  const host = await visit('/hang-on/?lang=zh&fest=none', /assets\/host-/, 1);
  check('网站刚更新：主脚本没了，自己重开', await opens(host));
  const part = await visit('/hang-on/?lang=zh&fest=none', /assets\/stage-/, 1);
  check('网站刚更新：主脚本里的一块没了，自己重开', await opens(part));
  await part.close();
  const never = await visit('/hang-on/?lang=zh&fest=none', /assets\/host-/, 99);
  check('一直没有：给「再试一次」，不会没完没了地重开', await never.waitForFunction(() => document.querySelector('#boot button')?.textContent === '再试一次', null, { timeout: 15000 }).then(() => true, () => false));
  await never.close();
  const pad = await visit(`/hang-on/pad/?code=${await host.evaluate(() => hangOn.link.code)}`, /assets\/view-/, 2);
  await pad.waitForSelector('#joinBtn');
  await pad.fill('#name', '小美');
  await pad.locator('#joinBtn').tap();
  check('加入的手机：画面那一块没了，自己再要，画面照样出来', await pad.waitForFunction(() => (window.hangOnPad?.view?.snaps ?? 0) > 3, null, { timeout: 30000 }).then(() => true, () => false));
  await ctx.close();
  door.closeAllConnections();
  door.close();
}
await part('updated', updated);
await browser.close();
console.log(failures.length ? `safari-check: FAIL\n  ${failures.join('\n  ')}` : 'safari-check: PASS');
process.exit(failures.length ? 1 : 0);
