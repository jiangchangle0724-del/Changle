/**
 * 戏精大赏: a scene a player wrote, checked and tidied the same way everywhere it goes: the
 * writing form on the phone, the table (rooms server) and the public library (hub).
 *
 * A player writes in one language (or both); a field given once is used for both. Blank secrets
 * and a blank twist are filled from the generic ones when the scene is played; a blank question
 * comes from the culprit's name.
 *
 * 现编一出 (Dec 21): one an AI wrote for the table (`worker/aiScene.ts`) comes the same way, in both
 * languages, with its lines (`lines`), what each role wears and the picture it borrows; for one actor
 * it is a monologue, with three secrets (the real one first).
 */
import { KINDS, type DramaDiff, type DramaKind, type DramaLevel, type DramaRole, type DramaScene, type SceneLines } from "../data/dramaKit";
import { BORROWED_ART, isDress } from "../data/dramaSets";
import type { T } from "../i18n";
import { clean } from "./engine/api";

export const SCENE_LIMITS = { title: 30, setup: 220, name: 16, brief: 60, alibi: 110, culprit: 16, card: 180, ask: 40, twist: 150 } as const;
/** 现编一出: how many ideas a table holds, how many of them one person's, and how long one can be. */
export const IDEAS_MOST = 10;
export const IDEAS_EACH = 2;
export const IDEA_CHARS = 60;
/** The most roles a scene can have, and how long its lines may be, in Chinese (English takes twice the letters). */
export const MOST_ROLES = 6;
const LINE_LIMITS = { trait: 90, say: 110, beat: 90 } as const;
/** A scene's steps (every scene has four). */
const STEPS = 4;

/** Which language a written scene is in (both, when the writer gave both). */
export type SceneLang = "zh" | "en" | "both";

/** What the form sends: every text either one string or { zh, en }. */
export type SceneDraft = {
  title: unknown;
  setup: unknown;
  kind?: unknown;
  level?: unknown;
  diff?: unknown;
  roles: { name: unknown; brief?: unknown; alibi?: unknown; dress?: unknown }[];
  culprit: unknown;
  culpritCard: unknown;
  ask?: unknown;
  twist?: unknown;
  secrets?: unknown;
  art?: unknown;
  lines?: unknown;
};

const CJK = /[㐀-鿿豈-﫿]/;
const LATIN = /[A-Za-z]/;

/** One text in both languages, `max` long at most (English says the same in about twice the letters); given once, it's used for both. */
export function both(x: unknown, max: number): T {
  const cut = (y: unknown) => clean(y, typeof y === "string" && !CJK.test(y) ? max * 2 : max);
  if (x && typeof x === "object") {
    const o = x as { zh?: unknown; en?: unknown };
    const zh = cut(o.zh);
    const en = clean(o.en, max * 2);
    return { zh: zh || en, en: en || zh };
  }
  const s = cut(x);
  return { zh: s, en: s };
}

export const hasText = (x: T | undefined | null) => !!x && !!(x.zh || x.en);

/** A scene's lines, if every one is there in both languages: a script with a hole in it is no script. */
function cleanLines(raw: unknown, roles: number): SceneLines | null {
  const o = raw as { beats?: unknown; roles?: unknown; culprit?: unknown } | null | undefined;
  if (!o || typeof o !== "object" || !Array.isArray(o.beats) || !Array.isArray(o.roles) || !Array.isArray(o.culprit)) return null;
  const L = LINE_LIMITS;
  let whole = true;
  const text = (x: unknown, max: number): T => {
    const v = both(x, max);
    if (!hasText(v)) whole = false;
    return v;
  };
  if (o.beats.length < STEPS || o.roles.length !== roles || o.culprit.length < 2) return null;
  const lines: SceneLines = {
    beats: o.beats.slice(0, STEPS).map((b) => text(b, L.beat)),
    roles: o.roles.map((r: { trait?: unknown; steps?: unknown } | null) => {
      const steps = Array.isArray(r?.steps) ? (r.steps as ({ say?: unknown; ask?: unknown; to?: unknown } | null)[]) : [];
      if (steps.length < STEPS) whole = false;
      return { trait: text(r?.trait, L.trait), steps: steps.slice(0, STEPS).map((x) => ({ say: text(x?.say, L.say), ask: text(x?.ask, L.say), ...(typeof x?.to === "number" && Number.isInteger(x.to) && x.to >= 0 && x.to < roles ? { to: x.to } : {}) })) };
    }),
    culprit: o.culprit.slice(0, 2).map((c) => text(c, L.say)),
  };
  return whole ? lines : null;
}

/** A tidy scene and the language it is written in, or what is missing. */
export function cleanScene(raw: unknown): { scene: DramaScene; lang: SceneLang } | { error: "title" | "setup" | "roles" | "culprit" | "card" | "bad" } {
  if (!raw || typeof raw !== "object") return { error: "bad" };
  const o = raw as SceneDraft;
  const L = SCENE_LIMITS;
  const title = both(o.title, L.title);
  if (!hasText(title)) return { error: "title" };
  const setup = both(o.setup, L.setup);
  if (!hasText(setup)) return { error: "setup" };
  if (!Array.isArray(o.roles)) return { error: "roles" };
  const roles: DramaRole[] = [];
  for (const r of o.roles.slice(0, MOST_ROLES)) {
    if (!r || typeof r !== "object") continue;
    const name = both(r.name, L.name);
    if (!hasText(name)) continue;
    roles.push({ name, brief: both(r.brief, L.brief), alibi: both(r.alibi, L.alibi), ...(isDress(r.dress) ? { dress: r.dress } : {}) });
  }
  // one role is a monologue: three secrets, and the audience picks out the real one
  const secrets = roles.length === 1 && Array.isArray(o.secrets) ? o.secrets.slice(0, 3).map((x) => both(x, L.alibi)) : [];
  const solo = secrets.length === 3 && secrets.every(hasText);
  if (roles.length < 2 && !solo) return { error: "roles" };
  const culprit = both(o.culprit, L.culprit);
  if (!hasText(culprit)) return { error: "culprit" };
  const culpritCard = both(o.culpritCard, L.card);
  if (!hasText(culpritCard)) return { error: "card" };
  let ask = both(o.ask, L.ask);
  if (!hasText(ask)) ask = { zh: `谁是「${culprit.zh}」？`, en: `Who's ${/^the /i.test(culprit.en) ? culprit.en.replace(/^the /i, "the ") : culprit.en}?` };
  const kind: DramaKind = KINDS.some((k) => k.key === o.kind) ? (o.kind as DramaKind) : "family";
  const level: DramaLevel = o.level === "spicy" ? "spicy" : "all";
  const diff: DramaDiff = o.diff === "hard" || o.diff === "easy" ? o.diff : roles.length >= 4 ? "hard" : "easy";
  const lines = o.lines === undefined ? null : cleanLines(o.lines, roles.length);
  const art = typeof o.art === "string" && BORROWED_ART.has(o.art) ? o.art : null;
  const scene: DramaScene = { id: "", kind, level, diff, title, setup, roles, culprit, culpritCard, ask, twist: both(o.twist, L.twist), ...(solo ? { secrets } : {}), ...(art ? { art } : {}), ...(lines ? { lines } : {}) };
  // the language: both when the writer gave two different versions, else whichever it reads as
  const texts = [title, setup, culpritCard];
  const lang: SceneLang = texts.some((x) => x.zh !== x.en) ? "both" : texts.some((x) => CJK.test(x.zh)) ? "zh" : LATIN.test(title.en + setup.en) ? "en" : "zh";
  return { scene, lang };
}
