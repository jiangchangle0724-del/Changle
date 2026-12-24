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
  come3: { zh: "我来陪你了。", en: "On my way, darling." },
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
      file: "/sounds/rogue/lady2-zh.mp3",
      lines: {
        hi1: [0.1, 4.191],
        hi2: [4.541, 2.032],
        hi3: [6.824, 2.769],
        hi4: [9.842, 2.073],
        hi5: [12.165, 2.013],
        come1: [14.428, 1.7],
        come2: [16.378, 1.275],
        come3: [17.903, 0.811],
      },
    },
    more: {
      file: "/sounds/rogue/lady2-zh-more.mp3",
      lines: {
        blush: [0.1, 4.463],
        slow: [4.813, 2.39],
        strong: [7.453, 2.721],
        feed: [10.424, 2.22],
        pretty: [12.894, 2.689],
        sips: [15.833, 2.832],
        drunk: [18.915, 2.388],
        dance: [21.553, 2.336],
        look: [24.139, 2.787],
        kiss: [27.175, 5.232],
        heart: [32.658, 3.386],
        here: [36.294, 2.491],
        boss: [39.035, 3.828],
        charm: [43.113, 2.599],
        stare: [45.962, 3.847],
        only: [50.059, 2.898],
      },
    },
  },
  en: {
    hi: {
      file: "/sounds/rogue/lady2-en.mp3",
      lines: {
        hi1: [0.1, 4.54],
        hi2: [4.89, 2.583],
        hi3: [7.723, 3.102],
        hi4: [11.075, 2.363],
        hi5: [13.688, 2.501],
        come1: [16.439, 2.134],
        come2: [18.822, 1.589],
        come3: [20.661, 1.836],
      },
    },
    more: {
      file: "/sounds/rogue/lady2-en-more.mp3",
      lines: {
        blush: [0.1, 4.934],
        slow: [5.284, 2.966],
        strong: [8.5, 2.321],
        feed: [11.071, 2.798],
        pretty: [14.119, 3.561],
        sips: [17.929, 2.842],
        drunk: [21.021, 3.687],
        dance: [24.958, 3.351],
        look: [28.559, 2.896],
        kiss: [31.704, 5.616],
        heart: [37.57, 2.606],
        here: [40.426, 2.017],
        boss: [42.693, 3.45],
        charm: [46.392, 2.304],
        stare: [48.946, 5.138],
        only: [54.334, 6.347],
      },
    },
  },
};
