#!/usr/bin/env node
/**
 * 真的 iPhone 的 Safari（苹果的模拟器）里走一遍：刘海、上下的栏、横过来，这些 Playwright 的 WebKit 看不出来。
 * 给一个 PR 贴上 `ios-hang-on` 的标签就会跑（.github/workflows/hang-on-ios.yml），图在那次运行的 artifact 里。
 *
 *   LOOK=1 npx wrangler dev --port 8787 > wrangler.log 2>&1 &
 *   node scripts/ios-look.mjs up         竖着走一遍，图在 ios-look/
 *   node scripts/ios-look.mjs side       横过来再走一遍（同一部开着的手机）
 *
 * 模拟器里没人能点：LOOK=1 打的包带着 scripts/ios-look-page.js，自己点，要拍的时候去要一下 /hang-on/mark/<名字>。这边在服务器前面
 * 放一道小门接着：拍完了才回话，页面等到了再往下走（慢的机器上拍一张要一分钟，不等的话拍到的是后面的画面）。
 * 不是 Mac 的机器上用 Playwright 的 WebKit 顶着跑，看脚本本身通不通。
 */
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';

const SERVER = 'http://127.0.0.1:8787';
/** 手机开的是这道门。 */
const BASE = 'http://127.0.0.1:8791';
const OUT = 'ios-look';
const SIDE = process.argv[2] === 'side';
/** 一趟最多走几分钟：Mac 慢的时候自己停下来，拍到的才交得出去。 */
const MINUTES = Number(process.env.MINUTES ?? (SIDE ? 20 : 26));
/** 只拍哪几张（ios-look-page.js 里的号，点隔开）；不写就都拍。 */
const ONLY = process.env.ONLY ?? '';
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const began = Date.now();
const say = (...a) => {
  const line = `${((Date.now() - began) / 60000).toFixed(1)} 分 ${a.join(' ')}`;
  console.log(line);
  appendFileSync(`${OUT}/log.txt`, `${line}\n`);
};
const late = () => Date.now() - began > MINUTES * 60_000;

for (let k = 0; ; k++) {
  const page = await fetch(`${SERVER}/hang-on/`).then((r) => (r.ok ? r.text() : ''), () => '');
  if (page.includes('hang-on/mark/')) break;
  if (k > 90) throw new Error('没有会自己走的页面：服务是用 LOOK=1 起的吗？');
  await wait(1000);
}

const simctl = (...a) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], timeout: a[0] === 'bootstatus' ? 600_000 : 240_000 });
/** 这台 Mac 上最新的 iPhone，有 Pro 要 Pro。 */
function newest() {
  const found = [];
  for (const [runtime, devices] of Object.entries(JSON.parse(simctl('list', 'devices', 'available', '-j')).devices)) {
    const v = /iOS-(\d+)-(\d+)/.exec(runtime);
    if (v) for (const d of devices) if (/^iPhone \d+( Pro)?$/.test(d.name)) found.push({ v: Number(v[1]) * 100 + Number(v[2]), ...d });
  }
  return found.sort((a, b) => a.v - b.v || a.name.localeCompare(b.name, 'en', { numeric: true })).at(-1);
}

/** 打开一个网址。刚开机的手机忙，头几次会说「超时」：等一等再开。 */
async function openUrl(udid, url) {
  for (let k = 1; ; k++) {
    try {
      simctl('openurl', udid, url);
      return;
    } catch (e) {
      if (k === 12) throw e;
      say(`打不开（第 ${k} 次），等十秒再试`);
      await wait(10_000);
    }
  }
}

async function iphone() {
  const d = newest();
  say(d.name, d.v, d.state);
  if (d.state !== 'Booted') {
    simctl('boot', d.udid);
    simctl('bootstatus', d.udid, '-b');
    say('开机了');
    try {
      simctl('status_bar', d.udid, 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100');
    } catch (e) {
      say(String(e).split('\n')[0]);
    }
    // Safari 头一次打开有欢迎页，拿一张没关系的图先过掉
    await openUrl(d.udid, `${BASE}/hang-on/icon.svg`);
    await wait(25000);
    // 刚开机的手机要忙好几分钟
    for (let k = 0; k < 15; k++) {
      const load = Number(execFileSync('sysctl', ['-n', 'vm.loadavg'], { encoding: 'utf8' }).split(' ')[1]);
      if (load < 6) break;
      await wait(6000);
    }
    say('不忙了');
  }
  return {
    open: (url) => openUrl(d.udid, url),
    shot(name) {
      try {
        simctl('io', d.udid, 'screenshot', `${OUT}/${name}.png`);
      } catch (e) {
        say(`${name} 没拍到：`, String(e).split('\n')[0]);
      }
    },
    film: (name) => {
      const f = spawn('xcrun', ['simctl', 'io', d.udid, 'recordVideo', '--codec', 'h264', '--force', `${OUT}/${name}.mp4`], { stdio: 'ignore' });
      return () => new Promise((r) => (f.on('exit', r), f.kill('SIGINT')));
    },
    /**
     * 横过来：simctl 不会转。模拟器的窗口记着每部手机上次是横是竖，先写成横的再打开窗口；再点一次菜单（Device → Rotate Left）
     * 保底。没有显卡的 Mac 上窗口要一两分钟才出得来，菜单就多等一会儿，等不到把原话记下来。
     */
    async turn() {
      const run = (cmd, a, ms) => execFileSync(cmd, a, { encoding: 'utf8', timeout: ms });
      // 截的图不管手机怎么拿都是竖的，横没横要问页面自己。手机先转过去，Safari 过一两分钟才跟着横（没有显卡的 Mac），所以要多问一会儿
      let size = '';
      const keep = heard;
      heard = async (name) => void (name.startsWith('way-') && (size = name.slice(4)));
      const wide = async (seconds) => {
        size = '';
        let is = false;
        for (let k = 0; k < seconds && !is; k++) {
          await wait(1000);
          const [w, h] = size.split('x').map(Number);
          is = w > h;
        }
        say(`页面说自己是 ${size || '（没回话）'}`);
        return is;
      };
      try {
        run('defaults', ['write', 'com.apple.iphonesimulator', 'DevicePreferences', '-dict-add', d.udid, '<dict><key>SimulatorWindowOrientation</key><string>LandscapeLeft</string><key>SimulatorWindowRotationAngle</key><real>-90</real></dict>'], 30_000);
      } catch (e) {
        say('没写进去：', String(e.stderr || e).split('\n')[0]);
      }
      run('open', ['-a', 'Simulator', '--args', '-CurrentDeviceUDID', d.udid], 120_000);
      await wait(45_000);
      await openUrl(d.udid, `${BASE}/hang-on/which-way`);
      let ok = await wide(90);
      const script = [
        'with timeout of 280 seconds',
        'tell application "Simulator" to activate',
        'tell application "System Events"',
        'repeat 60 times',
        'if exists (menu bar item "Device" of menu bar 1 of process "Simulator") then exit repeat',
        'delay 3',
        'end repeat',
        'tell process "Simulator" to click menu item "Rotate Left" of menu 1 of menu bar item "Device" of menu bar 1',
        'end tell',
        'end timeout',
      ];
      for (let k = 1; k <= 2 && !ok; k++) {
        try {
          run('osascript', script.flatMap((l) => ['-e', l]), 300_000);
          ok = await wide(200);
        } catch (e) {
          say(`菜单点不了（第 ${k} 次）：`, String(e.stderr || e.message || e).replace(/\n/g, ' ').slice(0, 300));
        }
      }
      // 转不过来的时候看一眼桌面上是什么（多半是一个问要不要允许的框）
      if (!ok) {
        try {
          run('screencapture', ['-x', `${OUT}/desk.png`], 60_000);
        } catch (e) {
          say('桌面没拍到：', String(e.stderr || e).split('\n')[0]);
        }
      }
      heard = keep;
      return ok;
    },
    // 不关机：下一趟接着用。游戏还开着的话一直占着机器，simctl 连「有哪些手机」都要等四分钟以上（12-23 两种 Mac 上都是这样，
    // 横过来那一趟一步都没走成），所以换成一张图，歇一会儿
    async quit() {
      await openUrl(d.udid, `${BASE}/hang-on/icon.svg`);
      await wait(15_000);
    },
  };
}

async function standIn() {
  const { webkit, devices } = await import(process.env.PLAYWRIGHT ?? 'playwright').then((m) => m.default ?? m);
  const b = await webkit.launch();
  const p = await (await b.newContext({ ...devices[SIDE ? 'iPhone 15 Pro landscape' : 'iPhone 15 Pro'], locale: 'zh-CN' })).newPage();
  return {
    open: async (url) => void p.goto(url).catch(() => {}),
    shot: (name) => p.screenshot({ path: `${OUT}/${name}.png` }),
    film: () => async () => {},
    turn: async () => true,
    quit: () => b.close(),
  };
}

const phone = process.platform === 'darwin' ? await iphone() : await standIn();
/** 页面来说话的时候谁接（正在走的那个场景）。 */
let heard = async () => {};
const to = new URL(SERVER);
const head = (q) => ({ ...q.headers, host: to.host, ...(q.headers.origin ? { origin: to.origin } : {}) });
const door = http.createServer(async (q, s) => {
  if (q.url === '/hang-on/which-way') {
    s.writeHead(200, { 'content-type': 'text/html' });
    return s.end('<!doctype html><meta name="viewport" content="width=device-width"><p>which way</p><script>setInterval(() => fetch(`/hang-on/mark/way-${innerWidth}x${innerHeight}`), 1500)</script>');
  }
  const m = /^\/hang-on\/mark\/([^?]+)/.exec(q.url ?? '');
  if (m) {
    await heard(decodeURIComponent(m[1]));
    s.writeHead(204);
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
await new Promise((r) => door.listen(Number(new URL(BASE).port), '127.0.0.1', r));
let wrong = 0;
/** 走一个场景，从开头到结尾：每说一次就拍一张，拍完再让它往下走。 */
async function play(scene, as, url, seconds) {
  say(`${as} · ${scene}…`);
  let done = false;
  let last = Date.now();
  heard = async (name) => {
    if (name === `done-${as}-${scene}`) done = true;
    else if (name.startsWith('size-')) say(name);
    else if (/^(never|error)/.test(name)) {
      wrong++;
      say('!!', name);
    } else if (name.startsWith(`${as}-`)) {
      await phone.shot(name);
      say(name);
    }
    last = Date.now();
  };
  await phone.open(`${BASE}${url}${url.includes('?') ? '&' : '?'}look=${scene}&as=${as}${ONLY ? `&only=${ONLY}` : ''}`);
  // 两次说话之间最多等这么久（拍照的时间不算）
  while (!done && !late() && Date.now() - last < seconds * 1000) await wait(200);
  if (done) return true;
  wrong++;
  say(`!! ${as} · ${scene}：${late() ? '这一趟的时间到了' : `${seconds} 秒没有动静`}`);
  await phone.shot(`${as}-${scene}-stuck`);
  return false;
}

try {
  if (!SIDE) {
    const cut = phone.film('opening');
    await wait(1500);
    await play('join', 'up', '/hang-on/pad/', 240);
    await cut();
    await play('tour', 'up', '/hang-on/?fest=none', 240);
  } else if (await phone.turn()) {
    await play('join', 'side', '/hang-on/pad/', 240);
    await play('tour', 'side', '/hang-on/?fest=none', 240);
    await play('editor', 'side', '/hang-on/editor/', 240);
  } else wrong++;
} finally {
  await phone.quit();
}
door.closeAllConnections();
door.close();
say(wrong ? `走完了，${wrong} 处不对` : '走完了');
process.exit(wrong ? 1 : 0);
