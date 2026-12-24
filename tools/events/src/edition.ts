// The published list as the pages read it: in one language, every event as they show it, made when
// the list is published and kept beside it. The list itself is over a megabyte with the sources of 23
// December 2026 (400 events the day before, 1,000 and more after): reading it and putting each event
// into a page's words was half of a page's CPU, for every reader, every time the same.
import { evOf, LANGS, sharedPictures, sourceName } from "./evs";
import type { Lang } from "./labels";
import { picturesOf } from "./pictures";
import type { Published } from "./types";
import type { Ev } from "./view/ev";

export interface Edition {
  /** The list's own time: a newer one means a newer list. */
  at: string;
  runId: string;
  from: string;
  to: string;
  count: number;
  /** The sources it's from, by the names people use in its language. */
  sources: string[];
  evs: Ev[];
}

const keyOf = (lang: Lang) => `events:${lang}`;
/** The list's pictures that go through /go/pic, by name (src/pictures.ts). */
export const PICS_KEY = "events:pics";

/** Worked out once a language for as long as the Worker holds the list. */
const MADE = new WeakMap<Published, Partial<Record<Lang, Edition>>>();
export function editionOf(pub: Published, lang: Lang): Edition {
  const made = MADE.get(pub) ?? {};
  if (!made[lang]) {
    const shared = sharedPictures(pub.events);
    made[lang] = {
      at: pub.generatedAt,
      runId: pub.runId,
      from: pub.from,
      to: pub.to,
      count: pub.events.length,
      sources: [...new Set(pub.events.map((e) => sourceName(e.sourceName, lang)))],
      evs: pub.events.map((e) => evOf(e, lang, shared)),
    };
    MADE.set(pub, made);
  }
  return made[lang]!;
}

/** Makes and keeps one language's edition of a list just published (`json`: the list as it was stored). A step of its own: it has 10 ms of CPU. */
export async function keepEdition(env: Pick<Env, "CACHE">, lang: Lang, json: string): Promise<void> {
  const pub = JSON.parse(json) as Published;
  await env.CACHE.put(keyOf(lang), JSON.stringify(editionOf(pub, lang)), { metadata: { at: pub.generatedAt } });
  // (the pictures are the same in every language)
  if (lang === LANGS[0]) await env.CACHE.put(PICS_KEY, JSON.stringify(picturesOf(pub.events)));
}

export const readEdition = (env: Pick<Env, "CACHE">, lang: Lang) => env.CACHE.get<Edition>(keyOf(lang), { type: "json", cacheTtl: 60 });
/** The same as it's stored, for the phone's file: nothing in it has to be read here. */
export const editionText = (env: Pick<Env, "CACHE">, lang: Lang) => env.CACHE.get(keyOf(lang), { type: "text", cacheTtl: 60 });

/** Which list each edition is of, by its time (without reading them): the daily check says when one is behind (src/health.ts). */
export async function editionTimes(env: Pick<Env, "CACHE">): Promise<Partial<Record<Lang, string>>> {
  const { keys } = await env.CACHE.list<{ at: string }>({ prefix: "events:" });
  return Object.fromEntries(LANGS.flatMap((lang) => keys.filter((k) => k.name === keyOf(lang) && k.metadata).map((k) => [lang, k.metadata!.at])));
}
