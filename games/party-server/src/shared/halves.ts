// What a teacher calls when only the feet are practised, and when only the hands are (lesson.ts): a word
// a count (CUES, realsteps.ts), round and round. A move whose own call says both at once ("right, clap")
// needs one for each half. The feet's words are checked against the steps the coach dances (tests/lesson.test.ts).
import { EXERCISE_HALVES } from "./exercise";
import { KEMUSAN_HALVES } from "./kemusan";
import type { Cue } from "./realsteps";

const TOUCH = "right tap left tap";
const OUT_HOME = "right home left home";

const SAID: Readonly<Record<string, readonly [feet: string, hands: string]>> = {
  "march-clap": ["right left", "open clap"],
  "side-step-touch": [TOUCH, "open clap"],
  "side-close": ["right together right tap left together left tap", "down _ up clap"],
  "heel-tap": ["heel home", "down up"],
  "step-knee-lift": ["right knee left knee", "up down"],
  "leg-curl": ["right curl left curl", "push pull"],
  grapevine: ["right behind right tap left behind left tap", "open in open clap"],
  "grapevine-turn": ["right turn right tap left turn left tap", "open in open clap"],
  "v-step": ["out out in in", "up up down down"],
  "k-step": ["forward tap back tap back tap forward tap", "_ clap"],
  "walk-kick": ["right left right kick left right left tap", "wave wave wave up wave wave wave clap"],
  "jazz-box": ["cross back right together", "cross back open in"],
  "rocking-chair": ["forward rock back rock", "push in pull in"],
  charleston: ["forward kick back tap", "in left in right"],
  wipe: ["right _ left _", "right _ left _"],
  "cross-step": ["cross cross back back", "right left"],
  "yangge-twist": ["forward together back together", "right left"],
  "cha-side": ["chacha right behind right chacha left behind left", "open _ cross home"],
  jianzi: ["inside down inside down outside down outside down", "left out right out right out left out"],
  "kemusan-hand-twirl": ["right knee left knee", "roll roll"],
  "cha-basic": ["forward back chacha cha back forward chacha cha", "left _ home _ right _ home _"],
  "salsa-side": ["right rock together hold left rock together hold", "open in _ _"],
  "disco-fever": ["right left right left left right left right", "sky down"],
  "raise-roof": [TOUCH, "push push"],
  "arm-roll": ["right together right tap left together left tap", "roll roll roll open"],
  "kick-ball-change": ["kick change kick change forward forward back together", "push in push in open up in clap"],
  "dyn-fire": ["right left right left big hold big hold", "in open in open up _ up _"],
  "dyn-head": ["right left right left right left tap kick", "head _ punch punch high _ open up"],
  "lev-moon": [TOUCH, "shake shake shake shake you me out sky"],
  "lev-need": ["right left right left turn turn turn turn", "head _ _ _ sky _ _ _"],
  "lev-float": ["right _ tap _ left _ tap _", "up _ _ _ down _ _ _"],
  "lev-fly": ["right _ tap _ left _ tap _", "fly fly hug _"],
  "waka-eh": ["right left", "push push push push throw throw in _"],
  "waka-stomp": ["stamp stamp", "right left"],
  "uf-snap": [TOUCH, "down snap"],
  "uf-hot": ["right left right left right left tap _", "fan fan fan fan up _ brush brush"],
  "uf-watch": ["slide tap slide tap right left right left", "right _ left _ open _ look point"],
  "cs-tube": ["right left right left right left down up", "right left right left right left down up"],
  "horse-ride": ["right left right hop left right left hop", "down down"],
  "horse-lasso": ["right left right hop left right left hop", "turn turn"],
  "hg-cart": ["right left", "right _ _ _ left _ _ _"],
  "hg-flash": ["right together hold hold left together hold hold", "open home hold hold"],
  "hg-kick": ["squat hold curl hold kick hold hold together", "down hold hold hold raise hold hold home"],
  "hg-kick-l": ["squat hold curl hold kick hold hold together", "down hold hold hold raise hold hold home"],
  "hg-bear": ["up out up cross", "raise shake"],
  "hg-tiger": ["big hold hold together", "raise hold hold in"],
  "zx-raise": [OUT_HOME, "up in"],
  "zx-push-walk": ["forward forward forward together back back back together", "push in"],
  "zx-oath": [OUT_HOME, "fist in"],
  "zx-travel-clap": ["left together left tap right together right together", "open _ _ clap clap open clap open"],
  "zx-flower": ["right _ home _ left _ home _", "in push home _ _ push home _"],
  "zx-reach-pull": ["forward _ home _", "push _ pull _"],
  "zx-wave-high": ["right together left tap", "right _ left _"],
  "apt-headphones": ["right home left home right left right left", "right home left home clap head _ _"],
  "ymca-groove": [TOUCH, "open clap"],
  "ymca-pump": [TOUCH, "punch home"],
  "ketchup-sway": [TOUCH, "open clap"],
  "gee-groove": [TOUCH, "right _ left _"],
  "hc-bounce": [TOUCH, "punch home"],
  "gj-sway": [TOUCH, "open _ change _"],
  "gj-step": ["hold hold knee down hold hold knee down", "open cross up open _ cross up open"],
  "ny-thumbs": [TOUCH, "thumb home"],
  "ny-zhaocai": [TOUCH, "open scoop"],
  "ny-ribbon": [TOUCH, "wave _ wave _"],
};

const words = (line: string): (Cue | null)[] => line.split(" ").map((c) => (c === "_" ? null : (c as Cue)));
export const HALVES: Readonly<Record<string, { feet: (Cue | null)[]; hands: (Cue | null)[] }>> = {
  ...Object.fromEntries(Object.entries(SAID).map(([id, [feet, hands]]) => [id, { feet: words(feet), hands: words(hands) }])),
  ...KEMUSAN_HALVES,
  ...EXERCISE_HALVES,
};
