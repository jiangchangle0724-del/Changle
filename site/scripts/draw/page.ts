import { createElement, Suspense, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { register } from "node:module";
import type { Place } from "../../src/home/Dock";
import type { Home } from "../../src/home/Home";
import type { Lang } from "../../src/i18n";
import type { Route } from "../../src/router";
import { coming } from "./react.mjs";

/** The site's own files, as Node can read them (hooks.mjs). */
let site: Promise<{ StoreProvider: ComponentType; AccountProvider: ComponentType; Screen: ComponentType<{ route: Route }>; Dock: ComponentType<{ at: Place }>; Home: typeof Home; parse: (path: string, search: string) => Route }> | undefined;
const load = () =>
  (site ??= (async () => {
    register("./hooks.mjs", import.meta.url);
    // (what time it is, and which city is on top, goes by Vancouver, wherever the site is being built)
    process.env.TZ = "America/Vancouver";
    const [{ StoreProvider }, { AccountProvider }, { Screen }, { Dock }, { Home }, { parse }] = await Promise.all([import("../../src/store"), import("../../src/account/AccountContext"), import("../../src/screens"), import("../../src/home/Dock"), import("../../src/home/Home"), import("../../src/router")]);
    return { StoreProvider, AccountProvider, Screen, Dock, Home, parse } as unknown as Awaited<NonNullable<typeof site>>;
  })());

/**
 * Whose phone it is drawn on: the page's address, the language, and what the phone keeps (nothing: somebody who comes for the first time). `dock`: one of
 * the site's four places, with the bar at the bottom. `when`: what time it is on it, for a page that looks otherwise on some days; the hour it is built, if it says none.
 */
export type Phone = { path: string; lang: Lang; keeps?: Record<string, string>; dock?: Place; when?: () => number };

/** A clock that has stopped at one moment. */
const stopped = (ms: number) =>
  class extends Date {
    constructor(...at: []) {
      super(...((at.length ? at : [ms]) as []));
    }
    static now = () => ms;
  };

/**
 * What a page of the site looks like before anything has happened on it: its HTML, drawn by the app's own components
 * while the site is built. (What a page does once it is up, its effects, never runs here; a sheet has no place on it.)
 */
export async function drawn({ path, lang, keeps = {}, dock, when }: Phone): Promise<string> {
  const { StoreProvider, AccountProvider, Screen, Dock, Home, parse } = await load();
  const nothing = () => {};
  const kept: Record<string, string> = { "lazysusan.settings.v1": JSON.stringify({ lang }), ...keeps };
  const storage = { getItem: (key: string) => kept[key] ?? null, setItem: nothing, removeItem: nothing };
  const at = new URL(path, "https://changle.ca");
  const none = () => null;
  const phone: Record<string, unknown> = {
    location: { href: at.href, origin: at.origin, host: at.host, hostname: at.hostname, pathname: at.pathname, search: at.search, hash: at.hash },
    localStorage: storage,
    sessionStorage: storage,
    history: { state: null, pushState: nothing, replaceState: nothing },
    matchMedia: () => ({ matches: false, addEventListener: nothing, removeEventListener: nothing }),
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    document: { body: {}, hidden: false, visibilityState: "visible", activeElement: null, documentElement: { dataset: {}, lang: lang === "zh" ? "zh-CN" : "en" }, getElementById: none, querySelector: none, querySelectorAll: () => [], addEventListener: nothing, removeEventListener: nothing },
    innerWidth: 393,
    innerHeight: 793,
    addEventListener: nothing,
    removeEventListener: nothing,
    window: globalThis,
    ...(when ? { Date: stopped(when()) } : {}),
  };
  const draw = () => {
    const route = parse(at.pathname, at.search);
    // (App.tsx draws the front page's tabs itself)
    const page = route.kind === "home" ? createElement(Home, { tab: route.tab, onTab: nothing, onCard: nothing, onPlay: nothing }) : createElement(Screen, { route });
    const before = Object.keys(phone).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
    for (const [name, value] of Object.entries(phone)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    try {
      return renderToStaticMarkup(createElement(StoreProvider, null, createElement(AccountProvider, null, createElement(Suspense, { fallback: null }, page), dock && createElement(Dock, { at: dock }))));
    } finally {
      for (const [name, was] of before) if (was) Object.defineProperty(globalThis, name, was); else delete (globalThis as Record<string, unknown>)[name];
    }
  };
  // (a page is a file of its own, and so are parts of some: drawn again once they are here)
  let html = draw();
  for (let i = 0; coming.size; i++) {
    if (i > 9) throw new Error(`${path} never has all its parts`);
    await Promise.all(coming);
    html = draw();
  }
  if (!html) throw new Error(`nothing to see at ${path}`);
  return html;
}
