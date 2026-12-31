// The words both pages use for a dance: the stages, the moves, the dances, the awards. Chinese and
// English, in the page's language (common.ts's tr), with the other language beside it where a
// mixed room reads it off the TV.
import type { Difficulty } from "../../../party-base/src/index";
import { routineById, type Move, type Routine } from "../shared/catalog";
import { EXERCISE_HOW } from "../shared/exercise";
import { songById, type Song } from "../shared/songs";
import { HALVES } from "../shared/halves";
import type { Part } from "../shared/lesson";
import { CUES } from "../shared/realsteps";
import { STEPS } from "../shared/steps";
import type { Results, Team, TeamsResult } from "../shared/protocol";
import type { Show, Stage } from "../shared/show";
import type { Verdict } from "../shared/taps";
import { el, getLang, tr } from "./common";

export function stageName(s: Stage): string {
  switch (s) {
    case "warmup":
      return tr("热身", "Warm-up");
    case "watch":
      return tr("看一遍", "Watch");
    case "follow":
      return tr("跟一遍", "Your turn");
    case "intro":
      return tr("前奏", "Intro");
    case "countdown":
      return tr("准备", "Get ready");
    case "dance":
      return tr("跳！", "Dance!");
    case "cooldown":
      return tr("收尾", "Cool-down");
  }
}

/** One line under the stage on the TV: what to do now. */
export function stageHint(s: Stage, metronome: boolean): string {
  if (metronome) return s === "countdown" ? tr("要开始了", "Here it comes") : tr("每一拍动一下手机", "Move your phone on every beat");
  switch (s) {
    case "warmup":
      return tr("跟着拍子慢慢动，活动开", "Move gently with the beat to loosen up");
    case "watch":
      return tr("先看，放慢了", "Watch first, slowed down");
    case "follow":
      return tr("跟着做：手机拿在手里跳，或者开摄像头跳", "Do it with me: dance with your phone in hand, or with its camera on");
    case "intro":
      return tr("听前奏，准备好", "The intro: get ready");
    case "countdown":
      return tr("要开始了", "Here it comes");
    case "dance":
      return tr("手机拿在手里跳，或者开摄像头跳", "Dance with your phone in hand, or with its camera on");
    case "cooldown":
      return tr("慢下来，深呼吸", "Slow down and breathe");
  }
}

export const difficultyName = (d: Difficulty) => (d === "easy" ? tr("简单", "Easy") : d === "medium" ? tr("中等", "Medium") : tr("困难", "Hard"));
export const styleName = (s: Routine["style"]) => (s === "square" ? tr("广场舞", "Plaza dance") : tr("流行", "Pop"));

const zh = () => getLang() === "zh";
export const moveName = (m: Move) => (zh() ? m.name_zh : m.name_en);
/** The move's name in the other language. */
export const moveOther = (m: Move) => (zh() ? m.name_en : m.name_zh);
export const routineName = (r: Routine) => (zh() ? r.name_zh : r.name_en);
export const songTitle = (s: Song) => (zh() ? s.title_zh : s.title_en);
export const songArtist = (s: Song) => (zh() ? s.artist_zh : s.artist_en);
/** Where a practice dance is from, when it's from somewhere (else null: it's this site's own). */
export const routineFrom = (r: Pick<Routine, "id">): string | null => (r.id === "flash-step" ? tr("安徽花鼓灯", "Anhui Huagudeng") : null);
/** Who a dance is by: a song's singer; a practice dance's home, or that it's one. */
export function danceBy(id: string): string {
  const s = songById(id);
  if (s) return songArtist(s);
  const r = routineById(id);
  return r ? (routineFrom(r) ?? tr("练习舞", "Practice dance")) : "";
}
/** A dance's name by its id: one of the library's, or a song's title. */
export function danceName(id: string): string {
  const r = routineById(id);
  if (r) return routineName(r);
  const s = songById(id);
  return s ? songTitle(s) : "";
}
/** The same on a card with room for `most` letters: a longer one goes without what's in brackets after it, "The Ketchup Song (Aserejé)". */
export function cardName(id: string, most: number): string {
  const name = danceName(id);
  return name.length > most ? name.replace(/\s*[（(][^（(]*$/, "") : name;
}

export function bodyHint(m: Move): string {
  if (m.body === "arms") return m.seated_ok ? tr("只动手臂，坐着也行", "Arms only, sitting is fine") : tr("只动手臂", "Arms only");
  return m.body === "arms+steps" ? tr("手臂加踏步", "Arms and steps") : tr("全身", "Whole body");
}

export function awardName(k: keyof Results["awards"]): string {
  return k === "steady" ? tr("最稳", "Steadiest") : k === "hype" ? tr("最嗨", "Wildest") : tr("最努力", "Hardest worker");
}
export function awardWhy(k: keyof Results["awards"]): string {
  return k === "steady" ? tr("离拍子最近", "closest to the beat") : k === "hype" ? tr("连着踩准最多拍", "the longest run on the beat") : tr("动得最多", "moved on the most beats");
}

// ---------- 分两队比赛: Red against Blue

export function teamName(t: Team): string {
  return t === 0 ? tr("红队", "Red") : tr("蓝队", "Blue");
}
/** A team's score as the screens write it (one decimal); nobody counted: a dash. */
export function teamPoints(x: number | null): string {
  return x === null ? "–" : x.toFixed(1);
}
/** Who won, in a few words. */
export function teamOutcome(r: TeamsResult): string {
  if (r.winner !== null) return tr(`${teamName(r.winner)}赢了！`, `${teamName(r.winner)} wins!`);
  return r.by === "draw" ? tr("平手！", "It's a draw!") : tr("这一首没比成", "No contest this time");
}
/** How it was decided, when that needs saying. */
export function teamWhy(r: TeamsResult): string {
  if (r.by === "timing" && r.winner !== null) return tr(`分数一样，${teamName(r.winner)}踩得更准`, `Level on points: ${teamName(r.winner)} was closer to the beat`);
  if (r.by === "none") {
    const empty = r.counted[0] === 0 ? 0 : 1;
    return tr(`${teamName(empty)}没有人从头跳到尾`, `Nobody on ${teamName(empty)} danced it through`);
  }
  if (r.by === "draw") return tr("分数和准头都一样", "Level on points and on timing");
  return tr("队分是队员分数的平均", "A team's score is the average of its dancers'");
}
/** 「红队 2 : 1 蓝队」: the dances each has won. */
export function teamWinsLine(wins: readonly [number, number]): string {
  return `${teamName(0)} ${wins[0]} : ${wins[1]} ${teamName(1)}`;
}

/**
 * What the results say every few dances (Results.remind), on the TV and the phones: have some water,
 * or rest a few minutes. A word on its own line, then what to do.
 */
export function remindWords(r: NonNullable<Results["remind"]>): { title: string; text: string } {
  return r === "rest"
    ? { title: tr("休息一下", "Time for a rest"), text: tr("跳了半个小时，坐下歇几分钟，喝点水再跳。", "Half an hour of dancing: sit down for a few minutes and have some water.") }
    : { title: tr("喝水时间", "Water break"), text: tr("大家喝口水，歇口气再跳下一首。", "Everyone have a drink and catch your breath before the next one.") };
}
export function remindBox(r: NonNullable<Results["remind"]>): HTMLElement {
  const { title, text } = remindWords(r);
  const box = el("p", "remind");
  box.append(el("strong", "remind-title", title), el("span", "remind-text", text));
  return box;
}

/** The phone's big button while nothing is scored: what to do instead. */
export function restHint(s: Stage): string {
  switch (s) {
    case "warmup":
      return tr("跟着大屏慢慢动", "Move gently with the TV");
    case "watch":
      return tr("先看大屏", "Watch the TV first");
    case "countdown":
      return tr("准备好", "Get ready");
    case "cooldown":
      return tr("慢下来，深呼吸", "Slow down and breathe");
    default:
      return verdictText(null);
  }
}

export function verdictText(v: Verdict | null): string {
  if (v === "hit") return tr("踩准了", "On the beat");
  if (v === "close") return tr("差一点", "Almost");
  if (v === "miss") return tr("动起来", "Move it");
  return tr("跟着老师跳", "Dance with the coach");
}

/** A gold move coming (show.ts goldIn): `k` beats away, 0 on it. */
export function goldAheadText(k: number): string {
  return k === 0 ? tr("金色动作：就是这一拍，用力！", "Gold move: this beat, go big!") : tr(`金色动作还有 ${k} 拍`, `Gold move in ${k}`);
}

/** The TV once a gold move is judged: `n` of `of` dancers got it. */
export function goldCheerText(n: number, of: number): string {
  if (of === 1) return tr("金色动作，跳中了！", "Gold move! You got it");
  return n >= of ? tr("金色动作！全场都跳中了", "Gold move! Everyone got it") : tr(`金色动作！${n} 人跳中`, `Gold move! ${n} got it`);
}

/** A phone's verdict on a gold move it got. */
export const goldVerdictText = () => tr("金色！", "Gold!");

/** The TV when every dancer got a beat PERFECT together. */
export const allPerfectText = () => tr("全场完美！", "Everyone PERFECT!");

/** The results' highlight (coach/replay.ts): whose, and how many of its beats were PERFECT. */
export function highlightText(name: string, perfect: number, beats: number): string {
  return perfect >= beats ? tr(`本场高光：${name}，连续 ${beats} 拍完美`, `Highlight: ${name}, ${beats} PERFECT beats in a row`) : tr(`本场高光：${name}，${beats} 拍里 ${perfect} 拍完美`, `Highlight: ${name}, ${perfect} of ${beats} beats PERFECT`);
}

/** The TV's words over a dancer for how well they danced a beat (shared/taps.ts ratingOf: 0 to 4), then a gold move got. */
export const ratingWords = (): readonly string[] => [tr("错过", "MISS"), tr("还行", "OK"), tr("不错", "GOOD"), tr("超棒", "SUPER"), tr("完美", "PERFECT"), tr("金色！", "GOLD!")];

/** "about 5 min" for a whole show: lead, count-in, dance and cool-down. */
export function showMinutes(show: Show): string {
  const ms = show.leadMs + show.countIn * show.beatMs + show.danceMs + show.tailMs;
  const min = Math.max(1, Math.round(ms / 60000));
  return tr(`约 ${min} 分钟`, `about ${min} min`);
}

/** m:ss */
export const clockOf = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** How to do each move, in one line (the coach shows it; this says it). Mirrored like the coach: "right" is your right. */
const HOW: Record<string, readonly [string, string]> = {
  ...EXERCISE_HOW,
  // 花鼓灯 (闪身步·浪子踢球)
  "hg-cart": ["身体半转，一手在肚子前、一手在身后，双脚原地踩，像踩水车", "Half turned, one arm across your belly and one behind you, treading on the spot like a water wheel"],
  "hg-flash": ["往右一蹿，左脚马上并过去，刹住两拍不动；再往左", "Shoot out to the right, snap the left foot in, and stop dead for two counts; then to the left"],
  "hg-kick": ["蹲下看球，右脚往后勾，再贴着地往左前方一踢，停住", "Sink and look at the ball, cock your right foot, kick low across to the left, and hold it"],
  "hg-kick-l": ["蹲下看球，左脚往后勾，再贴着地往右前方一踢，停住", "Sink and look at the ball, cock your left foot, kick low across to the right, and hold it"],
  "hg-bear": ["双手举高落下来，脚跳开，浑身一抖；再举高，脚交叉，再抖", "Hands up and down past your face, jump your feet apart and shiver; then again with your feet crossed"],
  "hg-sway": ["坐低，右手从脸前画大圈，头跟着转，两圈；再换左手", "Sit low, your right arm drawing big circles past your face, head going round with it; then the left"],
  "hg-tiger": ["往右跨一大步坐下去，右拳举过头，头转左一瞪，停住；再往左", "A big step right and sink, right fist over your head, glare to the left and hold; then to the left"],
  // the arms alone
  "shoulder-roll": ["双肩往后绕圈，手臂放松", "Roll your shoulders back in circles, arms loose"],
  "open-arms": ["双臂张开挺胸，再收回胸前", "Open your arms wide, chest up, then bring them in"],
  "side-wave": ["双手举过头，左右摇摆", "Arms up over your head, wave them side to side"],
  "handkerchief-flower": ["双手在两边转圈，一高一低再换", "Twirl your hands at your sides, one high, one low, then swap"],
  "hand-jive-1": ["拍腿两下，拍手两下，手心朝下上下交叉两下，再换手两下", "Pat your thighs twice, clap twice, one hand over the other twice, then swap, twice"],
  "hand-jive-2": ["右拳敲左拳两下，换过来两下，右拇指往后指两下，左拇指两下", "Fist on fist twice, swap, twice; right thumb over your shoulder twice, then the left"],
  "disco-roll": ["小臂互相绕，越绕越高；再一根手指指天、指胯，两次", "Roll your forearms higher and higher, then point to the sky and down to your hip, twice"],
  // the real steps
  march: ["原地踏步，手臂前后甩", "March on the spot, arms swinging"],
  "march-clap": ["原地踏步，每两拍拍一下手", "March on the spot, clap every second beat"],
  "side-step-touch": ["往右跨一步，左脚收过来点一下、拍手；再往左", "Step right, bring the left foot in with a tap and a clap; then left"],
  "side-close": ["右、并、右、点，手往上甩再拍手；再往左", "Right, together, right, tap, arms sweeping up to a clap; then left"],
  "heel-tap": ["脚跟往前点一下、收回来，左右轮流，双手往下按", "One heel out in front and home, then the other, hands pressing down"],
  "step-knee-lift": ["踏一步，另一只膝盖抬起来，双手从上面落到膝盖两边", "Step, lift the other knee, and bring your hands down round to it"],
  "leg-curl": ["踏一步，另一只脚跟往后勾，双拳往前伸、再拉回来", "Step, curl the other heel up behind, fists out and pulled back"],
  "hip-bump": ["双手叉腰，胯右右、左左，再右、左、右、左", "Hands on hips: bump right twice, left twice, then right, left, right, left"],
  grapevine: ["往右一步，左脚从后面交叉，再一步，点一下拍手；再往左", "Step right, cross behind, step right, tap and clap; then back to the left"],
  "grapevine-turn": ["往右走三步转一圈，点一下拍手；再往左转回来", "Three steps to the right turning once round, tap and clap; then back to the left"],
  "v-step": ["右脚左脚往前分开，再一只一只收回，手跟着举、跟着放", "Right then left foot out wide in front, then back in, the arms going up and down with them"],
  "k-step": ["往四个斜角走，每一步另一只脚跟过去点一下、拍手", "Step out to each corner and back, the other foot following with a tap and a clap"],
  "walk-kick": ["往前走三步踢左脚，往后退三步点一下、拍手", "Walk up three and kick, walk back three, tap and clap"],
  "walk-swing": ["往前走四步，往后退四步，手大大地甩", "Four steps up, four steps back, arms swinging big"],
  "jazz-box": ["右脚跨到前面，左脚退，右脚往右，左脚并好：走一个方块", "Cross the right in front, back on the left, right to the side, left together: a box"],
  "rocking-chair": ["右脚往前踩、回来，往后踩、回来，像摇椅", "Rock forward on the right and back, rock back and forward again, like a rocking chair"],
  skater: ["往右滑一大步，左脚收到后面，左手甩到前面；再往左", "A long slide to the right, left foot tucked behind, left arm across; then to the left"],
  charleston: ["右脚往前，踢左脚，左脚往后，右脚往后点，手反着甩", "Forward, kick, back, tap behind, the arms swinging against your legs"],
  wipe: ["一只手叉腰，另一只手像擦窗户画半圆，左右换，胯跟着走", "One hand on your hip, the other wiping half a circle on a window, side to side, hips and all"],
  "cross-step": ["右脚往左前方跨，左脚往右前方跨，右脚退、左脚退，手绢左右甩", "Right foot crosses in front, then the left, then step back, back, the hankies swinging"],
  "yangge-twist": ["往前两步、往后两步，扭起腰，手绢一前一后甩", "Two steps up, two back, twisting your waist, a hanky in front and one behind"],
  "cha-side": ["往右恰恰恰三小步，左脚往后踩、再回来；换左边", "Cha-cha-cha to the right, rock back on the left and forward; then the other way"],
  jianzi: ["脚往里踢，另一边的手去碰；再往外踢，同一边的手去碰，像踢毽子", "Kick a foot up on the inside to the other hand, then on the outside to its own: a shuttlecock"],
  "eight-step-sway": ["往前、脚跟点、退、点，往右、往左、收、收，每一步都甩胯", "Forward, heel, back, tap, out, out, in, in, and a hip on every step"],
  "kemusan-hand-twirl": ["踩一步扣膝盖，双手在胯前绕花手，左右换", "Step and turn the other knee in, your hands rolling over that hip, side to side"],
  "cha-basic": ["右脚往前、回来，恰恰恰；左脚往后、回来，恰恰恰", "Rock forward on the right, back, cha-cha-cha; rock back on the left, forward, cha-cha-cha"],
  "salsa-side": ["往右一步、回来、并脚、停；再往左", "Out to the right, back, together, hold; then the left"],
  "disco-fever": ["一只手叉腰，另一只手指天、再指胯，一拍一下，四拍换手", "One hand on your hip, the other points to the sky and down to your hip, four times, then swap"],
  "raise-roof": ["左右点步，双手手心朝上，一拍一拍往上顶", "Step and tap side to side, both palms pushing the roof up on every beat"],
  "cabbage-patch": ["双拳并着在胸前画大圈，重心左右换，四拍换方向", "Both fists together drawing a big circle, leaning into it; the other way after four"],
  sprinkler: ["一只手放脑后，另一只手伸直，一格一格转过去，再一口气转回来", "One hand behind your head, the other arm ticking round, then all the way back"],
  lawnmower: ["往下抓、往上拉，两次；再双手推着走", "Reach down and pull the cord, twice; then push it along"],
  "shopping-cart": ["踏步推着车，右手从架子上拿两样放进去，再换左手", "March with your cart: take two things off the shelf with your right hand, then two with your left"],
  swim: ["双手轮流往前划四下，再捏着鼻子往下沉、浮上来", "Four strokes of front crawl, then hold your nose, sink, and come up"],
  twist: ["脚尖和膝盖左右拧，手反着甩，一边拧一边蹲下去、再起来", "Swivel your toes and knees side to side, arms the other way, down and up again"],
  floss: ["双手一起甩：右、左、右（一手到身后）；左、右、左。胯反着走", "Swing both arms right, left, right with one behind you; then left, right, left. Hips the other way"],
  "body-roll": ["胸口、肚子、胯，一节一节往前送，像一个波浪", "Chest, tummy, hips: one after the other, like a wave going down"],
  "arm-roll": ["右、并、右、点，小臂一直绕，第四拍往两边打开", "Right, together, right, tap, rolling your forearms, and throw them open on four"],
  "kick-ball-change": ["踢、后、踩，两次；往前走两步，退回来拍手", "Kick, ball, change, twice; walk up two, back, together and clap"],
  "running-man": ["一只脚往前踩，另一只同时往后滑，再抬膝盖，左右轮流", "One foot steps forward as the other slides back, then the knee comes up; keep swapping"],
  "t-step": ["一只脚转着往旁边挪，另一只脚点一下、收一下，四拍换边", "One foot swivels you sideways while the other taps and lifts; swap after four"],
  // Dynamite, Gentleman, Levitating, Waka Waka, Uptown Funk, CAN'T STOP THE FEELING!
  "dyn-fire": ["踏步时左右手轮流打开，再往右、往左大弓步，手往上划出去", "Step with one arm opening, then the other; then a big lunge right and left, the arm sweeping up"],
  "dyn-head": ["双手抱头摇两下，往下打两拳，双手放耳边，再打开、踢一脚", "Hands behind your head, two punches down, hands by your ears, then open wide and kick"],
  "gm-arrogant": ["一只手抱胸，一只手摸下巴，胯左右甩，表情要拽", "One arm folded, a hand at your chin, hips swinging, looking down your nose"],
  "gm-snap": ["双手举在头两边打响指，胯左右甩", "Hands up beside your head, snapping, hips swinging"],
  "gm-turn": ["双手叉腰转到背面甩胯，再转回来甩", "Hands on hips, turn your back and swing, then turn round and swing again"],
  "lev-moon": ["小步左右点，手往下按、抖肩；再指你、指自己、往外、指天", "Little steps, hands pressing down, shoulders shaking; then point out, in, to the side, and up"],
  "lev-need": ["右手放脑后左右摇，再指着天转一圈", "Right hand behind your head, sway; then a finger to the sky and once round"],
  "lev-float": ["手心朝上慢慢托到头顶，再翻过来慢慢落下", "Palms up, float your arms up over your head, turn them over and float down"],
  "lev-fly": ["往旁边跨一大步张开翅膀，收脚抱住自己，左右换", "A long step to the side with your wings out, then in, and hug yourself; both ways"],
  "waka-eh": ["合掌踏步，手一拍一拍往上顶，第 5、6 拍双手往上抛开", "Palms together, marching, pushing up on every beat; throw your arms open on 5 and 6"],
  "waka-hips": ["侧过身，双手举过头，屁股一拍一拍往后送；四拍换边", "Side on, arms up, pushing your hips back on every beat; the other side after four"],
  "waka-stomp": ["蹲低往前倾，左右跺脚，双手跟着甩", "Low and leaning in, stamp from foot to foot, arms swinging with you"],
  "uf-snap": ["往旁边一步，另一只脚在后面点，双手甩过去打响指", "Step out, tap behind, swing both arms over and snap"],
  "uf-hot": ["蹲低扇风四拍，站起来双手举高，再掸掸左右肩膀", "Down low fanning yourself, up with your arms, then brush off your shoulders"],
  "uf-watch": ["往右滑、往左滑，双手一摊，指自己眼睛，再指大家", "Slide right, slide left, palms up, two fingers at your eyes, then point at everyone"],
  "cs-tube": ["双手举高软软地左右甩，第 7 拍瘪下去，第 8 拍弹起来", "Arms up and floppy, blown side to side; collapse on 7, shoot up on 8"],
  // the songs' own dances (src/shared/songmoves.ts)
  "horse-ride": ["两手腕交叉像握着缰绳，膝盖弯：右、左、右右，左、右、左左地跳", "Wrists crossed like holding the reins, knees bent: hop right, left, right-right, then left, right, left-left"],
  "horse-lasso": ["左手横在胸前，右手举过头顶转圈甩绳，脚继续骑马", "Left forearm across your chest, right hand circling over your head like a lasso, feet still riding"],
  "sexy-lady": ["双手叉腰，胯一拍往右顶、一拍往左顶，抖起来", "Hands on your hips, pop your hips right, then left, a beat each: shake it"],
  "disco-point": ["蹲低，左手往左上方指天、右手往下指地，弹四下；再双手举高摇", "Stay low, left arm pointing up and out, right hand pointing down, bounce four times; then both arms up, swaying"],
  "gangnam-strut": ["右手贴胸口，左右迈步点地，肩膀跟着甩", "Right hand on your chest, step and tap side to side, shoulders swinging with it"],
  "gangnam-bounce": ["拳头放胸前，膝盖弹一下、胯往前顶一下", "Fists at your chest: bounce your knees, then push your hips forward"],
  "hey-point": ["左右晃三拍，第四拍往前一指（嘿！），再换手", "Sway for three, point forward on four (hey!), then the other hand"],
  "gangnam-pose": ["右腿往外踢出去，身体往右斜，右手往上，定住", "Kick your right leg out, lean right, right arm up, and hold"],
  "macarena-arms": ["右手往前伸手心向下，左手也是；翻成手心向上；右手搭左肩，左手搭右肩；右手放脑后，左手也是", "Right arm out palm down, then the left; turn the palms up; right hand to left shoulder, left to right; right hand behind your head, then the left"],
  "macarena-hips": ["右手放左边胯前，左手放右边；右手放右后兜，左手放左后兜；扭三下胯，跳起来往左转（嘿！）", "Right hand to the front of your left hip, left to the right; hands to your back pockets; roll your hips three times, jump and turn left (hey!)"],
  "kms-bow": ["右拳包在左掌里，弯腰鞠躬，再起来", "Right fist in your left palm, bow, then come up"],
  "kms-guai": ["右脚踝往外一拐，膝盖跟着出去，再换左边；一拍一只脚，不踩实", "Tip your right ankle out, knee and all, then the left: a foot a beat, no weight on it"],
  "kms-swing": ["双手低低地往右甩、往左甩，四下；再在胸前绕四圈，脚一直拐", "Swing both hands low, right, left, right, left, then roll them at your chest; the ankles never stop"],
  "kms-roll-throw": ["双手从左下往右上一甩，停在上面；再放下来，跟着脚扇", "Throw both hands from low left to high right and leave them there; then let them drop and flap"],
  "kms-cross": ["手腕交叉架在脖子前，头转右、转左，手翻开，再往两边打开", "Wrists crossed at your neck, look right, look left; let the hands bloom, then open your arms wide"],
  "kms-open-up": ["双手举到下巴边，手腕挨着手腕翻，右边四下、左边四下", "Hands by your chin, wrist against wrist, turning over and over: four on the right, four on the left"],
  "kms-open-guai": ["手心朝下往右前方按四下，像擦桌子，再划到左前方擦四下", "Palms down to your front right, wipe the table four times; sweep across, and four on the left"],
  "kms-xiao": ["右、左、右、左擦四下，再双手往两边一摊，两次", "Wipe right, left, right, left; then fling your hands open to the sides, twice"],
  "zx-swing": ["双脚分开，重心左右换，拳头在胸前跟着甩", "Feet apart, shift your weight side to side, fists at your chest swinging with it"],
  "zx-raise": ["右脚往外一步双手直直举高，收回；再换左边", "Step out on the right with both arms straight up, come back; then the left"],
  "zx-push-walk": ["往前走三步双手往前推，并脚；再退回来", "Walk forward three steps pushing your hands forward, feet together; then walk back"],
  "zx-oath": ["右脚往外一步，右拳举到太阳穴边，左手叉腰，收回；再换左边", "Step out on the right, right fist up by your temple, left hand on your hip; back in; then the other side"],
  "zx-travel-clap": ["往左走两步并脚，第四拍拍手；小跳着到右肩上、左肩上拍手，回来", "Step together to the left twice, clap on four; hop back with a clap over each shoulder"],
  "zx-flower": ["右脚往右前方一步，双手捧起往前上方送出去，收回；再换左边", "Step to the front right, offer your cupped hands up and forward, come back; then the left"],
  "zx-reach-pull": ["右脚往前一步双手平伸手心向上，拳头收回腰边；再换左脚", "Step forward on the right, reach both arms out palms up, pull your fists back to your waist; then the left"],
  "zx-wave-high": ["左右并步，双手在头上举成V字跟着摆", "Step together side to side, arms up in a V swaying with you"],
  "zx-pose": ["右手直直往上，左手往前平举，右脚尖点在前面", "Right arm straight up, left arm forward, right toes pointed in front"],
  "aini-wings": ["双手往两边斜下打开像翅膀，膝盖跟着拍子弹", "Arms out and down at your sides like wings, bounce your knees on the beat"],
  "aini-jianzi": ["双手打开，左右脚轮流从里面往上踢，像踢毽子", "Arms out, kick each foot up on the inside in turn, like kicking a shuttlecock"],
  "aini-skip-turn": ["小跳着转一圈，左手叉腰，右手在头上画半圈；再双手叉腰扭四下", "Skip round in a circle, left hand on your waist, right hand drawing a half circle over your head; then hands on your waist, twist four times"],
  "aini-heart": ["双手在下巴边比个心，左右摇", "Make a heart with your hands by your chin, sway side to side"],
  "apt-stack": ["拳头一上一下往上叠到下巴（아파트 游戏），再点头", "Stack your fists one on top of the other up to your chin (the 아파트 game), then nod"],
  "apt-drum": ["膝盖弹，两手轮流拍大腿打鼓，拍手，右手举起来", "Bounce and drum on your thighs, clap, then right hand up"],
  "apt-rlr-clap": ["身体斜一点：右手举、左手举、右手举，拍手；再换另一边", "Turn a little to the side: right hand up, left, right, clap; then the other side"],
  "apt-climb": ["左右小步，双手一节一节往上爬，再张开双手点点头", "Small side steps as your hands climb up hand over hand, then open your arms wide and nod"],
  "apt-headphones": ["往右一步伸出右手，收回；往左一步；拍手，双手放耳边像戴耳机", "Step right reaching out, back; step left; clap, then hands to your ears like headphones"],
  "cupid-right": ["往右跨一步、并一步，一共四次", "Step right and close, four times over"],
  "cupid-left": ["往左跨一步、并一步，一共四次", "Step left and close, four times over"],
  "cupid-kick": ["右脚踢、收，左脚踢、收，来两遍", "Kick right, back; kick left, back; twice"],
  "cupid-walk": ["原地走八步，同时往左转四分之一圈", "Walk eight steps on the spot, turning a quarter to the left"],
  "cha-left": ["左脚往左跨一大步，右脚贴着地拖过去", "A big step left, the right foot dragged in along the floor"],
  "cha-right": ["右脚往右跨一大步，左脚贴着地拖过去", "A big step right, the left foot dragged in along the floor"],
  "cha-back": ["往后退四步：右、左、右、左", "Four steps back: right, left, right, left"],
  "cha-hop": ["双脚一起往前跳一下", "Jump forward once, both feet together"],
  "cha-hop2": ["双脚一起往前跳两下", "Jump forward twice, both feet together"],
  "cha-hops": ["双脚一起，一拍跳一下，一直跳", "Both feet together, a hop on every beat, keep going"],
  "cha-stomp-r": ["右脚抬起来，用力往下跺一下", "Lift your right foot and stamp it down hard"],
  "cha-stomp-l": ["左脚抬起来，用力往下跺一下", "Lift your left foot and stamp it down hard"],
  "cha-stomp2-r": ["右脚跺两下", "Stamp your right foot twice"],
  "cha-stomp2-l": ["左脚跺两下", "Stamp your left foot twice"],
  "cha-cha": ["右脚往前点一下、收回，原地恰恰恰；再换左脚", "Rock forward on the right, back, then cha-cha-cha on the spot; then the left"],
  "cha-turn": ["原地踩着小步，往左转四分之一圈", "Little steps on the spot, turning a quarter to the left"],
  "cha-criss": ["跳起来双脚交叉落地，再跳起来分开落地", "Jump and land with your feet crossed, jump again and land them apart"],
  "cha-knees": ["弯腰双手扶膝盖，膝盖往里往外开合", "Bend over, hands on your knees, the knees swinging in and out"],
  "cha-funky": ["随便扭：身体波浪，肩膀抖起来", "Anything goes: roll your body, shake your shoulders"],
  "cha-clap": ["左右踏步，每一拍拍一下手", "Step side to side, a clap on every beat"],
  "cha-freeze": ["定住！一动不动", "Freeze! Not a move"],
  "cha-low": ["膝盖往外打开，一拍比一拍蹲得更低", "Knees out, a little lower on every beat"],
  "cha-top": ["从蹲着慢慢站起来，双手举到最高", "Up from low, slowly, your hands up as high as they go"],
  "cha-reverse": ["跳起来转半圈，面向后面", "Jump and turn halfway round, to face the back"],
  "cha-charlie": ["右脚往前踩、左脚往前踢；左脚往后踩、右脚往后点，前后摇", "Right foot forward and kick the left; left foot back and touch the right behind; rock forward and back"],
  "ymca-groove": ["左右踏步，脚并过来时拍手", "Step side to side, clapping as the feet come together"],
  "ymca-pump": ["踏步，右拳往天上打一下，再换左拳", "Step side to side, punching your right fist up to the sky, then the left"],
  "ymca-letters": ["用双臂摆出字母：Y、M、C、A，一拍一个；再踏步拍手", "Make the letters with your arms, one a beat: Y, M, C, A; then step and clap"],
  "wm-watch": ["两根手指先指自己的眼睛，再指向大家，然后肩膀跟着拍子弹", "Two fingers at your own eyes, then out at everyone, then bounce your shoulders"],
  "wm-whip": ["弹两下，右手往前一甩、身体往后靠（Whip）；再举右手左右挥（Nae Nae）", "Two bounces, then throw your right arm out front and lean back (whip); then wave your right hand up high (nae nae)"],
  "wm-whip2": ["Whip 两下，再举右手左右挥（Nae Nae）", "Whip twice, then wave your right hand up high (nae nae)"],
  "wm-stanky": ["右膝弯着往里扣、往外转，四拍后换左腿；手臂张开放低", "Bend your right knee and roll it in and out, then the left leg after four beats; arms out low"],
  "wm-break": ["膝盖往里扣、脚跟往外踢，再放平，左右换着来", "Knees knocked in, heels kicked out, then flat again, side to side"],
  "wm-bop": ["踮着脚弹，手在身前一前一后划，往左挪几步再回来", "Bounce on your toes, arms rowing in front, a few steps over to the left and back"],
  "wm-yule": ["身体后靠，拳头在胯边轮流往前转（Yule）；再跳起来双手往前伸，一条腿往后踢（超人）", "Lean back and crank your fists by your hips (yule); then jump, arms out in front, one leg kicked back (Superman)"],
  "wm-duff": ["双手张开放在脸两边，胯左右顶着弹", "Hands open beside your face, bouncing your hips from side to side"],
  "ketchup-sway": ["左右踏步扭胯，脚并过来时轻轻拍手", "Step side to side swinging your hips, a soft clap as your feet come together"],
  "ketchup-hands": ["手心朝下在身前交叉、分开两次；右拇指、左拇指往肩后指；双拳绕圈", "Palms down, cross and sweep your hands apart twice; right thumb, then left thumb over your shoulders; roll your fists"],
  "ketchup-head": ["右手搭在额头往远处看，左手叉腰，胯左右扭", "Right hand to your forehead looking far off, left hand on your hip, wiggle your hips"],
  "gee-groove": ["拳头放下巴前，左右踏步，头一歪一歪", "Fists by your chin, step side to side, tilting your head"],
  "gee-crab": ["膝盖往外弯、手掌朝下放在胯边拍，往右挪四小步，再往左挪回来", "Knees bent out, hands flat by your hips patting the air, four little steps right, then back left"],
  "gee-shy": ["双手捂着脸颊，身体左右摇", "Hands on your cheeks, swaying side to side"],
  "gee-sparkle": ["双手放在眼睛旁边一张一合地闪，头左右转", "Hands by your eyes flashing open and shut, head turning side to side"],
  "gee-surprise": ["小跳一下往后缩，双手捂嘴，两次", "A little jump back, hands to your mouth, twice"],
  "gee-shiver": ["双手抱住自己，肩膀快速地抖", "Hug yourself and let your shoulders shiver"],
  "hc-seaweed": ["双手举到头边拧手腕、身体左右摇，像海草；再放到身前像水波一样摆", "Hands up by your head, wrists twisting, swaying like seaweed; then down in front, waving like water"],
  "hc-look": ["右手搭额头往右看，四拍后换左手往左看", "Right hand shading your eyes, look right; after four beats, the left hand, look left"],
  "hc-float": ["双手在身前低低地像水一样摆，膝盖一蹲一起", "Hands waving low in front like water, knees bobbing down and up"],
  "hc-dream": ["双手合起来贴在脸边像睡觉，左右摇", "Hands together by your cheek as if asleep, swaying side to side"],
  "hc-where": ["双手在胸前比心，再伸出右手找人", "A heart at your chest, then reach out your right hand, searching"],
  "hc-bounce": ["左右踏步，拳头一拍一边往上打", "Step side to side, punching a fist up, one side then the other"],
  "hc-hero": ["先蹲低、双手捧着像小草；再站起来右拳举高，当英雄", "Crouch low, hands cupped like a little blade of grass; then stand tall, right fist up: the hero"],
  "gj-sway": ["一只手臂像和服袖子一样往旁边展开，另一只手放胸前，左右换着摇", "One arm spread out to the side like a kimono sleeve, the other hand at your chest, swaying from side to side"],
  "gj-step": ["双臂张开、在身前交叉、抬右膝双手到头边、再张开；换左膝", "Arms wide, crossed in front, right knee up with your hands by your head, wide again; then the left knee"],
  "gj-butterfly": ["身体转向一边，边走边在身体两边扇手，像蝴蝶；四拍后转向另一边", "Turn to one side and walk, fluttering your hands at your sides like a butterfly; the other way after four beats"],
  "gj-peek": ["一只手搭在额头往一边偷看，另一只手叉腰；四拍后换边", "A hand at your forehead peeking off to one side, the other on your hip; swap after four beats"],
  "gj-beckon": ["右手在脸边像招财猫一样一拍一拍地招手", "Beckon with your right hand by your face, like a lucky cat, on every beat"],
  "gj-sing": ["原地转一圈、袖子张开，抬右膝双手到头边；再抬左膝", "Spin round once, sleeves opening, right knee up with your hands by your head; then the left knee"],
  "gj-voice": ["右手放在耳朵后面像在听，再往前伸出去，再回来听", "Right hand cupped behind your ear, listening; hold it out to everyone; back to listening"],
  "gj-dance": ["双手往上举成 V，再张开双臂抬一边膝盖，左右换", "Arms up in a V, then arms out wide with a knee up, one side then the other"],
  "gj-bloom": ["双手合在胸前像花苞，慢慢往上打开像花开，再张开摇", "Hands together at your chest like a bud, opening slowly up over your head like a flower, then arms wide, swaying"],
  "ny-gongxi": ["右拳包在左掌里，一拍一抖，给前面、右边、左边拜年，再鞠个躬", "Right fist in your left palm, shaken on every beat: a New Year greeting to the front, the right, the left, then a bow"],
  "ny-thumbs": ["往旁边跨一步，竖大拇指往前推，左右换", "Step to the side and push a thumbs-up forward, one side then the other"],
  "ny-come-go": ["双手往怀里招「请过来」，再往外一推「请走开」", "Beckon everyone in, then push the bad luck away"],
  "ny-mahjong": ["双手平放在桌上画圈搓麻将，再举手「胡了！」开心地晃", "Shuffle the mahjong tiles round on the table, then hands up, 'I win!', swaying happily"],
  "ny-swagger": ["原地踏步，手臂大大地摆，肩膀晃起来", "Walk on the spot, arms swinging big, shoulders rolling"],
  "ny-shout": ["双手放在嘴边喊，再双拳举过头", "Hands cupped round your mouth, shout, then both fists up"],
  "ny-zhaocai": ["一手捧着聚宝盆，另一只手往外伸、往怀里捞，左右换", "One hand holds the bowl, the other reaches out and scoops the luck in, then swap"],
  "ny-firework": ["双手合着从下往上冲，在头顶砰地张开，闪着落下来", "Hands together, shooting up, bursting open over your head, twinkling down"],
  "ny-drum": ["右手敲、左手敲，双手举高，「咚」地一起敲下去", "Right, left, both sticks up, and BOOM, both together"],
  "ny-scoop": ["弯腰把好运捧起来，举过头顶，再撒给大家", "Bend down and scoop up the luck, lift it high, then scatter it round"],
  "ny-circle": ["双臂往上画一个大圆，在头顶摇一摇，再抱住自己", "Draw a big circle up over your head, sway with it, then hug yourself"],
  "ny-ribbon": ["双手举过头顶甩红飘带，左右摇", "Hands up over your head waving red ribbons, swaying side to side"],
  "ny-crane": ["双手在胸前叠千纸鹤，再像翅膀一样张开扇", "Fold a paper crane at your chest, then open your arms like wings and flap"],
  "ny-lantern": ["双拳举在头两边像提灯笼，左右摇", "Fists up by your head like holding lanterns, swaying side to side"],
  "ny-knock": ["右拳敲两下门，再换左拳，另一只手叉腰", "Knock twice with your right fist, then twice with your left, the other hand on your hip"],
  "ny-dumpling": ["左手端碗，右手夹饺子吃两个，再揉揉肚子", "Bowl in your left hand, two dumplings into your mouth with your right, then rub your tummy"],
  "ny-toast": ["双手举杯往前敬，碰杯，仰头干了", "Raise your cup in both hands, clink, head back, bottoms up"],
};

export function moveHow(m: Move): string {
  const h = HOW[m.id];
  return h ? tr(h[0], h[1]) : "";
}

/** A move step by step in this page's language: how to stand, each count's line, what to keep in mind, what a teacher calls, the usual mistake; null for a move without them. */
export function moveSteps(m: Move): { ready: string; lines: { from: number; to: number; counts: string; text: string }[]; tip: string; call: string; slip: string } | null {
  const s = STEPS[m.id];
  if (!s) return null;
  return {
    ready: tr(s.ready[0], s.ready[1]),
    lines: s.counts.map(([from, to, zh, en]) => ({ from, to, counts: from === to ? String(from) : `${from}-${to}`, text: tr(zh, en) })),
    tip: s.tip ? tr(s.tip[0], s.tip[1]) : "",
    call: s.cue ? s.cue.flatMap((c) => (c ? tr(CUES[c][0], CUES[c][1]) : [])).join(tr("、", ", ")) : "",
    slip: s.slip ? tr(s.slip[0], s.slip[1]) : "",
  };
}

// ---------- the lesson's parts (lesson.ts)

/** A part in a word or two, for the row that shows how far a move has got. */
export function partName(p: Part): string {
  return { look: tr("看", "Watch"), feet: tr("脚", "Feet"), hands: tr("手", "Hands"), slow: tr("慢", "Slow"), full: tr("原速", "Full"), link: tr("连起来", "Join") }[p];
}
/** What everybody does in this part, big; `whole`: the move had its feet and its hands apart first. */
export function partTitle(p: Part, apart: boolean): string {
  switch (p) {
    case "look":
      return tr("先看老师跳", "Watch first");
    case "feet":
      return tr("只练脚", "Just the feet");
    case "hands":
      return tr("只练手", "Just the hands");
    case "slow":
      return apart ? tr("手脚合起来，慢慢跳", "Feet and hands together, slowly") : tr("一起慢慢跳", "Together, slowly");
    case "full":
      return tr("原速来一遍！", "Now at full speed!");
    case "link":
      return tr("两个动作连起来", "Join the two together");
  }
}
/** A word for everybody, a move learned (`n`: which comes next). */
export const praise = (n: number): string => (zh() ? ["漂亮！", "跳得真棒！", "学得真快！", "太好了！"] : ["Lovely!", "Nice!", "You've got it!", "Great!"])[n % 4]!;
/** ... and how: where to look, what to leave out. `prints`: its steps are on the floor. */
export function partHint(p: Part, prints: boolean): string {
  switch (p) {
    case "look":
      return tr("站着看，不用动", "Stand and watch, no need to move");
    case "feet":
      return prints ? tr("手叉腰，照地上的脚印踩：黄色右脚，白色左脚", "Hands on your hips, step on the prints: yellow is right, white is left") : tr("手叉腰，只动脚", "Hands on your hips, only the feet move");
    case "hands":
      return tr("脚站稳，黄手套是你的右手", "Feet still. The yellow glove is your right hand");
    case "slow":
      return tr("跟着口令，一拍一个", "One word a beat: follow the call");
    case "full":
      return tr("和音乐一样快", "As fast as the music");
    case "link":
      return tr("跳完一个，直接接下一个", "Straight from one into the next");
  }
}

/** What a beat of a dance is, for "Next: …": its part of the lesson, its move, or its stage. `now`: the beat that's on. */
export function nextName(b: { stage: Stage; move: Move | null; part?: Part; n?: number }, now: { n?: number } | null): string {
  if (b.part && now?.n === b.n) return partTitle(b.part, false);
  return b.move ? moveName(b.move) : stageName(b.stage);
}

/** What's called on each of the eight counts (the feet's, the hands' or the whole move's): "" where nothing new comes. */
export function calls(m: Move, part?: Part): string[] {
  const half = part === "feet" || part === "hands" ? HALVES[m.id]?.[part] : undefined;
  const cue = half ?? STEPS[m.id]?.cue;
  if (!cue?.length) return [];
  return Array.from({ length: 8 }, (_, k) => {
    const c = cue[k % cue.length];
    return c ? CUES[c][zh() ? 0 : 1] : "";
  });
}

/** A step in whole clauses: too long for one line, it breaks after a comma, not in the middle of 点一下地. */
function clauses(text: string): HTMLElement {
  const box = el("span");
  for (const c of text.match(/[^，。；：？！]+[，。；：？！]*/g) ?? [text]) box.append(el("span", "clause", c));
  return box;
}
function noted(cls: string, text: string): HTMLElement {
  const p = el("p", cls);
  p.append(clauses(text));
  return p;
}

/** The list of a move's steps, the count being danced lit up by litCount; `whole`: what a teacher calls and the usual mistake too; `part`: in a lesson, only what that part of it needs. Null for a move without them. */
export function stepsList(m: Move, whole = false, part?: Part): HTMLElement | null {
  const s = moveSteps(m);
  if (!s) return null;
  if (part && part !== "look" && part !== "link") return partList(m, part, s);
  const box = el("div", "coach-steps");
  const list = el("ol");
  for (const l of s.lines) {
    const li = el("li");
    li.dataset.from = String(l.from);
    li.dataset.to = String(l.to);
    li.append(el("b", "", l.counts), clauses(l.text));
    list.append(li);
  }
  // (a phone's page has room for whole paragraphs: only the TV's narrow list breaks them by the clause)
  const note = (cls: string, text: string) => (whole ? el("p", cls, text) : noted(cls, text));
  box.append(note("steps-ready", `${tr("准备：", "Ready: ")}${s.ready}`), list);
  if (whole && s.call) box.append(note("steps-tip", `${tr("口诀：", "Say it: ")}${s.call}`));
  if (s.tip) box.append(note("steps-tip", s.tip));
  if (whole && s.slip) box.append(note("steps-tip", `${tr("容易错：", "Watch out: ")}${s.slip}`));
  return box;
}

/** One part's lines beside the coach: the feet's own, the hands' own; or all of it, and what goes wrong at first. */
function partList(m: Move, part: Part, s: NonNullable<ReturnType<typeof moveSteps>>): HTMLElement {
  const own = part === "feet" || part === "hands" ? STEPS[m.id]?.[part] : undefined;
  const lines = own?.length ? own.map(([from, to, cn, en]) => ({ from, to, counts: from === to ? `${from}` : `${from}-${to}`, text: tr(cn, en) })) : s.lines;
  const box = el("div", "coach-steps");
  const list = el("ol");
  for (const l of lines) {
    const li = el("li");
    li.dataset.from = String(l.from);
    li.dataset.to = String(l.to);
    li.append(el("b", "", l.counts), clauses(l.text));
    list.append(li);
  }
  box.append(list);
  if (part === "slow" && s.slip) box.append(noted("steps-slip", s.slip));
  else if ((part === "full" || part === "slow") && s.tip) box.append(noted("steps-tip", s.tip));
  return box;
}

/** Lights up the line of a steps list (stepsList) that has this count, or the last one before it (nothing new on this one); 0 lights none. */
export function litCount(box: HTMLElement | null | undefined, count: number) {
  if (!box) return;
  const all = [...box.querySelectorAll<HTMLElement>("li")];
  const now = all.filter((li) => count >= Number(li.dataset.from)).at(-1);
  for (const li of all) li.classList.toggle("is-now", li === now);
}
