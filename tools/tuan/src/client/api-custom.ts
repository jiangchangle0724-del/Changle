// 定制 (T83): what only its own pages ask for (ui/Custom.tsx, and the shop's ui/CustomDesk.tsx and ui/CustomSetup.tsx), so
// that nobody downloads it with their first page. What the shop's page, home and 我的 need of it is in api.ts.
import { TAIL_HEADER, type CustomPage, type CustomSetup, type CustomsPage, type Door, type Made, type ShopCustomPage } from "../api";
import { BASE } from "../base";
import type { CustomMove, CustomPlan } from "../engine/custom";
import { ask, CUSTOMS_KEPT, merchant, myCustoms, readJson, sendCopies, session, write, type HeldCustom } from "./api";

export interface CustomInput {
  kind: string;
  /** by each question's id: a choice's name, several, or words */
  answers: Record<string, string | string[]>;
  words: string;
  like: string[];
  /** pictures follow, one by one, once it's kept */
  photos: boolean;
  day: string;
  how: "pickup" | "delivery";
  address: string;
}
export const askCustom = (slug: string, input: CustomInput & { key: string; name: string; phone: string }): Promise<CustomPage> => ask(`/shops/${slug}/customs`, { method: "POST", body: input });
export const changeCustom = (code: string, tail: string, move: CustomMove): Promise<CustomPage> => ask(`/customs/${code}`, { method: "POST", body: move, tail });
export const writeCustom = (code: string, tail: string, note: { words: string; photos: string[] }): Promise<CustomPage> => ask(`/customs/${code}/notes`, { method: "POST", body: note, tail });
/** A picture only the two of them see: of what it should look like (`forIt`), or for the note it goes with. */
export const sendCustomPhoto = (code: string, tail: string, large: Blob, small: Blob, forIt = false): Promise<Made> => sendCopies(`${BASE}/api/customs/${code}/photos${forIt ? "?for=it" : ""}`, { [TAIL_HEADER]: tail }, large, small);
/** (T100) How it turned out, once they have it: its stars, words and pictures; these anyone may see. */
export const reviewCustom = (code: string, tail: string, review: { stars: number; words: string; photos: string[] }): Promise<CustomPage> => ask(`/customs/${code}/review`, { method: "POST", body: review, tail });
export const sendCustomShot = (code: string, tail: string, large: Blob, small: Blob, medium: Blob): Promise<Made> => sendCopies(`${BASE}/api/customs/${code}/shots`, { [TAIL_HEADER]: tail }, large, small, medium);
/** Asked for or opened on this phone: kept with its others, the newest first. */
export function rememberCustom({ custom, shop, mayReview }: CustomPage): void {
  const { code, what, day, status, quote, tail } = custom;
  const mine: HeldCustom = { code, tail, card: { code, what, day, status, price: quote?.price ?? null, fresh: false, mayReview, shop: { slug: shop.slug, name: shop.name, color: shop.color, logo: shop.logo } } };
  write("tuan.customs", JSON.stringify([mine, ...myCustoms().filter((one) => one.code !== code)].slice(0, CUSTOMS_KEPT)));
}

/** What's been typed for a shop and not sent yet (no name, no number, no pictures): there again when the page is, for a day. */
export interface CustomDraft extends Omit<CustomInput, "photos"> {
  at: number;
}
const DRAFT_MS = 24 * 3_600_000;
export const customDraft = (slug: string): CustomDraft | null => {
  const kept = readJson<Record<string, CustomDraft>>("tuan.custom.draft", {})[slug];
  return kept && typeof kept.kind === "string" && kept.at > Date.now() - DRAFT_MS ? kept : null;
};
export function keepCustomDraft(slug: string, draft: Omit<CustomInput, "photos"> | null): void {
  const kept = Object.entries(readJson<Record<string, CustomDraft>>("tuan.custom.draft", {})).filter(([shop, one]) => shop !== slug && one?.at > Date.now() - DRAFT_MS);
  write("tuan.custom.draft", JSON.stringify(Object.fromEntries(draft ? [...kept.slice(-4), [slug, { ...draft, at: Date.now() }]] : kept)));
}

// ---------- the shop's side ----------

/** The shop's side: what it makes to order, what it's been asked for, and one of those with what's written on it. */
export const getCustomSetup = (slug: string): Promise<CustomSetup> => merchant(`/my/shops/${slug}/custom`);
export const saveCustomSetup = (slug: string, plan: CustomPlan & Door): Promise<CustomSetup> => ask(`/my/shops/${slug}/custom`, { method: "POST", body: plan, signedIn: true });
export const getCustoms = (slug: string): Promise<CustomsPage> => merchant(`/my/shops/${slug}/customs`);
export const getShopCustom = (code: string): Promise<ShopCustomPage> => merchant(`/my/customs/${code}`);
export const moveShopCustom = (code: string, move: CustomMove): Promise<ShopCustomPage> => ask(`/my/customs/${code}`, { method: "POST", body: move, signedIn: true });
export const writeShopCustom = (code: string, note: { words: string; photos: string[] }): Promise<ShopCustomPage> => ask(`/my/customs/${code}/notes`, { method: "POST", body: note, signedIn: true });
/** A picture from the shop: for the note it goes with, or (`forIt`) of what it should look like, as it was sent one somewhere else. */
export const sendShopCustomPhoto = (code: string, large: Blob, small: Blob, forIt = false): Promise<Made> => sendCopies(`${BASE}/api/my/customs/${code}/photos${forIt ? "?for=it" : ""}`, { authorization: `Bearer ${session()}` }, large, small);
/** 记一单 (T84): one the shop agreed on somewhere else; `got`: what it has of the price already. */
export interface WrittenInput {
  kind: string;
  name: string;
  /** or "" */
  phone: string;
  day: string;
  price: number;
  deposit: number;
  got: "none" | "deposit" | "all";
  how: "pickup" | "delivery";
  address: string;
  words: string;
}
export const writeDown = (slug: string, input: WrittenInput & { key: string }): Promise<ShopCustomPage> => ask(`/my/shops/${slug}/customs`, { method: "POST", body: input, signedIn: true });
