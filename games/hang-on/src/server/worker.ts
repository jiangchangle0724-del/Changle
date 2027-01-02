// 抓紧了 · Hang On 的房间服务（changle.ca/hang-on）。Cloudflare 只做三件事：发房间码、交换 WebRTC
// 信令、直连失败时中转输入。一个 Durable Object 一个房间，逻辑在 src/server/room.ts（纯，有测试）。
//   POST /hang-on/api/rooms                 开房：{} 或 { hostPlays: true }（手机局）-> { code }
//   GET  /hang-on/api/rooms/CODE            联机桌问这局怎么样了 -> { exists, phase: lobby | playing | over }
//   GET  /hang-on/api/rooms/CODE/ws         房间的 WebSocket：?role=host&key=… | ?role=pad&id=…&key=…&name=… | ?role=watch&id=…&key=…&name=…（观众，11-26）
//                                           （联机桌开的房先没有主机，主机页带 ?room=CODE 进来就是 role=host）
//   POST /hang-on/api/report                页面出了事自己报（闪退自动记录，src/report.ts）-> 204
//   GET  /hang-on/api/reports               报过的毛病汇总（src/server/reports.ts，`npm run reports` 打出来）
//   POST /hang-on/api/daily                 每日一关到顶的成绩（11-26，src/daily.ts 的 DailyRun）-> DailyAnswer；信不过的（doubt）是 422
//   GET  /hang-on/api/daily?day=&level=&who= 这一天这一关的单人榜、多人榜（src/server/board.ts）-> Board；&first=1 带上第一名的影子
//   POST /hang-on/api/chase                 来追我（12-24，src/chase.ts）：放一个影子 -> { id }
//   GET  /hang-on/api/chase/ID              影子和追过的人 -> Chase；没有（30 天没人追就清掉）是 404
//   POST /hang-on/api/chase/ID              追完交一份 -> ChaseAnswer
//   GET  /hang-on/c/ID                      来追我的链接：主机页，影子写在页面里，发到聊天里的标题是谁、几秒
//   GET  /hang-on/r/CODE                    二维码的链接：手柄页，房间码填好
//   /hang-on/、/hang-on/pad/、/hang-on/watch/ 页面（dist/hang-on，vite build；watch 是观众页，11-26）
import { DurableObject } from 'cloudflare:workers';
import { cutOff, doorOf, mayPass, Pace, sealed, SeatKeys, smallBody, smallBytes, tooFast } from '../../../../site/worker/guard';
import { fileOf } from '../../../../site/worker/files';
import { CODE_ALPHABET, CODE_RE, HOST_KEY_RE, LINE_ASK, LINE_OK, SEAT_ID_RE, type ClientMsg, type FatalKey, type ServerMsg } from '../net/protocol';
import { browserOf, keepReport, makeLimiter, readReport, reportSummary, topFrame, type ReportIn, type ReportStore } from './reports';
import { boardOf, keepRun, type BoardStore } from './board';
import { addRun, makeChase, readChase } from './chase';
import { CHASE_DAYS, CHASE_MAX_BODY, CHASE_PATH, CHASE_RE, chaseBoot, chaseId, chaseWords, cleanChase, cleanChaseRun, type Chase, type ChaseIn, type ChaseRun } from '../chase';
import { CLIMB_MAX_BODY, type Course } from '../climb';
import { cleanRun, DAY_RE, doubt, LEVEL_RE, WHO_RE, type DailyRun } from '../daily';
import courses from '../guides/courses.json';
import { makeCode, NO_ROOM, Room, type From, type Out, type RoomData, type TableStatus } from './room';

/** 一条消息的上限：SDP offer 两三千字节，再大就不对了。 */
const MAX_MSG = 16_384;
/** 一条连接能发多快：先一阵，再每秒这么多。绕路的手柄每秒 30 条；主机要回每个手柄的 ping、发快照和提示，多给些。 */
const BURST = 900;
const PER_SECOND = 180;

export class HangOnRoom extends DurableObject<Env> {
  private room: Room | null = null;
  private alarmAt: number | null = null;
  private readonly pace = new Pace(BURST, PER_SECOND);
  /** 每个座位的钥匙：座位 id 房间里人人都收得到，光有 id 坐不进去（site/worker/guard.ts）。 */
  private readonly keys: SeatKeys;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.keys = new SeatKeys(ctx.storage);
    // 页面每几秒问一声这条还通不通：Cloudflare 自己替房间回，房间照睡
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(LINE_ASK, LINE_OK));
    ctx.blockConcurrencyWhile(async () => {
      const d = await ctx.storage.get<RoomData>('r');
      if (d) this.room = new Room(d, () => Date.now());
      this.alarmAt = await ctx.storage.getAlarm();
    });
  }

  /** 用这个码开房。码正被别的房用着就返回 false。 */
  async open(code: string, hostPlays = false): Promise<boolean> {
    if (this.room && !this.room.expired()) return false;
    for (const ws of this.ctx.getWebSockets()) ws.close(4000, 'ended');
    this.room = new Room(Room.create(code, Date.now(), { hostPlays }), () => Date.now());
    await this.ctx.storage.put('r', this.room.d);
    await this.keys.forget();
    await this.wake();
    return true;
  }

  /** 联机桌问这局怎么样了。 */
  async status(): Promise<TableStatus> {
    return this.room ? this.room.status() : NO_ROOM;
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a WebSocket', { status: 426 });
    const q = new URL(req.url).searchParams;
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);
    const refuse = (key: FatalKey) => {
      server.send(JSON.stringify({ t: 'fatal', key } satisfies ServerMsg));
      server.close(4000, key);
      return new Response(null, { status: 101, webSocket: client });
    };
    const room = this.room;
    if (!room || room.expired()) return refuse(room?.d.phase === 'ended' ? 'ended' : 'noRoom');
    const roleParam = q.get('role');
    const role = roleParam === 'host' ? 'host' : roleParam === 'watch' ? 'watch' : 'pad';
    // 手柄带座位 id；观众（11-26）也带一个 id（同一个人刷新了还是他）
    const seat = role === 'host' ? null : (q.get('id') ?? '');
    if (role !== 'host' && !SEAT_ID_RE.test(seat ?? '')) return refuse('badRequest');
    const from: From = { role, seat };
    const key = q.get('key') ?? '';
    // 观众和手柄各记各的（同一台手机两样都当过）
    const place = `${role}:${seat}`;
    if (seat && !(await this.keys.opens(place, key))) return refuse('badRequest');
    const why = room.connect(from, q.get('name') ?? undefined, role === 'host' && HOST_KEY_RE.test(key) ? key : undefined);
    if (why) {
      room.flush();
      return refuse(why);
    }
    server.serializeAttachment(from);
    if (seat) await this.keys.keep(place, key, (p) => room.has(p));
    server.send(JSON.stringify({ t: 'welcome', role, seat, code: room.d.code } satisfies ServerMsg));
    server.send(JSON.stringify(room.roomMsg()));
    await this.commit();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const how = this.pace.next(ws);
    if (how === 'cut') return cutOff(ws);
    const from = ws.deserializeAttachment() as From | null;
    if (how === 'skip' || !this.room || !from || typeof message !== 'string' || message.length > MAX_MSG) return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(message) as ClientMsg;
    } catch {
      return;
    }
    this.room.handle(from, msg);
    await this.commit();
  }

  async webSocketClose(ws: WebSocket, code: number) {
    this.gone(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye');
    } catch {
      // 已经关了
    }
    await this.commit();
  }

  async webSocketError(ws: WebSocket) {
    this.gone(ws);
    await this.commit();
  }

  async alarm() {
    this.alarmAt = null;
    if (!this.room) return;
    this.room.tick();
    if (this.room.expired()) {
      await this.commit();
      for (const ws of this.ctx.getWebSockets()) ws.close(4000, 'ended');
      this.room = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    await this.commit();
  }

  /** 一条连接关了：同一个人没有别的连接才算走了（刷新页面时新的先开）。 */
  private gone(ws: WebSocket) {
    const from = ws.deserializeAttachment() as From | null;
    ws.serializeAttachment(null);
    if (!this.room || !from) return;
    const same = this.ctx.getWebSockets().some((o) => {
      if (o === ws) return false;
      const f = o.deserializeAttachment() as From | null;
      return !!f && f.role === from.role && f.seat === from.seat;
    });
    if (!same) this.room.disconnect(from);
  }

  /** 把房间要说的话送出去，有变化就存，再定下一个闹钟。 */
  private async commit() {
    const room = this.room;
    if (!room) return;
    const { out, changed } = room.flush();
    const sockets = this.ctx.getWebSockets();
    for (const o of out) deliver(sockets, o);
    if (changed) await this.ctx.storage.put('r', room.d);
    await this.wake();
  }

  private async wake() {
    const at = this.room?.nextWake() ?? null;
    if (at === null || (this.alarmAt !== null && Math.abs(at - this.alarmAt) < 50)) return;
    this.alarmAt = Math.max(at, Date.now() + 5);
    await this.ctx.storage.setAlarm(this.alarmAt);
  }
}

function deliver(sockets: WebSocket[], o: Out) {
  const of = (ws: WebSocket) => ws.deserializeAttachment() as From | null;
  if ('close' in o) {
    for (const ws of sockets) {
      const f = of(ws);
      if (!f) continue;
      const hit = o.close === 'host' ? f.role === 'host' : o.close === 'audience' ? f.role === 'watch' : f.role === 'pad' && f.seat === o.close.seat;
      if (!hit) continue;
      ws.serializeAttachment(null);
      try {
        ws.send(JSON.stringify({ t: 'fatal', key: o.key } satisfies ServerMsg));
        ws.close(4001, o.key);
      } catch {
        // 正在关
      }
    }
    return;
  }
  const text = JSON.stringify(o.msg);
  for (const ws of sockets) {
    const f = of(ws);
    if (!f) continue;
    const to = o.to;
    const hit =
      to === 'all' ||
      (to === 'host' && f.role === 'host') ||
      (to === 'audience' && f.role === 'watch') ||
      (typeof to === 'object' && ('watch' in to ? f.role === 'watch' && f.seat === to.watch : f.role === 'pad' && f.seat === to.seat));
    if (!hit) continue;
    try {
      ws.send(text);
    } catch {
      // 正在关，它的 close 会收拾
    }
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** 闪退记录（11-25）：所有页面的报放在一个盒子里（名字 all）。 */
export class HangOnReports extends DurableObject<Env> {
  private store(): ReportStore {
    const s = this.ctx.storage;
    return {
      get: (key) => s.get(key),
      put: (key, value) => s.put(key, value),
      delete: (key) => s.delete(key),
      list: (opts) => s.list(opts),
    };
  }

  async keep(r: ReportIn, browser: string): Promise<void> {
    await keepReport(this.store(), r, browser, Date.now());
  }

  async summary() {
    return reportSummary(this.store(), Date.now());
  }
}

const reportsFrom = makeLimiter();
const reportBox = (env: Env) => env.REPORTS.get(env.REPORTS.idFromName('all'));

/** 不收的报：为什么、多大，记进日志（不记说了什么）。 */
function refused(why: string, req: Request, bytes: number): Response {
  console.warn(JSON.stringify({ refused: why, bytes, type: req.headers.get('content-type') ?? '' }));
  return new Response(null, { status: 400 });
}

/** 页面的一份报：收拾、截短，写进日志，放进盒子。 */
async function report(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const bytes = await smallBytes(req, 24_576);
  const text = bytes ? new TextDecoder().decode(bytes) : '';
  if (!bytes || text.length > 8192) return new Response(null, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return refused('not JSON', req, text.length);
  }
  const r = readReport(body);
  if (!r) return refused('not a report', req, text.length);
  if (!reportsFrom(req.headers.get('cf-connecting-ip') ?? '?', Date.now())) return new Response(null, { status: 429 });
  const browser = browserOf(req.headers.get('user-agent') ?? '');
  // （Cloudflare 的 Workers Logs 里也留着这一行）
  console.error(JSON.stringify({ report: r.kind, msg: r.msg, where: topFrame(r.stack), ms: r.ms, screen: r.screen, phase: r.phase, level: r.level, players: r.players, build: r.build, browser }));
  ctx.waitUntil(reportBox(env).keep(r, browser).catch(() => {}));
  return new Response(null, { status: 204 });
}

/** 每日一关（11-26）：所有的榜放在一个盒子里（名字 all）。 */
export class HangOnBoard extends DurableObject<Env> {
  private store(): BoardStore {
    const s = this.ctx.storage;
    return {
      get: (key) => s.get(key),
      put: (key, value) => s.put(key, value),
      delete: (key) => s.delete(key),
      list: (opts) => s.list(opts),
    };
  }

  async keep(run: DailyRun) {
    return keepRun(this.store(), run, Date.now());
  }

  async board(day: string, level: string, who?: string, first?: boolean) {
    return boardOf(this.store(), day, level, who, first);
  }

  // 来追我（12-24）：一条链接一个盒子，名字是 `c:编号`。只有这种盒子有闹钟：30 天没人追，整个清掉。
  async putChase(id: string, c: ChaseIn): Promise<boolean> {
    const ok = await makeChase(this.store(), id, c, Date.now());
    if (ok) await this.ctx.storage.setAlarm(Date.now() + CHASE_DAYS * 86_400_000);
    return ok;
  }

  async chase(): Promise<Chase | null> {
    return readChase(this.store());
  }

  async chased(r: ChaseRun) {
    const a = await addRun(this.store(), r, Date.now());
    if (a) await this.ctx.storage.setAlarm(Date.now() + CHASE_DAYS * 86_400_000);
    return a;
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

// 追第一名的人一局接一局（最短的关十几秒）：一个地址十分钟最多 80 份（12-24 以前 20）
const runsFrom = makeLimiter(80);
const boardBox = (env: Env) => env.BOARD.get(env.BOARD.idFromName('all'));

/** 每日一关的一份成绩：收拾，不对的不收；一个人的再看信不信得过（快得不可能、影子不是爬上去的）。 */
async function daily(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const run = cleanRun(await smallBody(req, CLIMB_MAX_BODY), Date.now());
  if (!run) return refused('not a run', req, 0);
  if (!runsFrom(req.headers.get('cf-connecting-ip') ?? '?', Date.now())) return new Response(null, { status: 429 });
  const why = doubt(run, courses as unknown as Record<string, Course>);
  if (why) {
    // 记进出错的那一本：万一冤枉了真玩的人，看得到是哪一关、多快（不记是谁）
    const browser = browserOf(req.headers.get('user-agent') ?? '');
    ctx.waitUntil(
      reportBox(env)
        .keep({ kind: 'error', msg: `daily run refused: ${why}`, screen: 'phone', phase: 'results', level: run.level, players: 1, ms: Math.round(run.seconds * 1000), stack: `at ${run.level} (daily.ts:1:1)` }, browser)
        .catch(() => {}),
    );
    return json({ error: why }, 422);
  }
  return json(await boardBox(env).keep(run));
}

const chasesFrom = makeLimiter(20);
const chasersFrom = makeLimiter(80);
const chaseBox = (env: Env, id: string) => env.BOARD.get(env.BOARD.idFromName(`c:${id}`));

/** 来追我的那几个：放影子、看影子、交成绩。一个地址十分钟最多放 20 个、交 80 份。 */
async function chase(req: Request, env: Env, id: string): Promise<Response> {
  if (id && !CHASE_RE.test(id)) return json({ error: 'no such chase' }, 404);
  if (req.method === 'GET' && id) {
    const c = await chaseBox(env, id).chase();
    return c ? json(c) : json({ error: 'no such chase' }, 404);
  }
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  const ip = req.headers.get('cf-connecting-ip') ?? '?';
  const body = await smallBody(req, id ? 2_048 : CHASE_MAX_BODY);
  if (id) {
    const r = cleanChaseRun(body);
    if (!r) return refused('not a chase run', req, 0);
    if (!chasersFrom(ip, Date.now())) return new Response(null, { status: 429 });
    const a = await chaseBox(env, id).chased(r);
    return a ? json(a) : json({ error: 'no such chase' }, 404);
  }
  const c = cleanChase(body);
  if (!c) return refused('not a chase', req, 0);
  if (!chasesFrom(ip, Date.now())) return new Response(null, { status: 429 });
  for (let i = 0; i < 5; i++) {
    const fresh = chaseId(randomInt);
    if (await chaseBox(env, fresh).putChase(fresh, c)) return json({ id: fresh });
  }
  return json({ error: 'busy' }, 503);
}

/**
 * 来追我的链接：给的就是主机页，影子写在页面里（不用再问一趟），发到聊天里的标题、说明换成谁、几秒，
 * 打开那几秒写的也是他。没有这个影子就在页面里说没有，照样能玩。
 */
async function chasePage(req: Request, env: Env, url: URL, id: string): Promise<Response> {
  // 也要叫醒一个盒子：和 API 同一道门
  if (!(await mayPass(env.ASKS, doorOf(req)))) return tooFast();
  const [page, c] = await Promise.all([
    // 只要整页（不带「没变过就别给」的那几个头：这一页每次都不一样）
    env.ASSETS.fetch(new Request(new URL('/hang-on/', url), { headers: { accept: 'text/html' } })),
    CHASE_RE.test(id) ? chaseBox(env, id).chase().catch(() => null) : null,
  ]);
  if (page.status !== 200) return page;
  const headers = new Headers(page.headers);
  headers.set('cache-control', 'no-store');
  headers.delete('etag');
  const res = new Response(req.method === 'HEAD' ? null : page.body, { status: 200, headers });
  const data = JSON.stringify(c ?? { gone: true }).replace(/</g, '\\u003c');
  const put = new HTMLRewriter().on('body', { element: (e) => void e.append(`<script type="application/json" id="chase">${data}</script>`, { html: true }) });
  if (c) {
    const w = chaseWords(c);
    const boot = chaseBoot(c);
    const say = (text: string) => ({ element: (e: Element) => void e.setAttribute('content', text) });
    put
      .on('title', { element: (e) => void e.setInnerContent(w.title) })
      .on('meta[name="description"]', say(w.about))
      .on('meta[property="og:title"]', say(w.title))
      .on('meta[property="og:description"]', say(w.about))
      .on('meta[property="og:image"]', say('https://changle.ca/hang-on/chase.jpg'))
      .on('#bootLine', {
        element: (e) => {
          e.setInnerContent(boot.zh);
          e.setAttribute('data-en', boot.en);
        },
      });
  }
  return put.transform(res);
}

function randomInt(n: number): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0]! % n;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/hang-on/api/')) return page(req, env, url);
    // 门口的守卫：叫醒房间、试房间码之前先看这个网络问得快不快
    const net = doorOf(req);
    if (!(await mayPass(env.ASKS, net))) return tooFast();
    if (url.pathname === '/hang-on/api/rooms' && req.method === 'POST' && !(await mayPass(env.OPENS, net))) return tooFast();
    return sealed(await answer(req, env, ctx, url));
  },
} satisfies ExportedHandler<Env>;

/** 页面，和二维码的链接（手柄页，房间码填好）。 */
function page(req: Request, env: Env, url: URL): Response | Promise<Response> {
  const c = CHASE_PATH.exec(url.pathname);
  if (c) return chasePage(req, env, url, c[1]!.toUpperCase());
  const r = /^\/hang-on\/r\/([A-Za-z0-9]{4})\/?$/.exec(url.pathname);
  return r ? Response.redirect(new URL(`/hang-on/pad/?code=${r[1]!.toUpperCase()}`, url).toString(), 302) : fileOf(env.ASSETS, req);
}

/** /hang-on/api 下面的一切。 */
async function answer(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const path = url.pathname;
  if (path === '/hang-on/api/report') {
    if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
    return report(req, env, ctx);
  }
  if (path === '/hang-on/api/reports') {
    if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405);
    return json(await reportBox(env).summary());
  }
  if (path === '/hang-on/api/daily') {
    if (req.method === 'POST') return daily(req, env, ctx);
    if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405);
    const day = url.searchParams.get('day') ?? '';
    const level = url.searchParams.get('level') ?? '';
    const who = url.searchParams.get('who') ?? '';
    if (!DAY_RE.test(day) || !LEVEL_RE.test(level)) return json({ error: 'bad day or level' }, 400);
    return json(await boardBox(env).board(day, level, WHO_RE.test(who) ? who : undefined, url.searchParams.get('first') === '1'));
  }
  const ch = /^\/hang-on\/api\/chase(?:\/([A-Za-z0-9]{1,16}))?\/?$/.exec(path);
  if (ch) return chase(req, env, (ch[1] ?? '').toUpperCase());
  if (path === '/hang-on/api/rooms') {
    if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
    // 手机局：{ "hostPlays": true }（房主自己也玩）；读不出来就当电视局
    const body = (await smallBody(req)) as { hostPlays?: unknown } | null;
    const hostPlays = body?.hostPlays === true;
    for (let i = 0; i < 20; i++) {
      const code = makeCode(CODE_ALPHABET, randomInt);
      if (await env.ROOMS.get(env.ROOMS.idFromName(code)).open(code, hostPlays)) return json({ code });
    }
    return json({ error: 'busy' }, 503);
  }
  const st = /^\/hang-on\/api\/rooms\/([A-Za-z0-9]{4})\/?$/.exec(path);
  if (st) {
    if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405);
    const code = st[1]!.toUpperCase();
    if (!CODE_RE.test(code)) return json(NO_ROOM);
    return json(await env.ROOMS.get(env.ROOMS.idFromName(code)).status());
  }
  const ws = /^\/hang-on\/api\/rooms\/([A-Za-z0-9]{4})\/ws$/.exec(path);
  if (ws) {
    const code = ws[1]!.toUpperCase();
    if (!CODE_RE.test(code)) return json({ error: 'no such room' }, 404);
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
  }
  return json({ error: 'not found' }, 404);
}
