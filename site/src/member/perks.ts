/**
 * What a member gets, the one list of it: the membership page and the last step of signing up both
 * read it. Only what's there today; what's coming says so (`soon`). `everyone`: not members alone.
 */
export type Perk = { id: string; /** its 3D picture (docs/ART.md) */ art: string; zh: [title: string, line: string]; en: [title: string, line: string]; soon?: boolean; everyone?: boolean };

export const PERKS: Perk[] = [
  {
    id: "ai",
    art: "rocket",
    zh: ["全部 AI 功能", "出题、写剧本、配歌、点评、拍照读价签，会员专用，想用就用。"],
    en: ["Everything the AI does", "Questions, plays, playlists, comments, price tags from a photo: for members, whenever you like."],
  },
  {
    id: "crown",
    art: "vip",
    zh: ["名字旁边一个皇冠", "朋友打开你的主页就看得见。"],
    en: ["A crown by your name", "Friends see it on your page."],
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
