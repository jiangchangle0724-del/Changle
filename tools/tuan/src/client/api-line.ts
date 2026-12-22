// 排队等位 (T85): what only its own pages send (ui/Line.tsx), so that nobody downloads it with their
// first page. Reading a number, and what this phone keeps of it, are in api.ts.
import type { LinePage } from "../api";
import { ask } from "./api";

export const takeNumber = (slug: string, one: { key: string; kind: string; people: number; name: string; phone: string }): Promise<LinePage> => ask(`/shops/${slug}/line`, { method: "POST", body: one });
export const leaveLine = (code: string, tail: string): Promise<LinePage> => ask(`/line/${code}`, { method: "POST", body: { do: "leave" }, tail });
