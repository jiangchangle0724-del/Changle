/**
 * 编辑的时候画面要的「局面」（src/render/view.ts 的 SimView）：没有物理，东西都停在关里写的地方，
 * 出生点上站着一个糯米团。画面就是游戏自己的 Stage，所以画出来的和玩起来的一模一样。
 * 每一串的长短和真的 Sim 一样（画面按第几个找），`still.test.ts` 拿真的比。
 */
import type { Level, Pt } from '../physics/level';
import type { ArmView, FadingView, PlayerView, PropView, RopeView, SimView, SpringView } from '../render/view';
import { PLAYER_COLORS } from '../physics/config';

/** 站着的糯米团：两条胳膊垂在两边。 */
function standing(at: Pt): PlayerView {
  const arm = (side: -1 | 1): ArmView => {
    const pts = [
      { x: at.x + side * 15, y: at.y + 4 },
      { x: at.x + side * 30, y: at.y + 1 },
      { x: at.x + side * 40, y: at.y + 9 },
      { x: at.x + side * 43, y: at.y + 21 },
    ];
    return { side, hand: pts[3] as Pt, pts, grip: null };
  };
  return { id: 0, color: PLAYER_COLORS[0] as string, body: { x: at.x, y: at.y, vx: 0, vy: 0 }, arms: [arm(-1), arm(1)], aim: { x: 0, y: 0 }, dead: false, deadT: 0, deaths: 0, face: 'idle' };
}

export class Still implements SimView {
  time = 0;
  won = false;
  checkpoint = -1;
  players: PlayerView[] = [];
  ropes: RopeView[] = [];
  props: PropView[] = [];
  fadings: FadingView[] = [];
  springs: SpringView[] = [];
  level: Level;

  constructor(level: Level) {
    this.level = level;
    this.set(level);
  }

  set(level: Level): void {
    this.level = level;
    this.players = [standing(level.spawn)];
    this.ropes = (level.ropes ?? []).map((r) => {
      const pts = Array.from({ length: r.segments + 1 }, (_, k) => ({ x: r.anchor.x, y: r.anchor.y + k * r.segLen }));
      return { anchor: { ...r.anchor }, pts, handle: { ...(pts[pts.length - 1] as Pt) } };
    });
    this.props = [
      ...(level.crates ?? []).map((c): PropView => ({ kind: 'crate', w: c.w, h: c.h, x: c.x + c.w / 2, y: c.y + c.h / 2, angle: 0 })),
      ...(level.boulders ?? []).map((b): PropView => ({ kind: 'boulder', w: (b.r ?? 56) * 2, h: (b.r ?? 56) * 2, x: b.x, y: b.y, angle: 0 })),
    ];
    // 饼干编辑的时候一直在：看不见的东西没法改
    this.fadings = (level.fading ?? []).map((f) => ({ x: f.x, y: f.y, w: f.w, h: f.h, on: true, left: 99 }));
    this.springs = (level.springs ?? []).map((q) => ({ x: q.x, y: q.y, w: q.w, h: q.h, hit: Infinity }));
  }
}
