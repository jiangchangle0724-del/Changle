// The words of the screen where a person agrees to the terms (ui/Consent.tsx). They come with it, and not with the first
// download (first-words.ts): most people read them once.
import { format, t as first, type Key as First } from "./first-words";

const CONSENT = {
  consentLead: { zh: "心里有数是这样用的。下面每一项都要同意：一项一项勾，或者点「全部同意」。", en: "Here is how MoneyLens works. Each item below needs your yes: tick them one by one, or tick \"Agree to all\"." },
  consentLeadAgain: { zh: "下面这几项改了。请再看一下，同意了再接着用。", en: "These have changed. Please read them again, and agree before you go on." },
  consentPointPrivate: { zh: "账单在你的手机或电脑上读。存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。", en: "Statements are read on your phone or computer. What is stored is encrypted. The key is kept by the server, apart from the records, and is used only to open them once you have signed in. We don't look at your records." },
  consentPointLost: { zh: "登录 changle.ca 就能打开保险库。请看好收登录验证码的邮箱。", en: "Your changle.ca sign-in opens the vault. Keep the mailbox that receives your sign-in codes safe." },
  consentPointAdvice: { zh: "它不是理财建议。读出来的数可能有错，要紧的数请对照账单。", en: "It isn't financial advice. What it reads can be wrong, so check the numbers that matter against your statements." },
  consentPointOwn: { zh: "只导入你自己的、或者你有权管理的账户。", en: "Import only accounts that are yours, or that you're authorized to manage." },
  consentTerms: { zh: "我同意《心里有数使用条款》", en: "I agree to the MoneyLens Terms" },
  consentPrivacy: { zh: "我同意《心里有数隐私说明》，以及它说的数据处理", en: "I agree to the MoneyLens Privacy Notice, and to the processing it describes" },
  consentDisclaimers: { zh: "我看过并接受《心里有数理财和 AI 免责说明》", en: "I have read and accept the MoneyLens Financial and AI Disclaimer" },
  consentRead: { zh: "看全文：{title}", en: "Read: {title}" },
  consentEnglish: { zh: "条款和说明以英文版为准，中文译文仅供参考。", en: "The English text of the terms and notices is the authoritative one." },
  consentDo: { zh: "同意，继续", en: "Agree and continue" },
  consentAll: { zh: "全部同意", en: "Agree to all" },
  consentWorking: { zh: "正在记下", en: "Saving" },
  consentNewer: { zh: "条款刚更新过，这个页面是旧的。请刷新页面，再同意一次。", en: "The terms were just updated, and this page is out of date. Please reload it and agree again." },
  consentNotForLink: { zh: "我不住在 BC，或者还不到 19 岁", en: "I don't live in BC, or I'm under 19" },
  consentNotForTitle: { zh: "暂时还不能用", en: "Not available to you yet" },
  consentNotFor: { zh: "心里有数现在只对住在不列颠哥伦比亚省（BC）、满 19 岁、并且受到邀请的人开放。以后开放到更多地方时，会在 changle.ca 上说。", en: "For now, MoneyLens is open only to invited people who live in British Columbia and are 19 or older. When it opens more widely, changle.ca will say so." },
  consentBack: { zh: "回到上一步", en: "Go back" },
  consentLater: { zh: "以后再说，先打开保险库", en: "Later: open the vault now" },
} as const;

export type Key = First | keyof typeof CONSENT;

export const t = (key: Key, values?: Record<string, string | number>): string => (key in CONSENT ? format(CONSENT[key as keyof typeof CONSENT], values) : first(key as First, values));
