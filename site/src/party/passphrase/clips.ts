/** 接头暗号: its band, its noises and its rain (scripts/passphrase_sound.py writes this). Loops start a quarter of a second into their file. */
export const MUSIC = {
  town: { beat: 0.566038, loop: 36.226417, think: "/sounds/passphrase/town-think.feb6e958.mp3", go: "/sounds/passphrase/town-go.a231d243.mp3", close: "/sounds/passphrase/town-close.6648b030.mp3" },
  motel: { beat: 0.714286, loop: 34.285714, think: "/sounds/passphrase/motel-think.115faab0.mp3", go: "/sounds/passphrase/motel-go.81ebde74.mp3", close: "/sounds/passphrase/motel-close.40edf4b3.mp3" },
} as const;
export const FX = {
  file: "/sounds/passphrase/fx.1ac4acb6.mp3",
  at: {
    knock: [0.100, 0.513],
    step: [0.733, 0.200],
    blind: [1.053, 0.876],
    lamp: [2.048, 0.500],
    power: [2.668, 2.300],
    thunder: [5.088, 3.600],
    chute: [8.808, 0.952],
    van: [9.880, 0.800],
    light: [10.800, 1.500],
    key: [12.420, 0.041],
    stamp: [12.581, 0.500],
    found: [13.201, 1.692],
    nobody: [15.013, 1.398],
    theirs: [16.531, 1.699],
    killer: [18.350, 3.399],
    won: [21.869, 4.197],
    lost: [26.186, 3.199],
    foul: [29.505, 0.500],
  },
} as const;
export const RAIN = { file: "/sounds/passphrase/rain.b8c2d02d.mp3", loop: 9.000000 } as const;
