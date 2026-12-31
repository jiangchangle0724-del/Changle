/**
 * 加入的手机（3.0，12-22 重写）。两种局都是这一页：
 *   手机局（房主也是一部手机，房间带 hostPlays）：这部手机自己也有画面（src/pad/view.ts，带 Pixi，到了手机局才下载），摇杆和手套压在画面上；
 *   电视局：眼睛在电视上，这一页是手柄，不下载 Pixi。
 * 加入那页、大厅、结算、暂停和主机是同一套界面（src/ui/），照主机发来的菜单（Menu）画，按了发命令（PadCmd）。
 * 每帧把输入发给主机，大厅里也发：拖着场景，自己的人就往那儿伸手。
 */
import { ACHIEVEMENTS, type AchvId } from '../achievements';
import { gotText, loadAchvs, saveAchvs, trophyToast } from '../achv-ui';
import type { EmoteId } from '../emotes';
import { emotePicker } from '../emote-picker';
import { applyStatic, getLang, onLang, pickLang, tr } from '../i18n';
import { cleanItem, itemsIn, type ItemId } from '../items';
import { cleanLook, randomLook, type Look } from '../look';
import { PadLink, seatId } from '../net/pad-link';
import { rttLevel } from '../net/latency';
import { TableWatch, type TableInfo } from '../host/table';
import { CODE_RE, HOST_QUIET_MS, type Cast, type FatalKey, type Menu, type MenuPerson, type PadCmd, type PadStatus, type RoomView } from '../net/protocol';
import { PLAYER_COLORS } from '../physics/config';
import { installReports, watchCanvas, type ReportContext } from '../report';
import { crowned, isFirst } from '../today';
import { buzz, remember } from '../ui/dom';
import { openCoach, taught, teachAgain, wayIn, type Coach } from '../ui/coach';
import { boardTitle, fetchBoard } from '../ui/daily-board';
import { later, reopen } from '../again';
import { localPoint } from '../ui/frame';
import { mountFront, type Front } from '../ui/front';
import { needsFullHelp, openFullHelp } from '../ui/full-help';
import type { HomeKind, HomeModel } from '../ui/home';
import { mountHud } from '../ui/hud';
import { mountJoin } from '../ui/join';
import { withShareCard } from '../ui/parts';
import { openPause } from '../ui/pause';
import { mountResults, type ResultsModel } from '../ui/results';
import { secondFinger } from '../ui/second-finger';
import { mountRotation } from '../ui/rotate';
import { actionRow, enterFullscreen, type FarSound } from '../ui/settings';
import { closeSheets, guardBack, onBack, sheetHost, type Sheet } from '../ui/sheet';
import { mountThumb } from '../ui/thumb';
import { bindControls } from './controls';
import { Keep } from './keep';
import { Presses, type Act } from './press';
import type { PhoneView } from './view';
import { keepStill } from '../../../../site/src/lib/still';

// 在哪儿连按两下都不放大（两根手指照样能放大）。iPhone 的 Safari 只在点到"有人听点击"的东西附近时
// 才看 touch-action（页面样式给每个元素都设了），所以让整页自己听着。
document.documentElement.addEventListener('click', () => {});
// iPhone 的键盘收起来以后，钉在屏幕上的东西会画高一截：整页装进框里滚，就不会了（site/src/lib/unstick.ts）
keepStill();
secondFinger();
// 安卓的 Chrome 自己弹「添加到主屏幕」会盖住手柄，不让它弹（想加的人从浏览器菜单加）
addEventListener('beforeinstallprompt', (e) => e.preventDefault());

// 闪退自动记录（11-25）：一打开就开始听；下面的变量还没有的时候只报哪种屏幕
installReports(() => {
  const c: ReportContext = { screen: document.body.classList.contains('viewing') ? 'padview' : 'pad', lang: getLang(), online: false };
  try {
    c.online = conn.socket;
    if (menu) {
      c.phase = menu.phase === 'ended' ? undefined : menu.phase;
      c.mode = menu.mode;
      c.players = menu.players;
    }
    if (view) c.level = view.levelId;
    c.names = [myName, ...(cast?.players.map((p) => p.name) ?? [])];
  } catch {
    // 还没走到那儿
  }
  return c;
});

const $ = <T extends HTMLElement>(id: string): T => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing`);
  return e as T;
};
applyStatic();
const params = new URLSearchParams(location.search);
const frameEl = $('frame');
const padEl = $('pad');
sheetHost(frameEl);

// ---------------------------------------------------------------- 我：名字、样子、道具、长辈小孩模式、成就，都记在这部手机上

const mySeat = seatId();
let myName = remember('hang-on:name') ?? '';
let myColor: string = PLAYER_COLORS[1] ?? '#9BCF83';
let look: Look = ((): Look => {
  try {
    const had = localStorage.getItem('hang-on:look');
    if (had) return cleanLook(JSON.parse(had));
  } catch {
    // 坏了、没有存储：当第一次来
  }
  // 第一次来的人随便给一个样子：四个朋友一起扫码，不会是四个一模一样的
  return randomLook();
})();
let item: ItemId = cleanItem(remember('hang-on:item'));
let assist = remember('hang-on:assist') === '1';
const achvs = new Set<AchvId>(loadAchvs());

function setLook(l: Look): void {
  look = l;
  remember('hang-on:look', JSON.stringify(l));
  link?.setLook(l);
  homeDirty = true;
}
function setItem(id: ItemId): void {
  item = id;
  remember('hang-on:item', id);
  link?.setItem(id);
  homeDirty = true;
}
function setAssist(on: boolean): void {
  assist = on;
  remember('hang-on:assist', on ? '1' : '0');
  link?.setAssist(on);
}
/** 红包扭蛋机（11-25）里，这台主机上扭到了哪些（菜单带来的；还没连上就是一样都没有）。 */
const unlocked = (): ReadonlySet<string> => new Set(menu?.gacha?.got ?? []);

/** 主机说新拿到一个成就：记下来，震一下；电视局在自己手机上冒一条（手机局的画面上大家都看得到那一条）。 */
function gotAchv(id: AchvId): void {
  if (achvs.has(id) || !ACHIEVEMENTS.some((a) => a.id === id)) return;
  achvs.add(id);
  saveAchvs(achvs);
  buzz([40, 30, 40]);
  if (!viewing) trophyToast($('trophies'), gotText(id));
}

// ---------------------------------------------------------------- 房间

let link: PadLink | null = null;
let room: RoomView | null = null;
let menu: Menu | null = null;
let cast: Cast | null = null;
let status: PadStatus | null = null;
let conn = { socket: false, direct: false };
/** 什么时候断的（断一小会儿不说，改名字也会断那么一下）。 */
let downAt = 0;
let entered = false;

/**
 * 联机桌（A15，CONTRACTS「联机桌」）：`?table=桌号` 时可以回桌子（这局照玩，桌上能「回到这局」）；
 * 这局结束了（主机按了结束、房间没了）先在 sessionStorage 留 `hangon.over` = 房间码，再自己回桌子，桌子看到就收桌。
 */
const tableNo = ((t: string) => (/^[A-Za-z0-9]{1,8}$/.test(t) ? t.toUpperCase() : null))(params.get('table') ?? '');
function backToTable(over?: string): void {
  if (!tableNo) return;
  if (over) {
    try {
      sessionStorage.setItem('hangon.over', over);
    } catch {
      // 没有 sessionStorage：桌子那边主人自己收桌
    }
  }
  location.assign(`/t/${tableNo}`);
}
/**
 * 桌子的主人（桌子带来的 `&host=1`）回桌上，是带着大屏和每部手机一起回：告诉主机结束这局，大家都会收到「这局结束了」、
 * 各自回去。12-26 以前键上写着「结束，回到桌上」，其实只有他自己走（Steve：主人回去了，别的手机和大屏都没回去）。
 * 别的人按只是自己走，这局照玩，键上也这么写。
 */
const tableHost = !!tableNo && params.get('host') === '1';
let leading = false;
function leaveTable(): void {
  if (!tableHost) return backToTable();
  if (leading) return;
  leading = true;
  const code = link?.code ?? joinPage.code;
  send({ do: 'table' });
  homeDirty = true;
  // 大屏没答话（睡着了、关掉了）：自己先回去收桌，它醒来看到桌子不在玩了也会跟着回（host/main.ts）
  setTimeout(() => backToTable(code), 2500);
}
/** 暂停、设置、大厅里那个键：按了是大家一起回（ends，要按两下），还是只有自己。 */
const tableKey = tableNo ? { table: { go: leaveTable, ends: tableHost } } : {};

const joinPage = mountJoin(frameEl, {
  code: (params.get('code') ?? '').toUpperCase().slice(0, 4),
  name: myName,
  look: () => look,
  color: () => myColor,
  shuffle: () => (look = randomLook()),
  go(code, name) {
    myName = name;
    remember('hang-on:name', name);
    remember('hang-on:look', JSON.stringify(look));
    void enterFullscreen();
    join(code, name);
  },
  ...(tableNo ? { table: () => backToTable() } : {}),
});

// 页面被系统重新打开（iPhone 内存紧、在微信里切出去再回来）：二十分钟内刚在这个房间里，就自己重新进，
// 座位 id 存着，还是原来那个人（11-18 Steve 说手机局偶尔闪退）
const REJOIN_KEY = 'hang-on:joined';
const REJOIN_MS = 20 * 60 * 1000;
function rememberJoin(code: string | null): void {
  try {
    if (code) sessionStorage.setItem(REJOIN_KEY, JSON.stringify({ code, at: Date.now() }));
    else sessionStorage.removeItem(REJOIN_KEY);
  } catch {
    // 记不住就算了
  }
}
function recentJoin(): string | null {
  try {
    const j = JSON.parse(sessionStorage.getItem(REJOIN_KEY) ?? 'null') as { code?: unknown; at?: unknown } | null;
    if (j && typeof j.code === 'string' && CODE_RE.test(j.code) && typeof j.at === 'number' && Date.now() - j.at < REJOIN_MS) return j.code;
  } catch {
    // 坏了就当没有
  }
  return null;
}

let slowTimer: ReturnType<typeof setTimeout> | null = null;
function join(code: string, name: string): void {
  myName = name;
  rememberJoin(code);
  link?.close();
  view?.reset();
  room = null;
  menu = null;
  cast = null;
  status = null;
  entered = false;
  joinPage.code = code;
  joinPage.set({ busy: true });
  // 房间在、房主的页面没答话（锁屏了、切出去了）：说一声，不然一直转
  if (slowTimer) clearTimeout(slowTimer);
  slowTimer = setTimeout(() => {
    if (link && !entered) joinPage.set({ busy: true, err: () => tr('还没等到房主。让他把手机亮着，别切出去。', 'Still waiting for the host. Ask them to keep the game open.') });
  }, 7000);
  link = new PadLink(code, mySeat, name, {
    onStatus: gotStatus,
    onConn(c) {
      if (conn.socket && !c.socket) downAt = performance.now();
      conn = c;
      homeDirty = true;
    },
    onFatal: fatal,
    onRoom(r) {
      rememberJoin(code);
      room = r;
      const mine = r.seats.find((s) => s.id === mySeat);
      if (mine) setColor(mine.color);
      if (!!r.hostPlays !== viewing) setViewing(!!r.hostPlays);
      view?.room(r);
      homeDirty = true;
    },
    onSnap: (s) => view?.snap(s),
    onCast(c) {
      cast = c;
      view?.cast(c);
    },
    onAchv: gotAchv,
    onMenu(m) {
      menu = m;
      view?.menu(m);
      homeDirty = true;
      if (!entered) enter();
    },
  });
  // 成就（11-25）：告诉主机这部手机上有哪些，主机只报新的
  link.setAchvs([...achvs]);
  link.setLook(look);
  link.setItem(item);
  link.setAssist(assist);
}
/** 主机答话了：加入那页收起来，进大厅（或者直接进正在玩的这一局）。 */
function enter(): void {
  entered = true;
  if (slowTimer) clearTimeout(slowTimer);
  joinPage.set({});
  joinPage.show(false);
  void keepAwake();
}

function fatalLine(key: FatalKey): string {
  switch (key) {
    case 'noRoom':
      return tr('没有这个房间，再看看房间码。', 'No such room. Check the code again.');
    case 'full':
      return tr('房间满了，最多 6 个人。可以点下面「只看，不玩」。', 'The room is full (6 players max). You can tap "Just watch" below.');
    case 'ended':
      return tableNo ? tr('这局结束了，回到桌上…', 'This game has ended. Back to the table…') : tr('房主把房间关了。', 'The host closed the room.');
    case 'kicked':
      return tr('房主把你请出去了。', 'The host removed you.');
    default:
      return tr('出了点问题，再试一次。', 'Something went wrong. Try again.');
  }
}
function fatal(key: FatalKey): void {
  const code = link?.code ?? joinPage.code;
  // 自己带大家回去的，不用再等着看「这局结束了」
  if (tableNo && (key === 'ended' || key === 'noRoom')) setTimeout(() => backToTable(code), leading ? 250 : 2500);
  rememberJoin(null);
  if (slowTimer) clearTimeout(slowTimer);
  link?.close();
  link = null;
  room = null;
  menu = null;
  entered = false;
  closeSheets();
  setViewing(false);
  sync();
  joinPage.set({ err: () => fatalLine(key) });
  joinPage.show(true);
}

function setColor(i: number): void {
  const c = PLAYER_COLORS[i];
  if (!c || c === myColor) return;
  myColor = c;
  padEl.style.setProperty('--mine', c);
  homeDirty = true;
}

// ---------------------------------------------------------------- 手机局：自己也看画面

let viewing = false;
let view: PhoneView | null = null;
let viewLoad: Promise<void> | null = null;
/** `?render=0`：手机局里也不画（联机检查用）。 */
const renderView = params.get('render') !== '0';

/** 进出手机局：画面铺在后面，手柄压在上面。画面那部分第一次用到才下载。 */
function setViewing(on: boolean): void {
  viewing = on;
  document.body.classList.toggle('viewing', on);
  padEl.classList.toggle('touch', on);
  const canvas = $<HTMLCanvasElement>('view');
  canvas.hidden = !on;
  if (!on || viewLoad) return;
  viewLoad = later(() => import('./view'))
    .then(async ({ PhoneView }) => {
      view = await PhoneView.create(canvas, { render: renderView, home: () => front?.scene() ?? null, podium: () => results.scene() });
      if (renderView) watchCanvas(canvas);
      if (room) view.room(room);
      if (cast) view.cast(cast);
      if (menu) view.menu(menu);
      // 第一张快照到了再亮出来，不先闪一下空场景
      const ready = (): void => void (view && view.snaps ? canvas.classList.add('on') : setTimeout(ready, 60));
      ready();
    })
    .catch((e: unknown) => {
      // 没下到（断网；或者网站刚更新过，旧文件没了）：手机局没有画面玩不了，自己重开这一页（会回到同一个房间）。
      // 刚重开过还是没有：下次进手机局再试，手柄照样能用
      console.warn('[hang-on] 画面没加载上', e);
      viewLoad = null;
      if (viewing) reopen();
    });
}

let awake = false;
async function keepAwake(): Promise<void> {
  const wl = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<unknown> } }).wakeLock;
  try {
    await wl?.request('screen');
  } catch {
    // 不给就算了
  }
  if (awake) return;
  awake = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void wl?.request('screen').catch(() => undefined);
  });
}

// ---------------------------------------------------------------- 大厅、结算：和主机同一套，照菜单画

function send(c: PadCmd): void {
  link?.command(c);
  buzz(15);
}
const say = { say: (e: EmoteId): void => link?.emote(e), toot: (): void => (link?.fart(), buzz(25)), color: (): string => myColor };
/** 手指在大厅的场景上：自己的人往那儿伸手（手机局的画面里、电视上都看得到）。 */
let reachAt: { x: number; y: number } | null = null;

let front: Front | null = null;
let frontKind: HomeKind | null = null;
/** 手机局的大厅背后是场景，电视局的手柄中间是自己的糯米团；同一个人换了房间可能换一种。 */
function frontFor(kind: 'join' | 'pad'): Front {
  if (front && frontKind === kind) return front;
  front?.remove();
  frontKind = kind;
  front = mountFront(frameEl, {
    kind,
    origin: location.origin,
    start: () => {
      void enterFullscreen();
      send({ do: 'start' });
    },
    cmd: send,
    reach: (at) => (reachAt = at),
    chat: say,
    turn: () => {
      rotation.toggle();
      homeDirty = true;
    },
    ...tableKey,
    wardrobe: {
      look: () => look,
      color: () => myColor,
      name: () => myName,
      unlocked,
      item: () => item,
      setLook,
      setItem,
      setName(n) {
        if (!n || n === myName) return;
        myName = n;
        remember('hang-on:name', n);
        link?.rename(n);
        homeDirty = true;
      },
    },
    gacha: { got: () => menu?.gacha?.got ?? [], pull: null },
    trophies: () => achvs,
    options: {
      easy: { on: () => assist, set: setAssist },
      touch: true,
      teach: true,
      ...(kind === 'pad' ? farSound() : {}),
      links: () => [linkLine()],
      ...(needsFullHelp() ? { fullHelp: () => void openFullHelp() } : {}),
      ...tableKey,
    },
    board: {
      title: () => (menu?.daily ? boardTitle(menu.daily.day, menu.daily.name) : ''),
      load: () => (menu?.daily ? fetchBoard(menu.daily.day, menu.daily.id) : Promise.reject(new Error('no daily'))),
    },
  });
  return front;
}
/** 连得怎么样：「直连 · 12 ms」。 */
function linkLine(): { name: string; text: string; bad: boolean } {
  const rtt = status?.rttMs ?? null;
  const ms = rtt === null ? '' : ` · ${rtt.toFixed(0)} ms`;
  if (!conn.socket) return { name: tr('和房间', 'Room'), text: tr('断了，正在重连', 'Dropped, reconnecting'), bad: true };
  return { name: tr('和房主', 'To the host'), text: (conn.direct ? tr('直连', 'Direct') : tr('绕路', 'Relayed')) + ms, bad: rtt !== null && rttLevel(rtt) === 'bad' };
}
/** 大屏的声音（电视局）：手机上开关；浏览器还没让它响的时候写清楚要去点哪儿。手机局的声音就在这部手机上（undefined）。 */
const farSound = (): { sound: () => FarSound | null } | Record<string, never> =>
  room?.hostPlays
    ? {}
    : {
        sound: () =>
          menu?.sound
            ? {
                on: menu.sound !== 'off',
                hint: menu.sound === 'tap' ? tr('还没出声：去点一下大屏的屏幕', 'Not playing yet: tap the big screen itself') : '',
                set: (on) => send({ do: 'sound', on }),
              }
            : null,
      };
const offline = (now: number): boolean => !!link && entered && !conn.socket && now - downAt > 1200;
/** 这一页什么时候回到眼前的：自己刚从外面回来，先等主机说句话。 */
let hereAt = performance.now();
document.addEventListener('visibilitychange', () => (hereAt = performance.now()));
/** 主机不在：房间说它断了，或者好几秒没说一句话（手机切出去了、锁屏了，房间不一定马上知道）。 */
const hostAway = (now: number): boolean =>
  !!link && entered && !!room && !offline(now) && (!room.hostConnected || (conn.socket && now - Math.max(link.heardAt, hereAt) > HOST_QUIET_MS));
/** 主机不在的时候，桌子的主人也许已经在桌上把这局收了：看到了就跟着回，不用在这儿干等（主机在的话是它看，host/table.ts）。 */
if (tableNo) {
  const watch = new TableWatch();
  setInterval(() => {
    if (!hostAway(performance.now()) || leading) return;
    void fetch(`https://rooms.changle.ca/room/${tableNo}/info`, { cache: 'no-store', credentials: 'omit' })
      .then((r) => (r.ok ? (r.json() as Promise<TableInfo>) : null))
      .then((t) => t && watch.hear(t, () => false) === 'go' && backToTable(link?.code ?? joinPage.code))
      .catch(() => undefined);
  }, 5000);
}

function homeModel(m: Menu, r: RoomView, now: number): HomeModel {
  const sent = m.people ?? r.seats.map((s): MenuPerson => ({ seat: s.id, name: s.name, color: PLAYER_COLORS[s.color] ?? '#fff', look: cleanLook(null), ...(s.connected ? {} : { off: true }) }));
  // 自己的样子、名字用手上这份：刚换的马上看得到，不等主机发回来
  const mine: MenuPerson & { me: true } = { ...(sent.find((p) => p.seat === mySeat) ?? { seat: mySeat }), name: myName, color: myColor, look, me: true };
  delete mine.off;
  return {
    menu: m,
    people: [mine, ...sent.filter((p) => p.seat !== mySeat)],
    ...(m.party?.on || itemsIn(m.mode) ? { item } : {}),
    code: r.code,
    audience: r.watchers,
    ...(offline(now) ? { offline: true } : hostAway(now) ? { offline: 'host' as const } : {}),
    ...(rotation.on ? { turned: true } : {}),
    // 大屏的浏览器要人点过一下才肯响：没点之前写在主人的手机上（没有桌子的，写在第一个进来的人手机上）
    ...(m.sound === 'tap' && (tableNo ? tableHost : r.seats.find((s) => s.connected)?.id === mySeat) ? { silent: true } : {}),
  };
}

const results = mountResults(
  frameEl,
  {
    next: () => send({ do: 'next' }),
    again: () => send({ do: 'again' }),
    lobby: () => send({ do: 'lobby' }),
    rain: () => send({ do: 'rain' }),
    replay: () => send({ do: 'replay' }),
    board: () => front?.openBoard(),
    // 图和画图的东西用到才下
    card: (m) => withShareCard((c) => m.party ? c.openNight(c.nightOf(m.party, m.party.rounds[m.party.rounds.length - 1]?.world ?? 'table'), room?.hostPlays ? 'net' : 'tv', () => undefined) : menu && c.openCard(c.cardOf(m, { photo: view?.photo ?? null, menu, ...(view ? { world: view.sim.level.world ?? 'table' } : {}) }), room?.hostPlays ? 'net' : 'tv', () => undefined)),
  },
  { live: () => !!view && renderView && !!room?.hostPlays },
);
function resultsModel(m: Menu): ResultsModel | null {
  if (!m.results) return null;
  // 今天的第一名就是自己：手柄上蹦的那一个也戴着皇冠
  const mine = m.daily?.today && isFirst(m.daily.today) ? crowned(look) : look;
  return {
    r: m.results,
    people: (m.names ?? []).map((n) => ({ name: n.name, color: n.color, look: n.seat === mySeat ? mine : cleanLook(n.look ?? null), ...(n.seat === mySeat ? { me: true } : {}) })),
    ...(m.par ? { par: m.par } : {}),
    level: m.daily?.on ? `${tr('每日一关', 'Daily level')} · ${pickLang(m.level.name)}` : pickLang(m.level.title ?? m.level.name),
    hasNext: m.hasNext,
    ...(m.rain ? { rain: true } : {}),
    ...(m.replay ? { replay: m.replay } : {}),
    ...(m.daily?.on ? { board: true } : {}),
    // 电视上一个人追今天的第一名：手柄上也写差几秒、第几名
    ...(m.daily?.today ? { today: m.daily.today } : {}),
    ...(m.chase ? { chase: m.chase } : {}),
    ...(m.party?.on ? { party: m.party, me: mySeat } : {}),
  };
}

const rotation = mountRotation(frameEl, () => controls.reset());
let homeDirty = true;
let homeAt = 0;
let shownPhase = '';
/** 现在该出哪一块：大厅、摇杆、结算。房间说到哪一步了、主机的菜单也到了那一步，才换过去。 */
function sync(now = performance.now()): void {
  homeDirty = false;
  homeAt = now;
  const phase = link && entered ? room?.phase : undefined;
  const play = phase === 'countdown' || phase === 'playing';
  if ((phase ?? '') !== shownPhase) {
    const was = shownPhase;
    shownPhase = phase ?? '';
    document.body.dataset.phase = shownPhase;
    // 换了一步：开着的纸收起来；开局把返回键垫好（src/ui/sheet.ts），竖着拿的把画面转过来。
    // 玩到一半才进来、出去了一下再回来的，没有倒数那一步，一进来就是在玩：一样要做（12-26 以前只认倒数，回来就是一团）
    closeSheets();
    emotes.close();
    if (play && was !== 'countdown' && was !== 'playing') {
      guardBack();
      rotation.play();
    }
    if (!play) controls.reset();
    if (phase === 'playing' && !taught()) startCoach();
    else if (phase !== 'playing') coach?.close();
  }
  padEl.hidden = !play;
  if (menu && room) frontFor(room.hostPlays ? 'join' : 'pad');
  front?.set(menu && room && phase === 'lobby' && menu.phase === 'lobby' ? homeModel(menu, room, now) : null);
  results.set(menu && phase === 'results' && menu.phase === 'results' ? resultsModel(menu) : null);
  const note = $('note');
  const bad =
    leading || !link || !entered
      ? ''
      : offline(now)
        ? tr('断线了，正在重连…', 'Connection dropped. Reconnecting…')
        : hostAway(now)
          ? room?.hostPlays
            ? tr('房主出去了一下，等他回来接着玩…', 'The host stepped away. Hold on, they pick up right here…')
            : tr('大屏断了，等它回来…', 'The big screen dropped out. Waiting for it…')
          : '';
  const line = leading ? tr('大家一起回桌上…', 'Taking everyone back to the table…') : bad;
  note.hidden = !line;
  note.className = `note${bad ? ' bad' : ''}${play ? '' : ' top'}`;
  if (note.textContent !== line) note.textContent = line;
}

// ---------------------------------------------------------------- 玩的时候

const thumb = mountThumb(padEl);
const controls = bindControls(padEl);
const hud = mountHud(frameEl, { emote: true });
const emotes = emotePicker(hud.emote, { host: frameEl, ...say });

let tipTimer: ReturnType<typeof setTimeout> | null = null;
function tip(text: string): void {
  const el = $('tip');
  el.textContent = text;
  el.classList.add('on');
  if (tipTimer) clearTimeout(tipTimer);
  tipTimer = setTimeout(() => el.classList.remove('on'), 1800);
}

/** 主机的小包（一秒四次）：手抓着没有、摔了几次、道具好了没有。 */
let lastDeaths = 0;
let lastFails = 0;
function gotStatus(s: PadStatus): void {
  status = s;
  setColor(s.color);
  if ((s.itemFails ?? 0) > lastFails && s.item === 'noodle') {
    tip(tr('拉面要先抓住墙或台子', 'Grab a wall or ledge first, then drop the noodle'));
    buzz(15);
  }
  lastFails = s.itemFails ?? 0;
  if (s.deaths > lastDeaths) {
    buzz([60, 40, 60]);
    // 手机局里画面自己会闪、会抖，不用再整屏红一下
    if (!viewing) {
      const f = $('flash');
      f.classList.add('on');
      setTimeout(() => f.classList.remove('on'), 120);
    }
  }
  lastDeaths = s.deaths;
}
function tagText(s: PadStatus | null): string {
  if (!s) return '';
  // 一次没掉就「出局」的，是坐不住打到一半才来的人
  if (s.out) return s.deaths ? tr('出局了', "You're out") : tr('下一局上', 'Next round');
  if (s.place) return tr(`第 ${s.place} 个到`, `#${s.place} at the top`);
  if (s.team !== undefined) return s.team === 0 ? tr('甜队', 'Team Sweet') : tr('咸队', 'Team Savory');
  return '';
}

/** 第一次玩的人：开局手把手教，就画在自己手里的摇杆和手套上。 */
let coach: Coach | null = null;
function startCoach(): void {
  // 红包雨是彩蛋，不教；派对夜拿它热身，正好在这一局里学
  if (coach?.open || (menu?.mode === 'rain' && !menu.party)) return;
  coach = openCoach(frameEl, { root: padEl, keys: false, dir: wayIn(view?.sim.level, view?.sim.players[view.me]?.body.x), arena: ['rain', 'last', 'gold'].includes(menu?.mode ?? '') });
}
function coachFrame(dt: number): void {
  if (!coach?.open || room?.phase !== 'playing' || menuSheet) return;
  if (view?.sim.won) return coach.pass();
  const p = view?.sim.players[view.me];
  // 电视局的手柄一秒只听主机说四次抓着没有，换手换得快会漏：按着、前面又有能抓的就算
  const hold = (k: 0 | 1): boolean => (p ? !!p.arms[k].grip : (k ? grab.r : grab.l) && !!(status?.hands[k] || status?.can?.[k]));
  coach.frame({ ax: aim.x, ay: aim.y, hold: [hold(0), hold(1)] }, dt);
}

/** 菜单（左上角）：别的人还在玩，这部手机只是打开一张纸。 */
let menuSheet: Sheet | null = null;
const playing = (): boolean => !!link && entered && (room?.phase === 'playing' || room?.phase === 'countdown');
/** 这一局能不能自己回检查点（和 world.ts 的 canBack 一样）：场地类玩法没有检查点，坐不住摔了就出局。 */
const canBack = (): boolean => room?.phase === 'playing' && !status?.out && ['climb', 'team', 'race'].includes(status?.mode ?? 'climb');
/** 菜单开着的时候，抓着的手不松；关上以后再多抓一会儿，好把拇指放回去。 */
const keep = new Keep();
const myGrips = (): readonly boolean[] => view?.sim.players[view.me]?.arms.map((a) => !!a.grip) ?? status?.hands ?? [];
function openMenu(): void {
  if (menuSheet || !playing()) return;
  emotes.close();
  keep.start(myGrips());
  controls.reset();
  controls.reset();
  menuSheet = openPause({
    stopped: () => false,
    touch: true,
    ...farSound(),
    onClose: () => {
      menuSheet = null;
      keep.end(performance.now());
      controls.resume();
    },
    ...(canBack() ? { back: { start: !!view && view.sim.checkpoint < 0, go: () => press('back') } } : {}),
    ...(hostAway(performance.now()) ? (tableNo ? {} : { leave: () => location.assign('/') }) : { lobby: () => send({ do: 'lobby' }) }),
    teach: () => {
      teachAgain();
      startCoach();
    },
    code: () => link?.code ?? '',
    ...tableKey,
    more: () => {
      const l = linkLine();
      return [
        ...(needsFullHelp() ? [actionRow('expand', tr('全屏', 'Full screen'), tr('怎么弄', 'How'), () => void openFullHelp())] : []),
        actionRow('signal', tr('连接', 'Connection'), l.text, () => undefined),
      ];
    },
  });
}
hud.pause.addEventListener('click', openMenu);
hud.back.addEventListener('click', () => press('back'));
onBack(() => {
  if (!playing()) return false;
  openMenu();
  return true;
});

/** 每帧：顶上那一条、手指底下的键跟着局面走。手机局从画面那边的快照来，电视局从主机的小包来。 */
function showPlay(): void {
  const s = status;
  const v = playing() ? view?.play() : null;
  if (!playing()) {
    hud.set({ show: false });
    return;
  }
  if (v) hud.set(v.fell && canBack() ? { ...v.hud, back: v.fell } : v.hud);
  else {
    // 派对夜：这部手机上看不到电视，中间写着现在是第几局、玩什么
    const text = tagText(s) || (menu?.party?.on ? pickLang(menu.level.title ?? menu.level.name) : '');
    hud.set({ show: true, who: { name: myName, color: myColor }, ...(s?.deaths ? { falls: s.deaths } : {}), ...(text ? { tag: { text, bad: !!s?.out && s.deaths > 0 } } : {}) });
  }
  if (!s) return;
  const hand = (k: 0 | 1): { hold: boolean; can: boolean; power?: number } => ({ hold: s.hands[k], can: !!s.can?.[k], ...(s.power && s.power[k] < 0.98 ? { power: s.power[k] } : {}) });
  const ready = Math.max(0, Math.min(1, s.itemReady ?? 1));
  thumb.set({
    hands: v?.hands ?? [hand(0), hand(1)],
    ...(s.item !== undefined ? { item: { id: item, ready, on: !!s.itemOn, can: s.phase === 'playing' && ready >= 1 && !s.itemOn } } : {}),
    summon: s.phase === 'playing' && (s.teamDead ?? 0) > 0,
    keep: keep.hands,
  });
}

// ---------------------------------------------------------------- 每帧发

// 键盘也能开（电脑上调试）
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyF' && !e.repeat && link) press('item');
});
addEventListener('keyup', (e) => keys.delete(e.code));

/** 回检查点、道具、召唤：连发一小会儿，保证送到主机；照时间算，不留到下一局（press.ts）。 */
const presses = new Presses();
const press = (act: Act): void => presses.press(act, performance.now());
const { aim, grab } = controls;

/** 大厅里拖着场景：往手指那边伸手。手机局从自己的人在画面上的位置算，电视局从中间那个大的算。 */
function reachInput(): { ax: number; ay: number } {
  if (!reachAt) return { ax: 0, ay: 0 };
  const [x, y] = localPoint(reachAt.x, reachAt.y);
  const v = view?.reach(x, y);
  if (v) return { ax: v.x, ay: v.y };
  const box = front?.scene();
  if (!box) return { ax: 0, ay: 0 };
  const dx = x - (box.left + box.width / 2);
  const dy = y - (box.top + box.height / 2);
  const len = Math.max(60, Math.hypot(dx, dy));
  return { ax: dx / len, ay: dy / len };
}

let lastTick = performance.now();
function tick(now: number): void {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
  lastTick = now;
  if (homeDirty || now - homeAt > 1000) sync(now);
  if (link && entered) {
    if (!playing()) {
      presses.clear();
      link.send({ ...reachInput(), gl: false, gr: false });
    } else {
      let ax = aim.x;
      let ay = aim.y;
      if (!ax && !ay) {
        if (keys.has('KeyA')) ax -= 1;
        if (keys.has('KeyD')) ax += 1;
        if (keys.has('KeyW')) ay -= 1;
        if (keys.has('KeyS')) ay += 1;
      }
      if (controls.takeItem()) {
        press('item');
        buzz(20);
      }
      if (controls.takeSummon()) {
        press('summon');
        buzz(20);
      }
      const act = presses.next(now);
      const [gl, gr] = keep.apply(grab.l || keys.has('KeyQ'), grab.r || keys.has('KeyE'), myGrips(), now);
      link.send({ ax, ay, gl, gr, act });
    }
  }
  showPlay();
  coachFrame(dt);
  if (view) view.teaching = !!coach?.open;
}
requestAnimationFrame(tick);

onLang(() => {
  view?.relang();
  homeDirty = true;
});

// ---------- 防误触：连按两下不放大（输入框、按钮除外）----------
// 手柄区的触摸默认动作在 controls.ts 里掐；这里管整页（Safari 的双击缩放只认 touchend 的 preventDefault）。
let lastTap = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const now = performance.now();
    const t = e.target instanceof Element ? e.target : null;
    const own = !!t?.closest('input, button, select, label, a');
    if (now - lastTap < 350 && !own) e.preventDefault();
    lastTap = now;
  },
  { passive: false },
);
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

// 调试口：联机检查脚本用（装输入、掐线）
(window as unknown as { hangOnPad: unknown }).hangOnPad = {
  get link() {
    return link;
  },
  set(input: { ax?: number; ay?: number; gl?: boolean; gr?: boolean; summon?: boolean; item?: boolean }) {
    if (input.ax !== undefined) aim.x = input.ax;
    if (input.ay !== undefined) aim.y = input.ay;
    if (input.gl !== undefined) grab.l = input.gl;
    if (input.gr !== undefined) grab.r = input.gr;
    if (input.summon) press('summon');
    if (input.item) press('item');
  },
  /** 换道具（检查脚本用，和在换装那张纸里点一样）。 */
  setItem: (id: ItemId) => setItem(cleanItem(id)),
  get item() {
    return item;
  },
  get look() {
    return look;
  },
  get menu() {
    return menu;
  },
  get status() {
    return status;
  },
  /** 手机局里这部手机的画面（还没加载是 null）。 */
  get view() {
    return view;
  },
  send,
  join,
};

// ---------------------------------------------------------------- 打开

document.getElementById('boot')?.remove();
{
  const asked = joinPage.code;
  const again = recentJoin();
  if (CODE_RE.test(asked) && params.get('auto') === '1') join(asked, myName || params.get('name') || '糯米团');
  // 系统把页面重新打开了：刚在这个房间里就直接回去
  else if (again && (!asked || asked === again)) join(again, myName || tr('糯米团', 'Dumpling'));
  // 来过的人扫码：名字样子都记着，不用再填一遍，直接进去
  else if (CODE_RE.test(asked) && myName) join(asked, myName);
}
