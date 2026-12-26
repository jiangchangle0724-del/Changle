import type { Lang } from "./i18n";
import { COLLECTION_TITLES, named, SITE, titleHere, type Route } from "./router";
import { TOOLS } from "./tools/ids";

const PAGES: Partial<Record<Route["kind"], { zh: string; en: string }>> = {
  finance: { zh: "心里有数", en: "MoneyLens" },
  jian: { zh: "见山", en: "Worth the Climb" },
  djtest: { zh: "打碟试音", en: "DJ Booth sound check" },
  cny: { zh: "年夜饭游戏包", en: "Lunar New Year games" },
  nye: { zh: "跨年夜", en: "New Year's Eve" },
  split: { zh: "两清", en: "All Square" },
  me: { zh: "我的", en: "Me" },
  toy: { zh: "我的公仔", en: "My Mini" },
  admin: { zh: "后台", en: "Back office" },
  member: { zh: "会员", en: "Membership" },
  figure: { zh: "3D 小人", en: "3D figure" },
  emailCancel: { zh: "取消换邮箱", en: "Cancel email change" },
  signin: { zh: "登录", en: "Sign in" },
  privacy: { zh: "隐私说明", en: "Privacy" },
  terms: { zh: "使用规则", en: "The rules" },
  deleteCancel: { zh: "取消删号", en: "Cancel account deletion" },
  user: { zh: "主页", en: "Profile" },
  chat: { zh: "聊天", en: "Chat" },
};

/** 两清's manual (split/Manual.tsx) */
const GUIDE = { zh: "两清怎么用", en: "How All Square works" };

/** The tab's title for any page. */
export function titleOf(r: Route, lang: Lang): string {
  const page = r.kind === "tool" ? TOOLS[r.id] : r.kind === "collection" ? COLLECTION_TITLES[r.id] : r.kind === "split" && r.id === "guide" ? GUIDE : PAGES[r.kind];
  return page ? named(page[lang]) : (titleHere(r, lang) ?? SITE);
}
