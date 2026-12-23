/**
 * What a member gets, the one list of it: the membership page and the last step of signing up both
 * read it. Only what's there today; what's coming says so (`soon`). `everyone`: not members alone.
 */
export type Perk = { id: string; /** its 3D picture (docs/ART.md) */ art: string; zh: [title: string, line: string]; en: [title: string, line: string]; soon?: boolean; everyone?: boolean };

export const PERKS: Perk[] = [
  {
    id: "ai",
    art: "rocket",
    zh: ["AI 随便用", "出题、写便利贴、做转盘、写剧本、配歌、点评、读价签和小票，不限次；动漫头像一个月画 20 张。只给会员。"],
    en: ["AI, as much as you like", "Questions, pads of notes, party wheels, plays, playlists, comments, price tags and receipts read for you, and 20 anime avatars a month. For members only."],
  },
  {
    id: "crown",
    art: "vip",
    zh: ["名字旁边一个皇冠", "朋友打开你的主页就看得见。"],
    en: ["A crown by your name", "Friends see it on your page."],
  },
  {
    // (你画我猜 for one: party/draw/Solo.tsx)
    id: "draw",
    art: "draw",
    zh: ["画给团子猜", "一个人也能玩你画我猜：六个词，它一边看一边猜。"],
    en: ["Draw for Dumpling", "Draw & Guess on your own: six words, and it guesses as you draw."],
  },
  {
    id: "birthday",
    art: "cake",
    zh: ["生日那个月免费", "填了生日，那个月到「我的」领一个月会员。"],
    en: ["Your birthday month, free", "Tell us your birthday, then pick it up on your page that month."],
    everyone: true,
  },
  {
    id: "front",
    art: "tuan",
    zh: ["每月 3 天首页推广", "在温村好物开店的会员，把商品放上首页。"],
    en: ["3 days a month up front", "Members with a shop on Van Finds put their goods on its front page."],
    soon: true,
  },
];
