// 本周末去哪玩 (/go/weekly, 3 December 2026): this weekend's picks as pictures for a WeChat group and
// Xiaohongshu, for Steve to save and post (Steve, 2 December: "都要"). The picks are chosen here
// (`weeklyPicks`): Steve's featured first, then what has its own picture, the season's draws (the
// festivals, the shows, food, art), what's in Chinese, what's free; not a library's program before
// the rest, nor a pass or a course; two of a kind at most, one per place and per name. He can tick
// others in and out. The phone draws the pictures (src/client/weekly.ts; a canvas each, 1080×1440: 3:4,
// as Xiaohongshu shows a post): a cover with the city at dusk and the best three, pages of four, and a
// last one with a QR code to the weekend's list (for WeChat; Xiaohongshu may not take a QR code, so
// it's the last, to leave out). The events' pictures come through this Worker (/go/img/<slug>): a picture from another site
// keeps a canvas from being saved. A caption to copy for the post, with its tags.
import names from "../dist/names.json";
import { AREA_LABEL, clock, esc, shortDate, webUrl, weekday, WEEKDAY, type Lang, type Pair } from "./labels";
import { cmp, dollars, fridayEvening, isFree, LIBRARY, nameKey, order, PASS, plainPage, sharedPictures, weatherWords, weekendOf } from "./plain";
import { dayOf } from "./query";
import { slugOf } from "./share";
import { addDays, vanParts } from "./time";
import type { PublicEvent, Published } from "./types";
import { USER_AGENT } from "./sources";
import type { Weather } from "./weather";
import { lighter } from "./pictures";

/** One pick as the pictures and the caption show it. */
export interface WeeklyPick {
  /** the event's own page's slug, and its picture's through this Worker */
  s: string;
  /** name, when, where, price ("免费", "$20 起" or nothing), free */
  t: string;
  w: string;
  p: string;
  $: string;
  f: boolean;
  /** its kind (whose toy and colour it has), and its own picture (null: none, or one many share) */
  c: string;
  img: string | null;
  /** its line in the caption */
  cap: string;
  /** how it ranks (0 the best): the cover shows the best three with pictures */
  r: number;
}

/** How much each kind weighs in a weekend's picks: the season's draws before a meetup. */
const KIND: Record<string, number> = { festivals: 6, concerts: 5, shows: 5, food: 5, arts: 4, outdoors: 4, family: 3, nightlife: 3, social: 1 };
/** Not a weekend's outing: a job fair or a résumé clinic is for the list, not the picture. */
const NOT_PICKED = new Set(["career"]);
/** Kinds that can run for weeks and still be one place to go any day (lights, a market, a show of art); a concert "until February" is a series of dates. */
const RUNS_WELL = new Set(["festivals", "arts", "food", "family", "outdoors"]);
/** A pack of tickets, a season's package: not an outing. */
const NOT_AN_OUTING = /\b(packs?|packages?|flex)\b/i;
/** Running longer than this, it's a season or a series, not a place to go this weekend. */
const RUN_DAYS_MOST = 92;
/** A talk, not an outing. */
const TALK = /\b(lectures?|talks?|seminars?|panels?|colloquium|symposium|conference|webinar|info(rmation)? sessions?|agm|meetings?|workshops?)\b|讲座|研讨|分享会|说明会/i;
/** The season's big draws by name: the lights, the markets, the carol ships, a parade. */
const DRAW_WORDS = /\b(festival of lights|lights?|lumina|bright nights|christmas market|holiday market|night market|carol ships?|parade|fireworks|lanterns?)\b|灯光|灯会|市集|游行|烟花/i;
/** At most this many of a kind (Steve's own aside), from an area (Vancouver has the most on), and of what runs for weeks. */
const MOST = (kind: string) => (kind === "festivals" ? 3 : 2);
const MOST_IN = (area: string) => (area === "vancouver" ? 3 : 2);
const MOST_RUNNING = 3;

/**
 * The weekend's events, chosen: `picks` in the pictures (8: Steve's featured first, then by score,
 * three of a festival's kind and two of any other at most, three from Vancouver and two from any
 * other area, one per place, three that run through it from before), `more` to tick in, how many
 * there are in all.
 */
export function weeklyPicks(pub: Published, now: number, lang: Lang): { days: string[]; picks: WeeklyPick[]; more: WeeklyPick[]; total: number } {
  const zh = lang === "zh";
  const L = (p: Pair) => (zh ? p[0] : p[1]);
  const today = vanParts(now).date;
  const wk = weekendOf(today, pub.to);
  if (!wk.days.length) return { days: [], picks: [], more: [], total: 0 };
  const first = wk.days[0];
  const last = wk.days[wk.days.length - 1];
  const gone = (e: PublicEvent) => !e.allDay && !e.timeTBD && (e.end !== null && e.end.length > 10 ? Date.parse(e.end) <= now : Date.parse(e.start) + 3 * 3600_000 <= now);
  // the weekend's own (Friday's evening), and what runs through it from before
  const on = pub.events.filter((e) => {
    if (gone(e) || e.status === "cancelled" || e.status === "postponed") return false;
    const start = dayOf(e.start);
    const end = dayOf(e.end ?? e.start);
    // (Thursday night's party, over at four on Friday, isn't on this weekend)
    if (start < first) return end > first || (end === first && !(e.end!.length > 10 && e.end!.slice(11, 16) <= "05:00"));
    return wk.days.includes(start) && (start !== wk.friday || fridayEvening(e));
  });
  const shared = sharedPictures(pub.events);
  const runs = (e: PublicEvent) => dayOf(e.start) < first;
  const span = (e: PublicEvent) => (Date.parse(`${dayOf(e.end ?? e.start)}T00:00:00Z`) - Date.parse(`${dayOf(e.start)}T00:00:00Z`)) / 86_400_000;
  // Showpass sells the season of a light show or a market as one ticket (src/sources.ts): the season's big draws
  const season = (e: PublicEvent) => e.id.startsWith("showpass-season:");
  // one name once: its first session, with how many there are
  const byName = new Map<string, { e: PublicEvent; n: number }>();
  for (const e of [...on].sort((a, b) => cmp(a.start, b.start) || order(a) - order(b))) {
    const k = nameKey(e) || e.id;
    const had = byName.get(k);
    if (had) had.n++;
    else byName.set(k, { e, n: 1 });
  }
  const picture = (e: PublicEvent) => !!(e.imageUrl && !shared.has(e.imageUrl) && webUrl(e.imageUrl.replace(/^http:\/\//i, "https://")));
  const score = (e: PublicEvent) =>
    (e.featured ? 20 : 0) +
    (picture(e) ? 6 : 0) +
    (KIND[e.category ?? ""] ?? 0) +
    (LIBRARY.test(e.id) ? -4 : 0) +
    (TALK.test(`${e.title} ${e.titleZh ?? ""}`) ? -5 : 0) +
    (e.timeTBD ? -2 : 0) +
    (DRAW_WORDS.test(`${e.title} ${e.titleZh ?? ""}`) ? 2 : 0) +
    (runs(e) && season(e) ? 2 : 0) +
    // Saturday and Sunday before Friday's evening
    (!runs(e) && weekday(dayOf(e.start)) !== 5 ? 1 : 0) +
    (e.lang === "zh" || e.lang === "both" ? 3 : 0) +
    (e.titleZh ? 1 : 0) +
    (isFree(e) ? 1 : 0);
  // what runs through the weekend from before: a place to go any day of it, if it's that kind of thing
  const ranked = [...byName.values()]
    .filter(({ e }) => !NOT_PICKED.has(e.category ?? "") && !PASS.test(e.title) && !NOT_AN_OUTING.test(e.title) && (!runs(e) || ((RUNS_WELL.has(e.category ?? "") || season(e)) && span(e) <= RUN_DAYS_MOST)))
    .sort((a, b) => score(b.e) - score(a.e) || cmp(a.e.start, b.e.start) || cmp(a.e.title, b.e.title));
  const kinds = new Map<string, number>();
  const areas = new Map<string, number>();
  const places = new Set<string>();
  let running = 0;
  const chosen: { e: PublicEvent; n: number }[] = [];
  const rest: { e: PublicEvent; n: number }[] = [];
  for (const r of ranked) {
    const kind = r.e.category ?? "";
    const area = r.e.area ?? "";
    // one place once: "Evergreen Cultural Centre · The Gallery" is the Evergreen Cultural Centre
    const place = (r.e.venue ?? "").split(/\s+·\s+|,|\|/)[0].trim().toLowerCase();
    const fits =
      chosen.length < 8 &&
      (r.e.featured || ((kinds.get(kind) ?? 0) < MOST(kind) && (areas.get(area) ?? 0) < MOST_IN(area) && !(place && places.has(place)) && (!runs(r.e) || running < MOST_RUNNING)));
    if (fits) {
      chosen.push(r);
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      areas.set(area, (areas.get(area) ?? 0) + 1);
      if (place) places.add(place);
      if (runs(r.e)) running++;
    } else if (rest.length < 16) rest.push(r);
  }
  const short = (d: string) => (zh ? WEEKDAY.zh[weekday(d)] : WEEKDAY.en[weekday(d)]);
  const rank = new Map([...chosen, ...rest].map((x, i) => [x.e, i] as const));
  const pickOf = ({ e, n }: { e: PublicEvent; n: number }): WeeklyPick => {
    const day = dayOf(e.start);
    const end = dayOf(e.end ?? e.start);
    const hours = e.timeTBD ? (zh ? "时间待定" : "Time TBA") : e.allDay ? (zh ? "全天" : "All day") : `${clock(e.start, lang)}${e.end && e.end.length > 10 && dayOf(e.end) === day ? `–${clock(e.end, lang)}` : ""}`;
    const w = runs(e)
      ? zh
        ? `整个周末（至 ${+end.slice(5, 7)}/${+end.slice(8, 10)}）`
        : `All weekend (until ${shortDate(end, lang)})`
      : `${short(day)} ${hours}${n > 1 ? (zh ? ` 等 ${n} 场` : ` + ${n - 1} more`) : ""}`;
    const t = zh && e.titleZh ? e.titleZh : e.title;
    const p = [e.venue, e.area ? L(AREA_LABEL[e.area]) : null].filter(Boolean).join(" · ");
    const $ = isFree(e) ? (zh ? "免费" : "Free") : e.priceMin !== null ? (zh ? `${dollars(e.priceMin)} 起` : `From ${dollars(e.priceMin)}`) : "";
    const s = slugOf(e.id);
    return { s, t, w, p, $, f: isFree(e), c: e.category ?? "all", img: picture(e) ? `/go/img/${s}` : null, cap: [t, w, p, $].filter(Boolean).join(zh ? "｜" : " | "), r: rank.get(e) ?? 99 };
  };
  // the pictures run from the weekend's first day on, those on through it last
  const inOrder = (a: { e: PublicEvent }, b: { e: PublicEvent }) => Number(runs(a.e)) - Number(runs(b.e)) || cmp(a.e.start, b.e.start);
  return { days: wk.days.filter((d) => d <= last), picks: [...chosen].sort(inOrder).map(pickOf), more: rest.map(pickOf), total: on.length };
}

/**
 * The QR code of https://changle.ca/go/?day=weekend&from=qr (version 3, M; made with python-qrcode
 * and read back with OpenCV, 12 December 2026). `from=qr`: the site's product record tells a
 * scanned picture from other visits (docs/codex-tasks/design/grow-C1-events.md); 42 bytes, all
 * version 3 holds at M.
 */
export const QR_WEEKEND = [
  "11111110000011000000101111111",
  "10000010110001000100101000001",
  "10111010101110001001101011101",
  "10111010110011001101101011101",
  "10111010010111001011001011101",
  "10000010011011100000101000001",
  "11111110101010101010101111111",
  "00000000101000111011100000000",
  "10000010110101110101011001110",
  "01011100111101111011000110110",
  "01000010111100110010100000000",
  "01010100100110101001111101000",
  "00110010000000111001101100001",
  "00001101011111111101101110011",
  "00011111000110110010101111100",
  "01001000011110010001001010101",
  "10000010100101100111000001100",
  "10101100101100111101001110111",
  "11100010001101110101001111001",
  "10011101111110101000010000000",
  "10010010000001110100111110111",
  "00000000100110010000100011000",
  "11111110010001011101101011100",
  "10000010010010010001100010001",
  "10111010001101101001111111010",
  "10111010001001011011100001101",
  "10111010011011111000011111110",
  "10000010001001000000010101101",
  "11111110101010010101011010100",
];

/** The page: the picks to tick, the pictures as they're drawn (src/client/weekly.ts), the caption, the data they're drawn from. */
export function renderWeekly(pub: Published | null, lang: Lang, now = Date.now(), weather: Weather | null = null): string {
  const zh = lang === "zh";
  const back: [string, string] = [`/go/?lang=${lang}&day=weekend`, zh ? "本周末" : "This weekend"];
  const other = `/go/weekly?lang=${zh ? "en" : "zh"}`;
  const page = (body: string) =>
    plainPage({ lang, back, other, title: zh ? "本周末精选图 · 玩什么" : "Weekend picks · What's On", hour: vanParts(now).hour, css: WEEKLY_CSS, body: `<h1>${zh ? "把周末发出去" : "Post the weekend"}</h1>${body}` });
  if (!pub) return page(`<p class="lead">${zh ? "第一轮还没跑完，过一会儿再来。" : "The first run isn't done yet: try again soon."}</p>`);
  const { days, picks, more, total } = weeklyPicks(pub, now, lang);
  if (!picks.length) return page(`<p class="lead">${zh ? "这个周末还没有活动可以挑。" : "Nothing to pick for this weekend yet."}</p>`);
  const a = days[0];
  const b = days[days.length - 1];
  const span = zh ? `${shortDate(a, lang)}${b !== a ? `–${b.slice(5, 7) === a.slice(5, 7) ? `${+b.slice(8, 10)}日` : shortDate(b, lang)}` : ""}` : `${shortDate(a, lang)}${b !== a ? `–${shortDate(b, lang)}` : ""}`;
  // Saturday's and Sunday's weather, in words ("周六 小雨 4–8°")
  const sky = days
    .filter((d) => weekday(d) === 6 || weekday(d) === 0)
    .map((d) => (weather?.days[d] ? `${zh ? WEEKDAY.zh[weekday(d)] : WEEKDAY.en[weekday(d)]} ${weatherWords(weather.days[d], lang)}` : null))
    .filter(Boolean)
    .join(zh ? " · " : " · ");
  const title = zh ? "本周末去哪玩" : "This weekend";
  const capHead = zh ? `本周末去哪玩｜大温 ${span} 精选 ${picks.length} 个` : `What's on this weekend in Greater Vancouver, ${span}`;
  const data = {
    lang,
    title,
    span,
    weather: sky,
    total,
    picks,
    more,
    qr: QR_WEEKEND,
    capHead,
    capTail: zh
      ? `每天早上 6 点更新，全部活动在 changle.ca/go\n#温哥华 #温哥华周末 #大温活动 #温哥华吃喝玩乐 #周末去哪儿 #温哥华生活`
      : `Updated every morning: everything's at changle.ca/go\n#Vancouver #VancouverEvents #ThingsToDoVancouver #Weekend`,
  };
  const line = (p: WeeklyPick, on: boolean) =>
    `<li><label><input type="checkbox" name="pick" value="${p.s}"${on ? " checked" : ""}><span class="pk"><span class="pt">${esc(p.t)}</span><span class="pw">${esc([p.w, p.p, p.$].filter(Boolean).join(" · "))}</span></span></label></li>`;
  const caption = `${data.capHead}\n\n${picks.map((p, i) => `${i + 1}. ${p.cap}`).join("\n")}\n\n${data.capTail}`;
  const body =
    `<p class="lead">${zh ? `本周末 ${esc(span)} 的精选，做成发微信群和小红书用的图（3:4）。勾选要放进图里的活动，图跟着变。长按图片保存到相册。` : `This weekend's picks (${esc(span)}) as pictures for WeChat and Xiaohongshu (3:4). Tick what goes in; the pictures follow. Long-press a picture to save it.`}</p>` +
    `<section class="wk-imgs"><h2>${zh ? "图片" : "Pictures"}</h2><div class="imgs" aria-live="polite"><p class="wait">${zh ? "图片要打开 JavaScript 才能画出来。" : "The pictures need JavaScript to be drawn."}</p></div><div class="acts"><button type="button" class="btn save-all" hidden>${zh ? "全部存到相册" : "Save them all"}</button></div></section>` +
    `<section class="cap"><h2>${zh ? "配文" : "Caption"}</h2><textarea readonly rows="12" aria-label="${zh ? "配文" : "Caption"}">${esc(caption)}</textarea><div class="acts"><button type="button" class="btn2 copy-cap">${zh ? "复制配文" : "Copy the caption"}</button></div></section>` +
    `<section class="wk-picks"><h2>${zh ? `放进图里的（${picks.length} 个，最多 12 个）` : `In the pictures (${picks.length}, up to 12)`}</h2><ol class="pk-list">${picks.map((p) => line(p, true)).join("")}</ol>` +
    (more.length ? `<h3>${zh ? "还可以加的" : "More to add"}</h3><ol class="pk-list">${more.map((p) => line(p, false)).join("")}</ol>` : "") +
    `</section><script type="application/json" id="weekly-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script><script type="module" src="/go/a/${names.weekly}"></script>`;
  return page(body);
}

/** The page's own look: the pictures two to a row, the picks as rows to tick (48 px), the caption box. */
const WEEKLY_CSS = `
.wk-imgs h2,.cap h2,.wk-picks h2{margin:var(--space-6) 0 var(--space-2);font-size:var(--text-lg)}
.wk-picks h3{margin:var(--space-4) 0 var(--space-2);font-size:var(--text-sm);color:var(--ink-2)}
.imgs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-3)}
.imgs figure{margin:0}
.imgs img{display:block;width:100%;height:auto;aspect-ratio:3/4;border-radius:var(--r-small);background:var(--surface);-webkit-touch-callout:default;user-select:auto;-webkit-user-select:auto}
.imgs figcaption{margin-top:var(--space-1);color:var(--ink-2);font-size:var(--text-xs)}
.imgs .wait{grid-column:1/-1;color:var(--ink-2)}
.imgs[aria-busy="true"]{opacity:.6}
.cap textarea{display:block;width:100%;padding:var(--space-3);border:1px solid var(--hair);border-radius:var(--r-field);background:var(--surface);color:var(--ink);font:inherit;font-size:var(--text-sm);line-height:1.6;resize:vertical;-webkit-user-select:text;user-select:text}
.pk-list{list-style:none;margin:0;padding:0}
.pk-list label{display:flex;align-items:center;gap:var(--space-3);min-height:var(--tap-crowded);padding:var(--space-2) 0;border-bottom:.5px solid var(--hair);cursor:pointer}
.pk-list input{flex:none;width:var(--icon-sm);height:var(--icon-sm);margin:0;accent-color:var(--gel-amber)}
.pk{display:flex;flex-direction:column;min-width:0}
.pt{font-weight:600;overflow-wrap:anywhere}
.pw{color:var(--ink-2);font-size:var(--text-sm)}
@media (min-width:720px){.imgs{grid-template-columns:repeat(4,minmax(0,1fr))}}`;

/**
 * An event's own picture, through this Worker (/go/img/<slug>), for the weekly pictures: a canvas
 * with another site's picture on it can't be saved. Only a listed event's own picture, only a JPEG,
 * PNG, WebP, GIF or AVIF (not an SVG: it could carry a script), at most 8 MB; kept a day.
 */
export async function pictureOf(pub: Published | null, slug: string, fetcher: typeof fetch = fetch): Promise<Response> {
  const none = () => new Response("not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const e = pub?.events.find((x) => slugOf(x.id) === slug);
  const src = e?.imageUrl ? webUrl(e.imageUrl.replace(/^http:\/\//i, "https://")) : null;
  if (!src) return none();
  const ask = (url: string) =>
    fetcher(url, { headers: { "user-agent": USER_AGENT, accept: "image/avif,image/webp,image/*;q=0.8" }, cf: { cacheTtl: 86400, cacheEverything: true }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  const typeOf = (res: Response | null) => (res?.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const fine = (res: Response | null): res is Response => !!res?.ok && /^image\/(jpeg|png|webp|gif|avif)$/.test(typeOf(res)) && Number(res.headers.get("content-length") ?? 0) <= 8_000_000;
  // the lighter one where its host makes one (src/pictures.ts: 800 wide is plenty for a card of the
  // picture), else, or if that doesn't come, the picture itself
  const light = lighter(src);
  let res = await ask(light);
  if (!fine(res) && light !== src) res = await ask(src);
  if (!fine(res)) return none();
  return new Response(res.body, { headers: { "content-type": typeOf(res), "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
}
