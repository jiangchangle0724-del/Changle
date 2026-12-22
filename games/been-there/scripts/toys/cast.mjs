// The six travelers (index = team colour, as CHARACTERS in src/client/art/characters.tsx): who they are,
// what they wear and what they carry. The same six people as the 3D board has always had, as toys.
// `main` is the team's colour, a little brighter than its chip: vinyl under a lamp.
export const CAST = [
  {
    // 咔嚓: a girl with a blunt black bob, a bucket hat and a camera
    key: "click",
    hair: "bob", hat: "bucket", back: 15, wear: "hoodie", gear: "camera",
    face: { eye: "big", iris: 1, brow: "soft", mouth: "cat", cheek: "spot" },
    paint: { skin: "#fbc49c", hair: "#2a2128", main: "#4f86bb", trim: "#ffd25e", pants: "#34466a", shoe: "#ff7f5c", hatMain: "#4f86bb", hatTrim: "#ffd25e", gearTrim: "#e5533d" },
  },
  {
    // 呼呼: half asleep in a bear onesie and a nightcap, a pillow round the neck
    key: "snooze",
    hair: "messy", hat: "nightcap", wear: "bear", gear: "pillow",
    face: { eye: "sleepy", iris: 5, brow: "worried", mouth: "tiny", cheek: "blush" },
    paint: { skin: "#fcc9a9", hair: "#8a5a35", main: "#9458dd", trim: "#e2cdff", hatMain: "#7d45cc", hatTrim: "#fff0d2", gear: "#ffc94f", gearTrim: "#ff7fae" },
  },
  {
    // 小旗: a tour guide with a big wine-red afro and a flag
    key: "flaggy",
    hair: "afro", hat: "hairband", wear: "dress", gear: "flag",
    face: { eye: "lash", iris: 1, brow: "soft", mouth: "grin", cheek: "blush" },
    paint: { skin: "#985a36", hair: "#6e1f38", main: "#e83a69", trim: "#ffd25e", shoe: "#ffd25e", hatMain: "#ff5c86", hatTrim: "#ffd25e", gear: "#e83a69" },
  },
  {
    // 背背: a boy with teal spikes and a pack as big as he is
    key: "packy",
    hair: "spiky", hat: null, wear: "puffer", gear: "pack",
    face: { eye: "oval", iris: 0, brow: "thick", mouth: "fang", cheek: "none" },
    paint: { skin: "#eca975", hair: "#12776f", main: "#1fb39d", trim: "#ffb23e", pants: "#6b5640", shoe: "#ff8a3c", dark: "#2f4a57", gear: "#ff9a3c", gearTrim: "#b9541f", mat: "#4fb7e8" },
  },
  {
    // 箱箱: a gentleman in an amber suit and a wide hat, his suitcase beside him
    key: "trunky",
    hair: "crop", hat: "cowboy", back: 13, wear: "suit", gear: "suitcase", beard: "handlebar",
    face: { eye: "oval", iris: 1, brow: "thick", mouth: "smile", cheek: "none" },
    paint: { skin: "#7d4b30", hair: "#201718", main: "#e08a1e", trim: "#c2402f", dark: "#4a2c1c", hatMain: "#b8671a", hatTrim: "#5a3216", gear: "#c0572b", gearTrim: "#f3c06a" },
  },
  {
    // 球球: a granny with a silver bun and round glasses, the world in her hand
    key: "globey",
    hair: "bun", hat: "ribbon", wear: "raincoat", gear: "globe", specs: "round",
    face: { eye: "dot", iris: 2, brow: "soft", mouth: "smile", cheek: "spot" },
    paint: { skin: "#fbc3a2", hair: "#d9d4e6", main: "#3f7cf0", trim: "#ff6f91", frame: "#d9a13a", shoe: "#ff6f91", hatMain: "#3f7cf0" },
  },
];

/** What a slot is painted in when the traveler doesn't say, and how it shines: [colour, roughness, metal]. */
const SLOTS = {
  skin: ["#ffd9c0", 0.5, 0], hair: ["#2a2128", 0.42, 0], main: ["#888888", 0.4, 0], trim: ["#ffffff", 0.4, 0],
  pants: ["#34466a", 0.5, 0], shoe: ["#ffffff", 0.3, 0], white: ["#fff8ee", 0.42, 0], dark: ["#2b2534", 0.38, 0],
  metal: ["#e8b54a", 0.3, 0.7], frame: ["#d9a13a", 0.28, 0.6], lens: ["#1c1530", 0.1, 0.1],
  cream: ["#fff1d8", 0.36, 0], glass: ["#22304f", 0.06, 0.15], soft: ["#fff0cf", 0.7, 0], wood: ["#a9713f", 0.55, 0],
  gold: ["#f0bd4c", 0.28, 0.65], mat: ["#4fb7e8", 0.6, 0], steel: ["#cfd6e2", 0.3, 0.7], rose: ["#ff6f91", 0.4, 0],
  sea: ["#3d93ee", 0.16, 0], leaf: ["#5cc46a", 0.35, 0],
};
/** The paint of a part: its slot, on whom, and whether it's the hat's or the gear's. */
export function paintOf(who, slot, kind) {
  const p = who.paint;
  const [own, rough, metal] = SLOTS[slot] ?? SLOTS.white;
  const pick = kind === "hat" ? { main: p.hatMain, trim: p.hatTrim }[slot] : kind === "gear" ? { main: p.gear, soft: p.gear, trim: p.gearTrim }[slot] : undefined;
  return { color: pick ?? p[slot] ?? own, rough, metal };
}
