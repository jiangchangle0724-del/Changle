/** 憋住别笑 in words. Each language says it its own way. */
import type { Lang, T } from "../../i18n";
import type { Hiding } from "./judge";

/** Said before a camera is ever turned on. */
export const PRIVATE: T = { zh: "画面只在这部手机里看，不上传、不录音，关掉页面就没了", en: "The picture stays on this phone. No upload, no sound recorded, gone when you close the page" };

export const HIDES: Record<Exclude<Hiding, null>, T> = {
  gone: { zh: "人呢？回到画面里", en: "Come back into the picture" },
  turned: { zh: "脸转过来", en: "Face the phone" },
  covered: { zh: "手放下来", en: "Hands off your mouth" },
  grin: { zh: "先收住，还没记住你平时的脸", en: "Straight face first. Still learning yours" },
};
export const DARK: T = { zh: "太暗了，开盏灯", en: "Too dark. Turn on a light" };

export const rulesText = (lang: Lang, custom: boolean): string[] =>
  lang === "zh"
    ? [
        "两个人并排对着手机坐好，其他人站在手机后面逗他们。谁先笑谁输，手机当裁判。",
        "开始前三秒别笑，手机先记住你平时的脸。嘴角天生往上翘的人不吃亏。",
        "一轮 45 秒，屏幕每 15 秒换一条逗人的办法。都没笑，就看着对方的眼睛再撑 15 秒，还是没笑算平手。",
        "头上的团子就是你憋得怎么样了。嘴角动一点，憋笑值就涨，绷住了会慢慢降，涨满算笑场。说话、打哈欠、咳嗽不算。",
        "捂嘴、转头、跑出画面，先提醒你，超过两秒憋笑值就开始涨。",
        `赢的人留下守擂，下一个上来。连守三次就是石头脸。笑场的${custom ? "受罚" : "喝一口"}。`,
        "一对全场：一个人坐镜头前，其他人轮流来逗，每人 15 秒，看他能撑过几个。",
        "觉得手机冤枉人了？笑场那一刻会慢放，大家说没笑，就接着憋。",
        "没有摄像头也能玩：找一个人当裁判，看到谁笑就点谁。人人有手机就开一桌，每人的手机看自己，最后一个没笑的赢。",
      ]
    : [
        "Two people sit side by side facing the phone. Everyone else stands behind it and tries to make them laugh. First to laugh loses, and the phone is the judge.",
        "Keep a straight face for three seconds first, so the phone learns what yours looks like at rest. A naturally smiley mouth is no handicap.",
        "A round is 45 seconds, with a new way to be ridiculous every 15. If nobody cracks, stare into each other's eyes for 15 more. Still nothing? It's a draw.",
        "The dumpling on your head shows how you're holding up. The meter climbs when the corners of your mouth do and sinks when you pull yourself together. Full means you cracked. Talking, yawning and coughing don't count.",
        "Cover your mouth, turn away or leave the picture and you get a warning. After two seconds the meter starts climbing.",
        `The winner keeps the chair and the next one sits down. Three in a row makes you a Stone Face. Whoever cracks ${custom ? "takes the penalty" : "takes a sip"}.`,
        "One Against All: one person in the chair, everyone else gets 15 seconds each to break them. How many can you sit through?",
        "Think the phone got it wrong? It plays the moment back. If the room says that was no laugh, the round goes on.",
        "No camera? Pick a person to judge and let them tap whoever laughs. With a phone each, open a table: every phone watches its owner, and the last straight face wins.",
      ];

export const seconds = (ms: number, zh: boolean) => (zh ? `${(ms / 1000).toFixed(1)} 秒` : `${(ms / 1000).toFixed(1)}s`);
