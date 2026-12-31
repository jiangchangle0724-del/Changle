/**
 * 门面（3.0）：大厅加上它的几张纸。主机页（房主手机、电视）和手柄页（加入的手机、电视局的手柄）各起一个，
 * 给它同样的数（HomeModel），它管打开哪张纸、数变了重画哪张。
 */
import './sheets.css';
import type { AchvId } from '../achievements';
import type { Board } from '../daily';
import { emotePicker } from '../emote-picker';
import type { EmoteId } from '../emotes';
import { tr } from '../i18n';
import type { ItemId } from '../items';
import { DEFAULT_LOOK, GACHA, type GachaId, type Look } from '../look';
import { MAX_SEATS, type PadCmd } from '../net/protocol';
import { track, type Where } from '../track';
import { avatar } from './dom';
import { mountHome, type Home, type HomeKind, type HomeModel } from './home';
import { openInvite } from './invite';
import { openMap } from './map';
import { warmCards, withInviteCard } from './parts';
import { openOptions, type OptionsInput } from './options';
import { openBoard, openMachine, openTrophies } from './prizes';
import type { Sheet } from './sheet';
import type { TableWay } from './table-key';
import { openWardrobe, type WardrobeOptions } from './wardrobe';

export interface FrontInput {
  kind: HomeKind;
  origin: string;
  start(): void;
  cmd(c: PadCmd): void;
  reach(at: { x: number; y: number } | null): void;
  keyboard?(): void;
  /** 平板当大屏：不等人了，就在这台上玩。 */
  here?(): void;
  /** 说一句、放个屁（大厅里也能闹）；color：自己的颜色，键上的脸就是这个色。 */
  chat?: { say(e: EmoteId): void; toot(): void; color?(): string };
  /** 画面转回竖着的。 */
  turn?(): void;
  /** 来追我（12-24）：看谁追过、不追了、看有人来追过的那一条。 */
  chase?: { board(): void; leave(): void; news(): void };
  /** 去首页（主机页要先把房间关了）。 */
  away?(): void;
  table?: TableWay;
  wardrobe: Omit<WardrobeOptions, 'onClose' | 'item' | 'setItem'> & { item: () => ItemId; setItem(id: ItemId): void };
  /** 扭蛋机：这台设备自己能扭（主机），还是让主机扭（手柄按了，电视上扭给大家看）。 */
  gacha: { got: () => readonly GachaId[]; pull: (() => GachaId | null) | null; won?: () => void };
  trophies: () => ReadonlySet<AchvId>;
  options: Omit<OptionsInput, 'menu' | 'cmd' | 'onClose'>;
  /** 今天的排行榜（主机去拿）。 */
  board?: { title: () => string; load: () => Promise<Board> };
}

export interface Front {
  set(m: HomeModel | null): void;
  scene(): ReturnType<Home['scene']>;
  /** 别的手机按了扭蛋机：这台上打开、扭给大家看。 */
  spin(): void;
  openBoard(): void;
  openInvite(): void;
  /** 有东西变了（换了语言以外的）：开着的那张纸重画。 */
  refresh(): void;
  remove(): void;
}

export function mountFront(parent: HTMLElement, o: FrontInput): Front {
  let model: HomeModel | null = null;
  interface Open {
    what: string;
    sheet: Sheet;
    spin?: () => void;
    busy?: () => boolean;
    reveal?: (id: GachaId) => void;
  }
  let open: Open | null = null;
  /** 开着的那张纸画的是哪些数（变了才重画：正在打字、滚着的时候别老动它）。 */
  let drawn = '';
  const sigOf = (what: string, m: HomeModel): string => {
    const x = m.menu;
    return what === 'map'
      ? JSON.stringify([x.side, x.mode, x.teams, x.tier, x.holiday, x.level.id, x.list, x.daily, x.fest, x.custom, x.players, x.modes, x.party?.on])
      : what === 'machine'
        ? JSON.stringify(x.gacha)
        : what === 'options'
          ? JSON.stringify([x.slow, x.escort, x.sound])
          : what === 'invite'
            ? JSON.stringify([m.code, m.people.length])
            : '';
  };
  const show = (o: Open): void => {
    open = o;
    drawn = model ? sigOf(o.what, model) : '';
  };
  /** 扭蛋机在主机那边：按了「扭一个」以后，菜单里多出来的那样就是扭到的。 */
  let asked = 0;
  const closed = (): void => {
    open = null;
  };
  const where = (): Where => (o.kind === 'tv' || o.kind === 'pad' ? 'tv' : (model?.people.length ?? 1) > 1 ? 'net' : 'one');
  const menu = () => (model as HomeModel).menu;

  const map = (): void => {
    show({ what: 'map', sheet: openMap(menu, o.cmd, closed, o.options.editor) });
  };
  const invite = (): void => {
    if (!model?.code) return;
    show({
      what: 'invite',
      sheet: openInvite({ code: model.code, origin: o.origin, seats: () => tr(`${model?.people.length ?? 1} / ${MAX_SEATS} 人`, `${model?.people.length ?? 1} of ${MAX_SEATS}`), where: where(), tv: o.kind === 'tv' || o.kind === 'pad', ...(o.kind === 'host' || o.kind === 'join' ? { picture: postcard } : {}), onClose: closed }),
    });
  };
  /** 邀请图（画图的东西用到才下）：这一关的背景、已经进来的人、这个房间的码。 */
  const postcard = (url: string): void => {
    withInviteCard((c) => {
      if (!model) return;
      const m = model.menu;
      const me = o.wardrobe.name();
      c.openInviteCard(
        { url, code: model.code, ...(me ? { host: me } : {}), world: m.list?.find((x) => x.id === m.level.id)?.world ?? 'table', people: model.people.map((p) => ({ color: p.color, look: p.look })) },
        () => track('share', where(), 'invite'),
        () => undefined,
      );
    });
  };
  const wardrobe = (tab?: 'item'): void => {
    show({ what: 'wardrobe', sheet: openWardrobe({ ...o.wardrobe, onClose: closed }, tab ?? 'hat') });
  };
  const wearing = (id: GachaId): Look => {
    const g = GACHA.find((x) => x.id === id);
    return g ? ({ ...DEFAULT_LOOK, [g.key]: id } as Look) : DEFAULT_LOOK;
  };
  const machine = (): void => {
    const g = model?.menu.gacha;
    if (!g) return;
    const pull = o.gacha.pull;
    const sheet = openMachine({
      coins: () => model?.menu.gacha?.coins ?? 0,
      price: g.price,
      got: o.gacha.got,
      preview: (id, px) => avatar(wearing(id), o.wardrobe.color(), px),
      pull: () => {
        if (pull) return pull();
        asked = performance.now();
        o.cmd({ do: 'gacha' });
        return null;
      },
      ...(o.gacha.won ? { won: o.gacha.won } : {}),
      wear: (id) => {
        const key = GACHA.find((x) => x.id === id)?.key;
        if (key) o.wardrobe.setLook({ ...o.wardrobe.look(), [key]: id } as Look);
      },
      onClose: closed,
    });
    show({ what: 'machine', sheet, spin: () => sheet.spin(), busy: () => sheet.busy(), reveal: (id) => sheet.reveal(id) });
  };
  const board = (): void => {
    if (!o.board) return;
    let got: Board | 'loading' | 'failed' = 'loading';
    const sheet = openBoard(o.board.title, () => got, closed);
    show({ what: 'board', sheet });
    o.board.load().then(
      (b) => ((got = b), sheet.redraw()),
      () => ((got = 'failed'), sheet.redraw()),
    );
  };
  const options = (): void => {
    show({ what: 'options', sheet: openOptions({ ...o.options, menu, cmd: o.cmd, onClose: closed }) });
  };

  const home = mountHome(parent, o.kind, {
    start: o.start,
    cmd: o.cmd,
    map,
    invite,
    wardrobe,
    gacha: machine,
    trophies: () => show({ what: 'trophies', sheet: openTrophies(o.trophies, closed) }),
    settings: options,
    daily: () => {
      // 正在今天的每日一关上：看排行；不在：过去玩
      if (model?.menu.daily?.on && o.board) board();
      else o.cmd({ do: 'daily' });
    },
    reach: o.reach,
    ...(o.keyboard ? { keyboard: o.keyboard } : {}),
    ...(o.here ? { here: o.here } : {}),
    ...(o.turn ? { turn: o.turn } : {}),
    ...(o.chase ? { chase: o.chase } : {}),
    ...(o.away ? { away: o.away } : {}),
    ...(o.table ? { table: o.table } : {}),
  });
  if (o.chat) emotePicker(home.chat, { host: home.el, ...o.chat });

  // 电视上没有这两张图
  if (o.kind !== 'tv') warmCards();
  return {
    set(m) {
      const had = model?.menu.gacha?.got;
      model = m;
      home.set(m);
      if (!m || !open) return;
      // 主机那边扭出来了：这张纸上放一遍
      const fresh = open.reveal && had && performance.now() - asked < 8000 ? m.menu.gacha?.got.find((id) => !had.includes(id)) : undefined;
      if (fresh) {
        asked = 0;
        open.reveal?.(fresh);
      }
      const sig = sigOf(open.what, m);
      // 正在扭的时候不重画（一画动画就没了，扭完它自己画）
      if (!sig || sig === drawn || open.busy?.()) return;
      drawn = sig;
      open.sheet.redraw();
    },
    scene: () => home.scene(),
    spin() {
      if (open?.what !== 'machine') {
        open?.sheet.close();
        machine();
      }
      open?.spin?.();
    },
    openBoard: board,
    openInvite: invite,
    refresh: () => open?.sheet.redraw(),
    remove() {
      open?.sheet.close();
      home.el.remove();
    },
  };
}
