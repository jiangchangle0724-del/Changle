// 帮人开店 (T122): what only its own pages ask for (ui/Give.tsx, the site's owner's; ui/TakeShop.tsx, whoever a shop is for).
import type { Made, TakePage } from "../api";
import type { Give, NewGive } from "../engine/give";
import { ask, merchant } from "./api";

/** A shop got ready for somebody: its address. */
export const makeGive = (give: NewGive): Promise<Made> => ask("/admin/gives", { method: "POST", body: give, signedIn: true });
/** …its link anew. */
export const renewGive = (slug: string): Promise<Give> => ask(`/admin/gives/${slug}`, { method: "POST", body: {}, signedIn: true });
export const takePath = (key: string): string => `/my/take/${key}`;
/** The shop a link is for, to look over (or its address alone, where it's this account's already). */
export const getTake = (key: string): Promise<TakePage | Made> => merchant(takePath(key));
export const takeShop = (key: string, application: unknown): Promise<Made> => ask(takePath(key), { method: "POST", body: application, signedIn: true });
