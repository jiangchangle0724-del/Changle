/** Made by scripts/rogue_lady.py: 小姐's words, what she does while she says them, and where each line is in its file (seconds in, seconds long). */
export type LadyMove = "wink" | "fan" | "hair" | "toast" | "kiss" | "dance";
export type LadyLine = { zh: string; en: string; move?: LadyMove; drink?: true };

export const LADY_HI: Record<string, LadyLine> = {
  hi1: { zh: "嗨，今晚，我陪你喝。", en: "Hi there. Tonight, I'm drinking with you.", drink: true },
  hi2: { zh: "老板，想我了没有？", en: "Did you miss me, boss?" },
  hi3: { zh: "哎呀，终于轮到我了。", en: "Finally. It's my turn." },
  hi4: { zh: "来嘛，坐近一点。", en: "Come on. Sit a little closer." },
  hi5: { zh: "谁受罚，我就陪谁。", en: "Whoever pays, I'm right beside them." },
  come1: { zh: "老板，我来啦。", en: "Right here, boss." },
  come2: { zh: "叫我呀？", en: "You called?" },
  come3: { zh: "我来陪你了。", en: "I'm coming, darling." },
};

export const LADY_MORE: Record<string, LadyLine> = {
  blush: { zh: "脸红了？是酒，还是我呀？", en: "Are you blushing? Is it the drink, or is it me?", move: "wink", drink: true },
  slow: { zh: "慢慢喝嘛，我又不走。", en: "Take it slow, honey. I'm not going anywhere.", move: "fan", drink: true },
  strong: { zh: "老板好酒量，我好喜欢。", en: "Somebody can drink. I like that.", move: "hair", drink: true },
  feed: { zh: "来，张嘴，我喂你。", en: "Open up. I'll hold the glass.", move: "toast", drink: true },
  pretty: { zh: "你喝酒的样子，真好看。", en: "You look good with a drink in your hand.", move: "hair", drink: true },
  sips: { zh: "小口小口喝，我心疼。", en: "Little sips. I worry about you.", move: "toast", drink: true },
  drunk: { zh: "酒不醉人，人自醉嘛。", en: "It isn't the wine, darling. It's the company.", move: "fan", drink: true },
  dance: { zh: "喝完这口，我给你跳支舞。", en: "Finish that, and I'll dance for you.", move: "dance", drink: true },
  look: { zh: "看着我喝，酒就不苦了。", en: "Look at me, not the glass.", move: "wink", drink: true },
  kiss: { zh: "来，亲一个。哎呀，是喝一个。", en: "Come here, give me a kiss. Oh, I meant, take a sip.", move: "kiss", drink: true },
  heart: { zh: "输了牌不要紧，你赢了我的心。", en: "You lost the card. You won my heart.", move: "kiss" },
  here: { zh: "别怕，有我陪着你呢。", en: "Don't worry. I've got you.", move: "wink" },
  boss: { zh: "老板大气！老板威武！", en: "So generous, boss. So brave.", move: "dance" },
  charm: { zh: "你认罚的样子，真迷人。", en: "You make losing look good.", move: "hair" },
  stare: { zh: "再看我，我可要脸红了。", en: "Keep staring, and I'll be the one blushing.", move: "fan" },
  only: { zh: "今晚全场，我只看你一个。", en: "A whole room full of people, and I only see you.", move: "kiss" },
};

export const LADY_FILES: Record<"zh" | "en", Record<"hi" | "more", { file: string; lines: Record<string, [number, number]> }>> = {
  zh: {
    hi: {
      file: "/sounds/rogue/lady-zh.mp3",
      lines: {
        hi1: [0.1, 2.71],
        hi2: [3.06, 2.535],
        hi3: [5.845, 3.05],
        hi4: [9.145, 1.93],
        hi5: [11.325, 2.8],
        come1: [14.375, 1.77],
        come2: [16.395, 1.155],
        come3: [17.8, 1.48],
      },
    },
    more: {
      file: "/sounds/rogue/lady-zh-more.mp3",
      lines: {
        blush: [0.1, 3.33],
        slow: [3.68, 2.785],
        strong: [6.715, 3.145],
        feed: [10.11, 2.63],
        pretty: [12.99, 3.05],
        sips: [16.29, 3.245],
        drunk: [19.785, 2.73],
        dance: [22.765, 3.255],
        look: [26.27, 3.005],
        kiss: [29.525, 3.64],
        heart: [33.415, 3.325],
        here: [36.99, 2.745],
        boss: [39.985, 2.975],
        charm: [43.21, 2.87],
        stare: [46.33, 2.94],
        only: [49.52, 3.27],
      },
    },
  },
  en: {
    hi: {
      file: "/sounds/rogue/lady-en.mp3",
      lines: {
        hi1: [0.1, 3.225],
        hi2: [3.575, 1.395],
        hi3: [5.22, 2.205],
        hi4: [7.675, 2.27],
        hi5: [10.195, 2.735],
        come1: [13.18, 1.15],
        come2: [14.58, 0.845],
        come3: [15.675, 1.85],
      },
    },
    more: {
      file: "/sounds/rogue/lady-en-more.mp3",
      lines: {
        blush: [0.1, 3.62],
        slow: [3.97, 3.23],
        strong: [7.45, 2.665],
        feed: [10.365, 2.485],
        pretty: [13.1, 2.815],
        sips: [16.165, 2.515],
        drunk: [18.93, 3.19],
        dance: [22.37, 2.465],
        look: [25.085, 2.18],
        kiss: [27.515, 3.9],
        heart: [31.665, 2.805],
        here: [34.72, 2.13],
        boss: [37.1, 2.785],
        charm: [40.135, 2.06],
        stare: [42.445, 2.82],
        only: [45.515, 3.225],
      },
    },
  },
};
