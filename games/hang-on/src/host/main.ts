/**
 * 主机页（接电视的那台电脑）：开房、显示房间码和二维码、选关、大厅里看每个人的样子、收手柄的输入跑物理、
 * Pixi 画画面（A3）、音效、左上角延迟表、每 250 ms 给每个手柄发一个小包、结算页（摔死排行、背叛榜）。
 * 主机是唯一跑物理的地方（铁律 1）。玩家看到的字中英都有（右上角切换）。
 *
 * 手机局（没有电视、没有电脑）：在手机上打开就是手机局（`?phone=1` 强开，`?phone=0` 强关）。
 * 这部手机照样开房、跑物理、画画面，房主自己用屏幕上的摇杆和抓键玩（0 号颜色，最多再进 5 部手机），
 * 每 50 ms（绕路 100 ms）给每部手机发一张画面快照，大家都在自己手机上看（src/net/snap.ts）。
 *
 * 玩法（A7）：大厅里开局前选闯关、大团队（有大关才出）、比谁先（各跑各的或甜队对咸队）、坐不住。
 */
import { music } from '../audio/music';
import { heardBy, sfx } from '../audio/sfx';
import { moodOf, rawIntensity, Tension } from '../audio/tension';
import { seedOf, themeFor } from '../audio/themes';
import { applyStatic, getLang, onLang, pickLang, tr } from '../i18n';
import { EMOTE_GAP_MS, EMOTES, FART_GAP_MS, FART_REACH, fartKind, type EmoteId } from '../emotes';
import { emotePicker } from '../emote-picker';
import { AchvRound, type AchvId, type Award } from '../achievements';
import { loadAchvs, saveAchvs, trophyToast, unlockLines } from '../achv-ui';
import { installReports, reportError, reportStuck, watchCanvas, type ReportContext } from '../report';
import { dailyLevel, FEST_LEVELS, festLevel, levelById, levelLabel, LEVELS, levelsFor, partyPools, ruleTierOfLevel, TEAM_LEVELS, teachText, tierOfLevel, withTiredNote } from '../levels';
import { vancouverDay } from '../daily';
import { COACH_LOOK, coachName, loadGuide, type GuideRun } from '../guides';
import { bare, crowned } from '../today';
import { CHASE_MAX_S, outcomeOf, type ChaseView } from '../chase';
import { decodeLevel, isCustom } from '../custom';
import { festNow, type FestId } from '../fest';
import { keyBanner, modeHintText, modeName, tideBanner, tierName } from '../mode-text';
import { addRecent, bestOf, leaders, NIGHT_GIFT, Party, PARTY_HOLD, PARTY_LIMIT, PARTY_MIN, planParty, pointsOf, reached, RECENT_KEY, remembered, went, type PartyKind, type PartyView, type RoundFacts } from '../party';
import { kindHow, roundTitle } from '../party-text';
import { cleanSide, cleanTier, maxPlayers, minPlayers, SIDE_MODES, sideFor, tiered, type Side, type Tier } from '../sides';
import { cleanLook, DEFAULT_LOOK, lockLook, randomLook, type GachaId, type Look } from '../look';
import { coins, GACHA_PRICE, leftToWin, loadGacha, pull, saveGacha } from './gacha';
import { cleanItem, itemsIn, type ItemId } from '../items';
import { CFG, PLAYER_COLORS } from '../physics/config';
import { localPoint } from '../ui/frame';
import { forPlayers, type Level } from '../physics/level';
import { createSim, type GameMode, type PadInput, type Rules, type Sim, type SimEvent } from '../physics/world';
import { rttLevel } from '../net/latency';
import { HostLink, openRoom, type PadPeer } from '../net/host-link';
import { CAST_MS, CODE_RE, HOST_KEY_RE, SNAP_MS, SNAP_RELAY_MS, STATUS_MS, type Cast, type FatalKey, type Menu, type MenuPerson, type PadCmd, type PadStatus, type Phase, type RoomView } from '../net/protocol';
import { encodeSnap, EventWindow, RemoteSim } from '../net/snap';
import { Highlights, momentOf, SNAP_EVERY, type Clip } from './highlights';
import { CrowdBook, FX, fxBanner, SLOW_SCALE, type CheerId, type CrowdIn, type FxId } from '../crowd';
import { betText, cheersAbove, floatCheer, floatLine, fxName, setFxLayer } from '../crowd-ui';
import { bindControls } from '../pad/controls';
import { Keep } from '../pad/keep';
import { h } from '../ui/dom';
import { star } from '../ui/glyphs';
import { setRich } from '../ui/pics';
import { alongOf, fallen, hitCount, hudOf, mountHud } from '../ui/hud';
import { COACH_COLOR, mountLesson } from '../ui/lesson';
import { handStates, mountThumb } from '../ui/thumb';
import { openPause } from '../ui/pause';
import { openCoach, taught, teachAgain, wayIn, type Coach } from '../ui/coach';
import { chaseChip, chaseClock } from '../ui/chase';
import { openChaseBoard, openNamer } from '../ui/chase-sheets';
import { boardTitle, fetchBoard } from '../ui/daily-board';
import { todayChip } from '../ui/today';
import { mountFront } from '../ui/front';
import type { HomeModel } from '../ui/home';
import { needsFullHelp, openFullHelp } from '../ui/full-help';
import { qrSvg } from '../ui/invite';
import { countChips } from '../ui/party';
import { mountResults, type ResultsModel } from '../ui/results';
import { randomName } from '../ui/names';
import { toast, withChaseCard, withShareCard } from '../ui/parts';
import { mountRotation } from '../ui/rotate';
import { secondFinger } from '../ui/second-finger';
import { canFullscreen, enterFullscreen, isFullscreen } from '../ui/settings';
import { closeSheets, guardBack, onBack, sheetHost, sheetOpen, type Sheet } from '../ui/sheet';
import { mountSoundAsk } from '../ui/sound-ask';
import { mountUpright } from '../ui/upright';
import { PLATES } from '../render/plates';
import { Stage } from '../render/stage';
import type { PlayerView, SimView } from '../render/view';
import { awayTag, awayText, resultsOf, resultsTitle, sitText } from '../results';
import { goalsOf, goalTargets, starLine, type Goal } from '../goals';
import { goalText } from '../goal-text';
import { track, type Where } from '../track';
import { envelopeTotal, record, starsOf } from './progress';
import { besideSpots, clearAbove, DROP, idleInput, standSpots, waitSpot } from './idle';
import { arrived } from './chase-net';
import { carried, dropCarry, mayTake, putCarry, stillOurs, type Carry } from './carry';
import { Chaser, linksOf } from './chaser';
import { Guide } from './guide';
import { Teacher } from './teacher';
import { beckon, bestRun, keepRun, Recorder, Shadow, stamp, type Run } from './shadow';
import { TableWatch, type TableInfo } from './table';
import { Today } from './today';
import type { Results } from '../net/protocol';
import { keepStill } from '../../../../site/src/lib/still';

// 在哪儿连按两下都不放大（两根手指照样能放大）。iPhone 的 Safari 只在点到"有人听点击"的东西附近时
// 才看 touch-action（页面样式给每个元素都设了），所以让整页自己听着。
document.documentElement.addEventListener('click', () => {});
// iPhone 的键盘收起来以后，钉在屏幕上的东西会画高一截：整页装进框里滚，就不会了（site/src/lib/unstick.ts）
keepStill();
secondFinger();
// 安卓的 Chrome 自己弹「添加到主屏幕」会盖住手柄，不让它弹（想加的人从浏览器菜单加）
addEventListener('beforeinstallprompt', (e) => e.preventDefault());

const $ = <T extends HTMLElement>(id: string): T => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing`);
  return e as T;
};

applyStatic();
const params = new URLSearchParams(location.search);
/**
 * 来追我（12-24，src/chase.ts）：从朋友发的链接（/hang-on/c/编号）进来的，他的影子写在页面里。当成 `?level=` 开到那一关；
 * 那一关已经没有了的，和链接过期一样，说一声、照常玩。
 */
const came = arrived();
const chased = came && came !== 'gone' && [...LEVELS, ...FEST_LEVELS].some((l) => l.id === came.level) ? came : null;
if (chased) {
  params.set('level', chased.level);
  for (const k of ['mode', 'side', 'tier', 'daily', 'custom']) params.delete(k);
}
/** 手机局：手机上打开（触屏、短边不到 600）就是，平板从来追我的链接进来也是（就在这台上追）；`?phone=1` / `?phone=0` 强开强关。 */
const phoneMode =
  params.get('phone') === '1' || (params.get('phone') !== '0' && matchMedia('(pointer: coarse)').matches && (!!chased || Math.min(screen.width, screen.height) < 600));
document.body.classList.toggle('phone', phoneMode);
document.body.classList.toggle('big-screen', !phoneMode);
/**
 * 联机桌（A15，CONTRACTS「联机桌」）：桌子已经开好房、把码带来（`?room=CODE`），这页接管它，不自己开；
 * `?table=桌号` 时顶栏多一个「回到桌上」：按两下结束这局（所有手机跟着回去）、回桌子（手机局回 `/t/桌号`，
 * 大屏回 `/tv/桌号`），走之前在 sessionStorage 留 `hangon.over`（大屏是 `hangon.over.tv`）= 房间码，桌子看到就收桌。
 */
const tableRoom = ((c: string) => (CODE_RE.test(c) ? c : null))((params.get('room') ?? '').toUpperCase());
const tableNo = ((t: string) => (/^[A-Za-z0-9]{1,8}$/.test(t) ? t.toUpperCase() : null))(params.get('table') ?? '');
document.body.classList.toggle('table', !!tableNo);
/** 这台设备当这个房间主机的钥匙：按房间码存在 sessionStorage，刷新还是同一把；别的设备在主机在线时进不来。 */
function hostKey(code: string): string {
  const k = `hang-on:host:${code}`;
  try {
    const old = sessionStorage.getItem(k);
    if (old && HOST_KEY_RE.test(old)) return old;
  } catch {
    // 没有 sessionStorage：每次一把新的
  }
  const abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => abc[b % abc.length]).join('');
  try {
    sessionStorage.setItem(k, key);
  } catch {
    // 同上
  }
  return key;
}
/**
 * 触屏开的电视局：手机或平板接电视（投屏）当大屏，大家的手机当手柄。没有键盘，底下那条键盘说明、
 * 「键盘加入」「绕路模式」都不出；开局时和手机局一样全屏、横过来、不让屏幕睡着（睡了电视上就没了）。
 */
const touchHost = !phoneMode && matchMedia('(pointer: coarse)').matches;
document.body.dataset.phase = 'lobby';
// 闪退自动记录（11-25）：画面做出来之前就开始听（WebGL 起不来也报得上来）；下面的变量还没有的时候只报哪种屏幕
installReports(() => {
  const c: ReportContext = { screen: phoneMode ? 'phone' : 'tv', lang: getLang(), online: false };
  try {
    c.phase = phase === 'ended' ? undefined : phase;
    c.online = !!link?.socketOpen;
    c.level = level.id;
    c.players = sim.players.length;
    c.mode = mode;
    c.names = [...(room?.seats.map((s) => s.name) ?? []), localName()];
  } catch {
    // 还没走到那儿
  }
  return c;
});
const canvas = $<HTMLCanvasElement>('stage');
watchCanvas(canvas);
/**
 * 节日关（11-26）：今天是哪个节日（这台主机的日期；`?fest=xmas` 当成圣诞、`?fest=none` 不要节日）。
 * `?level=fest-xmas` 开节日关就当是这个节日。节日那几天画面挂装饰，有这个节日的关就排在简单那一串最前面。
 */
const askedFest = FEST_LEVELS.find((l) => l.id === params.get('level'));
const fest: FestId | null = askedFest?.fest ?? festNow(new Date(), params.get('fest'));
const stage = await Stage.create(canvas, { plates: PLATES, compact: phoneMode, fest });
/** 玩法（A7）：开局前在大厅里选；`?mode=race` 之类直接开到那个玩法（检查脚本用），`?teams=1` 比谁先分两队。 */
const MODES: GameMode[] = ['climb', 'team', 'race', 'last', 'gold'];
let mode: GameMode = MODES.find((m) => m === params.get('mode') && (m !== 'team' || TEAM_LEVELS.length > 0)) ?? 'climb';
let teamsOn = params.get('teams') === '1';
/**
 * 单人还是多人、什么难度（11-13 Steve：「进去之后可选择单人模式和多人模式，然后选择简 中 难」）：
 * `?side=solo|multi`、`?tier=0|1|2` 直接开到那里，`?level=` 开到那关所在的难度；没人点过单人多人就跟着人数走。
 */
let side: Side = cleanSide(params.get('side')) ?? (mode === 'climb' ? 'solo' : 'multi');
let sideAuto = !params.get('side') && mode === 'climb';
const askedLevel = LEVELS.find((l) => l.id === params.get('level')) ?? askedFest;
/**
 * 每日一关（11-26，14 样的第 13 样）：今天（温哥华的日期）大家同一关。大厅「📅 每日一关」点了这一串就只有这一关
 * （闯关，难度是它自己的；`?daily=1` 直接开到这里），换玩法、换难度就出来。这一天在闯关里到顶就交成绩，怎么进的这关都算。
 */
const today = vancouverDay(Date.now());
const daily = dailyLevel(today);
let dailyOn = params.get('daily') === '1';
if (dailyOn) mode = 'climb';
/** 去玩每日一关以前在哪：「别的关」换回去。 */
let dailyFrom: { mode: GameMode; side: Side; tier: Tier; customOn: boolean; holidayOn: boolean } | null = null;
/**
 * 关卡编辑器（11-26，14 样的第 14 样）：`?custom=码` 开别人做的关（码解不开就当没有）。这一串只有这一关，闯关、比谁先都行；
 * 换难度、换别的玩法就出来，大厅「🛠 自制关」回来。没有星、没有红包、不算成就。
 */
const customCode = params.get('custom') ?? '';
const custom = customCode ? await decodeLevel(customCode) : null;
let customOn = !!custom && !dailyOn;
if (customOn && mode !== 'race') mode = 'climb';
let tier: Tier = dailyOn ? tierOfLevel(daily) : (cleanTier(Number(params.get('tier') ?? NaN)) ?? (askedLevel ? tierOfLevel(askedLevel) : 0));
let holidayOn = false;
/** 大厅人数；开局后保留这次选关的范围，中途掉线不换关。 */
let lobbyPlayers = phoneMode ? 1 : 0;
/**
 * 派对夜（12-23，src/party.ts）：一晚五局混着玩，每局记分，最后颁冠军。它是盖在平常玩法上面的一层：
 * 打到哪一局，就把 mode、level 换成那一局的；partyFrom 记着选它以前在玩什么，不玩了换回去。
 * partyOn：大厅里选着它，或者正在打；party：今晚的账（打到一半回大厅还留着，接着打）。
 */
let partyOn = false;
let party: Party | null = null;
let partyFrom: { mode: GameMode; side: Side; tier: Tier; levelIndex: number; dailyOn: boolean; customOn: boolean; holidayOn: boolean } | null = null;
/** 这一局开打的时候谁领先：画面里戴皇冠。 */
let partyLead: string[] = [];
/** 这一局里记着的：谁捡了几个红包，比谁先各从几成的地方出发、爬到过几成（最远的那一下）。 */
const partyNow = { env: new Map<string, number>(), from: new Map<string, number>(), far: new Map<string, number>() };
/** 一个玩法、一档难度的那一串关。 */
const levelsOf = (m: GameMode, s: Side, t: Tier, holiday: boolean): Level[] => levelsFor(m, holiday ? 'holiday' : tiered(m) ? t : undefined, s, fest, FEST_LEVELS, lobbyPlayers);
/** 现在这个玩法、这档难度的那一串关（每日一关只有那一关；派对夜就是正要打的那一关）。 */
const listNow = (): Level[] => (partyOn ? [level] : dailyOn ? [daily] : customOn && custom ? [custom] : levelsOf(mode, side, tier, holidayOn));
const noLevel = (): { zh: string; en: string } => ({ zh: '这个人数暂无可玩的关卡', en: 'No levels for this player count' });
/** 每种玩法、每档难度记着自己选到第几关，换回来还在那。 */
const levelIndexOf = new Map<string, number>();
const slot = (): string => `${dailyOn ? 'daily' : customOn ? 'custom' : mode}:${holidayOn ? 'holiday' : tiered(mode) ? tier : '-'}`;
let levelIndex = Math.max(0, listNow().findIndex((l) => l.id === params.get('level')));
let level: Level = listNow()[levelIndex] ?? LEVELS[0]!;
/** 真人玩的局面（3.0）：手自己找附近能抓的地方伸过去，拎着轻东西不能自己推自己（world.ts 的 live；回放和验收不开）。 */
async function newSim(l: Level, n: number, r?: Rules): Promise<Sim> {
  const s = await createSim(l, n, r);
  // 大厅里只是站着玩（lobbyStep），不用帮手找地方抓
  s.live = phase !== 'lobby';
  // 手不许卡住：大厅里站着也算
  s.loosen();
  return s;
}
/** 画面上现在画的是哪一版关卡（按人数摆出来的那个对象）。 */
let stageLevel: Level | null = null;
let sim: Sim = await createSim(level, 0);
syncStageLevel();
let link: HostLink | null = null;
let phase: Phase = 'lobby';
let room: RoomView | null = null;
/** 主人出去再回来（takeUp）：照着摆回来的那一份，房间还没说现在到哪一步；抢元宝打到第几局，等重新倒数了再写回去。 */
let left: Carry | null = null;
let goldLeft: Carry['gold'];
/** 刚叫房间回大厅，还没听它说回了：这中间到的是旧话（连上来的时候会说两遍「正在玩」），不听。 */
let recalled = false;
/** 这台设备上自己玩的那个人（键盘的，或手机局的房主）在名单里的 key；别的人是座位 id。 */
const LOCAL = 'local';
/**
 * 第几个身体是谁的。大厅里、每一局开头照座位排，这台设备上玩的人在最后；玩到一半有人进来，新来的排到最后，
 * 有人走了就收掉他的身体，别的人还是自己那个身体。（12-24 以前一直照座位重排：手机局半路进来一个人，
 * 房主就和他换了身体，一下子回到检查点；有人走了，后面的人都换到前一个人的身体里。）
 */
let order: string[] = phoneMode ? [LOCAL] : [];
let keyboard = false;
let forceRelay = params.get('relay') === '1';
/** `?render=0`：不画画面只跑物理（联机检查用，CI 的机器没有显卡，画画面会把主机页拖慢）。 */
const renderOn = params.get('render') !== '0';
const kbLook: Look = randomLook();
/** 手机局的房主：0 号颜色；名字和样子用这部手机当手柄时记下的（没有就叫「房主」、随机一个样子）。 */
const HOST_COLOR = 0;
/** 红包扭蛋机（11-25）：花了几个红包、扭到了哪些（记在这台设备上）；扭到的（锁样子用）。放在前面，画大厅的时候就要用。 */
let gacha = loadGacha();
let gachaSet: ReadonlySet<string> = new Set(gacha.got);
/** 头一回来的人随便给一身，记住它：下回打开还是这个样子，和自己发出去的影子对得上（12-24；以前没换过装的人每次打开都换一身）。 */
let hostLook: Look = stored('hang-on:look', (v) => lockLook(cleanLook(JSON.parse(v)), gachaSet)) ?? keepLook(randomLook(Math.random, gachaSet));
function keepLook(l: Look): Look {
  try {
    if (phoneMode) localStorage.setItem('hang-on:look', JSON.stringify(l));
  } catch {
    // 记不住就记不住
  }
  return l;
}
/** 没起过名字、又要给外人看（来追我）：不能叫「房主」，先随便叫一样吃的，在榜上点一下就能改。 */
const guest = randomName(chased?.name);
const hostName = (): string => stored('hang-on:name', (v) => v.trim().slice(0, 12)) || (chased ? guest : tr('房主', 'Host'));
/** 道具（A9）：手机局的房主记在这部手机上（和它当手柄时同一个），键盘玩家只记这一回。 */
let hostItem: ItemId = stored('hang-on:item', cleanItem) ?? 'freeze';
let kbItem: ItemId = 'freeze';
/** 长辈小孩模式（11-26）：手机局的房主记在这部手机上（和它当手柄时同一个），键盘玩家只记这一回。 */
let hostAssist = stored('hang-on:assist', (v) => v === '1') ?? false;
let kbAssist = false;
/** 慢一点（11-26）：全场慢到 SLOW_MODE 倍，记在这台主机上。 */
let slowMode = stored('hang-on:slow', (v) => v === '1') ?? false;
const SLOW_MODE = 0.8;
/** 影子（12-22，shadow.ts）：一个人闯关时和自己最快的一次一起出发。开关记在这台设备上，不写就是开。 */
let shadowOn = stored('hang-on:shadow', (v) => v !== '0') ?? true;
/** 这一局在记的、在放的（没有就是 null），和开局以前自己最快几秒（结算时比）。 */
let recorder: Recorder | null = null;
let shadow: Shadow | null = null;
let bestWas: number | null = null;
/** 画面里那个影子是谁：自己最快的那次（null），还是别人（链接带来的人、今天的第一名、陪练）；t 是他几秒到顶（陪练不计时）。 */
let ghostOf: { name: string; look: Look; t?: number } | null = null;
/** 陪练（12-24，guide.ts）：每日一关今天还没有人上榜，由他带路。这一关他怎么爬，用到才下。 */
let guide: Guide | null = null;
let guideRun: GuideRun | null = null;
/** 刚到顶的这一次：存不进这台设备的时候，发给朋友就用它。 */
let lastRun: { sim: Sim; run: Run } | null = null;
/** 他的影子先到顶了：这一局说过了没有。 */
let ghostHome = false;
/** 来追我，第一次玩的人：先学会再追。学的时候他的影子在起点旁边等着，学会了从头来（goChase）。 */
let warming = false;
/** 开追以前停一下：站好、看清楚，再一起走。 */
let holdUntil = 0;
/** 每个人道具没用成（拉面没抓着墙）几次了：小包里带上，手柄看到变了就提示。 */
let itemFails: number[] = [];
/** 手机局：样子名单要不要马上补发（有人进出、换样子、换阶段）。 */
let castDirty = true;
let lastFatal: FatalKey | null = null;

function stored<T>(key: string, read: (v: string) => T): T | null {
  try {
    const v = localStorage.getItem(key);
    return v === null ? null : read(v);
  } catch {
    return null;
  }
}

/** 这台设备上有没有自己玩的人、他的颜色、名字、样子。 */
const localOn = (): boolean => phoneMode || keyboard;
/** 键盘玩家用座位没占的颜色里最后一个（6 个座位都坐满时和 5 号重色，只是试手感用）。 */
const localColor = (): number => (phoneMode ? HOST_COLOR : ([5, 4, 3, 2, 1, 0].find((c) => !room?.seats.some((s) => s.color === c)) ?? 5));
const localName = (): string => (phoneMode ? hostName() : tr('键盘', 'Keyboard'));
const localLook = (): Look => (phoneMode ? hostLook : kbLook);
const localItem = (): ItemId => (phoneMode ? hostItem : kbItem);
function setLocalItem(id: ItemId): void {
  if (phoneMode) {
    hostItem = id;
    try {
      localStorage.setItem('hang-on:item', id);
    } catch {
      // 记不住就记不住
    }
  } else kbItem = id;
  syncPlayers();
  renderLobby();
}
/** 自己那个人是第几个（没有是 -1）。 */
const localIndex = (): number => (localOn() ? order.indexOf(LOCAL) : -1);
/** 第 i 个人的座位；这台设备上玩的人没有座位。 */
const seatAt = (i: number): string | undefined => (order[i] === LOCAL ? undefined : order[i]);
const localAssist = (): boolean => (phoneMode ? hostAssist : kbAssist);
function setLocalAssist(on: boolean): void {
  if (phoneMode) {
    hostAssist = on;
    try {
      localStorage.setItem('hang-on:assist', on ? '1' : '0');
    } catch {
      // 记不住就记不住
    }
  } else kbAssist = on;
  syncPlayers();
  renderLobby();
}
/** 第 i 个人开没开长辈小孩模式（11-26）。 */
function assistOf(i: number): boolean {
  if (i === localIndex()) return localAssist();
  const id = seatAt(i);
  return !!(id && link?.peers.get(id)?.assist);
}

sfx.start(true);
// 背景音乐（11-13）：只在开房这台设备上放（电视局是电视，手机局是房主的手机），接在音效上，静音一起管
music.attach(() => sfx.audio());
music.setPhase('lobby');
const tension = new Tension();
/** 抢金元宝（A9d）这一场：第几局、每个人赢了几局（从大厅或结算页开局时清零）。 */
let goldRound = 1;
let roundWins: number[] = [];
/** 打完的那几局加起来用了多久、每个人摔了几次（每局重摆场地，结算页写整场的）。 */
let goldPast = { time: 0, deaths: [] as number[] };
/** 准时那颗星的秒数（A9b），倒数时算好；音乐快到时间了会催。 */
let timeTarget: number | undefined;
/** 这一关放哪首：按场景和原规则档，不随大厅难度重排。 */
function syncMusic(): void {
  music.scene(themeFor(level, (tiered(mode) && ruleTierOfLevel(level) === 2) || mode === 'last'), seedOf(level.id));
}
// ---------- 玩的时候：顶上那一条、暂停、手指底下的键（3.0）----------
sheetHost($('frame'));
const hud = mountHud($('frame'), { tv: !phoneMode, emote: true });
const thumb = mountThumb($('touch'));
/** 卡住了叫陪练（12-24，teacher.ts）：一个人闯关才有。他做的时候自己这一局停着。 */
const teacher = new Teacher();
const lessonUi = mountLesson($('frame'), { keys: !phoneMode, call: callTeacher, skip: endLesson });
/** 暂停那张纸开着；真停下来只有一个人玩的时候（有别人在玩，菜单开着大家照玩）。 */
let pauseSheet: Sheet | null = null;
const alone = (): boolean => localOn() && !(room?.seats.length ?? 0);
const paused = (): boolean => !!pauseSheet && phase === 'playing' && alone();
/** 菜单开着的时候，抓着的手不松；关上以后再多抓一会儿，好把拇指放回去。 */
const keep = new Keep();
const myGrips = (): boolean[] => sim.players[localIndex()]?.arms.map((a) => !!a.grip) ?? [];
function openMenu(): void {
  if (pauseSheet || (phase !== 'playing' && phase !== 'countdown')) return;
  emotes.close();
  keep.start(myGrips());
  touch.reset();
  sfx.tick();
  pauseSheet = openPause({
    stopped: () => phase === 'playing' && alone(),
    touch: phoneMode,
    onClose: () => {
      pauseSheet = null;
      keep.end(performance.now());
      touch.resume();
      if (phase === 'playing') music.setPhase('playing');
    },
    ...(phase === 'playing' && alone() ? { restart: () => void resetSim() } : {}),
    ...(phase === 'playing' && localOn() && sim.canBack ? { back: { start: sim.checkpoint < 0, go: () => void sim.back(localIndex()) } } : {}),
    ...(phase === 'playing' && alone() && !sim.won && !coach?.open && teacher.can ? { watch: callTeacher } : {}),
    lobby: () => link?.act({ type: 'LOBBY' }),
    ...(localOn()
      ? {
          teach: () => {
            teachAgain();
            if (phase === 'playing') startCoach();
          },
        }
      : {}),
    ...(tableNo ? { table: { go: () => backToTable(true), ends: true } } : {}),
    ...(alone() ? {} : { code: () => link?.code ?? '' }),
  });
  if (paused()) music.setPhase('results');
}
hud.pause.addEventListener('click', openMenu);
hud.back.addEventListener('click', () => void sim.back(localIndex()));
// 返回键：玩着就打开菜单，不会一下子离开这一局；陪练正做着，就收了他
onBack(() => {
  if (phase !== 'playing' && phase !== 'countdown') return false;
  if (teacher.lesson && !pauseSheet) {
    endLesson();
    return true;
  }
  openMenu();
  return true;
});
// 切出去再回来（接个电话、回条微信）：一个人玩就停在那儿等
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && phase === 'playing' && alone()) openMenu();
});
sfx.panOf = (x, y) => Math.max(-1, Math.min(1, (stage.toScreen({ x, y }).x / stage.width) * 2 - 1)) * 0.6;

// ---------- 玩法 ----------
/** 比谁先分两队：按座位一个甜一个咸。 */
const teamsFor = (n: number): number[] => Array.from({ length: n }, (_, i) => i % 2);
/**
 * 手酸（A11，Steve 11-18）：分难度的玩法里按原规则档开启；而且这关得是按手酸录过回放、验收过的
 * （`Level.stamina`），没录过的先不开，免得有的关根本过不去。
 */
function staminaNow(): Rules['stamina'] {
  const ruleTier = ruleTierOfLevel(level);
  // 派对夜谁都能上场，手不酸
  return !partyOn && tiered(mode) && ruleTier > 0 && level.stamina === true ? (ruleTier === 2 ? 'hard' : 'medium') : undefined;
}
function rules(): Rules {
  // 派对夜：不分队、不护送、手不酸；抢元宝一局定胜负，抱得久一点
  if (partyOn) return { mode, ...(mode === 'climb' ? { helper: true } : {}), ...(mode === 'gold' ? { hold: PARTY_HOLD } : {}) };
  const stamina = staminaNow();
  const st = stamina ? { stamina } : {};
  if (mode === 'race' && teamsOn) return { mode, teams: teamsFor(playerCount()), ...st };
  // 卡太久来帮手（A9c）：闯关、大团队里有外卖无人机；护送大元宝（11-26）大厅里打开了才有
  return mode === 'climb' || mode === 'team' ? { mode, helper: true, ...(escortOn ? { escort: true } : {}), ...st } : { mode, ...st };
}
/** 比谁先分两队时这个人在哪一队（不分队是 undefined）。 */
const teamOf = (i: number): number | undefined => sim.rules.teams?.[i] ?? (sim.rules.mode === 'race' && sim.rules.teams ? i % 2 : undefined);
/** 头顶上的名字：分队时带上队。 */
function tagName(i: number, nm: string): string {
  const t = teamOf(i);
  // 长辈小孩模式（11-26）：名字前面一棵小苗
  const a = assistOf(i) ? '🌱 ' : '';
  const off = sim.players[i]?.away ? awayTag() : '';
  return t === undefined ? `${a}${nm}${off}` : `${a}${nm} · ${t === 0 ? tr('甜', 'Sweet') : tr('咸', 'Savory')}${off}`;
}
function setMode(m: GameMode): void {
  if (m === mode && !dailyOn) return;
  levelIndexOf.set(slot(), levelIndex);
  dailyOn = false;
  // 自制关闯关、比谁先都能玩；换到别的玩法才出来
  if (m !== 'climb' && m !== 'race') customOn = false;
  mode = m;
  if (m !== 'climb') holidayOn = false;
  relist(true);
}
/** 难度（闯关、比谁先）。在每日一关上点哪个难度都是出来回到那一串。 */
function setTier(t: Tier): void {
  if ((t === tier && !holidayOn && !dailyOn && !customOn) || !tiered(mode)) return;
  levelIndexOf.set(slot(), levelIndex);
  dailyOn = false;
  customOn = false;
  holidayOn = false;
  tier = t;
  relist(true);
}
function setHoliday(): void {
  if (mode !== 'climb' || (holidayOn && !dailyOn && !customOn)) return;
  levelIndexOf.set(slot(), levelIndex);
  dailyOn = false;
  customOn = false;
  holidayOn = true;
  tier = 0;
  relist(true);
}
/** 单人还是多人；`byHand` 是有人点的（之后不再跟着人数走）。单人只有闯关。 */
function setSide(s: Side, byHand = true): void {
  if (byHand) sideAuto = false;
  if (s === side) return;
  levelIndexOf.set(slot(), levelIndex);
  side = s;
  const modeChanged = !SIDE_MODES[side].includes(mode);
  if (modeChanged) mode = 'climb';
  relist(modeChanged);
}
/** 换了玩法、难度或者单人多人：回到这一串上次选到的那关，重画大厅（玩法变了或者关变了才重摆）。 */
function relist(reset: boolean): void {
  const list = listNow();
  levelIndex = Math.max(0, Math.min(levelIndexOf.get(slot()) ?? 0, list.length - 1));
  const was = level;
  level = list[levelIndex] ?? level;
  renderLobby();
  if (phase === 'lobby') syncMusic();
  if (phase === 'lobby' && (reset || level !== was)) void resetSim();
}
/** 没人点过单人多人：跟着人数走（一个人单人，两个人以上多人）。人数变了时大厅调它。 */
function followCount(): void {
  // 刚回到自己的房间、还没听它说谁在（takeUp）：先别照一个人算
  if (!sideAuto || phase !== 'lobby' || partyOn || left) return;
  const want = sideFor(playerCount());
  if (want !== side) setSide(want, false);
}
/** 这一边能选的玩法（大团队要有大关）。 */
const modesNow = (): GameMode[] => SIDE_MODES[side].filter((m) => m !== 'team' || TEAM_LEVELS.length > 0);
function nextTier(): Tier | undefined {
  if (holidayOn || !tiered(mode)) return undefined;
  for (const t of [1, 2] as const) {
    if (t > tier && levelsFor(mode, t, side, fest, FEST_LEVELS, lobbyPlayers).length) return t;
  }
  return undefined;
}
/** 结算页有没有「下一关」：这一档还有，或者这一档打完了接着下一档。 */
const hasNext = (): boolean => (partyOn ? !party?.done : !dailyOn && !customOn && (mode === 'rain' || levelIndex < listNow().length - 1 || nextTier() !== undefined));
/** 下一关：这一档的下一关；这一档打完了是下一档的第一关。 */
function goNext(): void {
  if (levelIndex < listNow().length - 1) {
    pickLevel(levelIndex + 1);
    return;
  }
  const next = nextTier();
  if (next === undefined) return;
  levelIndexOf.set(slot(), levelIndex);
  tier = next;
  levelIndexOf.set(slot(), 0);
  relist(true);
}
// ---------------------------------------------------------------- 观众（11-26，14 样的第 9 样）

/** 观众的账：押谁先掉、押中几次、投票（src/crowd.ts）。 */
const crowd = new CrowdBook();
/** 观众的名字（走了的也记着，结算页「最准的观众」要用）。 */
const watcherNames = new Map<string, string>();
/** 正在起作用的那一样（力气满是一下子的事，不算）；观众投的慢动作放到什么时候（performance.now），没有是 0。 */
let crowdFx: FxId | null = null;
let slowUntil = 0;
/** 账变了要发给观众；上次发的时候。 */
let crowdDirty = true;
let crowdSentAt = 0;
/** 这一局第一个掉的那一句（大屏右下角的观众条和结算页上写）。 */
let crowdBetLine = '';
/** 顶上正中的投票上次画的样子（一样就不重画）。 */
let voteShown = '';

const audienceNow = (): { id: string; name: string }[] => room?.audience ?? [];
const watcherName = (id: string): string => watcherNames.get(id) ?? tr('观众', 'A fan');
/** 第 i 个人押的时候用的 key：座位 id，主机自己（手机局的房主、键盘加入的）是 'local'。 */
function playerKey(i: number): string {
  return order[i] ?? LOCAL;
}
function playerKeys(): string[] {
  return Array.from({ length: playerCount() }, (_, i) => playerKey(i));
}

/** 房间的观众名单变了：记名字、发一份账，大屏上的观众条、大厅那一行跟着变。 */
function noteAudience(r: RoomView): void {
  for (const w of r.audience ?? []) watcherNames.set(w.id, w.name);
  crowdDirty = true;
  renderCrowd();
}

/** 观众说的话：押谁、起哄、投票；连上来打个招呼就回一份账。 */
function onCrowd(id: string, c: CrowdIn): void {
  const now = performance.now();
  if (c.do === 'hello') crowdDirty = true;
  else if (c.do === 'bet') {
    if (crowd.bet(id, c.on, playerKeys())) {
      crowdDirty = true;
      renderCrowd();
    }
  } else if (c.do === 'cheer') {
    if (crowd.cheer(id, now)) cheerFrom(id, c.e);
  } else if (crowd.castVote(id, c.v, now)) {
    crowdDirty = true;
    renderVote(now);
  }
}

/** 观众起了个哄：大屏右下角往上飘一句、啵一声，手机局跟着快照发到每部手机上。 */
function cheerFrom(id: string, e: CheerId): void {
  const who = watcherName(id);
  showNow({ type: 'cheer', who, cheer: e });
  floatCheer(who, e);
}

/** 换阶段：开玩锁上押的（过一会儿开始投票）；不玩了又能押，投出来的那一样不算了。 */
function crowdPhase(next: Phase): void {
  if (next === 'playing') {
    crowd.start(performance.now(), playerKeys());
    crowdBetLine = '';
  } else {
    crowd.stop();
    crowdFx = null;
    slowUntil = 0;
    setFxLayer(null);
  }
  // 新的一局（倒数、回大厅）：上一局谁先掉的不说了
  if (next === 'countdown' || next === 'lobby') {
    crowdBetLine = '';
    crowd.first = null;
  }
  crowdDirty = true;
  renderCrowd();
  renderVote(performance.now());
}

/** 有人掉了：是这一局第一个掉的，算押中没有；有人押了就飘一句、响一声，手机局也看得到。 */
function crowdFell(i: number): void {
  const bets = crowd.betCount;
  const hits = crowd.fell(playerKey(i));
  if (!hits) return;
  crowdDirty = true;
  if (!bets) return;
  const names = hits.map(watcherName);
  crowdBetLine = betText(name(i), names);
  showNow({ type: 'crowdbet', fell: i, bets, hits: names });
  floatLine('👀', crowdBetLine, true);
  renderCrowd();
}

/** 玩的时候每帧：慢动作到点了停；到点了开一轮投票，投完了让赢的那一样起作用。 */
function crowdTick(now: number): void {
  if (phase !== 'playing') return;
  if (slowUntil && now >= slowUntil) {
    slowUntil = 0;
    showNow({ type: 'crowdfx', fx: 'slow', on: false, dir: 1 });
    crowdFxOff('slow');
  }
  const r = crowd.tick(now, audienceNow().length, (fx) => fx !== 'strong' || !!sim.rules.stamina);
  if (r.open) {
    showNow({ type: 'crowdvote', a: r.open[0], b: r.open[1] });
    crowdDirty = true;
  }
  if (r.done) {
    crowdDirty = true;
    if (r.done.fx) startCrowdFx(r.done.fx, now);
    else floatLine('👀', tr('观众这轮没投票', 'The crowd sat this one out'));
  }
  renderVote(now);
}

/** 投出来的那一样起作用：物理的交给模拟，慢动作大屏自己放慢；横幅、盖一层、响一声。 */
function startCrowdFx(fx: FxId, now: number): void {
  const dir = fx === 'wind' && Math.random() < 0.5 ? -1 : 1;
  if (fx === 'slow') slowUntil = now + FX.slow.secs * 1000;
  else sim.startCrowd(fx, dir);
  crowdFx = fx === 'strong' ? null : fx;
  showNow({ type: 'crowdfx', fx, on: true, dir });
  const b = fxBanner(fx, dir);
  banner(tr(b.zh, b.en), FX[fx].help ? 'good' : 'bad');
  setFxLayer(crowdFx, dir);
  crowdDirty = true;
}

/** 那一样过去了（是正在起作用的那一样才收：前一样晚到的「过了」不碰后一样）。 */
function crowdFxOff(fx: FxId): void {
  if (crowdFx !== fx) return;
  crowdFx = null;
  setFxLayer(null);
  crowdDirty = true;
}

/** 给观众发一份账：变了才发，最密一秒五次；没有观众不发。 */
function crowdSend(now: number): void {
  if (!crowdDirty || now - crowdSentAt < 200 || !link || !audienceNow().length) return;
  crowdDirty = false;
  crowdSentAt = now;
  link.crowd(
    crowd.state(
      now,
      {
        phase,
        mode,
        level: level.name ?? { zh: level.id, en: level.id },
        players: playerKeys().map((key, i) => ({ key, name: name(i), color: sim.players[i]?.color ?? PLAYER_COLORS[i] ?? '#fff' })),
      },
      crowdFx,
    ),
  );
}

/** 大屏：顶栏的「👀 3」、右下角的观众条（押谁先掉每个人几票、这一局谁先掉）、大厅里那一行。 */
function renderCrowd(): void {
  const list = audienceNow();
  const n = list.length;
  const box = $('crowdBox');
  // 电视的大厅右边是关卡和开始：观众条只在倒数和玩的时候挂着
  box.hidden = !n || phase === 'lobby' || phase === 'results';
  if (box.hidden) {
    cheersAbove(16);
    return;
  }
  const keys = playerKeys();
  const counts = new Map<string, number>();
  for (const k of crowd.bets.values()) if (keys.includes(k)) counts.set(k, (counts.get(k) ?? 0) + 1);
  const t = document.createElement('div');
  t.className = 't';
  setRich(t, tr(`👀 观众 ${n} · 押谁先掉`, `👀 ${n} watching · who falls first?`));
  const rows = keys.flatMap((k, i) => {
    const c = counts.get(k);
    if (!c) return [];
    const r = document.createElement('div');
    r.className = 'r';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = sim.players[i]?.color ?? '#fff';
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = name(i);
    const x = document.createElement('b');
    x.textContent = `×${c}`;
    r.append(dot, nm, x);
    return [r];
  });
  if (!rows.length) {
    const r = document.createElement('div');
    r.className = 'r';
    r.style.opacity = '.75';
    r.textContent = crowd.open ? tr('还没人押', 'No bets yet') : tr('这局没人押', 'No bets this round');
    rows.push(r);
  }
  box.replaceChildren(t, ...rows);
  if (crowdBetLine) {
    const h = document.createElement('div');
    h.className = 'hit';
    h.textContent = crowdBetLine;
    box.append(h);
  }
  cheersAbove(box.offsetHeight + 28);
}

/** 顶上正中的投票：两样、各几票、还剩几秒。秒数变了、票变了才重画。 */
function renderVote(now: number): void {
  const v = crowd.vote;
  const el = $('crowdVote');
  if (!v || phase !== 'playing') {
    el.hidden = true;
    voteShown = '';
    return;
  }
  const n = crowd.count();
  const left = Math.max(0, Math.ceil((v.endsAt - now) / 1000));
  const key = `${v.a}${v.b}${n.join()}${left}`;
  if (key === voteShown) return;
  voteShown = key;
  el.hidden = false;
  setRich($('voteLeft'), tr(`👀 观众投票 · 还剩 ${left} 秒`, `👀 Crowd vote · ${left}s left`));
  setRich($('voteA'), `${fxName(v.a)} ${n[0]}`);
  setRich($('voteB'), `${n[1]} ${fxName(v.b)}`);
  const all = n[0] + n[1];
  $('voteBarA').style.width = `${all ? (n[0] / all) * 100 : 50}%`;
  $('voteBarB').style.width = `${all ? (n[1] / all) * 100 : 50}%`;
}

/** 结算页：这一局谁先掉、押中没有；最准的观众（这个房间里一共押中最多的）。 */
/** 结算页的一行：这一局谁先掉、押中没有，最准的观众；没有观众是空的。 */
function crowdLine(): string {
  const best = crowd.best();
  return [crowdBetLine, best ? tr(`最准的观众：${watcherName(best.id)}（押中 ${best.hits} 次）`, `Best guesser: ${watcherName(best.id)} (${best.hits} right)`) : ''].filter(Boolean).join(tr('　', ' · '));
}

// ---------------------------------------------------------------- 精彩回放（11-26）

const highlights = new Highlights();
/** 上一张录在局里第几秒、快照的序号、两张之间出的事（跟着下一张走）和它们的编号。 */
let hlAt = -Infinity;
let hlSeq = 0;
let hlK = 0;
let hlEvents: SimEvent[] = [];
/** 慢放：原速的几成。 */
const REPLAY_SPEED = 0.6;
/** 正在放的：用手机局那一套（RemoteSim）把录下的快照一张张喂进去。 */
let replay: { view: RemoteSim; clip: Clip; start: number; next: number; t0: number; endAt: number } | null = null;

function resetHighlights(): void {
  highlights.reset();
  hlAt = -Infinity;
  hlEvents = [];
}

/** 玩的时候每一步调：攒着这一步出的事，到了 0.05 秒录一张。 */
function recordHighlight(): void {
  hlEvents.push(...sim.events);
  if (sim.time - hlAt < SNAP_EVERY) return;
  highlights.push(sim.time, encodeSnap(sim, hlSeq++, { k: hlK, list: hlEvents }));
  hlK += hlEvents.length;
  hlEvents = [];
  hlAt = sim.time;
}

/** 结算页上点了：盖住结算页，顶上写「精彩回放 · 阿一 松手了」，慢放那一段。 */
function playReplay(): void {
  const clip = highlights.best;
  if (!clip || phase !== 'results' || replay) return;
  const view = new RemoteSim((id) => levelById(id), sim.level);
  view.rules = sim.rules;
  const t0 = (clip.snaps[0] as { t: number }).t;
  const last = (clip.snaps[clip.snaps.length - 1] as { t: number }).t;
  const now = performance.now();
  replay = { view, clip, start: now, next: 0, t0, endAt: now + ((last - t0) / REPLAY_SPEED) * 1000 + 700 };
  results.set(null);
  const badge = $('replayBadge');
  badge.hidden = false;
  badge.textContent = replayLabel(clip);
  $('replaySkip').hidden = false;
  menuDirty = true;
}

function replayLabel(clip: Clip): string {
  return tr(`精彩回放 · ${clip.moment.zh}`, `Replay · ${clip.moment.en}`);
}

/** 放一帧：到点的快照喂进去（里面的事照样出声、出特效），匀好，画。放完了回结算页。 */
function drawReplay(now: number, dt: number): void {
  const r = replay;
  if (!r) return;
  const elapsed = ((now - r.start) / 1000) * REPLAY_SPEED;
  while (r.next < r.clip.snaps.length && (r.clip.snaps[r.next] as { t: number }).t - r.t0 <= elapsed) {
    const first = r.next === 0;
    const evs = r.view.apply((r.clip.snaps[r.next] as { s: Parameters<RemoteSim['apply']>[0] }).s, now);
    if (first) stage.syncPlayers(r.view);
    if (evs.length) {
      stage.handleEvents(r.view, evs);
      sfx.handleEvents(r.view, heard(evs));
    }
    r.next++;
  }
  r.view.advance(now);
  stage.updateCamera(r.view, dt);
  stage.draw(r.view, dt);
  if (now >= r.endAt) endReplay();
}

/** 不放了（放完了、点了跳过、换阶段）：结算页回来，画面换回这一局。 */
function endReplay(): void {
  if (!replay) return;
  replay = null;
  $('replayBadge').hidden = true;
  $('replaySkip').hidden = true;
  showResults();
  stage.syncPlayers(sim);
  menuDirty = true;
}

// ---------------------------------------------------------------- 红包雨（11-26，彩蛋小游戏）

/** 红包雨之前在玩什么（玩法、第几关），下完了回去接着玩。 */
let rainFrom: { mode: GameMode; levelIndex: number } | null = null;

/** 这一关（闯关、大团队）的红包这一局全拿到了：结算页出「彩蛋：红包雨」。 */
function rainReady(): boolean {
  const e = lastGoals?.envelopes;
  return phase === 'results' && !partyOn && (mode === 'climb' || mode === 'team') && !!e && e.of > 0 && e.got >= e.of;
}

/** 进彩蛋：记下在玩什么，换成红包雨（抢元宝的场地，跟着这一关的世界挑），直接倒数开局。 */
function startRain(): void {
  if (!rainReady()) return;
  rainFrom = { mode, levelIndex };
  const world = level.world;
  mode = 'rain';
  const list = listNow();
  levelIndex = Math.max(0, list.findIndex((l) => l.world === world));
  level = list[levelIndex] as Level;
  menuDirty = true;
  castDirty = true;
  banner(tr('🧧 找到彩蛋了：红包雨！', '🧧 You found a secret: envelope rain!'));
  link?.act({ type: 'START' });
}

/** 红包雨完了：换回原来的玩法和那一关（「接着闯关」再往下走一关）。 */
function endRain(): void {
  if (!rainFrom) return;
  mode = rainFrom.mode;
  levelIndex = rainFrom.levelIndex;
  level = listNow()[levelIndex] as Level;
  rainFrom = null;
  menuDirty = true;
  castDirty = true;
}

// ---------------------------------------------------------------- 派对夜（12-23）

/** 正在打（正要打）哪一种；没在派对夜、已经打完的是 null。 */
const partyKind = (): PartyKind | null => (partyOn ? (party?.round?.kind ?? null) : null);
/** 这一局最多几秒；没有时限是 undefined。 */
const limitNow = (): number | undefined => {
  const kind = partyKind();
  return kind ? PARTY_LIMIT[kind] : undefined;
};
/** 至少几个人才能开。 */
const leastNow = (): number => (partyOn ? PARTY_MIN : minPlayers(side, mode));
/** 这一晚打完送了几个红包。 */
let nightGift = 0;
/** 冠军的成就，还没说。 */
let nightAward: (() => void) | null = null;
/** 记分板刚出来、大家还在往上爬：这时候按「下一局」先不算。 */
let partyReady = 0;
/** 大厅里这几样一按，就是换回平常的玩法。 */
const LEAVES_PARTY: PadCmd['do'][] = ['mode', 'teams', 'side', 'tier', 'holiday', 'level', 'pick', 'daily', 'fest', 'custom', 'escort'];
/** 派对夜的人：现在连着的。 */
const partyPeople = (): { key: string; name: string; color: string; look: Look }[] =>
  peopleNow()
    .filter((p) => !p.off)
    .map((p) => ({ key: p.seat ?? 'local', name: p.name, color: p.color, look: p.look }));

/** 新的一晚：排五局，先挑最近没打过的关。 */
function newParty(): void {
  const recent = stored(RECENT_KEY, remembered) ?? [];
  party = new Party(planParty(partyPools(fest, recent)));
  party.seat(partyPeople());
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(addRecent(recent, party.rounds)));
  } catch {
    // 记不住就记不住
  }
}
/** 换到该打的那一局的玩法和关。 */
function setRound(): void {
  const r = party?.round;
  if (!party || !r) return;
  mode = r.kind;
  level = levelById(r.id) ?? level;
  levelIndex = 0;
  partyLead = leaders(party);
  menuDirty = true;
  castDirty = true;
}
/** 大厅里选上派对夜（打到一半的接着打），或者不玩了；keep：去玩别的，打到一半的这一晚留着。 */
function setParty(on: boolean, keep = false): void {
  if (phase !== 'lobby' || on === partyOn) return;
  if (on) {
    levelIndexOf.set(slot(), levelIndex);
    partyFrom = { mode, side, tier, levelIndex, dailyOn, customOn, holidayOn };
    dailyOn = customOn = holidayOn = false;
    side = 'multi';
    partyOn = true;
    if (!party?.at || party.done) newParty();
    else party.seat(partyPeople());
    setRound();
  } else leaveParty(keep);
  renderLobby();
  syncMusic();
  void resetSim();
}
/** 换回选派对夜以前的玩法和那一关。 */
function leaveParty(keep = false): void {
  if (!keep || !party?.at || party.done) party = null;
  partyOn = false;
  partyLead = [];
  if (partyFrom) ({ mode, side, tier, levelIndex, dailyOn, customOn, holidayOn } = partyFrom);
  partyFrom = null;
  const list = listNow();
  levelIndex = Math.max(0, Math.min(levelIndex, list.length - 1));
  level = list[levelIndex] ?? level;
  freshLevel = true;
  renderLobby();
}
/** 记分板上按了「下一局」；打完了按的是「再来一晚」。 */
function nextParty(): void {
  if (!party) return;
  if (party.done) newParty();
  setRound();
  link?.act({ type: 'START' });
}
/** 这一局现在的事实，记分用。 */
function partyFacts(): RoundFacts {
  const keys = playerKeys();
  return {
    ...(sim.rain ? { caught: sim.rain.caught } : {}),
    outAt: sim.players.map((p) => (p.out ? (p.endT ?? 0) : null)),
    ...(sim.gold ? { held: sim.gold.holdT } : {}),
    winner: sim.won && !sim.late ? sim.winners[0] : undefined,
    finish: sim.finishOrder,
    along: keys.map((k) => went(partyNow.from.get(k) ?? 0, partyNow.far.get(k) ?? 0)),
    made: sim.won && !sim.late,
    envelopes: keys.map((k) => partyNow.env.get(k) ?? 0),
  };
}
/** 玩的时候每一步：记着比谁先各爬到过哪儿，到点了就停。 */
function partyStep(): void {
  const kind = partyKind();
  const limit = limitNow();
  if (!kind) return;
  if (kind === 'race')
    sim.players.forEach((p, i) => {
      if (p.dead) return;
      const k = playerKey(i);
      const at = p.done ? 1 : reached(sim.level, p.body, sim.passedBy(i));
      if (!partyNow.from.has(k)) partyNow.from.set(k, at);
      partyNow.far.set(k, Math.max(partyNow.far.get(k) ?? 0, at));
    });
  if (limit && sim.time >= limit) sim.callTime(bestOf(kind, sim.players.length, partyFacts()));
}
/** 玩的时候的一件事：谁捡了红包、谁救了人、这一局完了。 */
function partyEvent(ev: SimEvent): void {
  if (!party) return;
  if (ev.type === 'envelope') partyNow.env.set(playerKey(ev.player), (partyNow.env.get(playerKey(ev.player)) ?? 0) + 1);
  if (ev.type === 'summon' && ev.who.length) party.tally(playerKey(ev.player), 'saves', ev.who.length);
  if (ev.type === 'win') scoreParty();
}
/** 这一局完了：记分，攒下颁奖要的数，翻到下一局。 */
function scoreParty(): void {
  const r = party?.round;
  if (!party || !r) return;
  const keys = playerKeys();
  const facts = partyFacts();
  party.seat(partyPeople());
  sim.players.forEach((p, i) => {
    const k = keys[i];
    if (!k || !party) return;
    party.tally(k, 'falls', p.deaths);
    party.tally(k, 'grabs', p.grabs);
    party.tally(k, 'envelopes', (facts.caught?.[i] ?? 0) + (facts.envelopes?.[i] ?? 0));
    party.tally(k, 'hold', facts.held?.[i] ?? 0);
  });
  for (const b of sim.betrayals) {
    const k = keys[b.by];
    if (k) party.tally(k, 'drops', 1);
  }
  party.score(keys, pointsOf(r.kind, sim.players.length, facts, party.finale));
  nightGift = 0;
  if (party.done) {
    // 五局都打完：冠军记一个成就（等皇冠戴上了再冒出来，不然还没颁奖就说破了），扭蛋机多一次
    const champs = leaders(party);
    nightAward = () => {
      nightAward = null;
      award(playerKeys().flatMap((k, player) => (champs.includes(k) ? [{ player, id: 'night' as const }] : [])));
    };
    if (leftToWin(gacha) > 0) {
      nightGift = NIGHT_GIFT;
      gacha = { ...gacha, bonus: (gacha.bonus ?? 0) + NIGHT_GIFT };
      saveGacha(gacha);
    }
  }
  menuDirty = true;
}
/** 护送大元宝（11-26）：大厅里开关，开了重摆这一关（起点放一个大元宝）。 */
let escortOn = false;
function setEscort(on: boolean): void {
  if (on === escortOn) return;
  escortOn = on;
  renderLobby();
  if (phase === 'lobby') void resetSim();
}
function playFest(): void {
  if (!festLevel(fest) || phase !== 'lobby') return;
  levelIndexOf.set(slot(), levelIndex);
  dailyOn = false;
  customOn = false;
  if (mode !== 'climb' && mode !== 'race') mode = 'climb';
  holidayOn = false;
  tier = 0;
  levelIndexOf.set(slot(), 0);
  relist(true);
}
// ---------------------------------------------------------------- 每日一关和排行榜（11-26，14 样的第 13 样）
/** 大厅、倒数、手柄菜单写的关名：每日一关「📅 筷子桥」不编号，别的照 `levelLabel`。 */
function titleNow(): { zh: string; en: string } {
  // 派对夜：「第 2 局 · 坐不住」；结算的时候账已经翻到下一局了，写的还是刚打完的
  if (partyOn && party) return roundTitle(party.rounds, Math.max(0, party.at - (phase === 'results' ? 1 : 0)));
  if (!dailyOn) return levelLabel(level, levelIndex, listNow());
  const n = level.name ?? { zh: level.id, en: level.id };
  return { zh: `📅 ${n.zh}`, en: `📅 ${n.en}` };
}
/** 正在闯今天的每日一关（怎么进的这关都算）。 */
const dailyNow = (): boolean => !partyOn && mode === 'climb' && level.id === daily.id;
/** 回到带来的自制关（闯关；正在比谁先就留着）。 */
function startCustom(): void {
  if (phase !== 'lobby' || !custom || customOn) return;
  levelIndexOf.set(slot(), levelIndex);
  customOn = true;
  dailyOn = false;
  holidayOn = false;
  if (mode !== 'race') mode = 'climb';
  levelIndexOf.set(slot(), 0);
  relist(true);
}
function startDaily(): void {
  if (phase !== 'lobby' || dailyOn) return;
  levelIndexOf.set(slot(), levelIndex);
  dailyFrom = { mode, side, tier, customOn, holidayOn };
  dailyOn = true;
  customOn = false;
  holidayOn = false;
  mode = 'climb';
  // 一个人来的就是一个人玩（在多人那边点进来的也一样）：和第一名的影子跑，不护送大元宝
  if (playerCount() <= 1) {
    side = 'solo';
    escortOn = false;
    track('open', whereNow(), 'hangon-daily');
  }
  tier = tierOfLevel(daily);
  levelIndexOf.set(slot(), 0);
  king.seen();
  readyDaily();
  relist(true);
}
/** 不玩每日一关了，回到原来那一串、原来那一关。 */
function leaveDaily(): void {
  if (phase !== 'lobby' || !dailyOn) return;
  dailyOn = false;
  if (dailyFrom) ({ mode, side, tier, customOn, holidayOn } = dailyFrom);
  else tier = 0;
  dailyFrom = null;
  // 地址上写着每日一关的，换回来：重开这一页不会又到它上面
  if (params.get('daily')) history.replaceState(history.state, '', '/hang-on/');
  relist(true);
}
/** 到了每日一关上：问一问今天的榜，陪练怎么爬的也先下好（第一名还空着的时候要用）。 */
function readyDaily(): void {
  void king.load();
  if (!guideRun)
    void loadGuide(daily.id).then((g) => {
      guideRun = g;
      swapMate();
    });
}
/** 这台主机在排行榜上的随机号（`hang-on:board-id`）：同一台一天一榜只留最好的一次，不给别人看。 */
const boardId = ((): string => {
  try {
    const v = localStorage.getItem('hang-on:board-id');
    if (v && /^[A-Za-z0-9]{16}$/.test(v)) return v;
  } catch {
    // 记不住就每次新的
  }
  const abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => abc[x % abc.length]).join('');
  try {
    localStorage.setItem('hang-on:board-id', id);
  } catch {
    // 同上
  }
  return id;
})();
/**
 * 追今天的第一名（12-24，src/today.ts）：一个人在每日一关上的时候，今天单人榜第一名的影子陪着跑，超过他，影子就换成自己的；
 * 还没有人上榜就由陪练带路。朋友发来的那一关（来追我）正好是今天这一关的，先追朋友。
 */
const king = new Today({
  day: today,
  level: daily.id,
  on: () => dailyOn && !partyOn && !escortOn && mode === 'climb' && playerCount() <= 1 && !tableNo && !chaser.active,
  me: () => ({ name: localOn() ? openName() : name(0), look: ownLook(), assist: assistOf(0) }),
  who: boardId,
  changed: () => {
    swapMate();
    crownNow();
    renderLobby();
    showResults();
  },
});
/** 这台设备上玩的人（电视上是那部手柄）自己的样子，没有皇冠。 */
const ownLook = (): Look => {
  const id = seatAt(0);
  return localOn() || !id ? localLook() : lockLook(link?.peers.get(id)?.look ?? lastSeen.get(id)?.look ?? DEFAULT_LOOK, gachaSet);
};
/** 陪着玩的那个影子是谁：链接带来的朋友、今天的第一名、陪练；没有是 null（和自己最快的那次跑，不算）。 */
interface Mate {
  key: string;
  name: string;
  look: Look;
  /** 几秒到顶、怎么爬的；陪练没有。 */
  run?: Run;
}
function mate(): Mate | null {
  const c = chaser.active;
  if (c) return { key: c.id, name: c.name, look: c.look, run: c };
  const r = king.rival;
  if (r) return { key: r.key, name: r.name, look: crowned(r.look), run: r };
  return king.guiding && guideRun ? { key: 'coach', name: coachName(), look: COACH_LOOK } : null;
}
/** 陪着的人换了（榜问到了、第一名换人了、陪练下好了）：大厅里重新站一站；倒数的时候换成新的影子。 */
let mateKey = '';
function swapMate(): void {
  const key = mate()?.key ?? '';
  if (key === mateKey) return;
  mateKey = key;
  if (phase === 'lobby') standUp();
  else if (phase === 'countdown' && !resetting) {
    armShadow();
    showChips();
  }
}
/** 皇冠：一个人在每日一关上、今天的第一名就是自己，头上戴着它；刚戴上的那一下响一声。 */
const crownOn = (): boolean => king.on && king.first;
let crownWas = false;
function crownNow(): void {
  const on = crownOn();
  if (on === crownWas) return;
  crownWas = on;
  syncPlayers();
  if (!on || (phase !== 'playing' && phase !== 'results')) return;
  track('set', whereNow(), 'hangon-daily');
  sfx.crowned();
  if (phase === 'playing') banner(tr('皇冠是你的了！', 'The crown is yours!'));
}
/** 到顶了：今天的每日一关就把成绩交上去（时间是模拟的秒，「慢一点」不影响）；一个人的带上这一次的影子。 */
function submitDaily(): void {
  const s = sim;
  const solo = s.players.length === 1;
  const mine = solo && localIndex() === 0;
  if (king.on) track('fill', whereNow(), 'hangon-daily');
  void king.finish(
    s,
    {
      players: s.players.length,
      seconds: Math.round(s.time * 100) / 100,
      falls: s.players.reduce((n, p) => n + p.deaths, 0),
      names: s.players.map((_, i) => (mine ? openName() : name(i))),
      ...(s.players.some((_, i) => assistOf(i)) ? { assist: true } : {}),
      ...(solo ? { look: ownLook() } : {}),
    },
    solo && lastRun?.sim === s && lastRun.run.t <= CHASE_MAX_S ? lastRun.run : null,
  );
}
/** 结算页的一行：成绩交上去了没有、排第几；没在闯每日一关是空的。 */
function dailyLine(): string {
  const r = king.result(sim);
  if (!r) return '';
  if (r.state === 'sending') return tr('每日一关：正在交成绩…', 'Daily level: sending your time…');
  if (r.state === 'refused') return tr('每日一关：这一次榜上没收', 'Daily level: the board did not take this run');
  if (r.state === 'failed' || !r.answer) return tr('每日一关：成绩没交上去（网不好），这次不算', 'Daily level: could not send your time, so this run does not count');
  const { side, rank, of, best } = r.answer;
  const solo = side === 'solo';
  const who = solo ? tr('人', 'players') : tr('队', 'teams');
  const board = solo ? tr('单人榜', 'solo board') : tr('多人榜', 'team board');
  return rank === null
    ? tr(`每日一关：今天${board}已经满 ${of} ${who}，这次没排进去`, `Daily level: the ${board} already has ${of} ${who} today and this run did not make it`)
    : tr(`每日一关：${board}第 ${rank} 名，今天一共 ${of} ${who}${best ? '' : '（今天你们还有更快的一次）'}`, `Daily level: #${rank} on the ${board}, ${of} ${who} today${best ? '' : ' (your best today is faster)'}`);
}
/** 慢一点（11-26，长辈小孩模式）：全场慢到 0.8 倍，记在这台主机上。 */
function setSlow(on: boolean): void {
  if (on === slowMode) return;
  slowMode = on;
  try {
    localStorage.setItem('hang-on:slow', on ? '1' : '0');
  } catch {
    // 记不住就记不住
  }
  renderLobby();
}
function setTeams(on: boolean): void {
  if (on === teamsOn) return;
  teamsOn = on;
  renderLobby();
  if (phase === 'lobby') void resetSim();
}

// ---------- 房间 ----------
/** 房间码、加入的地址和它的二维码（电视上一直挂着）。 */
let roomCode = '';
let joinUrl = '';
let joinQr = '';
/** 桌子带来的房、自己开着的房，只在这一页打开的时候接一次；结束以后「再开一个房间」开新的。 */
let tableTaken = false;
async function start(): Promise<void> {
  $('fatal').hidden = true;
  lastFatal = null;
  document.body.dataset.phase = phase;
  link?.close();
  const fromTable = !!tableRoom && !tableTaken;
  const had = tableTaken || chased ? null : carried(Date.now());
  tableTaken = true;
  if (fromTable && had?.c.code === tableRoom) takeUp(had.c);
  const code = fromTable && tableRoom ? tableRoom : ((had && (await ownRoom(had))) ?? (await openRoom(location.origin, { hostPlays: phoneMode })));
  roomCode = code;
  joinUrl = `${location.origin}/hang-on/r/${code}`;
  joinQr = qrSvg(`${joinUrl}?from=qr`);
  link = new HostLink(
    code,
    {
      onRoom: (r) => {
        // 桌子开的房：手机局还是电视局听房间的（桌上没大屏时开的是手机局），对不上就换过来重开这页
        if (fromTable && !!r.hostPlays !== phoneMode) {
          const q = new URLSearchParams(location.search);
          q.set('phone', r.hostPlays ? '1' : '0');
          location.replace(`${location.pathname}?${q.toString()}`);
          return;
        }
        room = r;
        if (left && cameBack(r)) return;
        if (recalled && r.phase !== 'lobby' && r.phase !== 'ended') return;
        recalled = false;
        if (r.phase !== phase) onPhase(r.phase);
        syncPlayers();
        renderLobby();
        renderNote();
        noteAudience(r);
      },
      onPeers: () => {
        // 手机局：有人（重新）连上或换了路，马上补一份样子名单，别等下一个 2 秒；菜单也是
        castDirty = true;
        menuDirty = true;
        renderLobby();
      },
      onLook: () => {
        syncPlayers();
        renderLobby();
      },
      onItem: () => {
        syncPlayers();
        renderLobby();
      },
      onAssist: () => {
        syncPlayers();
        renderLobby();
      },
      onEmote: (peer, e) => {
        const i = order.indexOf(peer.seat);
        if (i >= 0) emoteFrom(i, e);
      },
      onFart: (peer) => {
        const i = order.indexOf(peer.seat);
        if (i >= 0) fartFrom(i);
      },
      onAchvHave: (peer, ids) => {
        // 手机上记着的加进来（这一场拿到、还没传到的也留着）
        const have = haveOf(peer.seat);
        for (const id of ids) have.add(id);
      },
      onCmd: (_peer, c) => runCmd(c),
      onCrowd: (id, c) => onCrowd(id, c),
      onFatal: (key) => fatal(key),
      onSocket: (open) => {
        socketDown = !open;
        renderNote();
        renderLobby();
      },
    },
    location.origin,
    hostKey(code),
  );
  link.forceRelay = forceRelay;
  renderLobby();
}

// ---------- 主人出去再回来（12-31，src/host/carry.ts） ----------
/** 自己开着的房间还在：回去。没了就擦掉，开新的。 */
async function ownRoom(had: { c: Carry; mine: boolean }): Promise<string | null> {
  if (!mayTake(had, { phone: phoneMode, search: location.search })) return null;
  const { code } = had.c;
  try {
    const r = await fetch(`/hang-on/api/rooms/${code}`, { cache: 'no-store' });
    if (r.ok && stillOurs((await r.json()) as { exists?: unknown }, had.mine)) {
      takeUp(had.c);
      return code;
    }
    dropCarry(code);
  } catch {
    // 没问到：照常开新的
  }
  return null;
}
/** 大厅里选着的、派对夜的账、红包雨以前在玩什么，照记着的摆回去。 */
function takeUp(c: Carry): void {
  const p = c.pick;
  mode = p.mode;
  teamsOn = p.teams;
  side = p.side;
  sideAuto = p.auto;
  tier = p.tier;
  dailyOn = p.daily && c.day === today;
  customOn = p.custom && !!custom;
  holidayOn = p.holiday && !!fest;
  escortOn = p.escort;
  lobbyPlayers = p.n;
  rainFrom = c.rain ?? null;
  if (c.party) {
    party = Party.back(c.party);
    partyOn = c.party.on;
    partyFrom = c.party.from;
    partyLead = leaders(party);
  }
  if (partyOn) level = levelById(p.level) ?? level;
  const list = listNow();
  levelIndex = Math.max(0, list.findIndex((l) => l.id === p.level));
  level = list[levelIndex] ?? level;
  left = c;
}
/**
 * 房间说了现在到哪一步。在大厅的就在大厅；一局玩到一半、正倒数着的：这一局的场面没了，朋友还在就把这一关重新倒数一次，
 * 一个人的回大厅等他自己按（重新打开的页面，手指点过一下才有声音）；在结算的回大厅。
 * 叫房间换了步的话是 true：等它说换好了再往下。
 */
function cameBack(r: RoomView): boolean {
  const c = left;
  left = null;
  if (!c || r.phase === 'lobby' || r.phase === 'ended') return false;
  recalled = true;
  link?.act({ type: 'LOBBY' });
  onPhase('lobby');
  syncPlayers();
  const n = playerCount();
  if (r.phase !== 'results' && r.seats.some((s) => s.connected) && n >= leastNow() && n <= maxPlayers(side)) {
    goldLeft = c.gold;
    link?.act({ type: 'START' });
  }
  return true;
}
let carryAt = 0;
/** 记一份：平常几秒一次，换了一步、切出去的那一下马上记。追别人影子的那一页是一个人跑一趟，不记。 */
function keepCarry(force = false): void {
  const now = performance.now();
  if (!link || !room || left || lastFatal || gone || phase === 'ended' || chased || (!force && now - carryAt < CARRY_MS)) return;
  carryAt = now;
  const byKey = (of: readonly number[]): Record<string, number> => Object.fromEntries(order.map((k, i) => [k, of[i] ?? 0]));
  putCarry({
    v: 1,
    code: link.code,
    phone: phoneMode,
    ...(tableNo ? { table: true as const } : {}),
    search: location.search,
    at: Date.now(),
    others: room.seats.length > 0 || !!room.audience?.length,
    day: today,
    pick: { mode, teams: teamsOn, side, auto: sideAuto, tier, daily: dailyOn, custom: customOn, holiday: holidayOn, escort: escortOn, level: level.id, n: lobbyPlayers },
    ...(party ? { party: { ...party.keep(), on: partyOn, from: partyFrom } } : {}),
    ...(rainFrom ? { rain: rainFrom } : {}),
    ...(mode === 'gold' && !partyOn && phase === 'playing' ? { gold: { round: goldRound, time: goldPast.time, wins: byKey(roundWins), deaths: byKey(goldPast.deaths) } } : {}),
  });
}
const CARRY_MS = 4000;
/** 主人按了左上角的大厅：正往首页走。 */
let gone = false;
for (const type of ['pagehide', 'visibilitychange'] as const) (type === 'pagehide' ? window : document).addEventListener(type, () => keepCarry(true));
/** 房间跟着关，别人的手机马上知道，不用干等。 */
function leaveForGood(): void {
  if (gone) return;
  gone = true;
  if (link) {
    link.act({ type: 'END' });
    dropCarry(link.code);
  }
  setTimeout(() => location.assign('/'), link ? 300 : 0);
}

let socketDown = false;
/** 底下那一条：断线了说一声；电视上键盘加入以后写哪几个键。 */
function renderNote(): void {
  // 房间已经关了（fatal 那张卡在说为什么）就不再说「正在重连」
  const down = socketDown && !lastFatal;
  const help = keyboard && !phoneMode && phase === 'lobby';
  const el = $('note');
  el.hidden = !down && !help;
  el.classList.toggle('bad', down);
  el.classList.toggle('top', !down);
  if (down) el.textContent = tr('和房间的连接断了，正在重连…', 'Lost the room connection. Reconnecting…');
  else if (help) el.innerHTML = tr('<kbd>W A S D</kbd> 指方向，<kbd>Q</kbd> <kbd>E</kbd> 左右手抓，<kbd>F</kbd> 道具，<kbd>R</kbd> 召唤，<kbd>Esc</kbd> 菜单', '<kbd>W A S D</kbd> aim, <kbd>Q</kbd> <kbd>E</kbd> grab, <kbd>F</kbd> item, <kbd>R</kbd> summon, <kbd>Esc</kbd> menu');
}

function fatalLine(key: FatalKey): string {
  switch (key) {
    case 'noRoom':
      return tr('房间不存在。', 'That room does not exist.');
    case 'full':
      return tr('房间满了。', 'The room is full.');
    case 'ended':
      return tr('房间已经结束。', 'The room has ended.');
    case 'kicked':
      return tr('被请出去了。', 'Removed from the room.');
    case 'hostTaken':
      return tr('这局已经在另一台设备上开着了（一局只能有一个大屏）。', 'This game is already running on another device (one big screen per game).');
    default:
      return tr('请求不对。', 'Bad request.');
  }
}

function fatal(key: FatalKey): void {
  // 自己按了大厅：正往首页走，不用再说「房间已经结束」
  if (gone) return;
  lastFatal = key;
  if (link && (key === 'ended' || key === 'noRoom')) dropCarry(link.code);
  renderNote();
  $('fatalLine').textContent = fatalLine(key);
  $('fatal').hidden = false;
  // 联机桌上：不再开新房，回桌子；这局没了（结束、房间不在）就留个记号，过一会儿自己回去
  $('reopenBtn').hidden = !!tableNo;
  $('fatalTableBtn').hidden = !tableNo;
  if (tableNo && (key === 'ended' || key === 'noRoom')) {
    const code = link?.code ?? tableRoom;
    if (code) markOver(code);
    setTimeout(() => location.assign(tableHome()), 2500);
  }
  $('countdown').hidden = true;
  $('touch').hidden = true;
  showHome();
  results.set(null);
  document.body.dataset.phase = 'ended';
  music.setPhase('off');
}
$('reopenBtn').addEventListener('click', () => void start());

// ---------- 联机桌（A15） ----------
/** 回桌子的地方：手机局是这部手机在桌上的那一页，电视局是桌子的大屏页。另一台设备占着（hostTaken）的回 `/t/`。 */
const tableHome = (): string => `/${phoneMode || lastFatal === 'hostTaken' ? 't' : 'tv'}/${tableNo ?? ''}`;
function markOver(code: string): void {
  try {
    sessionStorage.setItem(phoneMode ? 'hangon.over' : 'hangon.over.tv', code);
  } catch {
    // 没有 sessionStorage：桌子那边主人自己收桌
  }
}
/** 结束这局（END：所有手机都收到「这局结束了」、各自回桌子），留下记号，回桌子。 */
function backToTable(end: boolean): void {
  if (!tableNo) return;
  const code = link?.code ?? tableRoom;
  if (end) link?.act({ type: 'END' });
  if (code && lastFatal !== 'hostTaken') markOver(code);
  setTimeout(() => location.assign(tableHome()), end ? 400 : 0);
}
$('fatalTableBtn').addEventListener('click', () => backToTable(false));
/**
 * 桌上把这局收了（主人一个人先回了桌子，在那儿按「结束这局」）：大屏和还在这儿的手机跟着回去（host/table.ts）。
 * 五秒问一次桌子在玩什么；看着像收了，马上再问一遍才算。手机局不问：主人的手机就是主机，他按「回桌上」本来就是大家一起回。
 */
if (tableNo && !phoneMode) {
  const watch = new TableWatch();
  const playing = (name: string): boolean => !!room?.seats.some((s) => s.connected && s.name === name);
  const ask = async (): Promise<void> => {
    let wait = 5000;
    try {
      const r = await fetch(`https://rooms.changle.ca/room/${tableNo}/info`, { cache: 'no-store', credentials: 'omit' });
      const said = lastFatal || !r.ok ? 'stay' : watch.hear((await r.json()) as TableInfo, playing);
      if (said === 'go') return backToTable(true);
      if (said === 'ask') wait = 1200;
    } catch {
      // 没问到：下次再问
    }
    setTimeout(() => void ask(), wait);
  };
  setTimeout(() => void ask(), 5000);
}

// ---------- 阶段 ----------
function onPhase(next: Phase): void {
  const prev = phase;
  phase = next;
  // 这一局开始了：平常是倒数，这一页玩到一半重开的，一进来就是在玩
  const began = (next === 'countdown' || next === 'playing') && prev !== 'countdown' && prev !== 'playing';
  // 新的一局、回大厅：照座位重新排（下面要按人数摆关卡）
  if (next === 'lobby' || next === 'countdown') order = seated();
  // 精彩回放（11-26）：换阶段就不放了；新的一局重新录，一局完了收下还在录的
  endReplay();
  // 观众（11-26）：开玩就锁上押的、过一会儿开始投票；不玩了又能押，投出来的那一样不算了
  crowdPhase(next);
  if (next === 'countdown') resetHighlights();
  if (next === 'results') highlights.close();
  $('countdown').hidden = next !== 'countdown';
  if (next !== prev) closeSheets();
  if (began) guardBack();
  // 手机局：倒数和玩的时候房主的摇杆、抓键压在画面上；页面的样式（横过来的提示）按阶段走
  $('touch').hidden = !phoneMode || (next !== 'countdown' && next !== 'playing');
  document.body.dataset.phase = next;
  if (next === 'playing' && !taught()) startCoach();
  else if (next !== 'playing') coach?.close();
  castDirty = true;
  menuDirty = true;
  // 红包雨（11-26）完了回大厅：先换回闯关
  if (next === 'lobby' && mode === 'rain') endRain();
  // 派对夜回大厅：打完了就换回平常的；没打完的留着，换到该打的那一局
  if (next === 'lobby' && partyOn) {
    if (party?.done) leaveParty();
    else setRound();
  }
  if (next === 'results') {
    partyReady = performance.now() + 1200;
    // 爬完、换领奖台、皇冠落下来，一共九秒多
    if (nightAward) setTimeout(() => nightAward?.(), 9500);
  } else nightAward?.();
  holdUntil = 0;
  if (next === 'countdown') {
    partyNow.env.clear();
    partyNow.from.clear();
    partyNow.far.clear();
  }
  // 大厅里大家站在这一关的场景里动来动去（lobbyStep），开局、再来、下一关都从头摆一局新的
  if (next === 'lobby' || next === 'countdown') void resetSim();
  if (next === 'countdown') countdown();
  // 手机当大屏的不转（转了电视上就是横躺着的），竖着拿的由 ui/upright.ts 管
  if (began && phoneMode) rotation.play();
  // 派对夜一晚只数一次（第一局）
  if (next === 'countdown' && !(partyOn && party?.at)) track(prev === 'results' && !freshLevel ? 'again' : 'start', whereNow(), partyOn ? 'hangon-party' : chaser.active ? 'hangon-chase' : king.on ? 'hangon-daily' : 'hangon');
  // 来追我：回到大厅，问问自己发出去的影子有没有人来追过；今天的第一名换人了没有
  if (next === 'lobby' && !tableNo) {
    void chaser.check();
    // 刚才没交上去的（网断了）先再交一次
    void king.retry().then(() => king.load());
  }
  if (next === 'countdown' && king.on) void king.load();
  if (next === 'countdown') freshLevel = false;
  showResults();
  showHome();
  renderNote();
  // 背景音乐：大厅、结算轻轻放，倒数从头起，玩的时候跟着紧张走
  if (next === 'countdown' && mode === 'gold') {
    goldRound = 1;
    roundWins = Array.from({ length: Math.max(1, playerCount()) }, () => 0);
    goldPast = { time: 0, deaths: [] };
    if (goldLeft) {
      const g = goldLeft;
      goldRound = g.round;
      roundWins = order.map((k) => g.wins[k] ?? 0);
      goldPast = { time: g.time, deaths: order.map((k) => g.deaths[k] ?? 0) };
    }
    goldLeft = undefined;
  }
  if (next === 'countdown') {
    syncMusic();
    tension.reset(0.3);
    timeTarget = partyOn ? limitNow() : goalTargets(level, Math.max(1, playerCount())).find((g) => g.key === 'time')?.target;
  }
  if (next === 'lobby' || next === 'countdown' || next === 'playing' || next === 'results') music.setPhase(next);
  keepCarry(true);
}

/** 倒数时底下写的几句：派对夜写怎么记分、谁领先；追着谁就写他几秒；平常写三颗星怎么拿。 */
function showChips(): void {
  const rival = chaser.active;
  const day = king.view();
  const chips = partyOn && party ? countChips(party.view()) : rival ? [chaseChip(rival)] : day ? [todayChip(day)] : goalTexts().map((t) => h('span', {}, star(true), t));
  $('countGoals').hidden = !chips.length;
  $('countGoals').replaceChildren(...chips);
}
/** 换过关了：下一次开局算新的一局，不算「再来一局」（只管计数）。 */
let freshLevel = true;
const whereNow = (): Where => (!phoneMode ? 'tv' : playerCount() > 1 ? 'net' : 'one');
let countTimer: ReturnType<typeof setInterval> | null = null;
function countdown(): void {
  let n = 3;
  // 开局镜头从终点扫回起点（A8）
  stage.intro(2.6);
  lastGoals = null;
  hitCount($('countNum'), n);
  setRich($('countLevel'), countLabel());
  const kind = partyKind();
  $('countTeach').textContent = kind ? pickLang(kindHow(kind)) : mode === 'climb' || mode === 'team' ? pickLang(teachText(level)) : pickLang(modeHintText(mode, teamsOn));
  showChips();
  sfx.refresh();
  sfx.countdown(n);
  if (countTimer) clearInterval(countTimer);
  countTimer = setInterval(() => {
    n--;
    sfx.countdown(n);
    if (n <= 0) {
      if (countTimer) clearInterval(countTimer);
      countTimer = null;
      link?.act({ type: 'PLAY' });
      return;
    }
    hitCount($('countNum'), n);
  }, 1000);
}

function name(i: number): string {
  return playerNames()[i] || `P${i + 1}`;
}
/** 倒数时写的：不是闯关就带上玩法，分难度的带上难度；每日一关就写每日一关。 */
function countLabel(): string {
  if (partyOn) return pickLang(titleNow());
  if (dailyOn) return `${tr('每日一关', 'Daily level')} · ${pickLang(level.name ?? { zh: level.id, en: level.id })}`;
  const pre = [mode === 'climb' ? '' : modeName(mode), holidayOn ? tr('节日', 'Holiday') : tiered(mode) ? tierName(tier) : ''].filter(Boolean);
  return [...pre, pickLang(titleNow())].join(' · ');
}

/** 这一局的小目标和红包（A9b）：到顶那一下算好、记下，结算页和发给手机的结算都用它；开新的一局清掉。 */
let lastGoals: { goals: Goal[]; envelopes: NonNullable<Results['envelopes']> } | null = null;
/** 结算的数：玩的那一局的，加上小目标；抢金元宝加上这一场每个人赢了几局。 */
function fullResults(): Results {
  return {
    ...resultsOf(sim),
    ...(lastGoals ? { goals: lastGoals.goals, envelopes: lastGoals.envelopes } : {}),
    ...(sim.rules.mode === 'gold' ? (partyOn ? { rounds: sim.players.map((_, i) => (sim.winners.includes(i) ? 1 : 0)) } : goldTotals()) : {}),
    ...(sim.escort ? { escort: sim.escort.done } : {}),
  };
}

/** 抢金元宝每个人赢了几局（半路进来的人从 0 算）。 */
const goldWins = (): number[] => sim.players.map((_, i) => roundWins[i] ?? 0);

/** 抢金元宝的结算：每个人赢了几局，整场用了多久、每个人一共摔了几次。 */
function goldTotals(): Pick<Results, 'rounds' | 'time' | 'deaths'> {
  return {
    rounds: goldWins(),
    time: Math.round((goldPast.time + sim.time) * 100) / 100,
    deaths: sim.players.map((p, i) => p.deaths + (goldPast.deaths[i] ?? 0)),
  };
}

/**
 * 端托盘（后厨，A10）：大家都到终点了、托盘还没端到，过几秒提醒一次（不然大家站在终点不知道为什么不过关）。
 */
let trayHintAt = 0;
function trayHint(now: number): void {
  const tray = sim.tray;
  if (!tray || tray.home || sim.won || phase !== 'playing' || now - trayHintAt < 5000) return;
  const g = sim.level.goal;
  const allIn = sim.players.length > 0 && sim.players.every((p) => !p.dead && p.body.x > g.x && p.body.x < g.x + g.w && p.body.y > g.y && p.body.y < g.y + g.h);
  if (!allIn) return;
  trayHintAt = now;
  banner(tr('点心还没端到，回去把托盘端过来', "The dim sum isn't here yet. Go back for the tray"), 'bad');
}

/** 抢金元宝的比分：「阿一 2 · 阿二 1」。 */
function goldScore(): string {
  return goldWins()
    .map((n, i) => `${name(i)} ${n}`)
    .join(' · ');
}

/**
 * 抢金元宝（A9d）：有人赢了一局。先赢 CFG.goldRounds 局的赢这一场（庆祝一下再出结算页）；
 * 还没有就过两秒换下一张场地（几张轮着来，从大厅选的那张开始），接着下一局（房间还在玩，不用再倒数）。
 */
function goldWin(w: number | undefined): void {
  if (w === undefined) return;
  award(roundNow().onWin([w], roundEnd()));
  roundWins[w] = (roundWins[w] ?? 0) + 1;
  castDirty = true;
  const done = (roundWins[w] ?? 0) >= CFG.goldRounds;
  const won = sim;
  if (done) {
    music.win();
    banner(tr(`${name(w)} 赢了这一场！`, `${name(w)} wins the match!`));
    setTimeout(() => {
      if (sim === won && phase === 'playing') link?.act({ type: 'FINISH' });
    }, 2600);
    return;
  }
  // 这一局用的时间和摔的次数先记下，下一局重摆场地就没了
  goldPast.time += sim.time;
  sim.players.forEach((p, i) => (goldPast.deaths[i] = (goldPast.deaths[i] ?? 0) + p.deaths));
  music.flourish();
  banner(tr(`${name(w)} 拿下第 ${goldRound} 局　${goldScore()}`, `${name(w)} takes round ${goldRound}   ${goldScore()}`));
  setTimeout(() => {
    if (sim !== won || phase !== 'playing') return;
    goldRound++;
    const list = listNow();
    if (list.length > 1) {
      levelIndex = (levelIndex + 1) % list.length;
      level = list[levelIndex] as Level;
      menuDirty = true;
      // 换了世界就换曲子（下一小节换过去）
      syncMusic();
    }
    void resetSim().then(() => banner(tr(`第 ${goldRound} 局`, `Round ${goldRound}`)));
  }, 2000);
}
function setShadow(on: boolean): void {
  shadowOn = on;
  try {
    localStorage.setItem('hang-on:shadow', on ? '1' : '0');
  } catch {
    // 记不住就记不住
  }
}
/** 新的一局摆好了：一个人闯关就开始记，有自己最快的那一次就拿出来。护送大元宝慢得多，不比；自制关不记。 */
function armShadow(): void {
  recorder = null;
  shadow = null;
  bestWas = null;
  ghostOf = null;
  ghostHome = false;
  warming = false;
  guide = null;
  const solo = sim.rules.mode === 'climb' && sim.players.length === 1 && !sim.escort && !isCustom(sim.level);
  // 卡住了叫得到陪练（teacher.ts）：真开局了才去下这一关的示范
  if (teacher.lesson) closeLesson();
  teacher.arm(solo && alone() && !sim.level.arena && (phase === 'countdown' || phase === 'playing') ? sim.level : null);
  if (!solo) return;
  recorder = new Recorder();
  const best = bestRun(sim.level);
  bestWas = best?.t ?? null;
  // 来追我、今天的第一名：跑在旁边的是他的影子（关着「影子」也放，这一局就是来追他的）；关卡改过了就只比时间。
  // 陪练：在前面带路，不比快慢
  const m = mate();
  if (m) {
    ghostOf = { name: m.name, look: m.look, ...(m.run ? { t: m.run.t } : {}) };
    warming = phase === 'countdown' && localOn() && !taught();
    if (warming) ghostSpot = waitSpot(sim.level, wayIn(sim.level));
    else if (m.run) shadow = m.run.v === stamp(sim.level) ? new Shadow(m.run) : null;
    else if (guideRun?.v === stamp(sim.level)) guide = new Guide(guideRun, sim.level, stage.reduced);
  } else if (best && shadowOn) shadow = new Shadow(best);
}
/** 到检查点：横幅后面跟一句比那一次快几秒（绿的）、慢几秒（红的）。 */
function checkpointBanner(index: number): void {
  banner(tr('检查点 ✓', 'Checkpoint ✓'));
  const then = shadow?.cp[index];
  if (then === undefined) return;
  const d = Math.round((sim.time - then) * 10) / 10;
  const text = d === 0 ? tr('一样快', 'Level') : d < 0 ? tr(`快 ${(-d).toFixed(1)} 秒`, `${(-d).toFixed(1)} s ahead`) : tr(`慢 ${d.toFixed(1)} 秒`, `${d.toFixed(1)} s behind`);
  $('banner').append(h('span', { class: d > 0 ? 'vs behind' : 'vs', text }));
}
/** 闯关、大团队：到顶了，算这一局的小目标、记下拿到的星和红包。 */
function scoreGoals(): void {
  if (sim.rules.mode !== 'climb' && sim.rules.mode !== 'team') return;
  // 派对夜时间到了、没到顶
  if (sim.late) return;
  // 自制关（11-26）：没有星、没有红包
  if (isCustom(sim.level)) return;
  if (teacher.called) track('set', whereNow(), 'hangon-coach');
  const got = sim.envelopes.flatMap((e, k) => (e.got ? [k] : []));
  const goals = goalsOf(sim.level, sim.players.length, { time: sim.time, deaths: sim.players.map((p) => p.deaths), envelopes: got.length });
  const rec = record(sim.level.id, goals, got);
  if (recorder) {
    const run: Run = { ...recorder.done(sim.time, stamp(sim.level)), ...(assistOf(0) ? { easy: true as const } : {}) };
    lastRun = { sim, run };
    keepRun(sim.level.id, run, Date.now());
    if (chaser.rival) track('fill', whereNow(), 'hangon-chase');
    void chaser.finish(sim, run.t);
  }
  recorder = null;
  lastGoals = { goals: rec.goals, envelopes: { got: got.length, of: sim.envelopes.length, fresh: rec.newEnvelopes, total: envelopeTotal() } };
  menuDirty = true;
}
/** 倒数时写的这一关三颗星怎么拿（闯关、大团队）。 */
function goalTexts(): string[] {
  if (mode !== 'climb' && mode !== 'team') return [];
  return goalTargets(sim.level, playerCount()).map((g) => goalText(g.key, g.target));
}

/** 结算那一块：不在结算、正在放回放就收着。 */
function showResults(): void {
  if (phase !== 'results' || replay || !link) {
    results.set(null);
    return;
  }
  const hl = highlights.best;
  const cv = chaser.view(sim);
  const day = king.view(sim);
  results.set({
    r: fullResults(),
    people: sim.players.map((p, i) => ({ name: (cv || day) && i === localIndex() ? openName() : name(i), color: p.color, look: playerLook(i), ...(i === localIndex() ? { me: true } : {}) })),
    ...(level.par ? { par: level.par.seconds } : {}),
    ...(bestWas !== null && sim.rules.mode === 'climb' && sim.players.length === 1 ? { best: bestWas } : {}),
    level: countLabel(),
    hasNext: hasNext(),
    ...(rainReady() ? { rain: true } : {}),
    // 精彩回放（11-26）：这一局录下了一段才有
    ...(hl ? { replay: { zh: hl.moment.zh, en: hl.moment.en } } : {}),
    ...(dailyLine() ? { daily: dailyLine(), board: king.result(sim)?.state !== 'failed' } : {}),
    ...(day ? { today: day } : {}),
    ...(crowdLine() ? { crowd: crowdLine() } : {}),
    ...(cv ? { chase: cv } : {}),
    ...(toSend() ? { canChase: true } : {}),
    ...(partyOn && party ? { party: partyMenu() as PartyView, ...(localOn() ? { me: 'local' } : {}), ...(phoneMode ? {} : { code: link.code }) } : {}),
  });
}
/** 晒一下：这一局的图（图和画图的东西用到才下）。 */
function openMyCard(m: ResultsModel): void {
  const night = m.party;
  if (night) return withShareCard((c) => c.openNight(c.nightOf(night, level.world ?? 'table'), whereNow(), () => undefined));
  withShareCard((c) => c.openCard(c.cardOf(m, { photo: stage.photo, menu: menuFor(), world: level.fest === 'xmas' ? 'xmas' : (level.world ?? 'table') }), whereNow(), () => undefined));
}
// ---------------------------------------------------------------- 来追我（12-24，src/chase.ts、src/host/chaser.ts）
/** 起过的名字；没起过是空的。 */
const named = (): string => stored('hang-on:name', (v) => v.trim().slice(0, 12)) || '';
/** 给外人看的名字。 */
const openName = (): string => named() || guest;
function setMyName(n: string): void {
  try {
    localStorage.setItem('hang-on:name', n);
  } catch {
    // 记不住就记不住
  }
  syncPlayers();
  renderLobby();
}
const chaser = new Chaser(chased, {
  version: (id) => {
    const l = [...LEVELS, ...FEST_LEVELS].find((x) => x.id === id);
    return l ? stamp(forPlayers(l, 1)) : '';
  },
  solo: (id) => !partyOn && !customOn && !escortOn && mode === 'climb' && level.id === id && playerCount() <= 1 && !tableNo,
  me: () => ({ name: localOn() ? openName() : name(0), look: playerCount() ? playerLook(0) : localLook(), assist: assistOf(0) }),
  who: boardId,
  lang: getLang,
  changed: () => {
    renderLobby();
    showResults();
  },
});
/** 刚到顶的这一局能不能发给朋友追：一个人闯的、记下来了、没长到放不下。发的是自己最快的那一次。 */
function toSend(): Run | null {
  if (phase !== 'results' || lastRun?.sim !== sim || sim.players.length !== 1 || localIndex() !== 0) return null;
  const run = bestRun(sim.level) ?? lastRun.run;
  return run.t <= CHASE_MAX_S ? run : null;
}
/** 「让朋友来追」「回敬他」：没起过名字的先问一句，然后放影子、画图、发链接。 */
function sendChase(): void {
  const run = toSend();
  if (!run) return;
  const c = chaser.active;
  const now = lastRun?.run.t ?? run.t;
  const beat = c && outcomeOf(run.t, c.t) === 'won' && chaser.view()?.own !== true ? c.name : undefined;
  const l = sim.level;
  const title = pickLang(titleNow()).replace(/^📅 /, '');
  const go = (): void =>
    withChaseCard((m) =>
      m.openChaseCard(
        { name: openName(), look: localLook(), color: PLAYER_COLORS[localColor()] ?? '#F28CA6', t: run.t, level: title, world: l.fest === 'xmas' ? 'xmas' : (l.world ?? 'table'), ...(beat ? { beat } : {}) },
        {
          link: () => chaser.link(l.id, run, beat),
          sent: () => {
            track('share', whereNow(), 'hangon-chase');
            if (c) track('set', whereNow(), 'hangon-chase');
          },
          ...(run.t < now ? { extra: tr(`发的是你最快的那次：${chaseClock(run.t)}`, `This is your best run: ${chaseClock(run.t)}`) } : {}),
          onClose: () => undefined,
        },
      ),
    );
  if (named()) return go();
  openNamer({
    name: '',
    given: guest,
    look: localLook(),
    color: PLAYER_COLORS[localColor()] ?? '#F28CA6',
    line: tr('朋友一眼看出是你：写个他认得的名字', 'Pick a name your friends will recognize'),
    ok: tr('好了，去发', 'Next'),
    done: (n) => {
      setMyName(n);
      go();
    },
  });
}
/** 追完在榜上改名字：同一份成绩用新名字再交一次。 */
function renameMe(): void {
  openNamer({
    name: named(),
    given: guest,
    look: localLook(),
    color: PLAYER_COLORS[localColor()] ?? '#F28CA6',
    line: tr('榜上写的就是这个名字', 'This is the name on the list'),
    ok: tr('就叫这个', 'Use this name'),
    done: (n) => {
      setMyName(n);
      showResults();
      if (chaser.active) void chaser.again();
      void king.rename();
    },
  });
}
/** 「谁追过」：大厅的卡片点开的。 */
function chaseBoard(): void {
  const c = chaser.active;
  const v = chaser.view();
  openChaseBoard({
    view: () => chaser.view(),
    level: () => pickLang(titleNow()),
    ...(c && v?.own ? { again: () => resend(c.id, v, c.level) } : {}),
    leave: leaveChase,
    onClose: () => undefined,
  });
}
/** 自己发出去过的那条再发给别人：图重画一张，链接还是那一条。 */
function resend(id: string, v: ChaseView, levelId: string): void {
  const l = levelById(levelId);
  if (!l) return;
  withChaseCard((m) =>
    m.openChaseCard(
      { name: v.name, look: v.look, color: PLAYER_COLORS[localColor()] ?? '#F28CA6', t: v.t, level: pickLang(l.name ?? { zh: l.id, en: l.id }), world: l.fest === 'xmas' ? 'xmas' : (l.world ?? 'table') },
      { link: () => Promise.resolve(linksOf(id)), sent: () => track('share', whereNow(), 'hangon-chase'), onClose: () => undefined },
    ),
  );
}
/** 去那一关，一个人闯（被人追上了，去追回来）。 */
function goLevel(id: string): void {
  const l = LEVELS.find((x) => x.id === id);
  if (!l || phase !== 'lobby') return;
  if (partyOn) setParty(false, true);
  levelIndexOf.set(slot(), levelIndex);
  dailyOn = customOn = holidayOn = escortOn = false;
  mode = 'climb';
  side = 'solo';
  tier = tierOfLevel(l);
  levelIndexOf.set(slot(), Math.max(0, listNow().findIndex((x) => x.id === id)));
  relist(true);
}
/** 不追了：换回平常的大厅，还停在这一关；地址也换回来，重开这一页不会又回到追他。 */
function leaveChase(): void {
  chaser.leave();
  history.replaceState(history.state, '', '/hang-on/');
  document.title = '抓紧了 · Hang On';
  if (phase === 'lobby') void resetSim();
}
/** 「有人来追过你」：看看是谁，看完就收起来。 */
function chaseNews(): void {
  const n = chaser.news;
  if (!n) return;
  chaser.read();
  const l = levelById(n.level);
  openChaseBoard({
    view: () => n.view,
    level: () => (l ? pickLang(l.name ?? { zh: l.id, en: l.id }) : ''),
    ...(localOn() && playerCount() <= 1 && LEVELS.some((x) => x.id === n.level) ? { run: () => goLevel(n.level) } : {}),
    again: () => resend(n.id, n.view, n.level),
    onClose: () => undefined,
  });
}
/** 下一关：红包雨下完了先换回闯关。 */
function playNext(): void {
  if (partyOn) return nextParty();
  if (mode === 'rain') endRain();
  goNext();
  freshLevel = true;
  link?.act({ type: 'START' });
}

function startGame(): void {
  if (!canStart()) return;
  // 手机局、触屏开的电视局：这一下点击正好用来全屏、横过来、不让屏幕睡着（浏览器只在点击里给）
  if (phoneMode || touchHost) void phoneScreen();
  link?.act({ type: 'START' });
}
$('replaySkip').addEventListener('click', endReplay);
// 表情、放屁（11-25）：这台设备上玩的人（手机局的房主、电视局里键盘加入的）点右上角的笑脸；键盘按 P 放屁
const sayMine = { host: $('frame'), say: (e: EmoteId): void => void (localIndex() >= 0 && emoteFrom(localIndex(), e)), toot: (): void => void (localIndex() >= 0 && fartFrom(localIndex())), color: (): string => sim.players[localIndex()]?.color ?? '' };
const emotes = emotePicker(hud.emote, sayMine);
/** 有鼠标的多半是电脑，也就有键盘；电视、平板没有。 */
const mouse = matchMedia('(any-hover: hover) and (any-pointer: fine)');
function toggleKeyboard(): void {
  keyboard = !keyboard;
  hud.emote.hidden = !localOn();
  renderNote();
  syncPlayers();
  renderLobby();
}
/** 触屏设备在两种局之间换（猜错了的时候，比如平板）：换了就重新开房。 */
function swapKind(): void {
  const q = new URLSearchParams(location.search);
  q.set('phone', phoneMode ? '0' : '1');
  location.search = q.toString();
}

// ---------- 关卡 ----------
function pickLevel(i: number): void {
  const list = listNow();
  if (!list.length) return;
  levelIndex = Math.max(0, Math.min(list.length - 1, i));
  level = list[levelIndex] as Level;
  freshLevel = true;
  renderLobby();
  if (phase === 'lobby') {
    syncMusic();
    void resetSim();
  }
}
/** 画面跟着物理那一版关卡走（按人数摆的；没有人数范围的关每次都是同一个对象，不重画）。 */
function syncStageLevel(): void {
  if (stageLevel === sim.level) return;
  stageLevel = sim.level;
  stage.setLevel(sim.level);
}

// ---------- 玩家 ----------
function playerCount(): number {
  return order.length;
}
function playerNames(): string[] {
  return order.map((id) => (id === LOCAL ? localName() : (link?.peers.get(id)?.name ?? lastSeen.get(id)?.name ?? '')));
}
function playerLook(i: number): Look {
  if (i === localIndex()) return dress(i, localLook());
  const id = seatAt(i);
  return dress(i, lockLook((id && (link?.peers.get(id)?.look ?? lastSeen.get(id)?.look)) || DEFAULT_LOOK, gachaSet));
}
/**
 * 派对夜：皇冠只给领先的人戴，大家都看得见该盯着谁；自己选了皇冠的，没领先（第一局谁都没领先）就先摘下来。
 * 每日一关（12-24）也一样：今天的第一名就是自己才戴着，不是的摘下来。
 */
function dress(i: number, look: Look): Look {
  if (king.on && i === 0) return crownOn() ? crowned(look) : bare(look);
  if (!partyOn || phase === 'lobby') return look;
  if (partyLead.includes(playerKey(i))) return { ...look, hat: 'crown' };
  return look.hat === 'crown' ? { ...look, hat: 'none' } : look;
}
/** 每个手柄的名字、样子：结算的时候走了的人，名单上还有他。 */
const lastSeen = new Map<string, { name: string; look: Look }>();
/** 照座位排：座位在前，这台设备上玩的人在最后。 */
const seated = (): string[] => [...(room?.seats.map((s) => s.id) ?? []), ...(localOn() ? [LOCAL] : [])];
/** 坐不住开局几秒以后进来的算半路来的。 */
const LATE_S = 3;
/** 几秒没消息就不等他了：断一下网、切出去看一眼，很快就回来的不算（手机上这一页开着就一直在说话）。 */
const AWAY_S = 6;
/** 每部手机几秒没说话了。照这台设备画过的帧攒：房主自己切出去一会儿再回来，不会把大家都当成走开了。 */
const quiet = new Map<string, { at: number; s: number }>();
function quietFor(peer: { seat: string; lastInputAt: number }, dt: number): number {
  const q = quiet.get(peer.seat);
  if (q && q.at === peer.lastInputAt) return (q.s += dt);
  quiet.set(peer.seat, { at: peer.lastInputAt, s: 0 });
  return 0;
}
/** 谁走开了、谁回来了：过关不等他，头顶的名字后面写着；一起闯关的时候出一条横幅。 */
function noteAway(i: number, away: boolean): void {
  sim.setAway(i, away);
  const p = sim.players[i];
  if (p) stage.setPlayerStyle(i, { name: tagName(i, name(i)), color: p.color, look: playerLook(i) });
  castDirty = true;
  if (phase !== 'playing' || sim.won || (sim.rules.mode !== 'climb' && sim.rules.mode !== 'team')) return;
  showNow({ type: 'away', player: i, on: away });
  if (away) banner(awayText(name(i) || `P${i + 1}`));
}
/** 玩到一半，名单上少了第 i 个人：他的身体、比分收掉，后面的人往前挪一个号。 */
function dropBody(i: number): void {
  order.splice(i, 1);
  sim.dropPlayer(i);
  stage.dropPlayer(i);
  roundWins.splice(i, 1);
  goldPast.deaths.splice(i, 1);
  // 号变了：这一局的成就账、录下来的精彩回放都是照老的号记的
  achvRound = null;
  highlights.reset();
}
/** 大厅里座位变了就重排玩家；玩的时候只跟着座位的来去增减（谁都不换身体），颜色跟座位走。 */
function syncPlayers(): void {
  const now = seated();
  if (phase === 'lobby') order = now;
  else {
    // 结算的时候走的先留着：标题、名次说的是刚打完的那一局
    if (phase !== 'results') for (let i = order.length - 1; i >= 0; i--) if (!now.includes(order[i] as string)) dropBody(i);
    for (const k of now) if (!order.includes(k)) order.push(k);
  }
  const n = playerCount();
  if (phase === 'lobby' && lobbyPlayers !== n) {
    lobbyPlayers = n;
    const list = listNow();
    const same = list.indexOf(level);
    levelIndex = same >= 0 ? same : 0;
    level = list[levelIndex] ?? level;
    renderLobby();
  }
  // 大厅里人数变了：关卡按新人数重摆（有人数范围的关缝会变宽），玩的时候中途进来的不重摆
  if (phase === 'lobby' && (sim.layoutFor !== n || sim.level.id !== level.id) && !resetting) {
    void resetSim();
    return;
  }
  const had = sim.players.length;
  if (had !== n) sim.setPlayers(n);
  // 坐不住打到一半才进来的：这一局先看着，下一局上（刚开局那几秒还来得及）
  if (phase === 'playing' && sim.rules.mode === 'last' && sim.time > LATE_S)
    for (let i = had; i < n; i++) {
      sim.sitOut(i);
      showNow({ type: 'sit', player: i });
      banner(sitText(name(i) || `P${i + 1}`));
    }
  stage.syncPlayers(sim);
  stage.hostAt = localOn() ? localIndex() : null;
  order.forEach((id, i) => {
    const p = sim.players[i];
    const peer = link?.peers.get(id);
    if (!p || !peer) return;
    lastSeen.set(id, { name: peer.name, look: peer.look ?? DEFAULT_LOOK });
    p.color = PLAYER_COLORS[peer.color] ?? p.color;
    sim.setItem(i, peer.item);
    sim.setAssist(i, peer.assist);
    // 扭蛋机里的没在这台设备上扭到的，画默认的（11-25）
    const look = dress(i, lockLook(peer.look ?? DEFAULT_LOOK, gachaSet));
    stage.setPlayerStyle(i, { name: tagName(i, peer.name), color: p.color, look });
    sfx.setVoice(i, look.voice);
  });
  if (localOn()) {
    const i = localIndex();
    const p = sim.players[i];
    if (p) {
      p.color = PLAYER_COLORS[localColor()] ?? p.color;
      sim.setItem(i, localItem());
      sim.setAssist(i, localAssist());
      stage.setPlayerStyle(i, { name: tagName(i, localName()), color: p.color, look: dress(i, localLook()) });
      sfx.setVoice(i, localLook().voice);
    }
  }
  // 派对夜的账对一遍人：新来的、走了的、换了名字样子的；记分板开着就跟着改
  if (partyOn && party) {
    party.seat(partyPeople());
    if (phase === 'results') showResults();
  }
  castDirty = true;
  menuDirty = true;
}
let resetting = false;
/** 重开这一关：按现在的人数摆关卡、放人。 */
let resetGen = 0;
async function resetSim(): Promise<void> {
  // 连着好几下（换玩法、换分队、有人进来）：只留最后一次的，每个旧的局面只释放一次
  const gen = ++resetGen;
  resetting = true;
  let next: Sim;
  try {
    next = await newSim(level, playerCount(), phase === 'lobby' ? { ...rules(), helper: false } : rules());
  } finally {
    if (gen === resetGen) resetting = false;
  }
  if (gen !== resetGen) {
    next.destroy();
    return;
  }
  const old = sim;
  sim = next;
  old.destroy();
  // 新的一局照座位重新排（抢元宝换场地的时候还在玩，不重排：赢了几局是照这个号记的）
  if (phase === 'countdown') order = seated();
  syncStageLevel();
  stage.reset();
  syncPlayers();
  armShadow();
  if (phase === 'lobby') {
    standUp();
    renderLobby();
  }
}
/** 大厅里已经站着的人；不在里面的是刚进来的，从上面掉下来。 */
let stood = new Set<string>();
let spots: { x: number; y: number }[] = [];
/** 来追我：他的影子站着等的时候站哪儿：大厅里、教新来的人的时候（没在追、站不开是 null）。 */
let ghostSpot: { x: number; y: number } | null = null;
function standUp(): void {
  const who = sim.players.map((_, i) => playerKey(i));
  mateKey = mate()?.key ?? '';
  // 榜还没问到的时候先照两个人站开，问到了他就站进来，不用挪地方
  const two = (mateKey || (king.on && king.waiting)) && who.length === 1 ? besideSpots(level) : null;
  ghostSpot = two?.ghost ?? null;
  spots = two ? [two.me] : standSpots(level, who.length);
  who.forEach((id, i) => {
    const p = spots[i];
    if (p) sim.teleport(i, p.x, !stage.reduced && !stood.has(id) && clearAbove(level, p) ? p.y - DROP : p.y);
  });
  stood = new Set(who);
}

// ---------- 横幅 ----------
let bannerTimer: ReturnType<typeof setTimeout> | null = null;
function banner(text: string, kind: 'bad' | 'good' = 'good'): void {
  const el = $('banner');
  setRich(el, text);
  el.className = `banner on ${kind}`;
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    el.className = 'banner';
  }, 2200);
}

// ---------- 大厅和延迟表 ----------

// ---------------------------------------------------------------- 表情（11-25）

const emoteAt = new Map<number, number>();
const fartAt = new Map<number, number>();

/** 一件不是物理的事（表情、放屁）：画面、声音，手机局跟着快照发到每部手机。 */
function showNow(ev: SimEvent): void {
  stage.handleEvents(sim, [ev]);
  sfx.handleEvents(sim, heard([ev]));
  if (phoneMode) recent.push([ev]);
}

/**
 * 第 i 个人说了一句：那个人头顶冒气泡、响一声，手机局跟着快照发到每部手机；在大厅里挂在座位卡上。
 * 同一个人太密的（手柄已经挡过一次，网络一抖两句可能挨得近）挡掉。
 */
function emoteFrom(i: number, e: EmoteId): void {
  const now = performance.now();
  if (now - (emoteAt.get(i) ?? -Infinity) < EMOTE_GAP_MS - 300) return;
  emoteAt.set(i, now);
  const p = sim.players[i];
  showNow({ type: 'emote', player: i, emote: e, x: p?.body.x ?? 0, y: p?.body.y ?? 0 });
  award(roundNow().onEmote(i));
}

/**
 * 放屁键（11-25）：第 i 个人噗一下。挑一种声音（大家听到同一种），和表情一样直接交给画面、声音和快照；
 * 大厅里座位卡上挂「💨 噗」。同一个人太密的挡掉。
 */
function fartFrom(i: number): void {
  const now = performance.now();
  if (now - (fartAt.get(i) ?? -Infinity) < FART_GAP_MS - 300) return;
  fartAt.set(i, now);
  const p = sim.players[i];
  showNow({ type: 'fart', player: i, kind: fartKind(), x: p?.body.x ?? 0, y: p?.body.y ?? 0 });
  // 成就「熏到人了」：旁边（FART_REACH 以内）有活着的别人
  const stank = !!p && sim.players.some((q, j) => j !== i && !q.dead && Math.hypot(q.body.x - p.body.x, q.body.y - p.body.y) <= FART_REACH);
  award(roundNow().onFart(i, stank));
}

// ---------------------------------------------------------------- 成就（11-25）

/** 各人有哪些：手柄按座位（连上时自己说、这一场拿到的加进去），这台设备上玩的人是 local（记在这台设备上）。 */
const achvHave = new Map<string, Set<AchvId>>();
let achvSim: Sim | null = null;
let achvRound: AchvRound | null = null;

/** 这一局的成就账（换了局面就重新记）。 */
function roundNow(): AchvRound {
  if (!achvRound || achvSim !== sim) {
    achvSim = sim;
    achvRound = new AchvRound({ mode: sim.rules.mode, tier: tierOfLevel(sim.level), long: !!sim.level.long });
  }
  return achvRound;
}

/** 到顶、赢了那一下的账。 */
function roundEnd(): Parameters<AchvRound['onWin']>[1] {
  return {
    players: sim.players.length,
    deaths: sim.players.reduce((n, p) => n + p.deaths, 0),
    envelopes: { got: sim.envelopes.filter((e) => e.got).length, of: sim.envelopes.length },
    goals: lastGoals?.goals ?? null,
    escort: !!sim.escort?.done,
  };
}

/** 第 i 个人是谁：手柄的座位，或者这台设备上玩的人（local）。 */
function achvKey(i: number): string | null {
  return order[i] ?? null;
}

function haveOf(key: string): Set<AchvId> {
  let have = achvHave.get(key);
  if (!have) {
    have = new Set(key === 'local' ? loadAchvs() : []);
    achvHave.set(key, have);
  }
  return have;
}

/**
 * 发成就：以前拿过的不报。新的：记下（手柄的告诉那部手机记，这台设备上的记在这台设备上），
 * 大屏上冒一条、响一声，手机局跟着快照发到每部手机。
 */
function award(list: readonly Award[]): void {
  // 自制关（11-26）不算成就：谁都能做一关出生点挨着终点的
  if (isCustom(sim.level)) return;
  const fresh: { name: string; id: AchvId }[] = [];
  for (const a of list) {
    const key = achvKey(a.player);
    if (!key) continue;
    const have = haveOf(key);
    if (have.has(a.id)) continue;
    have.add(a.id);
    if (key === 'local') {
      saveAchvs(have);
  if (phase === 'lobby') front.refresh();
    } else link?.achv(key, a.id);
    const p = sim.players[a.player];
    showNow({ type: 'achv', player: a.player, id: a.id, x: p?.body.x ?? 0, y: p?.body.y ?? 0 });
    fresh.push({ name: name(a.player), id: a.id });
  }
  // 几个人一起拿到的写在一条里
  for (const line of unlockLines(fresh)) trophyToast($('trophies'), line);
}

// ---------------------------------------------------------------- 红包扭蛋机（11-25）

/** 扭一个：红包不够、扭完了是 null。扭到的记下来，菜单发给手柄（换装时就能选了），大家的样子重新锁一遍。 */
function gachaPull(): GachaId | null {
  const r = pull(gacha, envelopeTotal());
  if (!r.ok) return null;
  gacha = r.save;
  gachaSet = new Set(gacha.got);
  saveGacha(gacha);
  syncPlayers();
  renderLobby();
  return r.id;
}

// ---------------------------------------------------------------- 大厅（3.0，src/ui/front.ts）

function setLocalLook(l: Look): void {
  if (!phoneMode) return;
  hostLook = keepLook(l);
  syncPlayers();
  renderLobby();
}
const front = mountFront($('frame'), {
  kind: phoneMode ? 'host' : 'tv',
  origin: location.origin,
  start: startGame,
  cmd: runCmd,
  reach: (at) => (reachAt = at),
  chat: { say: (e) => emoteFrom(localIndex(), e), toot: () => fartFrom(localIndex()), color: () => sim.players[localIndex()]?.color ?? '' },
  turn: () => {
    rotation.toggle();
    homeDirty = true;
  },
  chase: { board: chaseBoard, leave: leaveChase, news: chaseNews },
  ...(touchHost || phoneMode ? {} : { keyboard: toggleKeyboard }),
  ...(touchHost && !tableNo ? { here: swapKind } : {}),
  away: leaveForGood,
  ...(tableNo ? { table: { go: () => backToTable(true), ends: true } } : {}),
  wardrobe: {
    look: localLook,
    color: () => PLAYER_COLORS[localColor()] ?? '#F28CA6',
    name: () => stored('hang-on:name', (v) => v) ?? '',
    unlocked: () => gachaSet,
    item: localItem,
    setLook: setLocalLook,
    setName: (n) => {
      try {
        localStorage.setItem('hang-on:name', n);
      } catch {
        // 记不住就记不住
      }
      syncPlayers();
      renderLobby();
    },
    setItem: setLocalItem,
  },
  gacha: { got: () => gacha.got, pull: gachaPull, won: () => music.flourish() },
  trophies: () => haveOf('local'),
  options: {
    ...(phoneMode ? { easy: { on: localAssist, set: setLocalAssist } } : {}),
    shadow: { on: () => shadowOn, set: setShadow },
    touch: phoneMode,
    ...(phoneMode ? { teach: true } : {}),
    ...(needsFullHelp() ? { fullHelp: () => void openFullHelp() } : {}),
    links: () =>
      [...(link?.peers.values() ?? [])].map((p) => {
        const rtt = p.rtt.median();
        const ms = rtt === null ? '' : ` · ${rtt.toFixed(0)} ms`;
        return !p.connected
          ? { name: p.name, text: tr('掉线了', 'Offline'), bad: true }
          : { name: p.name, text: (p.direct ? tr('直连', 'Direct') : p.relayed ? tr('绕路', 'Relayed') : tr('连接中', 'Connecting')) + ms, bad: rtt !== null && rttLevel(rtt) === 'bad' };
      }),
    // 联机桌上手机局还是电视局是桌子定的（桌上有没有大屏），不在这里换
    ...(matchMedia('(pointer: coarse)').matches && !tableNo ? { swap: { tv: !phoneMode, go: swapKind } } : {}),
    ...(tableNo ? { table: { go: () => backToTable(true), ends: true } } : {}),
    // 自己做一关（12-22 起手机上也能做）：只有遥控器的电视点不了，联机桌上大家等着，不放
    ...(tableNo || matchMedia('(any-pointer: none)').matches ? {} : { editor: '/hang-on/editor/' }),
  },
  board: { title: () => boardTitle(today, daily.name ?? { zh: daily.id, en: daily.id }), load: () => fetchBoard(today, daily.id, boardId) },
});
const results = mountResults(
  $('frame'),
  { next: playNext, again: () => (partyOn ? nextParty() : link?.act({ type: 'START' })), lobby: () => link?.act({ type: 'LOBBY' }), rain: startRain, replay: playReplay, board: () => front.openBoard(), ...(phoneMode || mouse.matches ? { card: openMyCard, chase: sendChase, rename: renameMe } : {}), retry: () => void (chaser.active ? chaser.again() : king.retry()) },
  { tv: !phoneMode, live: () => renderOn },
);
const rotation = mountRotation($('frame'), () => touch.reset());

/** 大厅要重画（菜单也跟着补发）。真画在每一帧开头，连着叫几次只画一次。 */
let homeDirty = true;
let homeAt = 0;
function renderLobby(): void {
  followCount();
  homeDirty = true;
  menuDirty = true;
}
/** 大厅里有谁：座位在前，这台设备上玩的人在后。 */
function peopleNow(): MenuPerson[] {
  // 派对夜里有几局用得上道具
  const items = partyOn || itemsIn(mode);
  const team = (i: number): Pick<MenuPerson, 'team'> => (mode === 'race' && teamsOn && !partyOn ? { team: i % 2 } : {});
  const seats = (room?.seats ?? []).map((s, i): MenuPerson => {
    const peer = link?.peers.get(s.id);
    return {
      seat: s.id,
      name: s.name,
      color: PLAYER_COLORS[s.color] ?? '#fff',
      look: lockLook(peer?.look ?? DEFAULT_LOOK, gachaSet),
      ...(items ? { item: peer?.item ?? 'freeze' } : {}),
      ...team(i),
      ...(s.connected ? {} : { off: true }),
      ...(peer?.assist ? { easy: true } : {}),
    };
  });
  if (localOn()) seats.push({ name: localName(), color: PLAYER_COLORS[localColor()] ?? '#fff', look: localLook(), ...(items ? { item: localItem() } : {}), ...team(seats.length), ...(localAssist() ? { easy: true } : {}) });
  return seats;
}
function showHome(): void {
  homeDirty = false;
  homeAt = performance.now();
  front.set(homeModel());
}
/** 大厅该写什么；不在大厅是 null。 */
function homeModel(): HomeModel | null {
  if (phase !== 'lobby' || lastFatal) return null;
  const people = peopleNow();
  const mine = localOn() ? people.length - 1 : -1;
  const list = people.map((p, i) => (i === mine ? { ...p, me: true } : p));
  return {
    menu: menuFor(),
    people: mine > 0 ? [list[mine] as (typeof list)[number], ...list.slice(0, mine)] : list,
    ...(localOn() && (partyOn || itemsIn(mode)) ? { item: localItem() } : {}),
    code: roomCode,
    qr: joinQr,
    url: `${location.host}/hang-on/pad`,
    audience: audienceNow().length,
    ...(socketDown ? { offline: true } : {}),
    ...(resetting || !link ? { busy: true } : {}),
    ...(rotation.on ? { turned: true } : {}),
    ...(touchHost || phoneMode ? {} : { keyboard, keys: mouse.matches }),
    ...(touchHost && !tableNo ? { here: true } : {}),
    ...(chaser.news ? { news: { text: chaser.news.text, look: chaser.news.look } } : {}),
    // 一个人、会玩了、在平常的关上：卡片上面一条说今天的每日一关
    ...(mine >= 0 && people.length === 1 && taught() && !dailyOn && !customOn && !partyOn && !tableNo && !chaser.active ? { strip: king.strip } : {}),
  };
}

// ---------- 大厅里的场景：大家站在这一关的起点上，自己会动，拖一下就伸手 ----------
/** 手指在屏幕上的位置（这台设备上玩的人往那儿伸手），放开了是 null。 */
let reachAt: { x: number; y: number } | null = null;
function reachInput(i: number): PadInput | null {
  const p = sim.players[i];
  if (!reachAt || !p) return null;
  const [x, y] = localPoint(reachAt.x, reachAt.y);
  const at = stage.toScreen(p.body);
  const dx = x - at.x;
  const dy = y - at.y;
  const len = Math.hypot(dx, dy) || 1;
  return { ax: dx / Math.max(len, 60), ay: dy / Math.max(len, 60), gl: false, gr: false };
}
/** 大厅里也跑物理：胳膊会甩、人站得稳稳的。钟一直按在 0，会动的机关、涨水、卷屏都不走，站多久都没事。 */
function lobbyStep(dt: number, now: number): void {
  if (!renderOn || resetting) return;
  acc = Math.min(acc + dt, 0.1);
  if (acc < DT) return;
  const me = localIndex();
  const t = now / 1000;
  sim.players.forEach((_, i) => {
    const peer = i === me ? undefined : link?.peers.get(order[i] ?? '');
    const theirs = peer?.connected && peer.input && Math.hypot(peer.input.ax, peer.input.ay) > 0.1 ? { ax: peer.input.ax, ay: peer.input.ay, gl: false, gr: false } : null;
    sim.setInput(i, (i === me ? reachInput(i) : theirs) ?? (stage.reduced ? { ax: 0, ay: 0, gl: false, gr: false } : idleInput(i, t)));
  });
  while (acc >= DT) {
    // 起点在失重区里的（太空站）：浮在台子上面一点，轻轻晃
    spots.forEach((p, i) => sim.stayNear(i, p.x, DT, p.y - 14 + (stage.reduced ? 0 : Math.sin(t * 1.3 + i * 2) * 5)));
    sim.step(DT);
    sim.time = 0;
    stage.handleEvents(sim, sim.events);
    acc -= DT;
  }
}

// ---------- 语言 ----------
function renderAll(): void {
  renderNote();
  renderLobby();
  if (lastFatal) $('fatalLine').textContent = fatalLine(lastFatal);
  if (phase === 'countdown') setRich($('countLevel'), countLabel());
  if (replay) $('replayBadge').textContent = replayLabel(replay.clip);
  renderCrowd();
  voteShown = '';
  syncPlayers();
}
onLang(renderAll);
renderNote();
syncMusic();

// ---------- 键盘（一个人试手感用）----------
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  // 表情（11-25）：键盘加入的人按 1 到 8 说一句（和 😀 那一排的顺序一样）；在输入框里打字不算
  const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
  const say = /^Digit([1-8])$/.exec(e.code);
  if (say && !e.repeat && !typing && localOn()) {
    const em = EMOTES[Number(say[1]) - 1];
    if (em) emoteFrom(localIndex(), em.id);
  }
  if (e.code === 'KeyP' && !e.repeat && !typing && localOn()) fartFrom(localIndex());
  // 叫陪练（12-24）：他探头问的时候按 C；他正做着，按 C、回车、Esc 都是「我来」
  if (!e.repeat && !typing && !sheetOpen() && teacher.lesson && /^(KeyC|Enter|Escape)$/.test(e.code)) {
    endLesson();
    return;
  }
  if (e.code === 'KeyC' && !e.repeat && !typing && !sheetOpen() && teacher.asking && !(e.ctrlKey || e.metaKey || e.altKey)) callTeacher();
  if (e.code === 'Escape' && !e.repeat && !e.defaultPrevented) openMenu();
  if (e.repeat || typing || phase !== 'lobby' || sheetOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  // 还没人的时候，按游戏用的键就进来，再按回车开始
  const joins = /^(Key[WASDQEF]|Arrow\w+|Space|Enter)$/.test(e.code) && !(e.target instanceof HTMLButtonElement);
  if (joins && !keyboard && !phoneMode && !touchHost && !peopleNow().length) toggleKeyboard();
  else if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) startGame();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
function keyboardInput(): PadInput {
  let ax = 0;
  let ay = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ax -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ax += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ay -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ay += 1;
  const input: PadInput = { ax, ay, gl: keys.has('KeyQ') || keys.has('ShiftLeft'), gr: keys.has('KeyE') || keys.has('ShiftRight') };
  if (keys.has('KeyR')) input.act = 'summon';
  // 道具：按着 F 就一直发，冷却里物理不算
  if (keys.has('KeyF')) input.act = 'item';
  return input;
}

// ---------- 手机局：房主的触屏手柄、全屏、不睡 ----------
const touch = bindControls($('touch'));
let touchItemFrames = 0;
function touchInput(): PadInput {
  const input: PadInput = { ax: touch.aim.x, ay: touch.aim.y, gl: touch.grab.l, gr: touch.grab.r };
  // 键盘也能玩（调试、接了键盘的平板）
  const kb = keyboardInput();
  if (!input.ax && !input.ay) {
    input.ax = kb.ax;
    input.ay = kb.ay;
  }
  input.gl ||= kb.gl;
  input.gr ||= kb.gr;
  if (touch.takeSummon() || kb.act === 'summon') input.act = 'summon';
  // 道具键：按下去连发几帧（和手柄一样）
  if (touch.takeItem() || kb.act === 'item') touchItemFrames = 12;
  if (touchItemFrames > 0) {
    touchItemFrames--;
    input.act = 'item';
  }
  return input;
}
function localInput(): PadInput {
  const input = phoneMode ? touchInput() : keyboardInput();
  [input.gl, input.gr] = keep.apply(input.gl, input.gr, myGrips(), performance.now());
  return input;
}

async function phoneScreen(): Promise<void> {
  // iPhone 的 Safari 不给全屏，锁不了方向就提示横过来
  await enterFullscreen();
  void keepAwake();
}
let wakeAsked = false;
async function keepAwake(): Promise<void> {
  const wl = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<unknown> } }).wakeLock;
  try {
    await wl?.request('screen');
  } catch {
    // 不给就算了
  }
  if (wakeAsked) return;
  wakeAsked = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void wl?.request('screen').catch(() => undefined);
  });
}

// ---------- 主循环 ----------
const DT = CFG.step;
let last = performance.now();
let acc = 0;
let statusAt = 0;

function feedInputs(dt: number): void {
  order.forEach((id, i) => {
    const peer = link?.peers.get(id);
    if (!peer) return;
    const away = quietFor(peer, dt) > AWAY_S;
    if (sim.players[i] && sim.players[i]?.away !== away) noteAway(i, away);
    const input = peer.input;
    if (!input) return;
    // 手柄掉线或半秒没消息：方向归零但手不松，角色原地挂着不死
    const stale = !peer.connected || performance.now() - peer.lastInputAt > 500;
    sim.setInput(i, stale ? { ax: 0, ay: 0, gl: input.gl, gr: input.gr } : input);
  });
  if (localOn()) sim.setInput(localIndex(), localInput());
}

/** 第 i 个人的队友里摔下去还没回来的有几个：闯关、大团队是全队，比谁先分队是自己队，各跑各的和坐不住没有队友可拉。 */
function teamDead(i: number): number {
  const m = sim.rules.mode;
  if (m === 'last' || m === 'gold' || (m === 'race' && !sim.rules.teams)) return 0;
  return sim.players.filter((q, j) => j !== i && q.dead && !q.done && (m !== 'race' || teamOf(j) === teamOf(i))).length;
}
/** 手柄上两只手套要的（3.0）：前面有没有能抓的、还剩几成力气（没累就不写）。 */
function padHands(i: number): Pick<PadStatus, 'can' | 'power'> {
  const p = sim.players[i];
  if (!p || p.dead) return {};
  const hs = handStates(p, sim.leads[i], sim.rules.mode === 'last');
  return { can: [hs[0].can, hs[1].can], ...(hs.some((h) => h.power !== undefined) ? { power: [r2(hs[0].power ?? 1), r2(hs[1].power ?? 1)] } : {}) };
}
const r2 = (v: number): number => Math.round(v * 100) / 100;
/** 第一次玩的人：开局手把手教（src/ui/coach.ts），这台设备上玩的人才教；加入的手机各教各的。 */
let coach: Coach | null = null;
function startCoach(): void {
  // 红包雨是玩熟了才找得到的彩蛋，不教；派对夜拿它热身，正好在这一局里学
  if (coach?.open || !localOn() || (mode === 'rain' && !partyOn)) return;
  const rival = warming ? ghostOf?.name : undefined;
  coach = openCoach($('frame'), {
    root: $('touch'),
    keys: !phoneMode,
    dir: wayIn(sim.level, sim.players[localIndex()]?.body.x),
    arena: !!sim.level.arena,
    ...(rival ? { after: () => [ghostOf?.t === undefined ? tr('会了！从头开始', "That's it! Now for real") : tr('会了！从头开追', "That's it! Now for the chase"), tr(`${rival}在起点等你`, `${rival} is waiting at the start`)] } : {}),
  });
}
/** 来追我：第一次玩的人学会了，回到起点，停一下，和他的影子一起出发。 */
function goChase(): void {
  warming = false;
  holdUntil = Infinity;
  void resetSim().finally(() => {
    holdUntil = performance.now() + 1300;
    if (phase !== 'playing') return;
    banner(ghostOf?.t === undefined ? tr('出发！', 'Go!') : tr('开追！', 'Go!'));
    sfx.countdown(1);
    setTimeout(() => phase === 'playing' && sfx.countdown(0), 1300);
  });
}
// ---------- 叫陪练（12-24，src/host/teacher.ts）----------
/** 点了「看我做一遍」：这一局停下来，画面、声音、手指底下都换成他的。 */
function callTeacher(): void {
  const p = sim.players[0];
  if (!p || phase !== 'playing' || !alone() || sim.won) return;
  const l = teacher.call(p.dead ? null : p.body, sim.checkpoint, sim);
  if (!l) return;
  l.view.rules = sim.rules;
  emotes.close();
  // 抓着的手先替他抓着，等看完了再还给他
  keep.start(myGrips());
  stage.reset();
  stage.setPlayerStyle(0, { name: coachName(), color: COACH_COLOR, look: COACH_LOOK });
  $('banner').className = 'banner';
  lessonUi.open(l.rate < 1);
  if (teacher.spot) reportStuck(teacher.spot, [], sim.time);
  track('open', whereNow(), 'hangon-coach');
}
/** 放完了、点了「我来」、有朋友进来了：回到自己这一局。镜头飞回来的这一下先停着，抓着的手再替他抓一会儿。 */
function endLesson(): void {
  if (!teacher.lesson) return;
  teacher.end();
  closeLesson();
  stage.reset();
  syncPlayers();
  if (phase !== 'playing') return;
  const back = performance.now() + (stage.reduced ? 250 : BACK_MS);
  holdUntil = back;
  keep.start(myGrips());
  keep.end(back);
  banner(tr('换你了！', 'Your turn!'));
}
const BACK_MS = 650;
function closeLesson(): void {
  lessonUi.close();
  thumb.demo(null);
}
function lessonFrame(dt: number): void {
  const l = teacher.lesson;
  if (!l || paused()) return;
  if (phase !== 'playing' || !alone() || l.done) return endLesson();
  const evs = l.step(dt);
  if (evs.length) {
    stage.handleEvents(l.view, evs);
    sfx.handleEvents(l.view, evs);
  }
  teacher.stamp();
  lessonUi.frame(l.progress, l.fast, l.fingers);
}
function coachFrame(dt: number): void {
  const p = sim.players[localIndex()];
  if (coach?.open && sim.won) return coach.pass();
  // 学着学着就到顶了：早会了，这一次就算；不然从头开追
  if (warming && !coach?.open && !sim.won) return goChase();
  if (coach?.open && p && !paused()) coach.frame({ ax: p.aim.x, ay: p.aim.y, hold: [!!p.arms[0].grip, !!p.arms[1].grip] }, dt);
}
/** 房主自己手指底下的键：每帧跟着局面换样子。 */
function showThumb(): void {
  const me = localIndex();
  const p = sim.players[me];
  if (!p) return;
  const l = teacher.lesson;
  if (l) {
    thumb.set({ hands: handStates(l.view.players[0] as PlayerView, undefined, false), summon: false });
    thumb.demo(l.fingers);
    return;
  }
  const id = localItem();
  thumb.set({
    hands: handStates(p, sim.leads[me], sim.rules.mode === 'last'),
    ...(sim.itemsOn ? { item: { id, ready: sim.itemReady(me), on: !!p.itemOn, can: phase === 'playing' && sim.itemReady(me) >= 1 && !p.itemOn && !p.dead } } : {}),
    summon: phase === 'playing' && !p.dead && teamDead(me) > 0,
    keep: keep.hands,
  });
}
/** 顶上那一条。 */
/** 影子到这时候过了第几个检查点（一个没过是 -1）。 */
const passed = (cp: readonly number[], t: number): number => cp.reduce((n, at, i) => (at !== null && at <= t ? i : n), -1);
function showHud(dt: number): void {
  const on = (phase === 'countdown' || phase === 'playing') && !teacher.lesson;
  if (!on) {
    hud.set({ show: false });
    lessonUi.ask(null, dt);
    return;
  }
  const bar = hudOf(sim, { playing: phase === 'playing', mode, me: localIndex(), gold: { round: goldRound, wins: goldWins() }, limit: limitNow(), name });
  // 影子、陪练走到哪儿了
  if (bar.trail && stage.ghost && shadow) bar.trail = { ...bar.trail, ghost: sim.time >= shadow.t ? 1 : alongOf(sim.level, stage.ghost.p.body, passed(shadow.cp, sim.time)) };
  else if (bar.trail && guide) bar.trail = { ...bar.trail, ghost: guide.along };
  const mine = localOn() && sim.canBack ? sim.players[localIndex()] : undefined;
  const low = !!mine && !mine.dead && fallen(sim.level, mine.body, sim.checkpoint, stage.stalled);
  hud.set({
    ...bar,
    ...(phoneMode ? {} : { code: link?.code ?? '', crowd: audienceNow().length }),
    ...(low ? { back: { start: sim.checkpoint < 0 } } : {}),
  });
  // 卡住了：陪练从底下探头问。掉到下面几层了先问要不要回检查点；第一次玩、正有人手把手教的时候他不出来
  lessonUi.ask(phase === 'playing' && alone() && !sim.won && !low && !coach?.open && !warming ? teacher.asking : null, dt, teacher.nudge);
}
function sendStatus(): void {
  if (!link) return;
  order.forEach((id, i) => {
    const p = sim.players[i];
    const peer = link!.peers.get(id);
    if (!p || !peer || !peer.connected) return;
    const place = sim.finishOrder.indexOf(i) + 1;
    const team = teamOf(i);
    link!.status(id, {
      color: peer.color,
      hands: [!!p.arms[0].grip, !!p.arms[1].grip],
      ...padHands(i),
      deaths: p.deaths,
      rttMs: peer.rtt.median(),
      phase,
      direct: peer.direct,
      teamDead: teamDead(i),
      mode: sim.rules.mode,
      ...(team !== undefined ? { team } : {}),
      ...(place ? { place } : {}),
      ...(p.out ? { out: true } : {}),
      ...(sim.itemsOn && p.item ? { item: p.item, itemReady: Math.round(sim.itemReady(i) * 100) / 100, itemOn: !!p.itemOn, itemFails: itemFails[i] ?? 0 } : {}),
    });
  });
}

function onEvents(): void {
  for (const ev of sim.events) {
    if (ev.type === 'stuck') reportStuck(ev, sim.players[ev.player]?.arms.map((a) => a.hand) ?? [], sim.time);
    // 成就（11-25）：松手、召唤、接住、红包、道具、被撞晕、掉进汤里
    award(roundNow().onEvent(ev));
    // 精彩回放（11-26）：值得回放的事记一下，从事前 3 秒录到事后 1.5 秒
    const hm = momentOf(ev, sim.time, name);
    if (hm) highlights.mark(hm);
    if (partyOn) partyEvent(ev);
    if (ev.type === 'win' && sim.rules.mode === 'gold' && !partyOn) {
      goldWin(ev.who?.[0]);
      continue;
    }
    if (ev.type === 'win' && sim.rain && !partyOn) {
      // 红包雨（11-26）：接到的都放进扭蛋机（派对夜里接到的是分，不然一晚上就把扭蛋机扭空了）
      gacha = { ...gacha, bonus: (gacha.bonus ?? 0) + sim.rain.caught.reduce((s, n) => s + n, 0) };
      saveGacha(gacha);
    }
    if (ev.type === 'win') {
      // 时间到了、没有人赢：不奏乐，也不算到顶
      const nobody = !!ev.late && !ev.who?.length;
      if (!nobody) music.win();
      scoreGoals();
      // 每日一关（11-26）：今天这一关在闯关里到顶就交成绩
      if (sim.rules.mode === 'climb' && dailyNow() && !sim.rain) void submitDaily();
      // 成就：到顶（大家）、比谁先和坐不住赢的人
      if (!nobody) award(roundNow().onWin(ev.who, roundEnd()));
      // 先让电视上撒一会儿纸屑、大家一起跳，再出结算页；比谁先、坐不住的横幅写谁赢了
      banner(resultsTitle(resultsOf(sim), name));
      const won = sim;
      setTimeout(() => {
        if (sim === won && phase === 'playing') link?.act({ type: 'FINISH' });
      }, 2600);
    }
    if (ev.type === 'death' || ev.type === 'out') music.duck();
    if (ev.type === 'death') teacher.fell();
    // 观众（11-26）：这一局第一个掉的，押中没有；投出来的那一样过去了
    if (ev.type === 'death' || ev.type === 'out') crowdFell(ev.player);
    if (ev.type === 'crowdfx' && !ev.on) crowdFxOff(ev.fx);
    if (ev.type === 'drone' && ev.phase === 'arrive') banner(tr('🛸 外卖到了！抓住袋子底下的横杆，带你去下一个检查点', '🛸 Delivery! Grab the bar under the bag for a lift to the next checkpoint'));
    // 端托盘（后厨，A10）
    if (ev.type === 'tray' && ev.phase === 'spill') banner(tr('点心翻了！托盘回去重端', 'The dim sum spilled! The tray goes back'), 'bad');
    if (ev.type === 'tray' && ev.phase === 'home') banner(tr('🥟 点心端到了', '🥟 The dim sum made it'));
    // 护送大元宝（11-26）
    if (ev.type === 'escort' && ev.phase === 'home') {
      banner(tr('🪙 大元宝送到顶了！', '🪙 The big gold ingot made it!'));
      music.flourish();
    }
    if (ev.type === 'escort' && ev.phase === 'back') banner(tr('大元宝掉了，回到检查点', 'The ingot fell. It is back at the checkpoint'), 'bad');
    // 涨潮（A12）
    if (ev.type === 'tide') {
      const tb = tideBanner(ev.phase, sim.level.world);
      banner(tb.text, tb.kind);
    }
    // 老宅找钥匙（A10）
    if (ev.type === 'key') {
      const kb = keyBanner(ev.phase);
      if (kb) banner(kb.text, kb.kind);
      if (ev.phase === 'unlock') music.flourish();
    }
    if (ev.type === 'checkpoint' && sim.rules.mode !== 'race') music.flourish();
    if (ev.type === 'betrayal') banner(tr(`${name(ev.by)} 松手了`, `${name(ev.by)} let go!`), 'bad');
    if (ev.type === 'summon') {
      const who = ev.who.map(name);
      banner(tr(`${name(ev.player)} 把 ${who.join('、')} 拉了回来`, `${name(ev.player)} pulled ${who.join(' & ')} back`));
    }
    // 比谁先人人都有自己的检查点，横幅太多，不出
    if (ev.type === 'checkpoint' && sim.rules.mode !== 'race') {
      checkpointBanner(ev.index);
      recorder?.pass(ev.index, sim.time);
    }
    if (ev.type === 'finish') banner(tr(`${name(ev.player)} 到了！第 ${ev.place} 个`, `${name(ev.player)} made it! #${ev.place}`));
    if (ev.type === 'out') banner(tr(`${name(ev.player)} 出局`, `${name(ev.player)} is out`), 'bad');
    if (ev.type === 'envelope') {
      const got = sim.envelopes.filter((e) => e.got).length;
      banner(tr(`🧧 ${name(ev.player)} 拿到红包 ${got}/${sim.envelopes.length}`, `🧧 ${name(ev.player)} got an envelope ${got}/${sim.envelopes.length}`));
    }
    if (ev.type === 'item' && !ev.ok) {
      itemFails[ev.player] = (itemFails[ev.player] ?? 0) + 1;
      // 房主自己（手机局、键盘）没用成：屏幕上提示一下；别人的提示在各自手柄上
      if (ev.player === localIndex()) banner(tr('拉面要先抓住墙或台子', 'Grab a wall or ledge first'), 'bad');
    }
  }
}

// ---------- 手机局：给每部手机发画面快照和样子名单 ----------
let snapSeq = 1;
const snapAt = new Map<string, number>();
const recent = new EventWindow();
let castAt = 0;

function castFor(seat: string): Cast {
  const names = playerNames();
  return {
    me: order.indexOf(seat),
    players: sim.players.map((p, i) => ({ name: names[i] || `P${i + 1}`, color: p.color, look: playerLook(i), ...(p.away ? { off: true as const } : {}) })),
    ...(phase === 'results' ? { results: fullResults() } : {}),
    mode: sim.rules.mode,
    ...(sim.rules.teams ? { teams: sim.rules.teams } : {}),
    ...(sim.rules.mode === 'gold' && !partyOn ? { gold: { round: goldRound, wins: goldWins() } } : {}),
    ...(limitNow() ? { limit: limitNow() } : {}),
    ...(isCustom(sim.level) && customCode ? { custom: customCode } : {}),
  };
}

// ---------- 手柄当遥控：给每个手柄发菜单，照手柄按的做 ----------
let menuDirty = true;
/**
 * 大屏自己的事（12-26）：声音、全屏、别睡着。声音浏览器让不让响要看人点过没有，没响就在屏幕上说一声（ui/sound-ask.ts），
 * 手柄的菜单里也写着。从桌子那页换过来的，电视上原来的全屏没了：第一下点在哪儿都顺手全屏回去，只这一次，退出去的人不再问。
 */
if (!phoneMode) {
  let full = !!tableNo && canFullscreen() && !isFullscreen();
  const show = (): void => {
    ask.set(sfx.muted ? 'off' : sfx.blocked ? (full ? 'both' : 'sound') : full ? 'full' : null);
    menuDirty = true;
  };
  const first = (): void => {
    void keepAwake();
    if (!full) return;
    full = false;
    void enterFullscreen();
    show();
  };
  // 手机投到电视上、还竖着拿的
  if (touchHost && Math.min(screen.width, screen.height) < 600) mountUpright();
  const ask = mountSoundAsk(document.body, {
    touch: touchHost,
    go: (a) => {
      if (a === 'off') sfx.muted = false;
      first();
    },
  });
  const busy = (e: Event): boolean => e.target instanceof Element && !!e.target.closest('button, a, input, textarea, label');
  document.addEventListener('click', (e) => void (!busy(e) && first()));
  document.addEventListener('keydown', (e) => void ((e.key === 'Enter' || e.key === ' ') && !busy(e) && first()));
  for (const type of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(type, () => {
      if (isFullscreen()) full = false;
      show();
    });
  sfx.onState(show);
  show();
  // 电视开着没人碰，电脑、平板过几分钟就自己黑屏了
  void keepAwake();
}
let menuAt = 0;
/** 开局、下一关这种一按就换阶段的，1 秒里只算一次（几个人一起按、一个人连按，别跳过两关）。 */
let cmdLockUntil = 0;

function canStart(): boolean {
  const n = playerCount();
  return n >= leastNow() && n <= maxPlayers(side) && !resetting && sim.layoutFor === n && sim.level.id === level.id && listNow().includes(level) && !!link?.socketOpen;
}

/** 3.0 的大厅多发的：这一串里的每一关、大厅里有谁、每日一关、节日关、自制关。 */
const dailyMenu = (key: object | null = null): NonNullable<Menu['daily']> => {
  const day = king.view(key);
  const { top } = king;
  return {
    on: dailyOn,
    day: today,
    id: daily.id,
    world: daily.world ?? 'table',
    name: daily.name ?? { zh: daily.id, en: daily.id },
    ...(day ? { today: day } : {}),
    ...(king.known ? { lead: top ? { name: top.name, t: top.t, ...(top.me ? { me: true as const } : {}) } : null } : {}),
  };
};
function lobbyMenu(): Pick<Menu, 'list' | 'people' | 'daily' | 'fest' | 'custom'> {
  const named = (l: Level): { zh: string; en: string } => l.name ?? { zh: l.id, en: l.id };
  const from = partyOn ? partyFrom : null;
  const starred = from ? from.mode === 'climb' || from.mode === 'team' : mode === 'climb' || mode === 'team';
  const fl = festLevel(fest);
  return {
    // 选着派对夜的时候，地图里还是选它以前的那一串：点一关就回到平常的玩法
    list: (from ? levelsOf(from.mode, from.side, from.tier, from.holidayOn) : listNow()).map((l) => ({
      id: l.id,
      name: named(l),
      world: l.world ?? 'table',
      ...(starred && !isCustom(l) ? { stars: starLine(starsOf(l.id), goalTargets(l, Math.max(1, playerCount())).map((g) => g.key)) } : {}),
      ...(l.long ? { long: true } : {}),
      ...(l.fest ? { fest: l.fest } : {}),
    })),
    people: peopleNow(),
    daily: dailyMenu(),
    ...(fl && fest ? { fest: { on: level.id === fl.id && !dailyOn && !customOn && !partyOn, id: fest, name: named(fl) } } : {}),
    ...(custom ? { custom: { on: customOn, name: named(custom) } } : {}),
  };
}

/** 派对夜发给手机的样子：选着、正在打的时候是今晚的账；大厅里没选着也带一个空的（手机看到它才出那个键）。 */
function partyMenu(): PartyView | null {
  if (partyOn && party) return { ...party.view(), ...(party.done && nightGift ? { gift: nightGift } : {}) };
  return phase === 'lobby' ? (party?.view(false) ?? { on: false, at: 0, rounds: [], rows: [] }) : null;
}

function menuFor(): Menu {
  const list = listNow();
  const kind = partyKind();
  const pv = partyMenu();
  // 选着派对夜的大厅：玩法、难度写选它以前的（地图里看的是那一串），卡片上写派对夜
  const from = partyOn && phase === 'lobby' ? partyFrom : null;
  const m = from?.mode ?? mode;
  const cv = chaser.view(phase === 'results' ? sim : null);
  return {
    phase,
    side,
    mode: m,
    modes: modesNow(),
    teams: teamsOn,
    tier: from?.tier ?? tier,
    tiered: partyOn && !from ? false : tiered(m),
    holiday: from?.holidayOn ?? holidayOn,
    level: {
      id: level.id,
      n: levelIndex + 1,
      of: list.length,
      name: list.length ? level.name ?? { zh: level.id, en: level.id } : noLevel(),
      title: list.length ? titleNow() : noLevel(),
      teach: kind ? kindHow(kind) : list.length ? withTiredNote(mode === 'climb' || mode === 'team' ? teachText(level) : modeHintText(mode, teamsOn), !!staminaNow()) : { zh: '', en: '' },
      // 小目标的星（A9b）：这台主机上这一关拿到过的（闯关、大团队）
      ...(!partyOn && (mode === 'climb' || mode === 'team') ? { stars: starLine(starsOf(level.id), goalTargets(level, Math.max(1, playerCount())).map((g) => g.key)) } : {}),
    },
    players: playerCount(),
    min: leastNow(),
    canStart: canStart(),
    hasNext: hasNext(),
    ...(phase === 'results'
      ? { results: fullResults(), names: sim.players.map((p, i) => ({ name: name(i), color: p.color, look: playerLook(i), ...(seatAt(i) ? { seat: seatAt(i) } : {}) })), ...(dailyOn ? { daily: dailyMenu(sim) } : {}), ...(level.par ? { par: level.par.seconds } : {}) }
      : {}),
    gacha: { coins: coins(gacha, envelopeTotal()), price: GACHA_PRICE, got: gacha.got, left: leftToWin(gacha) },
    ...(!partyOn && (mode === 'climb' || mode === 'team') ? { escort: escortOn } : {}),
    slow: slowMode,
    ...(phoneMode ? {} : { sound: sfx.muted ? ('off' as const) : sfx.blocked ? ('tap' as const) : ('on' as const) }),
    ...(pv ? { party: pv } : {}),
    ...(cv ? { chase: cv } : {}),
    ...(phase === 'lobby' ? lobbyMenu() : {}),
    ...(rainReady() ? { rain: true } : {}),
    // 精彩回放在电视上放（手机局里只有房主的手机放，别的手机不出这个键）
    ...(phase === 'results' && !phoneMode && highlights.best ? { replay: { zh: highlights.best.moment.zh, en: highlights.best.moment.en } } : {}),
  };
}

function runCmd(c: PadCmd): void {
  const now = performance.now();
  const phaseChange = c.do === 'start' || c.do === 'again' || c.do === 'next' || c.do === 'lobby';
  if (phaseChange && now < cmdLockUntil) return;
  // 派对夜的记分板：下一局、（老页面的）再来一局都是接着打；分还在往上爬的时候先不走
  if (partyOn && phase === 'results' && (c.do === 'next' || c.do === 'again')) {
    if (now < partyReady) return;
    nextParty();
    cmdLockUntil = now + 1000;
    menuDirty = true;
    return;
  }
  // 大厅里选着派对夜，又去地图里点了别的：先换回平常的玩法；打到一半的留着，想打再接着打
  if (partyOn && phase === 'lobby' && LEAVES_PARTY.includes(c.do)) setParty(false, true);
  switch (c.do) {
    case 'party':
      if (phase !== 'lobby') return;
      sfx.tick();
      setParty(!!c.on);
      break;
    case 'sound':
      // 手柄上开关大屏的声音（12-26）；手机局的声音在房主手机上，他自己管
      if (!phoneMode) sfx.muted = !c.on;
      break;
    case 'table':
      // 联机桌的主人在自己手机上带大家回去（12-26）：和这台上按两下「回桌上」一样
      backToTable(true);
      break;
    case 'start':
      if (phase !== 'lobby' || !canStart()) return;
      link?.act({ type: 'START' });
      break;
    case 'again':
      if (phase !== 'results' || mode === 'rain') return;
      link?.act({ type: 'START' });
      break;
    case 'next':
      if (phase !== 'results' || !hasNext()) return;
      playNext();
      break;
    case 'rain':
      startRain();
      break;
    case 'replay':
      playReplay();
      break;
    case 'lobby':
      if (phase === 'lobby') return;
      link?.act({ type: 'LOBBY' });
      break;
    case 'level':
      if (phase !== 'lobby' || (c.d !== 1 && c.d !== -1)) return;
      sfx.tick();
      pickLevel(levelIndex + c.d);
      break;
    case 'pick': {
      const at = listNow().findIndex((l) => l.id === c.id);
      if (phase !== 'lobby' || at < 0) return;
      sfx.tick();
      pickLevel(at);
      break;
    }
    case 'daily':
      if (phase !== 'lobby') return;
      sfx.tick();
      if (c.on === false) leaveDaily();
      else startDaily();
      break;
    case 'fest':
      if (phase !== 'lobby') return;
      sfx.tick();
      playFest();
      break;
    case 'custom':
      if (phase !== 'lobby') return;
      sfx.tick();
      startCustom();
      break;
    case 'mode':
      if (phase !== 'lobby' || !modesNow().includes(c.mode)) return;
      sfx.tick();
      sideAuto = false;
      setMode(c.mode);
      break;
    case 'side': {
      const s = cleanSide(c.side);
      if (phase !== 'lobby' || !s) return;
      sfx.tick();
      setSide(s);
      break;
    }
    case 'tier': {
      const t = cleanTier(c.tier);
      if (phase !== 'lobby' || t === null) return;
      sfx.tick();
      setTier(t);
      break;
    }
    case 'holiday':
      if (phase !== 'lobby') return;
      sfx.tick();
      setHoliday();
      break;
    case 'gacha':
      // 红包扭蛋机（11-25）：手柄上按了扭一个，在电视上扭给大家看；手机局里在按的那部手机上转，房主的屏幕不动
      if (phase !== 'lobby') return;
      if (phoneMode) gachaPull();
      else front.spin();
      break;
    case 'teams':
      if (phase !== 'lobby') return;
      sfx.tick();
      setTeams(!!c.on);
      break;
    case 'slow':
      if (phase !== 'lobby') return;
      sfx.tick();
      setSlow(!!c.on);
      break;
    case 'escort':
      if (phase !== 'lobby') return;
      sfx.tick();
      setEscort(!!c.on);
      break;
    default:
      return;
  }
  if (phaseChange) cmdLockUntil = now + 1000;
  menuDirty = true;
}

function sendMenus(now: number): void {
  if (!link) return;
  // 大厅的菜单带着整张关卡表：没变就五秒补一次
  if (!menuDirty && now - menuAt < (phase === 'lobby' ? 5000 : CAST_MS)) return;
  menuDirty = false;
  menuAt = now;
  const m = menuFor();
  for (const p of link.peers.values()) if (p.connected) link.menu(p.seat, m);
}

function broadcast(now: number): void {
  sendMenus(now);
  if (!phoneMode || !link) return;
  const castNow = castDirty || now - castAt >= CAST_MS;
  if (castNow) {
    castDirty = false;
    castAt = now;
  }
  const ev = recent.take();
  let sent = false;
  for (const p of link.peers.values()) {
    if (!p.connected) continue;
    if (castNow) link.cast(p.seat, castFor(p.seat));
    // 直连每 50 ms 一张；绕路走房间，100 ms 一张
    if (now - (snapAt.get(p.seat) ?? 0) < (p.direct ? SNAP_MS : SNAP_RELAY_MS)) continue;
    snapAt.set(p.seat, now);
    link.snap(p.seat, encodeSnap(sim, snapSeq++, ev, order.indexOf(p.seat)));
    sent = true;
  }
  if (sent) recent.sent();
}

/** 这台设备放哪些声音：电视局全放；手机局只放房主自己那个人的和大家共有的。 */
function heard(events: readonly SimEvent[]): readonly SimEvent[] {
  if (!phoneMode) return events;
  const me = localIndex();
  return events.filter((e) => heardBy(e, me));
}

/**
 * 一帧出了错也接着画下一帧：不接的话画面就停在那儿（手机局里看着像闪退）。错误只往控制台记前几次。
 */
let frameErrors = 0;
let under = 0;
function frame(now: number): void {
  try {
    frameBody(now);
  } catch (e) {
    if (frameErrors++ < 3) console.error('[hang-on] frame', e);
    // 闪退自动记录（11-25）：一种错报一次
    reportError(e);
  }
  requestAnimationFrame(frame);
  if (!booted) void bootDone();
}
/** 第一帧画出来了，再等一下远景画和贴图（最多三分之一秒，网慢就先揭开，画自己淡进来），把打开时的那一页收掉：第一眼就是整张画面，不是半成品。 */
let booted = false;
async function bootDone(): Promise<void> {
  booted = true;
  await Promise.race([stage.dressed, new Promise((r) => setTimeout(r, 300))]);
  const boot = document.getElementById('boot');
  boot?.classList.add('gone');
  setTimeout(() => boot?.remove(), 400);
}

function frameBody(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  feedInputs(dt);
  if (teacher.lesson) lessonFrame(dt);
  if (phase === 'playing' && !paused() && !resetting && now >= holdUntil && !teacher.lesson) {
    // 观众投的慢动作（11-26）、大厅里开的「慢一点」（长辈小孩模式）：大屏自己放慢
    acc += dt * stage.timeScale * (now < slowUntil ? SLOW_SCALE : 1) * (slowMode ? SLOW_MODE : 1);
    while (acc >= DT) {
      sim.step(DT);
      if (partyOn && !sim.won) partyStep();
      if (recorder && !sim.won) {
        // 半路有人进来就不是一个人了：不记、不放
        if (sim.players.length === 1) recorder.push(sim.time, sim.players[0] as PlayerView);
        else recorder = shadow = guide = null;
      }
      const climber = sim.players[0];
      if (guide && climber && !sim.won) guide.step(DT, sim.time, climber.body, alongOf(sim.level, climber.body, sim.checkpoint));
      // 正有人手把手教着的时候不算他卡住
      if (climber && !sim.won && !coach?.open && !warming && teacher.step(DT, climber.body, sim.checkpoint, sim)) {
        banner(tr('过去了！', 'You made it!'));
        sfx.star(1);
        track('fill', whereNow(), 'hangon-coach');
      }
      stage.handleEvents(sim, sim.events);
      sfx.handleEvents(sim, heard(sim.events));
      tension.events(sim.events);
      if (phoneMode) recent.push(sim.events);
      onEvents();
      recordHighlight();
      acc -= DT;
    }
    // 背景音乐跟着局面紧张起来（有人一只手挂在深坑上、贴着要命的东西、在往下掉、快到了）
    music.intensity = tension.update(rawIntensity(moodOf(sim, { timeTarget })), dt);
  } else if (phase === 'lobby') lobbyStep(dt, now);
  else acc = 0;
  if (homeDirty || (phase === 'lobby' && now - homeAt > 1000)) showHome();
  stage.home = phase === 'lobby' ? front.scene() : null;
  stage.podium = phase === 'results' && !replay ? results.scene() : null;
  // 好一会儿没往前走就指路；手把手教的时候先不插嘴
  stage.guide = phase === 'playing' && !replay && !coach?.open && !teacher.lesson;
  stage.prints = phase === 'playing' && !sim.won ? teacher.prints : [];
  stage.printsLead = !teacher.lesson;
  const ghost = shadow && !replay && phase !== 'lobby' ? shadow.at(sim.time) : null;
  const coachNow = guide && !replay && phase !== 'lobby' ? guide.look() : null;
  // 来追我、每日一关：大厅里、教新来的人的时候，他站在旁边等着
  const host = (phase === 'lobby' || (warming && !sim.won)) && ghostSpot ? mate() : null;
  // 陪练在做给你看：你自己停在哪儿，淡淡地留在那儿。他从底下探头的时候，前面带路的那个（每日一关）先淡掉，别一个画面里两个他
  const me = teacher.lesson ? sim.players[0] : undefined;
  stage.ghost = me
    ? { p: me, name: tr('你', 'You'), look: dress(0, localLook()), rival: true }
    : host && ghostSpot
      ? { p: beckon(ghostSpot, now / 1000, stage.reduced), name: host.name, look: host.look, rival: true, stand: true }
      : coachNow && ghostOf
        ? { p: coachNow.p, name: ghostOf.name, look: ghostOf.look, rival: true, fade: teacher.asking ? 0 : coachNow.fade, ...(coachNow.stand ? { stand: true } : {}) }
        : ghost
          ? { p: ghost, name: ghostOf?.name ?? tr('最快的你', 'Your best'), look: ghostOf?.look ?? playerLook(0), ...(ghostOf ? { rival: true } : {}) }
          : null;
  // 来追我、今天的第一名：他先到顶了，说一声（接着爬，看差几秒）
  if (ghostOf && !ghostHome && !warming && phase === 'playing' && !sim.won && sim.time >= (ghostOf.t ?? Infinity)) {
    ghostHome = true;
    banner(tr(`${ghostOf.name} 到顶了！看你差几秒`, `${ghostOf.name} is at the top! How close can you get?`), 'bad');
    sfx.tick();
  }
  broadcast(now);
  crowdTick(now);
  crowdSend(now);
  if (renderOn && replay) drawReplay(now, dt);
  else if (renderOn) {
    // 派对夜的记分板盖住了大半个画面：底下四帧画一帧，省出来的给它爬面条
    const k = phase === 'results' && partyOn ? 4 : 1;
    under = (under + 1) % k;
    if (!under) {
      const shown: SimView = teacher.lesson?.view ?? sim;
      stage.updateCamera(shown, dt * k);
      stage.draw(shown, dt * k);
    }
  }
  trayHint(now);
  showHud(dt);
  if (phoneMode) showThumb();
  if (phase === 'playing' && !teacher.lesson) coachFrame(dt);
  if (now - statusAt >= STATUS_MS) {
    statusAt = now;
    sendStatus();
    keepCarry();
  }
}
requestAnimationFrame(frame);

// 调试口：控制台和联机检查脚本用
(window as unknown as { hangOn: unknown }).hangOn = {
  get sim() {
    return sim;
  },
  get link() {
    return link;
  },
  get phase() {
    return phase;
  },
  get seatOrder() {
    return order;
  },
  /** 观众（11-26）：账、正在起作用的那一样；马上开一轮投票。 */
  get crowd() {
    return crowd;
  },
  get crowdFx() {
    return crowdFx;
  },
  /** 抢元宝这一场每个人赢了几局，和 sim.players 一个顺序。 */
  get goldWins() {
    return goldWins();
  },
  /** 派对夜（12-23）：今晚的账（没在打是 null）。 */
  get party() {
    return party?.view(partyOn) ?? null;
  },
  crowdVoteNow: () => crowd.voteNow(performance.now()),
  crowdFxNow: (fx: FxId) => phase === 'playing' && startCrowdFx(fx, performance.now()),
  get level() {
    return level;
  },
  peers: (): PadPeer[] => [...(link?.peers.values() ?? [])],
  pickLevel,
  openMenu,
  setMode,
  setTeams,
  get mode() {
    return mode;
  },
  stage,
  sfx,
  /** 叫陪练（12-24）：卡没卡住、在放哪一段。 */
  teacher,
  CFG,
  get LEVELS() {
    return listNow();
  },
  setSide,
  setTier,
  setKeyboard: toggleKeyboard,
  /** 大厅现在的样子（检查脚本、单元测试看）。 */
  home: homeModel,
  music,
  tension,
  get side() {
    return side;
  },
  get tier() {
    return tier;
  },
  phoneMode,
  /** 手机局房主的触屏输入（检查脚本直接改它，像在屏幕上按）。 */
  touch,
  /** 手机局：最近的事件（跟着快照发出去的那一段）。 */
  recent,
  get localIndex() {
    return localIndex();
  },
};

// 来追我（12-24）：电脑上从链接进来，键盘直接就能追；链接过期了说一声；过一会儿问问自己发出去的有没有人来追过
if (chaser.rival) track('open', whereNow(), 'hangon-chase');
if (chased && !phoneMode && !touchHost && mouse.matches) toggleKeyboard();
if (came && !chased) {
  history.replaceState(history.state, '', '/hang-on/');
  setTimeout(() => toast(tr('这条链接过期了，影子不在了。照样能玩！', 'That link has expired and the shadow is gone. You can still play!'), 5200), 900);
}
if (!tableNo) setTimeout(() => void chaser.check(), 2500);
// 今天的第一名（12-24）：开着每日一关进来的马上问；平常的大厅等画面站稳了再问
if (!tableNo) {
  if (dailyOn) readyDaily();
  else setTimeout(() => void king.load(), 700);
  setTimeout(() => void king.yesterday(), 1500);
}
window.addEventListener('online', () => void king.retry());
/** 页面留着没关、第二天才又打开的：今天换了一关，重新打开一遍（一个人在大厅里才这样，别的时候不打断）。 */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && phase === 'lobby' && playerCount() <= 1 && !tableNo && vancouverDay(Date.now()) !== today) location.reload();
});

void start();
