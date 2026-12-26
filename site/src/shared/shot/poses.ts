/**
 * 追着镜头跑's sixty poses, as limbs: the upper bone's direction, then the lower one's (0 straight down, 90 to the
 * right of the picture, 180 up, -90 to the left), like the freeze poses (party/freeze/poses.tsx draws them). They are
 * told apart by the arms, since those stay in the picture close up; nobody has to touch anybody, stand on one leg
 * for long, or lie down. Each language names its own.
 */
export type Limb = readonly [number, number];
export type ShotPose = { zh: string; en: string; la: Limb; ra: Limb; ll?: Limb; rl?: Limb; drop?: number; lean?: number; reach?: number };
const p = (zh: string, en: string, la: Limb, ra: Limb, more: Partial<ShotPose> = {}): ShotPose => ({ zh, en, la, ra, ...more });
const WIDE = { ll: [-24, -8], rl: [24, 8] } as const;
const LUNGE = { ll: [-44, -8], rl: [30, 30], drop: 6 } as const;
const SQUAT = { ll: [-56, 0], rl: [56, 0], drop: 11 } as const;

export const SHOT_POSES: readonly ShotPose[] = [
  p("举手投降", "Hands up!", [-98, -178], [98, 178]),
  p("双手举高", "Rollercoaster", [-150, -178], [150, 178]),
  p("Y 字", "Big Y", [-138, -138], [138, 138], WIDE),
  p("飞机翅膀", "Aeroplane", [-90, -90], [90, 90]),
  p("稻草人", "Scarecrow", [-92, -12], [92, 12]),
  p("大力士", "Strongman", [-96, 156], [96, -156], WIDE),
  p("双手叉腰", "Hands on hips", [-46, 58], [46, -58], WIDE),
  p("超人起飞", "Superhero", [-46, 58], [166, 166], LUNGE),
  p("迪斯科", "Disco", [-38, -36], [142, 142], { rl: [34, 4] }),
  p("反着迪斯科", "Backwards disco", [-142, -142], [38, 36], { ll: [-34, -4] }),
  p("招财猫", "Lucky cat", [-12, 10], [98, 176]),
  p("左手招财", "Other lucky cat", [-98, -176], [12, -10]),
  p("小茶壶", "Little teapot", [-46, 58], [96, 132], { lean: -6 }),
  p("射箭", "Archer", [-90, -90], [98, -92], WIDE),
  p("打保龄球", "Bowler", [-150, -120], [30, 60], LUNGE),
  p("冲浪", "Surfer", [-74, -96], [118, 62], SQUAT),
  p("交通警察", "Traffic cop", [-90, -90], [96, 178]),
  p("直行", "Go, go, go", [-96, -178], [90, 90]),
  p("指左边", "That way!", [-90, -90], [46, -58]),
  p("指右边", "This way!", [-46, 58], [90, 90]),
  p("芭蕾", "Ballerina", [-140, 142], [140, -142], { reach: 1.32 }),
  p("比大心", "Big heart", [-126, 118], [126, -118], { reach: 1.12 }),
  p("半颗心", "Half a heart", [-126, 118], [20, 14]),
  p("另外半颗心", "The other half", [-20, -14], [126, -118]),
  p("自由女神", "Torch bearer", [-22, 64], [172, 176]),
  p("左手举火炬", "Left-hand torch", [-172, -176], [22, -64]),
  p("企鹅", "Penguin", [-20, -78], [20, 78]),
  p("机器人", "Robot", [-90, 2], [90, 178]),
  p("机器人关机", "Robot, rebooting", [-44, -88], [90, -2]),
  p("僵尸", "Zombie shuffle", [-62, -96], [118, 84]),
  p("气球人", "Tube man", [-128, -52], [128, 52], { lean: 6 }),
  p("气球人漏气", "Tube man, deflating", [-52, -128], [52, 128], { lean: -6 }),
  p("左边波浪", "Wave going left", [-112, -60], [60, 112]),
  p("右边波浪", "Wave going right", [-60, -112], [112, 60]),
  p("埃及壁画", "Tomb painting", [-90, -178], [90, 2], { ll: [-20, -4] }),
  p("服务生", "Waiter", [-10, -4], [60, 170]),
  p("左手端盘子", "Left-hand waiter", [-60, -170], [10, 4]),
  p("两手端盘子", "Two trays", [-60, -170], [60, 170]),
  p("举杠铃", "Weightlifter", [-120, -178], [120, 178], SQUAT),
  p("深蹲举重", "Heavier than it looked", [-105, -165], [105, 165], SQUAT),
  p("伸懒腰", "Monday morning", [-155, 140], [160, 160], { lean: 5 }),
  p("打哈欠", "Long day", [-160, -160], [155, -140], { lean: -5 }),
  p("挠头", "No idea", [-46, 58], [128, -112]),
  p("左手挠头", "Still no idea", [-128, 112], [46, -58]),
  p("双手抱头", "Oh no!", [-104, 134], [104, -134], { reach: 0.86 }),
  p("敬礼", "Salute", [-8, -4], [100, -128]),
  p("左手敬礼", "Wrong-hand salute", [-100, 128], [8, 4]),
  p("望远", "Land ahoy", [-90, -90], [100, -128], LUNGE),
  p("耸肩", "Whatever", [-34, -118], [34, 118]),
  p("抓痒猴子", "Monkey", [-62, 100], [150, -150]),
  p("半只猴子", "Upside-down monkey", [-150, 150], [62, -100]),
  p("拉弓朝右", "Archer, other side", [-98, 92], [90, 90], WIDE),
  p("开车", "Old van driver", [-40, 128], [40, -128], SQUAT),
  p("海星", "Starfish", [-118, -118], [118, 118], WIDE),
  p("滑雪", "Skier", [-26, -62], [26, 62], SQUAT),
  p("走钢丝", "Tightrope", [-102, -84], [84, 102], { lean: 5 }),
  p("大猩猩", "Gorilla", [-62, -16], [62, 16], SQUAT),
  p("左高右低", "See-saw", [-128, -128], [52, 52]),
  p("右高左低", "See-saw, other end", [-52, -52], [128, 128]),
  p("立正", "Like a statue", [-6, -2], [6, 2]),
];

/** The other way round, as in a mirror. */
export const flip = (q: Pick<ShotPose, "la" | "ra">): Pick<ShotPose, "la" | "ra"> => ({ la: [-q.ra[0], -q.ra[1]], ra: [-q.la[0], -q.la[1]] });
const apart = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
/** How far apart two pairs of arms are: the worst bone, in degrees. */
export const armsApart = (a: Pick<ShotPose, "la" | "ra">, b: Pick<ShotPose, "la" | "ra">) => Math.max(apart(a.la[0], b.la[0]), apart(a.la[1], b.la[1]), apart(a.ra[0], b.ra[0]), apart(a.ra[1], b.ra[1]));
export { apart };
