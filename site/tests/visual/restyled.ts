import { readdirSync } from 'node:fs';
import type { Page } from '@playwright/test';

/**
 * Every stylesheet a page has loaded stays loaded, so whoever looked at their own page, or played three other
 * games, comes to this screen with all of those as well. Loads every other one the site has and says what that
 * changes here: nothing, unless two parts of the site call two things by one name. (Steve's iPhone, 2026-12-22: a
 * table's 今晚战绩 squeezed into a strip, because he had been to 我的, whose evenings were `.night` as well.)
 */
export async function restyled(page: Page): Promise<string[]> {
  const files = readdirSync('dist/assets').filter(f => f.endsWith('.css'));
  return page.evaluate(async files => {
    const KEYS = ['display', 'position', 'color', 'background-color', 'font-size', 'font-weight', 'line-height', 'text-align', 'border-top-width', 'border-top-left-radius', 'padding-left', 'padding-top', 'margin-top', 'margin-left', 'min-height', 'max-width', 'grid-template-columns', 'flex-direction', 'justify-content', 'align-items', 'overflow-x', 'overflow-y', 'z-index', 'gap'];
    const hold = document.createElement('style');
    hold.textContent = '*, *::before, *::after { transition: none !important }';
    document.head.append(hold);
    for (const a of document.getAnimations()) a.pause();
    const all = [...document.querySelectorAll('body *:not(script, style)')].filter(e => !(e instanceof SVGElement) || e.tagName === 'svg');
    const look = () => all.map(e => { const s = getComputedStyle(e); return KEYS.map(k => s.getPropertyValue(k)); });
    const before = look();
    const have = new Set([...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')].map(l => l.href.split('/').pop()));
    const more = await Promise.all(files.filter(f => !have.has(f)).map(f => new Promise<CSSStyleSheet>((ok, no) => {
      const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `/assets/${f}`, onload: () => ok(link.sheet!), onerror: no });
      document.head.append(link);
    })));
    const after = look();
    // (its own rule in one of the others: not what it takes over from a parent, nor what the page changed meanwhile)
    const matches = (e: Element, rules: CSSRuleList): string | undefined => {
      for (const r of rules) {
        if (r instanceof CSSStyleRule && e.matches(r.selectorText.replace(/::[\w-]+(\([^)]*\))?/g, ''))) return r.selectorText;
        if (r instanceof CSSMediaRule ? matchMedia(r.conditionText).matches : r instanceof CSSLayerBlockRule || r instanceof CSSSupportsRule) {
          const inside = matches(e, (r as CSSGroupingRule).cssRules);
          if (inside) return inside;
        }
      }
    };
    // (less than half a pixel is words measured again, not a rule: the EN on a game's card, 16px and then 16.375px, turned two runs of seven red one evening)
    const px = /^-?[\d.]+px$/;
    const same = (a: string, b: string) => {
      const [x, y] = [a.split(' '), b.split(' ')];
      return a === b || (x.length === y.length && x.every((v, n) => v === y[n] || (px.test(v) && px.test(y[n]) && Math.abs(parseFloat(v) - parseFloat(y[n])) < 0.5)));
    };
    const said = new Set<string>();
    all.forEach((e, i) => {
      const keys = KEYS.filter((_, k) => !same(before[i][k], after[i][k]));
      if (!keys.length) return;
      for (const sheet of more) {
        const by = matches(e, sheet.cssRules);
        if (by) said.add(`${e.tagName.toLowerCase()}.${(e.getAttribute('class') ?? '').trim().split(/\s+/).join('.')}: ${keys.map(k => `${k} ${before[i][KEYS.indexOf(k)]} → ${after[i][KEYS.indexOf(k)]}`).join(', ')} (${sheet.href!.split('/').pop()}: ${by})`);
      }
    });
    return [...said].slice(0, 20);
  }, files);
}
