// The page at changle.ca/go: 玩什么 · What's On, what's on around Greater Vancouver in the next two
// weeks, one day at a time, by category, area and price, in Chinese or English. Plain HTML from the
// Worker, built from what the morning run published (KV "events:live"). Every filter is a link and
// the search a plain form (`?q=`, src/search.ts), so the page works without script, opens fast on a
// phone and a filtered view or a search can be shared. The few lines of script only keep the language
// in step with the rest of changle.ca.
import { AREA_LABEL, CATEGORY_LABEL, clock, esc, shortDate, SOURCE_ZH, STATUS_LABEL, TAG_LABEL, two, webUrl, weekday, WEEKDAY, type Lang, type Pair } from "./labels";
import { imgSrc } from "./pictures";
import { APP_SCRIPT, appHead } from "./pwa";
import { dayOf, filterEvents } from "./query";
import { ourScript } from "./scripts";
import { haystack, matches, searchTerms, SUGGESTIONS } from "./search";
import { SLUG_JS, slugOf } from "./share";
import { LEAFLET_VERSION } from "./vendor/leaflet";
import { kindOf, WEATHER_LABEL, weatherIcon, type DayWeather, type Weather } from "./weather";
import { addDays, vanParts } from "./time";
import { AREAS, CATEGORIES, type Area, type Category, type PublicEvent, type Published } from "./types";

/** The price filter: free only, or at most $20 (free counts). */
export type Price = "free" | "20";

/** What the page shows: one day, at most one category and one area, and a price; or, searching, the two weeks. */
export interface View {
  lang: Lang;
  day: string;
  cat: Category | null;
  area: Area | null;
  price: Price | null;
  /** The words searched for (60 characters at most), over every day shown; null: one day's list. */
  q: string | null;
  /** This weekend's days together (?day=weekend): Friday evening, Saturday and Sunday. */
  weekend: boolean;
  /** The same on a map (?view=map), by place. */
  map: boolean;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The language: ?lang= if it's given, otherwise the first language the browser asks for, as the rest
 * of changle.ca decides on a first visit (Chinese if that's Chinese, English otherwise). The script
 * on the page then follows the language chosen on changle.ca, if it's another.
 */
export function pickLang(params: URLSearchParams, acceptLanguage: string | null): Lang {
  const asked = params.get("lang");
  if (asked === "zh" || asked === "en") return asked;
  const first = (acceptLanguage ?? "").split(",")[0]?.trim();
  return first ? (/^zh\b/i.test(first) ? "zh" : "en") : "zh";
}

/** The view a query asks for, kept to the published days and to our own names. */
export function readView(params: URLSearchParams, pub: Pick<Published, "from" | "to">, lang: Lang, now: number): View {
  const today = vanParts(now).date;
  const first = today < pub.from ? pub.from : today > pub.to ? pub.to : today;
  const day = params.get("day") ?? "";
  const cat = params.get("cat");
  const area = params.get("area");
  const price = params.get("price");
  return {
    lang,
    // a day that exists (not 31 November) and is one of those published from the first shown on
    day: DATE.test(day) && addDays(day, 0) === day && day >= first && day <= pub.to ? day : first,
    cat: (CATEGORIES as readonly string[]).includes(cat ?? "") ? (cat as Category) : null,
    area: (AREAS as readonly string[]).includes(area ?? "") ? (area as Area) : null,
    price: price === "free" || price === "20" ? price : null,
    q: (params.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || null,
    weekend: day === "weekend",
    map: params.get("view") === "map",
  };
}

/**
 * This weekend from `today`: Friday (its evening), Saturday and Sunday; on a Saturday, it and Sunday;
 * on a Sunday, Sunday. Only the days published (`to`).
 */
export function weekendOf(today: string, to: string): { friday: string | null; days: string[] } {
  const wd = weekday(today);
  const friday = wd >= 1 && wd <= 5 ? addDays(today, 5 - wd) : null;
  const days = wd === 0 ? [today] : wd === 6 ? [today, addDays(today, 1)] : [friday!, addDays(friday!, 1), addDays(friday!, 2)];
  return { friday, days: days.filter((d) => d <= to) };
}

/** Friday's part of the weekend: what starts at 17:00 or later, or lasts the day. */
export const fridayEvening = (e: PublicEvent) => e.allDay || e.timeTBD || e.start.slice(11, 13) >= "17";

export const isFree = (e: PublicEvent) => e.isFree === true || e.tags.includes("free");

const priceOk = (e: PublicEvent, price: Price | null) =>
  price === null || isFree(e) || (price === "20" && e.priceMin !== null && e.priceMin <= 20);

/** A night out that started the day before and ends in the small hours isn't on this day's list. */
const overBy5am = (e: PublicEvent, day: string) => dayOf(e.start) < day && e.end !== null && e.end.length > 10 && dayOf(e.end) === day && e.end.slice(11, 16) <= "05:00";

/** The events on a day that pass the filters, leaving out the ones named in `skip` (for a row's counts). */
function pick(events: PublicEvent[], v: View, day: string, skip: "cat" | "area" | "price" | null = null): PublicEvent[] {
  return filterEvents(events, {
    from: day,
    to: day,
    cats: v.cat && skip !== "cat" ? [v.cat] : [],
    areas: v.area && skip !== "area" ? [v.area] : [],
    tags: [],
  }).filter((e) => !overBy5am(e, day) && priceOk(e, skip === "price" ? null : v.price));
}

/** A source by the name people use in the page's language. */
export const sourceName = (name: string, lang: Lang) => (lang === "zh" ? (SOURCE_ZH[name] ?? name) : name);

/**
 * A link to the page with the view changed. The language always goes in (otherwise the browser's own
 * would decide again); the day only when it isn't the first one shown, so a shared link stays current.
 * Always "/go/?…", with the slash: Cloudflare sends changle.ca/go to this Worker only without a query
 * string ("changle.ca/go" in wrangler.jsonc); "/go?lang=zh" would go to the site instead, while
 * "/go/?lang=zh" matches "changle.ca/go/*" (14 November 2026).
 */
function href(v: View, change: Partial<View>, first: string): string {
  const n = { ...v, ...change };
  const p = new URLSearchParams();
  p.set("lang", n.lang);
  if (n.weekend) p.set("day", "weekend");
  else if (n.day !== first) p.set("day", n.day);
  if (n.cat) p.set("cat", n.cat);
  if (n.area) p.set("area", n.area);
  if (n.price) p.set("price", n.price);
  if (n.q) p.set("q", n.q);
  if (n.map) p.set("view", "map");
  return `/go/?${p}`;
}

/** "$15" or "$14.86" */
export const dollars = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** "11/24" / "24 Nov": short enough for the time column. */
const until = (date: string, lang: Lang) => (lang === "zh" ? `至 ${+date.slice(5, 7)}/${+date.slice(8, 10)}` : `until ${shortDate(date, lang)}`);

/** The time column: when it starts (and ends, the same day), and the last day if it runs on. */
export function whenLines(e: PublicEvent, day: string, lang: Lang): string[] {
  const zh = lang === "zh";
  const start = dayOf(e.start);
  const end = e.end ? dayOf(e.end) : start;
  // a night that ends by 05:00 the next day ends at a time, not on a day ("22:00 至 02:00")
  const overnight = start === day && e.end !== null && e.end.length > 10 && end === addDays(day, 1) && e.end.slice(11, 16) <= "05:00";
  const lines: string[] = [];
  if (start < day) lines.push(zh ? "进行中" : "On now");
  else if (e.timeTBD) lines.push(zh ? "时间待定" : "Time TBA");
  else if (e.allDay) lines.push(zh ? "全天" : "All day");
  else {
    lines.push(clock(e.start, lang));
    if (e.end && e.end.length > 10 && (end === start || overnight)) lines.push(zh ? `至 ${clock(e.end, lang)}` : `to ${clock(e.end, lang)}`);
  }
  if (end > day && !overnight) lines.push(until(end, lang));
  return lines;
}

/** Within a day: by time, then all day, then time to be announced. */
export const order = (e: PublicEvent) => (e.timeTBD ? 2 : e.allDay ? 1 : 0);

/** Plain comparison: the same order as localeCompare for these ISO times, without building a collator. */
export const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** A title's own language, so a screen reader reads an English title in an English voice on the Chinese page. */
const titleLang = (title: string): Lang => (/[\u3400-\u9fff]/.test(title) ? "zh" : "en");

/** Words only a screen reader hears ("43" on a chip is "43 events"). */
const hidden = (text: string) => `<span class="vh">${text}</span>`;

/**
 * The pictures several different events share: a library's one banner for all its programs ("Activities
 * and Games" on 114 events on 29 November). Shown on every card they made the list one long repeat, so
 * they're left out; a show's own poster on each of its dates (one name) stays.
 */
export function sharedPictures(events: PublicEvent[]): Set<string> {
  const names = new Map<string, Set<string>>();
  for (const e of events) {
    if (!e.imageUrl) continue;
    const seen = names.get(e.imageUrl);
    if (seen) seen.add(e.title);
    else names.set(e.imageUrl, new Set([e.title]));
  }
  return new Set([...names].filter(([, titles]) => titles.size >= 3).map(([url]) => url));
}

/** The source's picture of the event, over https; none when it has none, or one others share. */
function picture(e: PublicEvent, shared: Set<string>): string {
  const src = e.imageUrl && !shared.has(e.imageUrl) ? webUrl(e.imageUrl.replace(/^http:\/\//i, "https://")) : null;
  // decorative (the name says what it is); lazy, and no address of this page sent with it
  return src ? `<img class="pic" ${imgSrc(src, esc)} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : "";
}

const langAttr = (text: string, lang: Lang) => {
  const own = titleLang(text);
  return own === lang ? "" : ` lang="${own === "zh" ? "zh-CN" : "en"}"`;
};

/** Lucide's "heart" and "x" (lucide.dev, ISC licence): saving an event, closing and removing. */
const HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
const X_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
/** Lucide's "share" and "calendar-plus" (ISC licence): sharing an event, adding it to a phone's calendar. */
const SHARE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/></svg>';
/** lucide "smartphone": the footer's "put it on the home screen". */
const PHONE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>';
const CAL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8"/><path d="M3 10h18"/><path d="M16 19h6"/><path d="M19 16v6"/></svg>';
/** A card's share button, next to its heart: shown by the page's script (SHARE_SCRIPT), which does what it says. */
const shareButton = (zh: boolean) => `<button type="button" class="share" aria-label="${zh ? "分享" : "Share"}" hidden>${SHARE_ICON}</button>`;

/**
 * 想去 (Saved): the events someone hearts, kept on their phone (localStorage), in a sheet from the
 * top bar, each with its day, link and place; a past one drops off; the list copies as text to send
 * in WeChat. The sheet closes on the phone's back button (a history entry), Esc, a tap outside or ×.
 * Without script the hearts and the button stay hidden: nothing that doesn't work is shown.
 */
const SAVED_SHEET = (lang: Lang) => {
  const zh = lang === "zh";
  return `<dialog id="saved" class="sheet" aria-labelledby="saved-h"><div class="sheet-in"><div class="sheet-head"><h2 id="saved-h">${zh ? "想去" : "Saved"}</h2><button type="button" class="x" aria-label="${zh ? "关上" : "Close"}">${X_ICON}</button></div><ol class="saved-list"></ol><p class="saved-empty">${zh ? "还没有想去的。点活动时间下面的心，就放到这里。" : "Nothing saved yet. Tap the heart under an event's time to keep it here."}</p><button type="button" class="copy">${zh ? "复制清单，发给朋友" : "Copy the list to send"}</button><button type="button" class="share-plan" hidden>${SHARE_ICON}<span>${zh ? "发清单链接给朋友" : "Send the list as a link"}</span></button><a class="cal-all" hidden>${CAL_ICON}<span>${zh ? "全部加到手机日历" : "Add them to my calendar"}</span></a></div></dialog>`;
};

const SAVED_SCRIPT = ourScript(
  '(function(){try{var H=document.documentElement,K="changle.go.saved.v1",zh=H.getAttribute("data-lang")!=="en",today=H.getAttribute("data-today")||"",' +
  'W=zh?["周日","周一","周二","周三","周四","周五","周六"]:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],X=' + "'" + X_ICON + "'" + ',' +
  'pill=document.querySelector(".saved-open"),dlg=document.getElementById("saved");if(!pill||!dlg||!dlg.showModal)return;' +
  'function load(){try{var a=JSON.parse(localStorage.getItem(K)||"[]");return Array.isArray(a)?a:[]}catch(_){return[]}}' +
  'var list=load().filter(function(s){return s&&typeof s.id==="string"&&!(s.e&&s.e<today)});' +
  'function store(){try{localStorage.setItem(K,JSON.stringify(list))}catch(_){}}store();' +
  'function has(id){return list.some(function(s){return s.id===id})}' +
  SLUG_JS +
  'function txt(el,sel){var n=el.querySelector(sel);return n?n.textContent.replace(/\\s+/g," ").trim():""}' +
  'function sync(){var b=document.querySelectorAll(".save");for(var i=0;i<b.length;i++){var on=has(b[i].closest("li.ev").getAttribute("data-id"));b[i].hidden=false;b[i].setAttribute("aria-pressed",on?"true":"false");b[i].setAttribute("aria-label",on?(zh?"从想去拿掉":"Remove from saved"):(zh?"加到想去":"Save"))}pill.hidden=!list.length;pill.querySelector(".n").textContent=String(list.length)}' +
  'function label(s){var p=(s.d||"").split("-");if(p.length<3)return s.w||"";var w=W[new Date(Date.UTC(+p[0],+p[1]-1,+p[2])).getUTCDay()];return(zh?(+p[1])+"/"+(+p[2])+" "+w:w+" "+(+p[2])+"/"+(+p[1]))+(s.w?" · "+s.w:"")}' +
  'function sorted(){return list.slice().sort(function(a,b){var x=a.d+" "+a.w,y=b.d+" "+b.w;return x<y?-1:x>y?1:0})}' +
  'function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n}' +
  'function render(){var ol=dlg.querySelector(".saved-list");ol.textContent="";sorted().forEach(function(s){var li=el("li"),box=el("div"),a=el(s.u?"a":"span","t",s.t);box.appendChild(el("p","when",label(s)));if(s.u){a.href=s.u;a.target="_blank";a.rel="noopener noreferrer"}box.appendChild(a);if(s.v)box.appendChild(el("p","place",s.v));var x=el("button","rm");x.type="button";x.setAttribute("data-id",s.id);x.setAttribute("aria-label",(zh?"拿掉 ":"Remove ")+s.t);x.innerHTML=X;li.appendChild(box);li.appendChild(x);ol.appendChild(li)});dlg.querySelector(".saved-empty").hidden=list.length>0;dlg.querySelector(".copy").hidden=!list.length;var sp=dlg.querySelector(".share-plan");if(sp)sp.hidden=!list.length;var cal=dlg.querySelector(".cal-all");cal.hidden=!list.length;cal.setAttribute("href","/go/e/"+sorted().slice(0,50).map(function(s){return slug(s.id)}).join(",")+".ics?lang="+(zh?"zh":"en"))}' +
  'function plan(){return location.origin+"/go/s/"+sorted().slice(0,30).map(function(s){return slug(s.id)}).join(",")}' +
  'function shut(){if(dlg.open)dlg.close()}' +
  'document.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;var b=t.closest(".save");if(b){e.preventDefault();var li=b.closest("li.ev"),id=li.getAttribute("data-id");if(has(id))list=list.filter(function(s){return s.id!==id});else{var a=li.querySelector(".title a")||li.querySelector("a.go");list.push({id:id,d:li.getAttribute("data-d"),e:li.getAttribute("data-e"),w:txt(li,".when span"),t:li.getAttribute("data-t")||txt(li,".title"),v:li.getAttribute("data-v")||"",u:a?a.href:""})}store();sync();return}' +
  'if(t.closest(".saved-open")){render();if(!dlg.open){dlg.showModal();try{history.pushState({saved:1},"")}catch(_){}}return}' +
  'var r=t.closest(".rm");if(r){var rid=r.getAttribute("data-id");list=list.filter(function(s){return s.id!==rid});store();sync();render();return}' +
  'var sp=t.closest(".share-plan");if(sp){var link=plan(),said=sp.querySelector("span"),was=said.textContent,ok=function(){said.textContent=zh?"链接已复制，去微信粘贴":"Link copied";setTimeout(function(){said.textContent=was},2000)};if(navigator.share&&!/MicroMessenger/i.test(navigator.userAgent))navigator.share({title:zh?"想去的活动":"Saved events",url:link}).catch(function(){});else if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(link).then(ok,function(){});return}' +
  'if(t.closest(".x")||t===dlg){shut();return}' +
  'var c=t.closest(".copy");if(c){var text=(zh?"想去的活动（changle.ca/go）":"Saved events (changle.ca/go)")+"\\n\\n"+sorted().map(function(s){return label(s)+"  "+s.t+(s.v?(zh?"｜":" | ")+s.v:"")+(s.u?"\\n"+s.u:"")}).join("\\n\\n")+"\\n\\n"+(zh?"一起看：":"All of them: ")+plan(),o=c.textContent,done=function(){c.textContent=zh?"已复制，去微信粘贴":"Copied";setTimeout(function(){c.textContent=o},2000)};' +
  'if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,function(){});else{var ta=el("textarea");ta.value=text;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done()}catch(_){}ta.remove()}}});' +
  'dlg.addEventListener("close",function(){if(history.state&&history.state.saved)history.back()});addEventListener("popstate",shut);sync()}catch(_){}})();');

/** "322 Water St" and "322 Water St." are one place: compared without case, spaces or dots. */
const plain = (s: string) => s.toLowerCase().replace(/[\s.,]/g, "");

function eventItem(e: PublicEvent, day: string, lang: Lang, shared: Set<string>): string {
  const zh = lang === "zh";
  const L = (p: Pair) => (zh ? p[0] : p[1]);
  const url = webUrl(e.url);
  // on the Chinese page the name in Chinese when it has one, and the source's own under it, small:
  // that's the name at the door and on the source's page
  const name = zh && e.titleZh ? e.titleZh : e.title;
  const original = name !== e.title ? e.title : null;
  const title = url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>` : esc(name);
  const titleAttr = langAttr(name, lang);
  // the street is enough next to the area ("3461 Ross Drive", not the city, province and postcode);
  // it opens a map, since nothing on the page can be copied (the site's rule)
  const street = e.address ? e.address.split(",")[0].trim() : "";
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([e.venue, e.address].filter(Boolean).join(", "))}`;
  const summary = zh ? e.summaryZh : e.summaryEn;
  const flags: string[] = [];
  if (e.status !== "scheduled") flags.push(`<span class="flag warn">${L(STATUS_LABEL[e.status])}</span>`);
  if (e.featured) flags.push(`<span class="flag">${L(TAG_LABEL.featured)}</span>`);
  // a place named by its street ("322 Water St") is said once, and that is the map's link
  const venueIsStreet = !!(street && e.venue && plain(street) === plain(e.venue));
  const mapLink = (text: string) => `<a class="map" href="${esc(map)}" target="_blank" rel="noopener noreferrer">${esc(text)}${hidden(zh ? "（地图）" : " (map)")}</a>`;
  const where = [venueIsStreet ? null : e.venue, e.area ? L(AREA_LABEL[e.area]) : null].filter((s): s is string => !!s);
  const facts: string[] = [];
  // free, the fact most decide by, is a tag of its own (success colored, night text: docs/DESIGN.md)
  const free = isFree(e);
  if (!free && e.priceMin !== null) facts.push(zh ? `${dollars(e.priceMin)} 起` : `From ${dollars(e.priceMin)}`);
  if (e.category) facts.push(L(CATEGORY_LABEL[e.category]));
  if (e.lang === "zh") facts.push(zh ? "中文活动" : "In Chinese");
  else if (e.lang === "both") facts.push(zh ? "中英双语" : "Chinese and English");
  facts.push(sourceName(e.sourceName, lang));
  // the same event as other sources list it (src/merge.ts): their pages, where the tickets may be
  const also = (e.alsoOn ?? []).map((a) => {
    const to = webUrl(a.url);
    const name = esc(sourceName(a.source, lang));
    return to ? `<a href="${esc(to)}" target="_blank" rel="noopener noreferrer">${name}</a>` : name;
  });
  // what the saved list (想去) keeps of it: the day it was seen on, its last day (gone after it), where
  const seenOn = dayOf(e.start) < day ? day : dayOf(e.start);
  const lastDay = dayOf(e.end ?? e.start);
  const savedWhere = [e.venue, e.area ? L(AREA_LABEL[e.area]) : null].filter(Boolean).join(" · ");
  return (
    `<li class="ev" data-id="${esc(e.id)}" data-d="${seenOn}" data-e="${lastDay}" data-v="${esc(savedWhere)}" data-s="${slugOf(e.id)}"><p class="when">${whenLines(e, day, lang).map((l) => `<span>${esc(l)}</span>`).join("")}<button type="button" class="save" aria-pressed="false" aria-label="${zh ? "加到想去" : "Save"}" hidden>${HEART}</button>${shareButton(zh)}</p><div class="what">` +
    picture(e, shared) +
    (flags.length ? `<p class="flags">${flags.join("")}</p>` : "") +
    `<h3 class="title"${titleAttr}>${title}</h3>` +
    (original ? `<p class="orig"${langAttr(original, lang)}>${esc(original)}</p>` : "") +
    (summary ? `<p class="sum">${esc(summary)}</p>` : "") +
    (where.length || street
      ? venueIsStreet
        ? `<p class="place">${[mapLink(e.venue!), ...where.map(esc)].join(" · ")}</p>`
        : `<p class="place">${where.map(esc).join(" · ")}${street ? `<span class="addr">${mapLink(street)}</span>` : ""}</p>`
      : "") +
    `<p class="facts">${free ? `<span class="free">${esc(L(TAG_LABEL.free))}</span>` : ""}${facts.map((f) => `<span>${esc(f)}</span>`).join("")}${also.length ? `<span class="also">${zh ? "也在 " : "Also on "}${also.join(zh ? "、" : ", ")}</span>` : ""}</p></div></li>`
  );
}

/** One name's listings on a day, in time order: one event, or several sessions shown as one card. */
interface Row {
  first: PublicEvent;
  events: PublicEvent[];
}

/** An event's name to group by: case, punctuation and spacing aside ("Baby Stay & Play" is one name). */
export const nameKey = (e: PublicEvent) => e.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * A day's events (in time order) with one name's several listings as one row: the libraries'
 * "Family Storytime" at ten branches on 5 December was ten cards, a fifth of the day's list.
 */
function rowsOf(events: PublicEvent[]): Row[] {
  const byName = new Map<string, Row>();
  const rows: Row[] = [];
  for (const e of events) {
    const k = nameKey(e);
    const row = k ? byName.get(k) : undefined;
    if (row) row.events.push(e);
    else {
      const r = { first: e, events: [e] };
      if (k) byName.set(k, r);
      rows.push(r);
    }
  }
  return rows;
}

/** A row: its one event's card, or one card for the name with each session's time, place, link and heart. */
function rowItem(row: Row, day: string, lang: Lang, shared: Set<string>): string {
  if (row.events.length === 1) return eventItem(row.first, day, lang, shared);
  const zh = lang === "zh";
  const L = (p: Pair) => (zh ? p[0] : p[1]);
  const all = row.events;
  const e = all.find((x) => (zh ? x.titleZh : x.title)) ?? row.first;
  const name = zh && e.titleZh ? e.titleZh : e.title;
  const original = name !== e.title ? e.title : null;
  const summary = all.map((x) => (zh ? x.summaryZh : x.summaryEn)).find(Boolean) ?? null;
  const pic = all.map((x) => picture(x, shared)).find(Boolean) ?? "";
  const sessions = all
    .map((x) => {
      const url = webUrl(x.url);
      const where = [x.venue, x.area ? L(AREA_LABEL[x.area]) : null].filter(Boolean).join(" · ") || (zh ? "地点见主办方页面" : "Place on the organiser's page");
      const flag = x.status !== "scheduled" ? ` <span class="flag warn">${L(STATUS_LABEL[x.status])}</span>` : "";
      const go = url ? `<a class="go" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(where)}</a>` : `<span class="go">${esc(where)}</span>`;
      return `<li class="ev sub" data-id="${esc(x.id)}" data-d="${dayOf(x.start) < day ? day : dayOf(x.start)}" data-e="${dayOf(x.end ?? x.start)}" data-v="${esc(where)}" data-t="${esc(name)}"><p class="when"><span>${esc(whenLines(x, day, lang)[0] ?? "")}</span></p>${go}${flag}<button type="button" class="save" aria-pressed="false" aria-label="${zh ? "加到想去" : "Save"}" hidden>${HEART}</button></li>`;
    })
    .join("");
  const free = all.every(isFree);
  const sources = [...new Set(all.map((x) => sourceName(x.sourceName, lang)))];
  const facts = [e.category ? L(CATEGORY_LABEL[e.category]) : null, ...sources].filter((f): f is string => !!f);
  const times = all.length;
  // shared as its first session, on the day it's shown (SHARE_SCRIPT)
  const first = row.first;
  const firstWhere = [first.venue, first.area ? L(AREA_LABEL[first.area]) : null].filter(Boolean).join(" · ");
  return (
    `<li class="ev grp" data-s="${slugOf(first.id)}" data-d="${dayOf(first.start) < day ? day : dayOf(first.start)}" data-t="${esc(name)}" data-v="${esc(firstWhere)}"><p class="when"><span>${esc(whenLines(first, day, lang)[0] ?? "")}</span><span>${zh ? `共 ${times} 场` : `${times} sessions`}</span>${shareButton(zh)}</p><div class="what">` +
    pic +
    `<h3 class="title"${langAttr(name, lang)}>${esc(name)}</h3>` +
    (original ? `<p class="orig"${langAttr(original, lang)}>${esc(original)}</p>` : "") +
    (summary ? `<p class="sum">${esc(summary)}</p>` : "") +
    `<ol class="sessions" aria-label="${zh ? "各场" : "Sessions"}">${sessions}</ol>` +
    `<p class="facts">${free ? `<span class="free">${esc(L(TAG_LABEL.free))}</span>` : ""}${facts.map((f) => `<span>${esc(f)}</span>`).join("")}</p></div></li>`
  );
}

/** A filter's choices: "all" first, then each value with how many events it would show. */
function chipList<T extends string>(values: readonly T[], label: (v: T) => string, count: (v: T) => number, active: T | null, link: (v: T | null) => string, allLabel: string, unit: string): string {
  const chip = (text: string, to: string, on: boolean, n: number | null) =>
    `<li><a class="chip" href="${esc(to)}"${on ? ' aria-current="true"' : ""}>${esc(text)}${n === null ? "" : `<span class="n">${n}${hidden(unit)}</span>`}</a></li>`;
  const items = values.filter((v) => v === active || count(v) > 0).map((v) => chip(label(v), link(v === active ? null : v), v === active, count(v)));
  return `<ul class="chips">${chip(allLabel, link(null), active === null, null)}${items.join("")}</ul>`;
}

/** On a wide screen the same choices, always shown, in the column beside the list (docs/DESIGN.md: 720 up, two columns). */
const filterGroup = (name: string, chips: string) => `<nav class="group" aria-label="${esc(name)}"><h3>${esc(name)}</h3>${chips}</nav>`;

/**
 * One filter as a button in the row of three ("分类", or the kind chosen, lit), opening its choices
 * under the row: "all" first, then each value with how many events it would show. Three rows of chips
 * used to fill the phone's first screen before any event; this is one row. A details element, so it
 * works without the script; `name` lets only one be open.
 */
function filterMenu(name: string, chosen: string | null, chips: string): string {
  return `<details class="pick" name="filter"><summary${chosen ? ' class="on"' : ""}>${esc(chosen ?? name)}${chosen ? hidden(` (${name})`) : ""}<span class="caret" aria-hidden="true"></span></summary><nav class="row" aria-label="${esc(name)}">${chips}</nav></details>`;
}

/** The parts of a day the list is cut into, each with its own heading and count. */
const PARTS: { label: Pair; has: (e: PublicEvent) => boolean }[] = [
  { label: ["上午", "Morning"], has: (e) => !e.allDay && !e.timeTBD && e.start.slice(11, 13) < "12" },
  { label: ["下午", "Afternoon"], has: (e) => !e.allDay && !e.timeTBD && e.start.slice(11, 13) >= "12" && e.start.slice(11, 13) < "18" },
  { label: ["晚上", "Evening"], has: (e) => !e.allDay && !e.timeTBD && e.start.slice(11, 13) >= "18" },
  { label: ["全天", "All day"], has: (e) => e.allDay && !e.timeTBD },
  { label: ["时间待定", "Time to be announced"], has: (e) => e.timeTBD },
];

/** The libraries' programs: many, alike, and with the same banners. Not the ones to show first. */
export const LIBRARY = /^(vpl|rpl|bpl):/;
const OUT_FOR = new Set(["shows", "festivals", "nightlife", "food", "arts"]);

/** The kinds that make a season's big draws (the lights, the markets) before shows and art. */
const DRAW: Record<string, number> = { festivals: 0, concerts: 1, shows: 1, arts: 2, food: 3, outdoors: 3, family: 4, social: 5, nightlife: 5, career: 6 };
/** A season pass, a subscription or a course of classes: on for months, but not something to go to. */
export const PASS = /\b(pass(es)?|season|subscriptions?|memberships?|series|course|classes|workshops?)\b/i;

/** A row of cards: a picture each (its own), the name, and when and where in one line. */
function cardRow(cls: string, title: string, picks: PublicEvent[], day: string, lang: Lang, first = false): string {
  const zh = lang === "zh";
  const card = (e: PublicEvent, i: number) => {
    const name = zh && e.titleZh ? e.titleZh : e.title;
    const src = webUrl(e.imageUrl!.replace(/^http:\/\//i, "https://"))!;
    const where = e.venue ?? (e.area ? (zh ? AREA_LABEL[e.area][0] : AREA_LABEL[e.area][1]) : "");
    // on for days: until when, not the hour it opened weeks ago
    const when = dayOf(e.start) < day ? until(dayOf(e.end ?? e.start), lang) : clock(e.start, lang);
    // the page's first picture is what a phone paints largest: asked for at once, ahead of the rest
    const load = first && i === 0 ? `fetchpriority="high"` : `loading="lazy"`;
    return `<li><a class="hlc" href="${esc(webUrl(e.url)!)}" target="_blank" rel="noopener noreferrer"><img ${imgSrc(src, esc)} alt="" ${load} decoding="async" referrerpolicy="no-referrer"><span class="t"${langAttr(name, lang)}>${esc(name)}</span><span class="w">${esc([when, where].filter(Boolean).join(" · "))}</span></a></li>`;
  };
  return `<section class="hl ${cls}" aria-label="${esc(title)}"><h3>${esc(title)}</h3><ul>${picks.map(card).join("")}</ul></section>`;
}

/**
 * A few of the day's events to look at first, with their own pictures: the ones Steve marked, then
 * those that aren't a library's program, then shows, festivals, nights out, food and art; by time.
 * Only on a day with plenty on (otherwise it's the list again), and at least three of them.
 */
function highlights(list: PublicEvent[], shared: Set<string>, day: string, lang: Lang): string {
  if (list.length < 12) return "";
  const score = (e: PublicEvent) => (e.featured ? 4 : 0) + (LIBRARY.test(e.id) ? 0 : 2) + (e.category && OUT_FOR.has(e.category) ? 1 : 0);
  const pictures = new Set<string>();
  const picks = list
    .filter((e) => e.imageUrl && !shared.has(e.imageUrl) && webUrl(e.url) && !e.allDay && !e.timeTBD)
    .sort((a, b) => score(b) - score(a) || cmp(a.start, b.start))
    .filter((e) => !pictures.has(e.imageUrl!) && !!pictures.add(e.imageUrl!))
    .slice(0, 5)
    .sort((a, b) => cmp(a.start, b.start));
  return picks.length < 3 ? "" : cardRow("today", lang === "zh" ? "看点" : "Highlights", picks, day, lang, true);
}

/**
 * What has been on for a week or more and still is, with its own picture: Astra Lumina in Stanley
 * Park, the Christmas Market, the lights at VanDusen. Those sit folded under the day's list, where
 * Steve looked for Astra Lumina on 29 November and didn't find it: a row of them, the season's big
 * draws first (festivals, then shows, then art), the soonest to close first. Not a library's
 * program, nor a pass or a course.
 */
function ongoingRow(running: PublicEvent[], shared: Set<string>, day: string, lang: Lang): string {
  const days = (e: PublicEvent) => (Date.parse(`${dayOf(e.end ?? e.start)}T00:00:00Z`) - Date.parse(`${dayOf(e.start)}T00:00:00Z`)) / 86_400_000;
  const pictures = new Set<string>();
  const picks = running
    .filter((e) => e.imageUrl && !shared.has(e.imageUrl) && webUrl(e.url) && !LIBRARY.test(e.id) && days(e) >= 7 && !PASS.test(e.title))
    .sort((a, b) => (DRAW[a.category ?? ""] ?? 6) - (DRAW[b.category ?? ""] ?? 6) || cmp(dayOf(a.end ?? a.start), dayOf(b.end ?? b.start)) || cmp(a.title, b.title))
    .filter((e) => !pictures.has(e.imageUrl!) && !!pictures.add(e.imageUrl!))
    .slice(0, 8);
  return picks.length < 2 ? "" : cardRow("ongoing", lang === "zh" ? "这几周一直在办" : "On for weeks", picks, day, lang);
}

/** A day's weather in words: "有雨 4–8°" (with how likely the rain is, when it may rain). */
export function weatherWords(w: DayWeather, lang: Lang): string {
  const zh = lang === "zh";
  const kind = kindOf(w.code);
  const label = WEATHER_LABEL[kind][zh ? 0 : 1];
  const wet = w.rain !== null && w.rain >= 30 && kind !== "rain" && kind !== "drizzle" && kind !== "snow" && kind !== "storm" ? (zh ? `，降雨 ${w.rain}%` : `, ${w.rain}% rain`) : "";
  return `${label} ${w.lo}–${w.hi}°${wet}`;
}

/** The days to pick from: each published day from the first shown, with its weather and how many events it has. */
function dayStrip(pub: Published, v: View, first: string, today: string, weather: Weather | null): string {
  const zh = v.lang === "zh";
  const days: string[] = [];
  for (let d = first; d <= pub.to; d = addDays(d, 1)) days.push(d);
  const items = days.map((d) => {
    const top = d === today ? (zh ? "今天" : "Today") : d === addDays(today, 1) ? (zh ? "明天" : "Tomorrow") : WEEKDAY[v.lang][weekday(d)];
    const date = zh ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : shortDate(d, "en");
    const weekend = weekday(d) === 0 || weekday(d) === 6;
    const w = weather?.days[d];
    // the day's weather at a glance: its icon and the highest temperature; its words for a screen reader
    const wx = w ? `<span class="wx">${weatherIcon(kindOf(w.code))}${w.hi}°${hidden(zh ? `，${weatherWords(w, "zh")}` : `, ${weatherWords(w, "en")}`)}</span>` : "";
    return `<li><a class="dayc${weekend ? " we" : ""}" href="${esc(href(v, { day: d, q: null, weekend: false }, first))}"${d === v.day && !v.q && !v.weekend ? ' aria-current="date"' : ""}><span>${esc(top)}</span><span class="d">${esc(date)}</span>${wx}<span class="n">${pick(pub.events, v, d).length}${hidden(zh ? " 个活动" : " events")}</span></a></li>`;
  });
  // this weekend, all of it at once: the first chip
  const wk = weekendOf(today, pub.to);
  if (wk.days.length) {
    const a = wk.days[0];
    const b = wk.days[wk.days.length - 1];
    const span = zh ? `${+a.slice(5, 7)}/${+a.slice(8, 10)}${b !== a ? `–${+b.slice(8, 10)}` : ""}` : `${shortDate(a, "en")}${b !== a ? `–${+b.slice(8, 10)}` : ""}`;
    items.unshift(`<li><a class="dayc wk" href="${esc(href(v, { q: null, weekend: true }, first))}"${v.weekend && !v.q ? ' aria-current="page"' : ""}><span>${zh ? "本周末" : "Weekend"}</span><span class="d">${esc(span)}</span></a></li>`);
  }
  return `<nav class="days" aria-label="${zh ? "日期" : "Day"}"><ul>${items.join("")}</ul></nav>`;
}

/** Lucide's "search" (lucide.dev, ISC licence): the search button's icon. */
const SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';

/** The search box: a plain form (GET /go/?q=), keeping the language and the filters chosen. */
function searchBox(v: View): string {
  const zh = v.lang === "zh";
  // (searching from the map keeps the map)
  const keep = [["lang", v.lang], ["cat", v.cat], ["area", v.area], ["price", v.price], ["view", v.map ? "map" : null]]
    .filter((kv): kv is [string, string] => !!kv[1])
    .map(([k, val]) => `<input type="hidden" name="${k}" value="${esc(val)}">`)
    .join("");
  const label = zh ? "搜活动" : "Search events";
  const hint = zh ? "搜活动、场地，如 圣诞市集、爵士" : "Events, places: christmas market, jazz…";
  return `<form class="find" role="search" action="/go/" method="get">${keep}<label class="vh" for="q">${label}</label><input id="q" type="search" name="q" value="${esc(v.q ?? "")}" placeholder="${esc(hint)}" maxlength="60" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit" aria-label="${label}">${SEARCH_ICON}</button></form>`;
}

/** The calendar feed for the category and area shown (the day and the price aren't part of a feed). */
function feedLinks(v: View): string {
  const zh = v.lang === "zh";
  const L = (p: Pair) => (zh ? p[0] : p[1]);
  const scope = [v.cat && L(CATEGORY_LABEL[v.cat]), v.area && L(AREA_LABEL[v.area]), v.price === "free" && L(TAG_LABEL.free)].filter(Boolean).join(" · ");
  const p = new URLSearchParams();
  if (v.cat) p.set("cat", v.cat);
  if (v.area) p.set("area", v.area);
  if (v.price === "free") p.set("tag", "free");
  const query = p.toString();
  const path = `changle.ca/go/api/events.ics${query ? `?${query}` : ""}`;
  const apple = `webcal://${path}`;
  const google = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(apple)}`;
  return `<p>${zh ? "订阅到手机日历，每天自动更新" : "Subscribe in your calendar and it updates every day"}${scope ? (zh ? `（只含${esc(scope)}）` : ` (${esc(scope)} only)`) : ""}${zh ? "：" : ": "}<a href="${esc(apple)}">${zh ? "苹果日历" : "Apple Calendar"}</a> · <a href="${esc(google)}" target="_blank" rel="noopener noreferrer">${zh ? "Google 日历" : "Google Calendar"}</a></p>`;
}

/*
 * The colors, sizes and corners are changle.ca's own (site/src/styles/tokens.css), copied here because
 * this page comes from its own Worker; tests/page.test.ts checks each one still matches the site's.
 * Tools are amber, so amber is this page's light.
 */
export const TOKENS: Record<string, string> = {
  "--night": "#0e0c22",
  "--dusk": "#181633",
  "--dusk-2": "#221f44",
  "--line": "#35325a",
  "--line-soft": "rgba(181, 178, 220, 0.14)",
  "--moon": "#f5f4fd",
  "--haze": "#b6b4d0",
  "--fog": "#7f7c9d",
  "--gel-amber": "#ffb82e",
  "--gel-mint": "#4be38f",
  "--color-success": "var(--gel-mint)",
  "--font-zh": '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", sans-serif',
  "--leading-zh": "1.65",
  "--leading-en": "1.5",
  "--leading-tight": "1.1",
  "--text-xs": "0.75rem",
  "--text-sm": "0.875rem",
  "--text-md": "1rem",
  "--text-lg": "1.125rem",
  "--text-2xl": "clamp(1.75rem, 1.6203rem + 0.5607vw, 2.125rem)",
  "--space-1": "4px",
  "--space-2": "8px",
  "--space-3": "12px",
  "--space-4": "16px",
  "--space-6": "24px",
  "--space-8": "32px",
  "--space-12": "48px",
  "--r-small": "10px",
  "--r-field": "14px",
  "--r-pill": "999px",
  "--color-scrim": "rgba(6, 5, 18, 0.62)",
  "--blur-scrim": "blur(6px)",
  "--r-sheet": "28px",
  "--shadow-sheet": "0 -20px 60px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06)",
  "--dur-enter": "200ms",
  "--ease-out": "cubic-bezier(0.16, 1, 0.3, 1)",
  "--motion-shift": "12px",
  "--icon-sm": "24px",
  "--tap": "44px",
  "--tap-crowded": "48px",
  "--page-max": "560px",
};

export const CSS = `:root{${Object.entries(TOKENS)
  .map(([k, v]) => `${k}:${v}`)
  .join(";")};--gel:var(--gel-amber);--on-gel:var(--night);--leading:var(--leading-zh);--font-text:-apple-system,var(--font-zh);color-scheme:dark}
:root:lang(en){--leading:var(--leading-en)}
*{box-sizing:border-box}
*,*::before,*::after{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
body{margin:0;background:var(--night);color:var(--moon);font:var(--text-md)/var(--leading) var(--font-text);-webkit-text-size-adjust:100%}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
main{max-width:var(--page-max);margin:0 auto;padding:var(--space-4) max(var(--space-4),env(safe-area-inset-right,0px)) var(--space-12) max(var(--space-4),env(safe-area-inset-left,0px))}
a{color:inherit}
a:focus-visible{outline:2px solid var(--gel);outline-offset:2px;border-radius:var(--r-small)}
.bar{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3)}
.bar a{display:inline-flex;align-items:center;min-height:var(--tap);padding:0 var(--space-3);border-radius:var(--r-pill);text-decoration:none;font-size:var(--text-sm);color:var(--haze)}
.bar .lang{border:1px solid var(--line);color:var(--moon)}
.bar-r{display:flex;align-items:center;gap:var(--space-2)}
.saved-open{display:inline-flex;align-items:center;gap:var(--space-1);min-height:var(--tap);padding:0 var(--space-3);border-radius:var(--r-pill);border:1px solid var(--line);background:transparent;color:var(--moon);font:inherit;font-size:var(--text-sm);cursor:pointer}
.saved-open[hidden]{display:none}
.saved-open svg{width:var(--icon-sm);height:var(--icon-sm);color:var(--gel);fill:currentColor}
.saved-open .n{color:var(--haze);font-variant-numeric:tabular-nums}
.save{position:relative;z-index:1;display:inline-flex;align-items:center;justify-content:center;width:var(--tap);height:var(--tap);margin:var(--space-1) 0 0 calc(-1 * var(--space-3));padding:0;border:0;border-radius:var(--r-pill);background:transparent;color:var(--fog);cursor:pointer}
.save[hidden]{display:none}
.save svg{width:var(--icon-sm);height:var(--icon-sm)}
.save[aria-pressed="true"]{color:var(--gel)}
.save[aria-pressed="true"] svg{fill:currentColor}
.save:focus-visible,.saved-open:focus-visible,.sheet button:focus-visible,.sheet a:focus-visible{outline:2px solid var(--gel);outline-offset:2px}
.when .share{position:relative;z-index:1;display:inline-flex;align-items:center;justify-content:center;width:var(--tap);height:var(--tap);margin:var(--space-1) 0 0;padding:0;border:0;border-radius:var(--r-pill);background:transparent;color:var(--fog);cursor:pointer}
.ev.grp .when .share{margin-left:calc(-1 * var(--space-3))}
.share[hidden]{display:none}
.when .share svg{width:var(--icon-sm);height:var(--icon-sm)}
.share:focus-visible{outline:2px solid var(--gel);outline-offset:2px}
.toast{position:fixed;left:50%;bottom:max(var(--space-6),env(safe-area-inset-bottom,0px));z-index:5;margin:0;max-width:calc(100% - 2 * var(--space-4));padding:var(--space-2) var(--space-4);border:1px solid var(--line);border-radius:var(--r-pill);background:var(--dusk-2);color:var(--moon);font-size:var(--text-sm);box-shadow:var(--shadow-sheet);opacity:0;pointer-events:none;transform:translate(-50%,var(--motion-shift));transition:opacity var(--dur-enter) var(--ease-out),transform var(--dur-enter) var(--ease-out)}
.toast.on{opacity:1;transform:translate(-50%,0)}
.sheet .share-plan{display:flex;align-items:center;justify-content:center;gap:var(--space-2);width:100%;min-height:var(--tap-crowded);margin:var(--space-2) 0 0;border:1px solid var(--line);border-radius:var(--r-pill);background:transparent;color:var(--moon);font:inherit;font-weight:600;cursor:pointer}
.sheet .share-plan[hidden]{display:none}
.sheet .share-plan svg{width:var(--icon-sm);height:var(--icon-sm);flex:none}
.lastf{display:flex;align-items:center;gap:var(--space-1);margin:var(--space-2) 0 0}
.lastf[hidden]{display:none}
.install[hidden]{display:none}
.install button{display:inline-flex;align-items:center;gap:var(--space-2);min-height:var(--tap);padding:0;border:0;background:none;color:var(--gel);font:inherit;cursor:pointer;text-align:start}
.install svg{width:var(--icon-sm);height:var(--icon-sm);flex:none}
.offline{color:var(--moon);line-height:var(--leading)}
.lastf a{display:inline-flex;align-items:center;min-height:var(--tap);padding:0 var(--space-3);border:1px dashed var(--line);border-radius:var(--r-pill);color:var(--gel);font-size:var(--text-sm);text-decoration:none}
.lastf .x{display:inline-flex;align-items:center;justify-content:center;width:var(--tap);height:var(--tap);padding:0;border:0;border-radius:var(--r-pill);background:transparent;color:var(--haze);cursor:pointer}
.lastf .x svg{width:var(--icon-sm);height:var(--icon-sm)}
.lastf a:focus-visible,.lastf .x:focus-visible{outline:2px solid var(--gel);outline-offset:2px}
.sheet .cal-all{display:flex;align-items:center;justify-content:center;gap:var(--space-2);width:100%;min-height:var(--tap-crowded);margin:var(--space-2) 0 0;border:1px solid var(--line);border-radius:var(--r-pill);color:var(--moon);text-decoration:none;font-weight:600}
.sheet .cal-all[hidden]{display:none}
.sheet .cal-all svg{width:var(--icon-sm);height:var(--icon-sm);flex:none}
.evp .when .share{display:none}
.acts{display:flex;flex-wrap:wrap;gap:var(--space-2);margin:var(--space-4) 0 0}
.btn,.btn2{display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:var(--tap-crowded);padding:0 var(--space-4);border-radius:var(--r-pill);font:inherit;font-weight:600;text-decoration:none;text-align:center;cursor:pointer}
.btn{flex:1 1 100%;border:0;background:var(--gel);color:var(--on-gel)}
.btn2{flex:1 1 0;border:1px solid var(--line);background:transparent;color:var(--moon);white-space:nowrap}
.btn2[hidden]{display:none}
.btn svg,.btn2 svg{width:var(--icon-sm);height:var(--icon-sm);flex:none}
.btn:focus-visible,.btn2:focus-visible{outline:2px solid var(--gel);outline-offset:2px}
.also-days,.day-all{margin:var(--space-3) 0 0;font-size:var(--text-sm)}
.also-days a,.day-all a{display:inline-flex;align-items:center;min-height:var(--tap);color:var(--gel)}
.fab{position:fixed;left:50%;bottom:max(var(--space-6),env(safe-area-inset-bottom,0px));z-index:4;display:inline-flex;align-items:center;gap:var(--space-2);min-height:var(--tap-crowded);padding:0 var(--space-6);border-radius:var(--r-pill);background:var(--gel);color:var(--on-gel);font-weight:600;text-decoration:none;box-shadow:var(--shadow-sheet);transform:translateX(-50%)}
.fab svg{width:var(--icon-sm);height:var(--icon-sm);flex:none}
.fab:focus-visible{outline:2px solid var(--moon);outline-offset:2px}
main{padding-bottom:calc(var(--space-12) + var(--space-12))}
.toast{bottom:calc(max(var(--space-6),env(safe-area-inset-bottom,0px)) + var(--tap-crowded) + var(--space-3))}
.mapwrap{position:relative;margin:var(--space-3) calc(-1 * var(--space-4)) 0}
.mapview{height:min(68vh,640px);background:var(--dusk)}
.map-off{margin:0;padding:var(--space-4);color:var(--haze)}
.mapview.leaflet-container{font:inherit;font-size:var(--text-sm);background:var(--dusk)}
.mapview .leaflet-tile{filter:invert(1) hue-rotate(180deg) grayscale(.75) brightness(.75) contrast(1.1) sepia(.25) hue-rotate(190deg) saturate(1.4)}
.mapview .leaflet-bar{border:1px solid var(--line);border-radius:var(--r-small);box-shadow:none;overflow:hidden}
.mapview .leaflet-bar a,.mapview.leaflet-touch .leaflet-bar a{width:var(--tap);height:var(--tap);line-height:var(--tap);font-size:var(--text-lg);background:var(--dusk-2);color:var(--moon);border-bottom-color:var(--line)}
.mapview .leaflet-bar a:hover,.mapview .leaflet-bar a:focus-visible{background:var(--dusk);color:var(--gel)}
.mapview .leaflet-bar a.leaflet-disabled{color:var(--fog);background:var(--dusk-2)}
.mapview .locate{display:flex;align-items:center;justify-content:center;width:var(--tap);height:var(--tap);padding:0;border:1px solid var(--line);border-radius:var(--r-small);background:var(--dusk-2);color:var(--moon);cursor:pointer}
.mapview .locate svg{width:var(--icon-sm);height:var(--icon-sm)}
.mapview .locate.busy{color:var(--gel)}
.mapview .locate:focus-visible{outline:2px solid var(--gel);outline-offset:2px}
.mapview .leaflet-control-attribution{background:color-mix(in srgb,var(--night) 78%,transparent);color:var(--haze);font-size:var(--text-xs);padding:0 var(--space-1)}
.mapview .leaflet-control-attribution a{color:var(--haze)}
.pin{display:flex;align-items:center;justify-content:center}
.pin span{display:flex;align-items:center;justify-content:center;min-width:calc(var(--space-6) + var(--space-1));height:calc(var(--space-6) + var(--space-1));padding:0 var(--space-1);border:2px solid var(--night);border-radius:var(--r-pill);background:var(--gel);color:var(--on-gel);font-size:var(--text-xs);font-weight:700;font-variant-numeric:tabular-nums;box-shadow:var(--shadow-sheet)}
.pin-c span{min-width:var(--space-8);height:var(--space-8);border-color:var(--gel);background:var(--night);color:var(--gel)}
.pin-on span{background:var(--moon);border-color:var(--night);color:var(--night)}
.pin:focus-visible{outline:none}
.pin:focus-visible span{outline:2px solid var(--moon);outline-offset:2px}
.me{border:3px solid var(--night);border-radius:var(--r-pill);background:var(--gel-mint);box-shadow:0 0 0 var(--space-2) color-mix(in srgb,var(--gel-mint) 30%,transparent)}
.mapcard{position:absolute;left:var(--space-3);right:var(--space-3);bottom:var(--space-3);z-index:1001;display:flex;flex-direction:column;max-height:58%;padding:var(--space-3) var(--space-4) var(--space-3);border:1px solid var(--line);border-radius:var(--r-field);background:var(--dusk);box-shadow:var(--shadow-sheet);animation:sheet-in var(--dur-enter) var(--ease-out)}
.mapcard[hidden]{display:none}
.mapcard-head{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-2)}
.mapcard-head h3{margin:var(--space-1) 0 0;font-size:var(--text-md);line-height:var(--leading-tight)}
.mapcard .addr{margin:var(--space-1) 0 0;color:var(--haze);font-size:var(--text-sm)}
.mapcard .x{display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--tap);height:var(--tap);margin:calc(-1 * var(--space-2)) calc(-1 * var(--space-3)) 0 0;padding:0;border:0;border-radius:var(--r-pill);background:transparent;color:var(--haze);cursor:pointer}
.mapcard .x svg{width:var(--icon-sm);height:var(--icon-sm)}
.mapcard-list{flex:1 1 auto;min-height:0;overflow-y:auto;list-style:none;margin:var(--space-2) 0 0;padding:0;overscroll-behavior:contain}
.mapcard-list a{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 var(--space-2);min-height:var(--tap);padding:var(--space-2) 0;border-top:1px solid var(--line-soft);color:var(--moon);text-decoration:none}
.mapcard-list .w{color:var(--haze);font-size:var(--text-sm);font-variant-numeric:tabular-nums}
.mapcard-list .t{font-weight:600;overflow-wrap:anywhere}
.mapcard-list .free{padding:0 var(--space-2);border-radius:var(--r-pill);background:var(--color-success);color:var(--night);font-size:var(--text-xs);font-weight:600}
.mapcard .go{display:inline-flex;align-items:center;gap:var(--space-2);min-height:var(--tap);margin-top:var(--space-1);color:var(--gel);font-size:var(--text-sm);text-decoration:none}
.mapcard .go svg{width:var(--icon-sm);height:var(--icon-sm)}
.mapcard a:focus-visible,.mapcard button:focus-visible{outline:2px solid var(--gel);outline-offset:2px}
.map-note{margin:var(--space-3) 0 0;color:var(--haze);font-size:var(--text-sm)}
.pl-list{list-style:none;margin:var(--space-2) 0 0;padding:0}
.pl-list>li{padding:var(--space-3) 0;border-bottom:1px solid var(--line-soft)}
.pl-name{margin:0;font-weight:600}
.pl-where{margin:var(--space-1) 0 0;color:var(--haze);font-size:var(--text-sm)}
.pl-where a,.pl-list ul a{display:inline-flex;align-items:center;min-height:var(--tap);min-width:var(--tap);color:var(--gel)}
.pl-list ul{list-style:none;margin:0;padding:0}
.pl-list ul a{color:var(--moon);text-decoration:none}
@media (prefers-reduced-motion:reduce){.mapcard{animation:none}}
@media (min-width:720px){.mapwrap{margin-inline:0}.mapview{border-radius:var(--r-field);overflow:hidden}}
.sheet{width:100%;max-width:var(--page-max);max-height:85vh;margin:auto auto 0;padding:0;border:0;border-radius:var(--r-sheet) var(--r-sheet) 0 0;background:var(--dusk);color:var(--moon);box-shadow:var(--shadow-sheet)}
.sheet[open]{animation:sheet-in var(--dur-enter) var(--ease-out)}
.sheet::backdrop{background:var(--color-scrim);-webkit-backdrop-filter:var(--blur-scrim);backdrop-filter:var(--blur-scrim)}
@keyframes sheet-in{from{opacity:0;transform:translateY(var(--motion-shift))}}
@media (prefers-reduced-motion:reduce){:root{--motion-shift:0px}}
@view-transition{navigation:auto}
::view-transition-old(root),::view-transition-new(root){animation-duration:var(--dur-enter);animation-timing-function:var(--ease-out)}
@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}
::view-transition-old(root){animation:var(--vt-out,160ms) ease-out both fade-out}
::view-transition-new(root){animation-name:rise-in;animation-duration:var(--vt-in,240ms);animation-fill-mode:both}
@keyframes fade-out{to{opacity:0}}
@keyframes rise-in{from{opacity:0;transform:translateY(var(--motion-shift))}}
@media (prefers-reduced-motion:reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}
.pic[hidden],.hl li[hidden],.hl[hidden]{display:none}
.sheet-in{padding:var(--space-4) var(--space-4) max(var(--space-6),env(safe-area-inset-bottom,0px))}
.sheet-head{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3)}
.sheet-head h2{margin:0;font-size:var(--text-lg)}
.sheet .x,.sheet .rm{display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--tap);height:var(--tap);padding:0;border:0;border-radius:var(--r-pill);background:transparent;color:var(--haze);cursor:pointer}
.sheet .x svg,.sheet .rm svg{width:var(--icon-sm);height:var(--icon-sm)}
.saved-list{list-style:none;margin:var(--space-2) 0 0;padding:0}
.saved-list li{display:grid;grid-template-columns:minmax(0,1fr) var(--tap);align-items:center;gap:var(--space-2);padding:var(--space-3) 0;border-bottom:1px solid var(--line-soft)}
.saved-list p{margin:0}
.saved-list .when{color:var(--haze);font-size:var(--text-sm);font-variant-numeric:tabular-nums}
.saved-list .t{display:block;font-weight:600;text-decoration:none;overflow-wrap:anywhere}
.saved-list .place{color:var(--haze);font-size:var(--text-sm)}
.saved-empty{color:var(--haze);margin:var(--space-4) 0 0}
.saved-empty[hidden],.copy[hidden]{display:none}
.sheet .copy{display:flex;align-items:center;justify-content:center;width:100%;min-height:var(--tap-crowded);margin:var(--space-4) 0 0;border:0;border-radius:var(--r-pill);background:var(--gel);color:var(--on-gel);font:inherit;font-weight:600;cursor:pointer}
@media (min-width:720px){.sheet{margin:auto;border-radius:var(--r-sheet)}}
h1{font-size:var(--text-2xl);line-height:var(--leading-tight);margin:var(--space-3) 0 0;color:var(--gel)}
.lead{color:var(--haze);margin:var(--space-2) 0 0}
.days,.row{position:relative;margin:var(--space-4) calc(-1 * var(--space-4)) 0;overflow-x:auto;scrollbar-width:none}
.days::-webkit-scrollbar,.row::-webkit-scrollbar{display:none}
.days ul,.chips{display:flex;gap:var(--space-2);margin:0;padding:0 var(--space-4);list-style:none;width:max-content}
.dayc{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:3.75rem;min-height:4.5rem;padding:var(--space-1) var(--space-2);border-radius:var(--r-field);background:var(--dusk);border:1px solid var(--line);text-decoration:none;font-size:var(--text-sm);line-height:var(--leading-tight);gap:var(--space-1)}
.dayc .d{color:var(--haze);font-size:var(--text-xs)}
.dayc .n{color:var(--haze);font-size:var(--text-xs);font-variant-numeric:tabular-nums}
.dayc.we{border-color:var(--haze)}
.dayc.wk{border-color:var(--gel);color:var(--gel);font-weight:600}
.dayc.wk .d{color:var(--gel)}
.dayc.wk[aria-current]{color:var(--on-gel)}
.dayc.wk[aria-current] .d{color:var(--on-gel)}
.part h3 .wx{display:inline-flex;align-items:center;gap:var(--space-1);margin-left:var(--space-2);color:var(--haze);font-size:var(--text-xs);font-weight:400}
.part h3 .wx svg{width:var(--icon-sm);height:var(--icon-sm)}
.dayc .wx{display:flex;align-items:center;gap:var(--space-1);color:var(--haze);font-size:var(--text-xs);font-variant-numeric:tabular-nums}
.dayc .wx svg,.head .wx svg{width:var(--icon-sm);height:var(--icon-sm);flex:none}
.dayc[aria-current] .wx{color:var(--on-gel)}
.head .wx{display:inline-flex;align-items:center;gap:var(--space-1);vertical-align:middle}
.dayc[aria-current]{background:var(--gel);border-color:var(--gel);color:var(--on-gel);font-weight:600}
.dayc[aria-current] .d,.dayc[aria-current] .n{color:var(--on-gel)}
.chip{display:inline-flex;align-items:center;gap:var(--space-2);min-height:var(--tap-crowded);padding:0 var(--space-4);border-radius:var(--r-pill);background:var(--dusk);border:1px solid var(--line);text-decoration:none;font-size:var(--text-sm);white-space:nowrap}
.chip .n{color:var(--haze);font-size:var(--text-xs);font-variant-numeric:tabular-nums}
.chip[aria-current]{background:var(--gel);border-color:var(--gel);color:var(--on-gel);font-weight:600}
.chip[aria-current] .n{color:var(--on-gel)}
.filters{position:relative;display:flex;flex-wrap:wrap;gap:var(--space-2);margin:var(--space-3) 0 0}
.find{display:flex;align-items:center;gap:var(--space-1);margin:var(--space-4) 0 0;padding:0 var(--space-1) 0 var(--space-4);border-radius:var(--r-pill);background:var(--dusk);border:1px solid var(--line)}
.find:focus-within{border-color:var(--gel)}
.find input{flex:1;min-width:0;min-height:var(--tap-crowded);padding:0;border:0;background:transparent;color:var(--moon);font:inherit;font-size:var(--text-md);outline:none;-webkit-user-select:text;user-select:text;-webkit-appearance:none;appearance:none}
.find input::placeholder{color:var(--fog)}
.find button{display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--tap);height:var(--tap);padding:0;border:0;border-radius:var(--r-pill);background:transparent;color:var(--haze);cursor:pointer}
.find button:focus-visible{outline:2px solid var(--gel);outline-offset:2px}
.find svg{width:var(--icon-sm);height:var(--icon-sm)}
.tries{display:flex;flex-wrap:wrap;gap:var(--space-2);margin:var(--space-3) 0 0}
.pick summary{display:inline-flex;align-items:center;gap:var(--space-2);min-height:var(--tap-crowded);padding:0 var(--space-4);border-radius:var(--r-pill);background:var(--dusk);border:1px solid var(--line);font-size:var(--text-sm);white-space:nowrap;cursor:pointer;list-style:none}
.pick summary::-webkit-details-marker{display:none}
.pick summary:focus-visible{outline:2px solid var(--gel);outline-offset:2px}
.pick summary.on{background:var(--gel);border-color:var(--gel);color:var(--on-gel);font-weight:600}
.pick[open] summary{border-color:var(--haze)}
.pick[open] summary.on{border-color:var(--moon)}
.caret{width:6px;height:6px;margin:0 2px 3px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg)}
.pick[open] .caret{margin-bottom:0;transform:rotate(225deg)}
.pick .row{position:absolute;left:0;right:0;top:100%;z-index:4;margin:var(--space-2) 0 0;padding:var(--space-3);overflow:visible;border-radius:var(--r-field);background:var(--dusk);border:1px solid var(--line)}
.pick .chips{flex-wrap:wrap;width:auto;padding:0}
.head{display:flex;justify-content:space-between;align-items:baseline;gap:var(--space-3);margin:var(--space-6) 0 0;padding-bottom:var(--space-2);border-bottom:1px solid var(--line)}
.head h2{font-size:var(--text-lg);line-height:var(--leading-tight);margin:0}
.head p{margin:0;color:var(--haze);font-size:var(--text-sm);text-align:right}
.head a{color:var(--gel)}
.head a,.empty a,footer a{display:inline-flex;align-items:center;min-height:var(--tap)}
.events{list-style:none;margin:0;padding:0}
.ev{position:relative;display:grid;grid-template-columns:4.75rem minmax(0,1fr);gap:var(--space-3);padding:var(--space-4) 0;border-bottom:1px solid var(--line-soft)}
:root:lang(en) .ev{grid-template-columns:5.5rem minmax(0,1fr)}
.when{margin:0;color:var(--haze);font-size:var(--text-sm);font-variant-numeric:tabular-nums;padding-top:2px}
.when span{display:block}
.when span:first-child{color:var(--moon);font-size:var(--text-md);font-weight:600}
.what{min-width:0;overflow-wrap:anywhere}
.what p{margin:var(--space-1) 0 0}
.title{font-size:var(--text-md);margin:0;font-weight:600;overflow-wrap:anywhere}
.title a{text-decoration:none}
.title a:hover{text-decoration:underline;text-decoration-color:var(--gel);text-underline-offset:3px}
.title a::after{content:"";position:absolute;inset:0}
.pic{display:block;width:100%;max-width:22rem;aspect-ratio:3/1;object-fit:cover;object-position:50% 30%;border-radius:var(--r-small);background:var(--dusk);margin:0 0 var(--space-2)}
.orig{color:var(--haze);font-size:var(--text-xs);overflow-wrap:anywhere}
.sessions{list-style:none;margin:var(--space-2) 0 0;padding:0;border-top:1px solid var(--line-soft)}
.ev.sub{display:grid;grid-template-columns:3.75rem minmax(0,1fr) auto var(--tap);align-items:center;gap:var(--space-2);padding:0;border-bottom:1px solid var(--line-soft)}
:root:lang(en) .ev.sub{grid-template-columns:4.5rem minmax(0,1fr) auto var(--tap)}
.ev.sub .when{padding:0}
.ev.sub .when span{font-size:var(--text-sm)}
.ev.sub .go{display:flex;align-items:center;min-height:var(--tap);font-size:var(--text-sm);color:var(--moon);text-decoration:none;overflow-wrap:anywhere}
.ev.sub a.go:hover{text-decoration:underline;text-decoration-color:var(--gel);text-underline-offset:3px}
.ev.sub a.go:focus-visible{outline:2px solid var(--gel);outline-offset:2px;border-radius:var(--r-small)}
.ev.sub .save{margin:0;grid-column:4}
.ev.grp .when span:last-child{color:var(--haze);font-size:var(--text-sm);font-weight:400}
.sum{font-size:var(--text-sm)}
.place{color:var(--haze);font-size:var(--text-sm);overflow-wrap:anywhere}
.addr{display:block;color:var(--fog)}
.addr a,.also a,.place .map{position:relative;z-index:1;display:inline-block;padding:var(--space-3) 0;margin:calc(-1 * var(--space-3)) 0;text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px}
.facts{display:flex;flex-wrap:wrap;align-items:center;column-gap:var(--space-3);row-gap:var(--space-1);color:var(--haze);font-size:var(--text-xs)}
.free{padding:0 var(--space-2);border-radius:var(--r-pill);background:var(--color-success);color:var(--on-gel);font-weight:600}
.flags{display:flex;flex-wrap:wrap;gap:var(--space-2);margin:0 0 var(--space-1)!important}
.flag{font-size:var(--text-xs);padding:0 var(--space-2);border-radius:var(--r-pill);background:var(--dusk-2);color:var(--gel)}
.flag.warn{color:var(--moon)}
.part>h3{display:flex;align-items:baseline;gap:var(--space-2);margin:var(--space-6) 0 0;padding-bottom:var(--space-1);font-size:var(--text-sm);color:var(--gel);border-bottom:1px solid var(--line-soft)}
.part>h3 .n{color:var(--haze);font-weight:400;font-size:var(--text-xs);font-variant-numeric:tabular-nums}
.hl>h3{margin:var(--space-4) 0 var(--space-2);font-size:var(--text-sm);color:var(--gel)}
.hl ul{display:flex;gap:var(--space-3);margin:0 calc(-1 * var(--space-4));padding:0 var(--space-4) var(--space-1);list-style:none;overflow-x:auto;scroll-snap-type:x proximity;scroll-padding-inline:var(--space-4);scrollbar-width:none}
.hl ul::-webkit-scrollbar{display:none}
.hl li{flex:0 0 auto;scroll-snap-align:start}
.hlc{display:flex;flex-direction:column;gap:var(--space-1);width:15rem;text-decoration:none}
.hlc img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;object-position:50% 30%;border-radius:var(--r-small);background:var(--dusk);margin-bottom:var(--space-1)}
.hlc .t{font-weight:600;font-size:var(--text-sm);line-height:var(--leading);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.hlc .w{color:var(--haze);font-size:var(--text-xs);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.more{margin-top:var(--space-4)}
.more summary{display:flex;align-items:center;gap:var(--space-2);min-height:var(--tap);color:var(--gel);cursor:pointer;font-size:var(--text-sm);list-style:none}
.more summary::-webkit-details-marker{display:none}
.more summary:focus-visible{outline:2px solid var(--gel);outline-offset:2px;border-radius:var(--r-small)}
.more summary::before{content:"+";font-weight:600}
.more[open] summary::before{content:"−"}
.empty,.stale{color:var(--haze);margin-top:var(--space-6)}
.stale{margin-top:var(--space-3);color:var(--moon)}
.empty a{color:var(--gel)}
footer{color:var(--haze);font-size:var(--text-sm);margin-top:var(--space-8);border-top:1px solid var(--line);padding-top:var(--space-4)}
footer p{margin:0 0 var(--space-3)}
footer a{color:var(--gel)}
.groups{display:none}
.group h3{margin:var(--space-6) 0 var(--space-2);font-size:var(--text-sm);color:var(--haze);font-weight:600}
@media (max-width:719.98px){.side{display:contents}.days{position:sticky;top:0;z-index:3;padding:var(--space-2) 0;background:var(--night);border-bottom:1px solid var(--line-soft)}}
@media (min-width:720px){.days,.row{margin-inline:0;overflow:visible}.days ul,.chips{flex-wrap:wrap;width:auto;padding:0}.hl ul{margin-inline:0;padding-inline:0;scroll-padding-inline:0}
main{max-width:calc(var(--page-max) * 2);display:grid;grid-template-columns:calc(var(--page-max) / 2) minmax(0,1fr);column-gap:var(--space-8);align-items:start}
main>.bar,main>h1,main>.lead,main>.stale{grid-column:1/-1}
main>.evp,main>.plan{grid-column:1/-1;width:100%;max-width:var(--page-max)}
.side{position:sticky;top:0;max-height:100vh;overflow-y:auto;padding-bottom:var(--space-6);scrollbar-width:thin}
.filters{display:none}.groups{display:block}
.list{min-width:0}.list>.head{margin-top:var(--space-4)}}
@media (min-width:1200px){.part .events{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-4);margin-top:var(--space-4)}
.part .ev{padding:var(--space-4);border:1px solid var(--line-soft);border-radius:var(--r-field);background:var(--dusk)}}`;

/*
 * Keeps the language in step with changle.ca, which saves the reader's choice in this browser
 * (site/src/store.tsx, "lazysusan.settings.v1"): with no ?lang in the address, open in that language
 * (at /go/, with the slash: see `href`); tapping 中文 / English here saves the choice for the site too.
 */
// (the first line: a double tap never zooms. iPhone Safari honours the touch-action in CSS only on a tap
// near something that listens for clicks, so the page itself listens. The second: a picture its site
// won't give (gone, or not for other sites) isn't shown as a broken one: a lighter version that
// doesn't come (src/pictures.ts) is asked for again as the picture itself, once; then a card's picture
// is left out, a highlight without its picture leaves the row, and a row with none left goes. It's in
// the head, so it's listening before the first picture asks.)
export const SCRIPT = ourScript(`document.documentElement.addEventListener("click",function(){});document.addEventListener("error",function(e){var t=e.target;if(!t||t.tagName!=="IMG")return;var f=t.getAttribute("data-full");if(f){t.removeAttribute("data-full");t.src=f;return}var c=t.closest(".hl li"),h=c&&c.closest(".hl");if(c){c.hidden=true;if(h&&!h.querySelector("li:not([hidden])"))h.hidden=true}else t.hidden=true},true);(function(){var K="lazysusan.settings.v1";try{var u=new URL(location.href),s=JSON.parse(localStorage.getItem(K)||"{}"),l=document.documentElement.getAttribute("data-lang");if(!u.searchParams.has("lang")&&(s.lang==="zh"||s.lang==="en")&&s.lang!==l){u.searchParams.set("lang",s.lang);if(u.pathname==="/go")u.pathname="/go/";location.replace(u.href);return}document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[data-lang]");if(!a)return;try{var t=JSON.parse(localStorage.getItem(K)||"{}");t.lang=a.getAttribute("data-lang");localStorage.setItem(K,JSON.stringify(t))}catch(_){}})}catch(_){}})();`);

// (at the end of the page: the day chosen is scrolled into the middle of the strip, and a filter's
// menu closes on a tap anywhere else)
/** Lucide's "map", "list", "locate-fixed" and "navigation" (ISC licence): the map and the way back to the list. */
const MAP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/></svg>';
const LIST_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/></svg>';
const LOCATE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></svg>';
const NAV_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>';

/** The button at the foot of the screen between the list and the map, the same day, filters and search (a link: it works without script). */
function fab(v: View, first: string): string {
  const zh = v.lang === "zh";
  return v.map
    ? `<a class="fab" href="${esc(href(v, { map: false }, first))}">${LIST_ICON}<span>${zh ? "看清单" : "List"}</span></a>`
    : `<a class="fab" href="${esc(href(v, { map: true }, first))}">${MAP_ICON}<span>${zh ? "看地图" : "Map"}</span></a>`;
}

/** A place on the map: its events in the view, where it is, a link to open it in a maps app. */
interface MapPlace {
  lat: number;
  lon: number;
  name: string;
  where: string;
  map: string;
  /** slug, name, time, its day (a weekend or a search: several days), free */
  events: { s: string; t: string; w: string; d: string; f: boolean }[];
}

/** Opens the place in a maps app: by its name and address, as the cards' addresses do. */
const mapsLink = (e: PublicEvent) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([e.venue, e.address].filter(Boolean).join(", ") || `${e.lat},${e.lon}`)}`;

/**
 * The view's events by place (their coordinates, src/geo.ts; points within 30 m of each other are
 * one place: a hall in the cathedral's building), the busiest first, each event shown on the day
 * it's on from `from`; and how many name no place.
 */
function placesOf(events: PublicEvent[], v: View, from: string): { places: MapPlace[]; without: number } {
  const zh = v.lang === "zh";
  const L = (p: Pair) => (zh ? p[0] : p[1]);
  const several = v.weekend || v.q !== null;
  const all: { place: MapPlace; names: Map<string, number> }[] = [];
  // a grid of cells about 55 m a side: a point's place is in its cell or the eight around it
  const cells = new Map<string, number[]>();
  const cell = (lat: number, lon: number) => [Math.floor(lat * 2000), Math.floor(lon * 1400)];
  const near = (a: MapPlace, lat: number, lon: number) => ((a.lat - lat) * 111_320) ** 2 + ((a.lon - lon) * 72_700) ** 2 < 900;
  let without = 0;
  const byTime = (a: PublicEvent, b: PublicEvent) => cmp(dayOf(a.start) < from ? from : dayOf(a.start), dayOf(b.start) < from ? from : dayOf(b.start)) || order(a) - order(b) || cmp(a.start, b.start) || cmp(a.title, b.title);
  for (const e of [...events].sort(byTime)) {
    if (e.lat === undefined || e.lon === undefined) {
      without++;
      continue;
    }
    const [y, x] = cell(e.lat, e.lon);
    let found = -1;
    for (let dy = -1; dy <= 1 && found < 0; dy++)
      for (let dx = -1; dx <= 1 && found < 0; dx++) for (const i of cells.get(`${y + dy},${x + dx}`) ?? []) if (near(all[i].place, e.lat, e.lon)) found = i;
    let at = found >= 0 ? all[found] : undefined;
    if (!at) {
      const street = e.address ? e.address.split(",")[0].trim() : "";
      at = { place: { lat: e.lat, lon: e.lon, name: "", where: [street, e.area ? L(AREA_LABEL[e.area]) : null].filter(Boolean).join(" · "), map: mapsLink(e), events: [] }, names: new Map() };
      all.push(at);
      cells.set(`${y},${x}`, [...(cells.get(`${y},${x}`) ?? []), all.length - 1]);
    }
    if (e.venue) at.names.set(e.venue, (at.names.get(e.venue) ?? 0) + 1);
    const day = dayOf(e.start) < from ? from : dayOf(e.start);
    at.place.events.push({
      s: slugOf(e.id),
      t: zh && e.titleZh ? e.titleZh : e.title,
      w: whenLines(e, day, v.lang)[0] ?? "",
      d: several ? (zh ? `${+day.slice(5, 7)}/${+day.slice(8, 10)} ${WEEKDAY.zh[weekday(day)]}` : `${WEEKDAY.en[weekday(day)]} ${shortDate(day, v.lang)}`) : "",
      f: isFree(e),
    });
  }
  const places = all.map(({ place, names }) => ({
    ...place,
    // the name most of its events give it
    name: [...names].sort((a, b) => b[1] - a[1] || cmp(a[0], b[0]))[0]?.[0] ?? (zh ? "地点" : "Place"),
  }));
  places.sort((a, b) => b.events.length - a.events.length || cmp(a.name, b.name));
  return { places, without };
}

/** The map, its card, a line on how many it shows, and the places listed (what works without script). */
function mapBody(places: MapPlace[], without: number, v: View): string {
  const zh = v.lang === "zh";
  const total = places.reduce((k, p) => k + p.events.length, 0);
  const note = `<p class="map-note">${
    zh
      ? `地图上 ${total} 个活动，在 ${places.length} 个地方${without ? `；另有 ${without} 个没写地点，清单里有` : ""}。`
      : `${total} ${total === 1 ? "event" : "events"} at ${places.length} ${places.length === 1 ? "place" : "places"} on the map${without ? `; ${without} more name no place: they're in the list` : ""}.`
  }</p>`;
  const card = `<div class="mapcard" hidden role="dialog" aria-labelledby="mapcard-h"><div class="mapcard-head"><div><h3 id="mapcard-h"></h3><p class="addr"></p></div><button type="button" class="x" aria-label="${zh ? "关上" : "Close"}">${X_ICON}</button></div><ol class="mapcard-list"></ol><a class="go" href="#" target="_blank" rel="noopener noreferrer">${NAV_ICON}<span>${zh ? "在地图应用里打开" : "Open in a maps app"}</span></a></div>`;
  const listed = places
    .map(
      (p) =>
        `<li><p class="pl-name">${esc(p.name)}</p><p class="pl-where">${p.where ? `${esc(p.where)} · ` : ""}<a href="${esc(p.map)}" target="_blank" rel="noopener noreferrer">${zh ? "地图" : "Map"}</a></p><ul>${p.events
          .map((e) => `<li><a href="/go/e/${e.s}?lang=${v.lang}">${esc([e.d, e.w].filter(Boolean).join(" "))} ${esc(e.t)}</a></li>`)
          .join("")}</ul></li>`,
    )
    .join("");
  // (in a script tag: no "<" left in it to close the tag early)
  const data = JSON.stringify({ places, locate: LOCATE_ICON }).replace(/</g, "\\u003c");
  return (
    `<div class="mapwrap"><div id="map" class="mapview" role="region" aria-label="${zh ? "地图" : "Map"}"><p class="map-off">${zh ? "地图要打开 JavaScript 才能看，下面按地点列出。" : "The map needs JavaScript: the places are listed below."}</p></div>${card}</div>${note}` +
    (places.length ? `<details class="more pl"><summary>${zh ? `按地点看（${places.length} 个地方）` : `By place (${places.length})`}</summary><ol class="pl-list">${listed}</ol></details>` : "") +
    `<script type="application/json" id="map-data">${data}</script>`
  );
}

/** What the map's page loads besides: Leaflet, from this Worker (src/vendor/leaflet.ts). */
const LEAFLET_HEAD = `<link rel="preconnect" href="https://tile.openstreetmap.org"><link rel="stylesheet" href="/go/assets/leaflet-${LEAFLET_VERSION}.css"><script src="/go/assets/leaflet-${LEAFLET_VERSION}.js" defer></script>`;
/**
 * The map (?view=map): Leaflet (src/vendor/leaflet.ts) with OpenStreetMap's tiles, tinted to the
 * night colours, a pin a place with how many events, places close together as one ring at a zoom
 * where they'd overlap (a tap zooms in); it opens on the places that hold most of the events (the
 * nearest to their middle, four fifths of them: one in Chilliwack doesn't zoom it out to Bellingham);
 * a tap on a pin opens its card over the map's foot (each
 * event links to its own page; the phone's back button, Esc, a tap on the map or × closes it), and
 * a button that finds where you are (the browser asks first) and says how far each place is. With
 * reduced motion nothing glides. Without script, the places are listed under the map.
 */
const MAP_SCRIPT = ourScript(String.raw`document.addEventListener("DOMContentLoaded",function(){var el=document.getElementById("map"),raw=document.getElementById("map-data"),card=document.querySelector(".mapcard"),L=window.L;if(!el||!raw||!card||!L)return;var data;try{data=JSON.parse(raw.textContent)}catch(_){return}
var zh=document.documentElement.getAttribute("data-lang")!=="en",still=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches),note=document.querySelector(".toast"),tm=0;
function say(m){if(!note)return;note.textContent=m;note.classList.add("on");clearTimeout(tm);tm=setTimeout(function(){note.classList.remove("on")},3200)}
el.textContent="";el.classList.add("on");
var map=L.map(el,{zoomControl:false,zoomAnimation:!still,fadeAnimation:!still,markerZoomAnimation:!still,inertia:!still,minZoom:9,maxBounds:[[48.6,-124.2],[49.9,-121.0]],maxBoundsViscosity:0.8});
map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>');
L.control.zoom({position:"topright",zoomInTitle:zh?"放大":"Zoom in",zoomOutTitle:zh?"缩小":"Zoom out"}).addTo(map);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'}).addTo(map);
var places=data.places||[],pins=L.layerGroup().addTo(map),open=-1,me=null,dot=null,pushed=false;
function n(i){return places[i].events.length}
function count(k){return zh?k+" 个活动":k+(k===1?" event":" events")}
function far(p){var r=Math.PI/180,a=Math.sin((p.lat-me.lat)*r/2),b=Math.sin((p.lon-me.lon)*r/2),h=a*a+Math.cos(me.lat*r)*Math.cos(p.lat*r)*b*b,d=12742*Math.asin(Math.sqrt(h)),s=d<1?Math.round(d*100)*10+(zh?" 米":" m"):(d<10?d.toFixed(1):Math.round(d))+(zh?" 公里":" km");return zh?"离你 "+s:s+" away"}
function draw(){pins.clearLayers();var z=map.getZoom(),pts=places.map(function(p){return map.project([p.lat,p.lon],z)}),order=places.map(function(_,i){return i}).sort(function(a,b){return n(b)-n(a)}),taken={};
order.forEach(function(i){if(taken[i])return;var group=[i];taken[i]=1;if(z<17)order.forEach(function(j){if(!taken[j]&&pts[i].distanceTo(pts[j])<44){group.push(j);taken[j]=1}});
var k=group.reduce(function(s,g){return s+n(g)},0),many=group.length>1,on=group.indexOf(open)>=0;
var m=L.marker([places[i].lat,places[i].lon],{icon:L.divIcon({className:"pin"+(many?" pin-c":"")+(on?" pin-on":""),html:"<span>"+k+"</span>",iconSize:[44,44]}),title:many?(zh?group.length+" 个地方，"+count(k):group.length+" places, "+count(k)):places[i].name+(zh?"，":", ")+count(k),keyboard:true,riseOnHover:true,zIndexOffset:on?1000:k});
m.on("click",function(){if(!many)return show(i);var b=L.latLngBounds(group.map(function(g){return[places[g].lat,places[g].lon]}));if(b.getNorthEast().equals(b.getSouthWest()))map.setView(b.getCenter(),Math.min(z+2,18));else map.fitBounds(b,{padding:[56,56],maxZoom:18})});
pins.addLayer(m)})}
function show(i){open=i;var p=places[i],ol=card.querySelector("ol");card.querySelector("h3").textContent=p.name;card.querySelector(".addr").textContent=[p.where,me?far(p):""].filter(Boolean).join(" · ");ol.textContent="";
p.events.forEach(function(e){var li=document.createElement("li"),a=document.createElement("a"),w=document.createElement("span"),t=document.createElement("span");a.href="/go/e/"+e.s+"?lang="+(zh?"zh":"en");w.className="w";w.textContent=[e.d,e.w].filter(Boolean).join(" ");t.className="t";t.textContent=e.t;a.appendChild(w);a.appendChild(t);if(e.f){var f=document.createElement("span");f.className="free";f.textContent=zh?"免费":"Free";a.appendChild(f)}li.appendChild(a);ol.appendChild(li)});
card.querySelector(".go").href=p.map;card.hidden=false;ol.scrollTop=0;if(!pushed){try{history.pushState({mapcard:1},"");pushed=true}catch(_){}}draw();map.panInside([p.lat,p.lon],{paddingTopLeft:[16,16],paddingBottomRight:[16,card.offsetHeight+24],animate:!still})}
function hide(fromBack){if(card.hidden)return;card.hidden=true;open=-1;draw();if(pushed){pushed=false;if(!fromBack)history.back()}}
card.querySelector(".x").addEventListener("click",function(){hide(false)});map.on("click",function(){hide(false)});addEventListener("popstate",function(){if(!card.hidden){pushed=false;hide(true)}});document.addEventListener("keydown",function(e){if(e.key==="Escape")hide(false)});
var Locate=L.Control.extend({options:{position:"topright"},onAdd:function(){var b=L.DomUtil.create("button","locate");b.type="button";b.title=zh?"我在哪":"Where am I";b.setAttribute("aria-label",b.title);b.innerHTML=data.locate;L.DomEvent.disableClickPropagation(b);
L.DomEvent.on(b,"click",function(){if(!navigator.geolocation)return say(zh?"这个浏览器找不到你在哪":"This browser can't tell where you are");b.classList.add("busy");
navigator.geolocation.getCurrentPosition(function(pos){b.classList.remove("busy");me={lat:pos.coords.latitude,lon:pos.coords.longitude};if(dot)dot.setLatLng([me.lat,me.lon]);else dot=L.marker([me.lat,me.lon],{icon:L.divIcon({className:"me",iconSize:[20,20]}),keyboard:false,interactive:false,zIndexOffset:2000}).addTo(map);
if(me.lat<48.9||me.lat>49.6||me.lon<-123.6||me.lon>-121.6)return say(zh?"你好像不在大温，地图没有挪过去":"You seem to be away from Greater Vancouver: the map stays here");map.setView([me.lat,me.lon],Math.max(map.getZoom(),14),{animate:!still});if(open>=0)show(open)},
function(){b.classList.remove("busy");say(zh?"没拿到你的位置：在手机设置里允许浏览器定位，再点一次":"Couldn't get your location: allow it for the browser in your phone's settings, then tap again")},{enableHighAccuracy:false,timeout:10000,maximumAge:60000})});return b}});
new Locate().addTo(map);
function core(){var ev=[];places.forEach(function(p){p.events.forEach(function(){ev.push(p)})});var la=ev.map(function(p){return p.lat}).sort(function(a,b){return a-b}),lo=ev.map(function(p){return p.lon}).sort(function(a,b){return a-b}),m=[la[la.length>>1],lo[lo.length>>1]];
function d(p){var y=p.lat-m[0],x=(p.lon-m[1])*0.65;return x*x+y*y}var near=places.slice().sort(function(a,b){return d(a)-d(b)}),need=Math.ceil(ev.length*0.8),got=0,keep=[];for(var i=0;i<near.length&&got<need;i++){keep.push(near[i]);got+=near[i].events.length}return L.latLngBounds(keep.map(function(p){return[p.lat,p.lon]}))}
if(places.length)map.fitBounds(core(),{padding:[40,40],maxZoom:14,animate:false});else map.setView([49.25,-123.1],11);
map.on("zoomend",draw);draw()});`);

/**
 * The cards' share buttons (shown only with script): the phone's own share sheet where there is one,
 * with the event's name, day, time and place and its own page's address (/go/e/<slug>); in WeChat,
 * which has no share sheet for a page, and where sharing fails, the same text copied, to paste in a
 * chat, and a line at the foot of the screen that says so (role=status: a screen reader reads it).
 */
const SHARE_SCRIPT = ourScript(
  '(function(){try{var H=document.documentElement,zh=H.getAttribute("data-lang")!=="en",W=zh?["周日","周一","周二","周三","周四","周五","周六"]:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],M=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],b=document.querySelectorAll(".share"),note=document.querySelector(".toast"),tm=0;for(var i=0;i<b.length;i++)b[i].hidden=false;' +
  'function say(m){if(!note)return;note.textContent=m;note.classList.add("on");clearTimeout(tm);tm=setTimeout(function(){note.classList.remove("on")},2400)}' +
  'function copy(text){var ok=function(){say(zh?"已复制，去微信粘贴":"Copied: paste it in a chat")},old=function(){var ta=document.createElement("textarea");ta.value=text;ta.setAttribute("readonly","");ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy");ok()}catch(_){}ta.remove()};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,old);else old()}' +
  'function txt(el,sel){var n=el.querySelector(sel);return n?n.textContent.replace(/\\s+/g," ").trim():""}' +
  'document.addEventListener("click",function(e){var t=e.target,s=t&&t.closest&&t.closest(".share");if(!s)return;var c=s.closest("[data-s]");if(!c)return;e.preventDefault();' +
  'var url=location.origin+(c.getAttribute("data-u")||"/go/e/"+c.getAttribute("data-s")),name=c.getAttribute("data-t")||txt(c,".title"),p=(c.getAttribute("data-d")||"").split("-"),w=c.getAttribute("data-w")||txt(c,".when span"),day="";' +
  'if(p.length===3){var wd=W[new Date(Date.UTC(+p[0],+p[1]-1,+p[2])).getUTCDay()];day=zh?(+p[1])+"/"+(+p[2])+" "+wd:wd+" "+(+p[2])+" "+M[+p[1]-1]}' +
  'var v=c.getAttribute("data-v")||"",line=[[day,w].filter(Boolean).join(" "),v].filter(Boolean).join(zh?"｜":" | "),body=name+(line?"\\n"+line:"");' +
  'if(navigator.share&&!/MicroMessenger/i.test(navigator.userAgent))navigator.share({title:name,text:body,url:url}).catch(function(err){if(!err||err.name!=="AbortError")copy(body+"\\n"+url)});else copy(body+"\\n"+url)})}catch(_){}})();');

/** A link preview's picture when the event has none of its own: the site's. */
const OG_DEFAULT = "https://changle.ca/og/default.png";

/** A page's search and link-preview metadata; indexing is opt-in. */
export interface Head {
  index?: boolean;
  alternates?: [hreflang: string, href: string][];
  /** The tab's title, and the link preview's. */
  title?: string;
  description?: string;
  /** Its own address: with it, a chat app's link preview (Open Graph) and the canonical link. */
  url?: string;
  /** The preview's picture: the event's own, else the site's. */
  image?: string | null;
  /** Where ‹ at the top goes, and what it says. */
  back?: [href: string, label: string];
  /** More in the head (the map's Leaflet), and a script at the end (the map's). */
  more?: string;
  script?: string;
}

/** At the end of a page: the day chosen in the middle of its strip, and a menu of filters that closes when the reader taps elsewhere. */
const ENDING = ourScript('try{var d=document.querySelector(".days [aria-current]"),s=d&&d.closest(".days");if(s&&s.scrollWidth>s.clientWidth)s.scrollLeft+=d.getBoundingClientRect().left-s.getBoundingClientRect().left-(s.clientWidth-d.offsetWidth)/2;document.addEventListener("click",function(e){var o=document.querySelectorAll("details.pick[open]");for(var i=0;i<o.length;i++)if(!o[i].contains(e.target))o[i].open=false})}catch(_){}');
/** The opening picture goes once the page is there. */
const BOOTED = ourScript('document.getElementById("boot")?.remove()');
/** The offline page's day is the day it's shown. */
const TODAY_SCRIPT = ourScript('try{document.documentElement.setAttribute("data-today",new Intl.DateTimeFormat("en-CA",{timeZone:"America/Vancouver"}).format(new Date()))}catch(_){}');

const BOOT = `<style>
#boot{position:fixed;inset:0;z-index:999;display:grid;place-content:center;justify-items:center;gap:12px;padding:16px;text-align:center;background:#0e0c22;color:#f5f4fd;font:600 16px/1.5 system-ui}
#boot svg:first-child{transform-origin:50% 90%;filter:drop-shadow(0 3px 5px #0e0c2233)}
#boot svg+svg{background:#ffb82e;color:#0e0c22;border-radius:14px;padding:10px;box-sizing:content-box}
#boot .boot-bar{width:144px;height:3px;background:currentColor;border-radius:3px}
#boot small{position:absolute;top:calc(100% + 30px);width:90vw;left:50%;transform:translateX(-50%);visibility:hidden;animation:boot-wait 0s 3s forwards}
#boot div{position:relative;text-wrap:balance}#boot span{display:inline-block}
@keyframes boot-wait{to{visibility:visible}}
@media(prefers-reduced-motion:no-preference){
#boot svg:first-child{animation:boot-hop .64s ease-in-out infinite}
#boot .boot-bar{background:#ffb82e40}
#boot .boot-bar:after{content:"";display:block;width:40%;height:100%;background:#ffb82e;border-radius:inherit;animation:boot-run .64s ease-in-out alternate infinite}
@keyframes boot-hop{10%{transform:scaleY(.92)}55%{transform:translateY(-10px)}}
@keyframes boot-run{to{transform:translateX(150%)}}
}
</style>
<noscript><style>#boot{display:none}</style></noscript>
<div id="boot" role="status">
<svg aria-hidden="true" width="58" height="58" viewBox="0 0 58 58" fill="#0e0c22" stroke-linecap="round"><rect x="6" y="10" width="44" height="42" rx="15" fill="#f5f4fd"/><circle cx="28" cy="18" r="3" fill="#ff5fa2"/><circle cx="20" cy="31" r="2.6"/><circle cx="36" cy="31" r="2.6"/><path d="M24 38q4 3 8 0" stroke="#0e0c22" stroke-width="2" fill="none"/><g fill="#ff9cc5"><ellipse cx="14" cy="37" rx="4" ry="2.4"/><ellipse cx="42" cy="37" rx="4" ry="2.4"/></g><path d="M50 30q6-4 4-10" stroke="#f5f4fd" stroke-width="4" fill="none"/></svg>
<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM13 5v2m0 4v2m0 4v2"/></svg>
<div><span lang="zh-CN">正在打开玩什么…</span> · <span lang="en">Opening What's On…</span>
<small><span lang="zh-CN">网有点慢，马上就好</span> · <span lang="en">Slow connection, nearly there</span></small></div>
<span class="boot-bar"></span>
</div>`;

export function shell(lang: Lang, langLink: string, body: string, today = "", head: Head = {}): string {
  const zh = lang === "zh";
  const saved = `<button type="button" class="saved-open" aria-haspopup="dialog" hidden>${HEART}<span>${zh ? "想去" : "Saved"}</span><span class="n">0</span></button>`;
  const title = head.title ?? (zh ? "玩什么 · 大温这两周去哪玩" : "What's On · Greater Vancouver");
  const description = head.description ?? (zh ? "大温哥华未来两周的活动，每天早上更新。" : "What's on around Greater Vancouver in the next two weeks, updated every morning.");
  const [backTo, backLabel] = head.back ?? ["/tools", zh ? "工具" : "Tools"];
  const preview = head.url
    ? `<link rel="canonical" href="${esc(head.url)}"><meta property="og:type" content="website"><meta property="og:site_name" content="changle.ca"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(head.url)}"><meta property="og:image" content="${esc(head.image ?? OG_DEFAULT)}"><meta name="twitter:card" content="${head.image ? "summary_large_image" : "summary"}">`
    : "";
  const alternates = (head.alternates ?? []).map(([lang, url]) => `<link rel="alternate" hreflang="${esc(lang)}" href="${esc(url)}">`).join("");
  return `<!doctype html><html lang="${zh ? "zh-CN" : "en"}" data-lang="${lang}"${today ? ` data-today="${today}"` : ""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${head.index ? "" : '<meta name="robots" content="noindex">'}<meta name="theme-color" content="${TOKENS["--night"]}"><title>${esc(title)}</title><meta name="description" content="${esc(description)}">${appHead(lang)}${preview}${alternates}${head.more ?? ""}<script>${SCRIPT}</script><style>${CSS}</style></head><body>${BOOT}<main><div class="bar"><a href="${esc(backTo)}">‹ ${esc(backLabel)}</a><span class="bar-r">${today ? saved : ""}<a class="lang" href="${esc(langLink)}" data-lang="${zh ? "en" : "zh"}" lang="${zh ? "en" : "zh-CN"}">${zh ? "English" : "中文"}</a></span></div><h1>${zh ? "玩什么" : "What's On"}</h1>${body}</main><script>${BOOTED}</script><p class="toast" role="status" aria-live="polite"></p>${today ? `${SAVED_SHEET(lang)}<script>${SAVED_SCRIPT}</script>` : ""}<script>${SHARE_SCRIPT}</script>${head.script ? `<script>${head.script}</script>` : ""}${body.includes('<div class="filters">') ? `<script>${FILTERS_SCRIPT}</script>` : ""}<script>${APP_SCRIPT}</script><script>${ENDING}</script></body></html>`;
}

/**
 * With no network and no copy of the page asked for (src/pwa.ts: the service worker keeps it from when
 * it installs): says so, and the saved list (想去) is still there from the phone. Its day is the day
 * it's shown, not the day it was kept: the saved list leaves out what's over by it.
 */
export function renderOffline(lang: Lang, now: number): string {
  const zh = lang === "zh";
  const day = `<script>${TODAY_SCRIPT}</script>`;
  const body = `<p class="lead">${zh ? "没有网络，这一页还没存在手机上。" : "No network, and this page isn't kept on your phone yet."}</p><div class="list"><p class="offline">${zh ? "连上网再打开就好。打开过的页面都会存在手机上，没网的时候也能看；存过「想去」的话，点右上角就能看。" : "Open it again once you're online. The pages you open are kept on your phone to read with no network; anything you saved is under Saved, top right."}</p></div>`;
  return shell(lang, `/go/offline?lang=${zh ? "en" : "zh"}`, body, vanParts(now).date, { title: zh ? "没有网络 · 玩什么" : "Offline · What's On", more: day });
}

/** The whole page for the published events (null before the first run), a query and a language. */
export function renderPage(pub: Published | null, params: URLSearchParams, lang: Lang, now = Date.now(), weather: Weather | null = null): string {
  const zh = lang === "zh";
  if (!pub) {
    return shell(lang, `/go/?lang=${zh ? "en" : "zh"}`, `<p class="lead">${zh ? "大温这两周去哪玩。每天早上 6 点更新，第一轮还没跑完，过一会儿再来看。" : "What's on around Greater Vancouver in the next two weeks. It updates every morning at 6, and the first run isn't done yet: try again soon."}</p>`);
  }
  const today = vanParts(now).date;
  const v = readView(params, pub, lang, now);
  const first = readView(new URLSearchParams(), pub, lang, now).day;
  const index = !v.cat && !v.area && !v.price && !v.q && !v.map && (v.weekend || v.day === first);
  // The hub's title counts the two weeks' events, as its words say ("这两周"); the weekend's, that view's.
  const searchHead = (count: number, dates?: string): Head => {
    if (!index) return {};
    const base = `https://changle.ca/go/${v.weekend ? "?day=weekend" : ""}`;
    const address = (lang: Lang) => `${base}${v.weekend ? "&" : "?"}lang=${lang}`;
    return {
      index: true,
      url: address(lang),
      alternates: [["zh", address("zh")], ["en", address("en")], ["x-default", base]],
      title: v.weekend
        ? zh ? `温哥华这周末去哪玩：${count} 个活动 · 玩什么` : `Things to do in Vancouver this weekend: ${count} events · What's On`
        : zh ? `大温这两周去哪玩：${count} 个活动 · 玩什么` : `Things to do in Greater Vancouver: ${count} events · What's On`,
      description: v.weekend
        ? zh ? `这个周末（${dates ?? ""}）大温的演唱会、市集、展览、亲子活动，按时间排好，每天早上更新。` : `This weekend (${dates ?? ""}) around Greater Vancouver: concerts, markets, shows and family days, in order, updated every morning.`
        : zh ? "温哥华、列治文、本拿比……演唱会、市集、展览、亲子，每天早上更新，中英双语，免费看。" : "Concerts, markets, shows, family days and more across Vancouver, Richmond, Burnaby and beyond, updated every morning, free.",
    };
  };
  const L = (p: Pair) => (zh ? p[0] : p[1]);
  const g = vanParts(Date.parse(pub.generatedAt));
  const updated = `${shortDate(g.date, lang)} ${clock(`${g.date}T${two(g.hour)}:${two(g.minute)}`, lang)}`;
  const lead = zh ? `大温这两周去哪玩，每天早上 6 点更新（上次 ${updated}）。` : `What's on around Greater Vancouver in the next two weeks, updated every morning at 6 (last ${updated}).`;
  // the runs stopped: say so, rather than show an old list as today's
  const stale =
    pub.runId < addDays(today, -1)
      ? `<p class="stale">${zh ? `这几天没有更新，下面是 ${shortDate(pub.runId, lang)} 抓到的，有些活动可能变了。` : `No update for a few days: this is what was found on ${shortDate(pub.runId, lang)}, and some events may have changed.`}</p>`
      : "";
  const unit = zh ? " 个活动" : " events";

  // searching: every day shown, the events with every word typed (over: what has ended by now)
  const terms = v.q ? searchTerms(v.q) : [];
  const searching = terms.length > 0;
  const texts = new Map<PublicEvent, string>();
  const textOf = (e: PublicEvent) => texts.get(e) ?? texts.set(e, haystack(e)).get(e)!;
  const gone = (e: PublicEvent) => !e.allDay && !e.timeTBD && (e.end !== null && e.end.length > 10 ? Date.parse(e.end) <= now : Date.parse(e.start) + 3 * 3600_000 <= now);
  // (each event is looked through once, though the list is asked for four times: for the page, and
  // for each menu's counts without its own filter. Looked through each time, a search took 9 ms of
  // the 10 a request has, 10 December 2026.)
  const hits = new Map<PublicEvent, boolean>();
  const hit = (e: PublicEvent) => {
    let h = hits.get(e);
    if (h === undefined) hits.set(e, (h = !gone(e) && matches(textOf(e), terms)));
    return h;
  };
  const found = (skip: "cat" | "area" | "price" | null = null) =>
    filterEvents(pub.events, { from: first, to: pub.to, cats: v.cat && skip !== "cat" ? [v.cat] : [], areas: v.area && skip !== "area" ? [v.area] : [], tags: [] }).filter(
      (e) => priceOk(e, skip === "price" ? null : v.price) && hit(e),
    );
  // the weekend: each of its days' own events (Friday's evening), by the filters, without what's over
  const wk = weekendOf(today, pub.to);
  const weekending = v.weekend && !searching && wk.days.length > 0;
  const ofWeekend = (skip: "cat" | "area" | "price" | null = null) =>
    wk.days.flatMap((d) =>
      pick(pub.events, v, d, skip).filter((e) => dayOf(e.start) === d && !gone(e) && (d !== wk.friday || fridayEvening(e))),
    );
  const onDay = (skip: "cat" | "area" | "price") => (searching ? found(skip) : weekending ? ofWeekend(skip) : pick(pub.events, v, v.day, skip));
  const forCat = onDay("cat");
  const forArea = onDay("area");
  const forPrice = onDay("price");
  const priceLabel = (p: Price) => (p === "free" ? L(TAG_LABEL.free) : zh ? "$20 以内" : "$20 or less");
  const groups: [string, string | null, string][] = [
    [zh ? "分类" : "Category", v.cat && L(CATEGORY_LABEL[v.cat]), chipList(CATEGORIES, (c) => L(CATEGORY_LABEL[c]), (c) => forCat.filter((e) => e.category === c).length, v.cat, (c) => href(v, { cat: c }, first), zh ? "全部分类" : "All kinds", unit)],
    [zh ? "地区" : "Area", v.area && L(AREA_LABEL[v.area]), chipList(AREAS, (a) => L(AREA_LABEL[a]), (a) => forArea.filter((e) => e.area === a).length, v.area, (a) => href(v, { area: a }, first), zh ? "全部地区" : "All areas", unit)],
    [zh ? "价格" : "Price", v.price && priceLabel(v.price), chipList<Price>(["free", "20"], priceLabel, (p) => forPrice.filter((e) => priceOk(e, p)).length, v.price, (p) => href(v, { price: p }, first), zh ? "价格不限" : "Any price", unit)],
  ];
  // a phone: one row of menus; a wide screen: every choice shown in the side column
  // the filters last used, offered back by the script when this page has none (FILTERS_SCRIPT): the names it shows, in this language
  const names = { cat: Object.fromEntries(CATEGORIES.map((c) => [c, L(CATEGORY_LABEL[c])])), area: Object.fromEntries(AREAS.map((a) => [a, L(AREA_LABEL[a])])), price: { free: priceLabel("free"), "20": priceLabel("20") } };
  const lastf = v.cat || v.area || v.price ? "" : `<p class="lastf" hidden data-labels="${esc(JSON.stringify(names))}"><a href="/go/?lang=${lang}"></a><button type="button" class="x" aria-label="${zh ? "不用了" : "Forget them"}">${X_ICON}</button></p>`;
  const filters = `<div class="filters">${groups.map(([name, chosen, chips]) => filterMenu(name, chosen, chips)).join("")}</div>${lastf}<div class="groups">${groups.map(([name, , chips]) => filterGroup(name, chips)).join("")}</div>`;

  const all = pick(pub.events, v, v.day);
  const byTime = (a: PublicEvent, b: PublicEvent) => order(a) - order(b) || cmp(a.start, b.start) || cmp(a.title, b.title);
  // Today, what has ended (or, with no end given, started three hours ago) goes last, folded: still
  // the day's, but not what someone looking in the evening wants first. All-day and to-be-announced stay.
  const at = vanParts(now);
  const nowAt = `${today}T${two(at.hour)}:${two(at.minute)}`;
  const isOver = (e: PublicEvent) =>
    v.day === today && !e.allDay && !e.timeTBD && (e.end !== null && e.end.length > 10 ? e.end.slice(0, 16) <= nowAt : Date.parse(e.start) + 3 * 3600_000 <= now);
  const ended = all.filter(isOver).sort(byTime);
  // events that started on an earlier day (exhibitions, series) would open every day's list: folded below it
  const starting = all.filter((e) => dayOf(e.start) >= v.day && !isOver(e)).sort(byTime);
  const running = all.filter((e) => dayOf(e.start) < v.day && !isOver(e)).sort((a, b) => cmp(a.end ?? a.start, b.end ?? b.start) || cmp(a.title, b.title));
  const list = [...starting, ...running, ...ended];
  const shared = sharedPictures(pub.events);
  const item = (e: PublicEvent) => eventItem(e, v.day, lang, shared);
  const filtered = v.cat !== null || v.area !== null || v.price !== null;
  const dayLabel = `${v.day === today ? (zh ? "今天 " : "Today, ") : v.day === addDays(today, 1) ? (zh ? "明天 " : "Tomorrow, ") : ""}${zh ? `${shortDate(v.day, lang)} ${WEEKDAY.zh[weekday(v.day)]}` : `${WEEKDAY.en[weekday(v.day)]} ${shortDate(v.day, lang)}`}`;
  const clear = href(v, { cat: null, area: null, price: null }, first);
  const dayWeather = weather?.days[v.day];
  const head = `<div class="head"><h2>${esc(dayLabel)}</h2><p>${dayWeather ? `<span class="wx">${weatherIcon(kindOf(dayWeather.code))}${esc(weatherWords(dayWeather, lang))}</span> · ` : ""}${zh ? `${list.length} 个活动` : `${list.length} ${list.length === 1 ? "event" : "events"}`}${filtered ? ` · <a href="${esc(clear)}">${zh ? "清除筛选" : "Clear filters"}</a>` : ""}</p></div>`;
  const side = `<div class="side">${searchBox(v)}${dayStrip(pub, v, first, today, weather)}${filters}</div>`;
  const other = href(v, { lang: zh ? "en" : "zh" }, first);
  if (v.map) {
    // the same events as the list (what's over by now left out), by place
    const wkBefore = weekending ? pick(pub.events, v, wk.days[0]).filter((e) => dayOf(e.start) < wk.days[0] && !gone(e)) : [];
    const onMap = searching ? found() : weekending ? [...ofWeekend(), ...wkBefore] : [...starting, ...running];
    const from = searching ? first : weekending ? wk.days[0] : v.day;
    const { places, without } = placesOf(onMap, v, from);
    const span = weekending ? (zh ? `本周末 ${shortDate(wk.days[0], lang)}${wk.days.length > 1 ? `–${+wk.days[wk.days.length - 1].slice(8, 10)}日` : ""}` : `This weekend, ${shortDate(wk.days[0], lang)}${wk.days.length > 1 ? `–${shortDate(wk.days[wk.days.length - 1], lang)}` : ""}`) : "";
    const title = searching ? (zh ? `搜索「${v.q}」` : `Search: \u201c${v.q}\u201d`) : weekending ? span : dayLabel;
    const leave = searching ? ` · <a href="${esc(href(v, { q: null }, first))}">${zh ? "清除搜索" : "Clear search"}</a>` : "";
    const wx = !searching && !weekending && dayWeather ? `<span class="wx">${weatherIcon(kindOf(dayWeather.code))}${esc(weatherWords(dayWeather, lang))}</span> · ` : "";
    const mapHead = `<div class="head"><h2>${esc(title)}</h2><p>${wx}${zh ? `${onMap.length} 个活动` : `${onMap.length} ${onMap.length === 1 ? "event" : "events"}`}${filtered ? ` · <a href="${esc(clear)}">${zh ? "清除筛选" : "Clear filters"}</a>` : ""}${leave}</p></div>`;
    return shell(lang, other, `<p class="lead">${lead}</p>${stale}${side}<div class="list">${mapHead}${mapBody(places, without, v)}${footerOf(pub, v, lang, !!weather)}</div>${fab(v, first)}`, today, { more: LEAFLET_HEAD, script: MAP_SCRIPT });
  }
  if (searching) return shell(lang, other, `<p class="lead">${lead}</p>${stale}${side}<div class="list">${results(found(), v, first, today, shared, clear)}${footerOf(pub, v, lang, !!weather)}</div>${fab(v, first)}`, today);
  if (weekending) {
    const mine = ofWeekend();
    const on = (d: string) => mine.filter((e) => dayOf(e.start) === d).sort(byTime);
    // what has run since before the weekend and still does: the row of those, as on a day
    const before = pick(pub.events, v, wk.days[0]).filter((e) => dayOf(e.start) < wk.days[0] && !gone(e));
    const a = wk.days[0];
    const b = wk.days[wk.days.length - 1];
    const span = zh ? `${shortDate(a, lang)}${b !== a ? `–${+b.slice(8, 10)}日` : ""}` : `${shortDate(a, lang)}${b !== a ? `–${shortDate(b, lang)}` : ""}`;
    const wkHead = `<div class="head"><h2>${zh ? `本周末 ${esc(span)}` : `This weekend, ${esc(span)}`}</h2><p>${zh ? `${mine.length} 个活动` : `${mine.length} ${mine.length === 1 ? "event" : "events"}`}${filtered ? ` · <a href="${esc(clear)}">${zh ? "清除筛选" : "Clear filters"}</a>` : ""}</p></div>`;
    const sections = wk.days
      .map((d) => {
        const list = on(d);
        if (!list.length) return "";
        const w = weather?.days[d];
        const name = `${zh ? `${WEEKDAY.zh[weekday(d)]}${d === wk.friday ? "晚上" : ""} ${shortDate(d, lang)}` : `${WEEKDAY.en[weekday(d)]}${d === wk.friday ? " evening" : ""} ${shortDate(d, lang)}`}`;
        const wx = w ? ` <span class="wx">${weatherIcon(kindOf(w.code))}${esc(weatherWords(w, lang))}</span>` : "";
        return `<section class="part"><h3>${esc(name)}<span class="n">${list.length}${hidden(unit)}</span>${wx}</h3><ol class="events">${rowsOf(list).map((r) => rowItem(r, d, lang, shared)).join("")}</ol></section>`;
      })
      .join("");
    const wkBody = mine.length
      ? `${highlights(mine, shared, a, lang)}${ongoingRow(before, shared, a, lang)}${sections}`
      : `<p class="empty">${zh ? "这个周末没有符合的活动。" : "Nothing matches this weekend."}${filtered ? ` <a href="${esc(clear)}">${zh ? "清除筛选" : "Clear filters"}</a>` : ""}</p>`;
    return shell(lang, other, `<p class="lead">${lead}</p>${stale}${side}<div class="list">${wkHead}${wkBody}${footerOf(pub, v, lang, !!weather)}</div>${fab(v, first)}`, today, searchHead(mine.length, span));
  }
  const folded = running.length
    ? `<details class="more"${starting.length ? "" : " open"}><summary>${zh ? `还有 ${running.length} 个活动这几天一直在办（展览、系列活动等）` : `${running.length} more running since an earlier day (exhibitions, series)`}</summary><ol class="events">${running.map(item).join("")}</ol></details>`
    : "";
  const done = ended.length
    ? `<details class="more"${starting.length || running.length ? "" : " open"}><summary>${zh ? `今天早些时候的 ${ended.length} 个（已经结束或开始很久了）` : `${ended.length} earlier today (over, or started hours ago)`}</summary><ol class="events">${ended.map(item).join("")}</ol></details>`
    : "";
  // the day's own events by part of the day, each with how many: a hundred in one list was hard to look through
  // one name's several listings are one card, in the part of the day of its first
  const rows = rowsOf(starting);
  const parts = PARTS.map((part) => ({ label: L(part.label), rows: rows.filter((r) => part.has(r.first)) })).filter((part) => part.rows.length);
  const byPart = parts
    .map((part) => `<section class="part"><h3>${esc(part.label)}<span class="n">${part.rows.reduce((n, r) => n + r.events.length, 0)}${hidden(unit)}</span></h3><ol class="events">${part.rows.map((r) => rowItem(r, v.day, lang, shared)).join("")}</ol></section>`)
    .join("");
  const body = list.length
    ? `${highlights(starting, shared, v.day, lang)}${ongoingRow(running, shared, v.day, lang)}${byPart}${folded}${done}`
    : `<p class="empty">${zh ? "这天没有符合的活动。" : "Nothing matches on this day."}${filtered ? ` <a href="${esc(clear)}">${zh ? "清除筛选" : "Clear filters"}</a>` : ""}</p>`;

  return shell(lang, other, `<p class="lead">${lead}</p>${stale}${side}<div class="list">${head}${body}${footerOf(pub, v, lang, !!weather)}</div>${fab(v, first)}`, today, searchHead(pub.events.length));
}

/**
 * One event's own page, /go/e/<slug> (src/share.ts): what a shared link opens. The event's card as
 * its day's list shows it (the name's sessions that day as one card, with their hearts), under its
 * day and the day's weather; a button to the organiser's page, one that adds it to the phone's
 * calendar and one that shares it on; its other days, and the rest of its day. The tab's title, the
 * words and the picture are the link's preview in a chat app (Open Graph). An event no longer listed
 * (over, or changed at its source) gets a 404 that says so, with the way to what's on now.
 */
export function renderEventPage(pub: Published | null, slug: string, lang: Lang, now = Date.now(), weather: Weather | null = null): { status: number; html: string } {
  const zh = lang === "zh";
  const L = (p: Pair) => (zh ? p[0] : p[1]);
  const today = vanParts(now).date;
  const other = `/go/e/${slug}?lang=${zh ? "en" : "zh"}`;
  const back: [string, string] = [`/go/?lang=${lang}`, zh ? "玩什么" : "What's On"];
  const first = pub ? readView(new URLSearchParams(), pub, lang, now).day : today;
  const e = pub?.events.find((x) => slugOf(x.id) === slug && dayOf(x.end ?? x.start) >= first);
  if (!pub || !e) {
    const body = `<p class="lead">${zh ? "这个活动已经结束了，或者主办方改了它的信息，清单上找不到了。" : "This event is over, or its organiser changed it: it isn't on the list any more."}</p><div class="acts"><a class="btn" href="${esc(back[0])}">${zh ? "看看大温这两周还有什么" : "See what else is on"}</a></div>`;
    return { status: 404, html: shell(lang, other, body, pub ? today : "", { back, title: zh ? "找不到这个活动 · 玩什么" : "Event not found · What's On" }) };
  }
  const day = dayOf(e.start) < first ? first : dayOf(e.start);
  const shared = sharedPictures(pub.events);
  const byTime = (a: PublicEvent, b: PublicEvent) => order(a) - order(b) || cmp(a.start, b.start) || cmp(a.title, b.title);
  const key = nameKey(e);
  // as its day's list shows it: the name's sessions that day as one card (on its own if it began before the day)
  const sameDay = dayOf(e.start) < day ? [e] : pub.events.filter((x) => x === e || (key !== "" && dayOf(x.start) === day && nameKey(x) === key)).sort(byTime);
  const row = rowsOf(sameDay).find((r) => r.events.includes(e)) ?? { first: e, events: [e] };
  const name = zh && e.titleZh ? e.titleZh : e.title;
  const short = (d: string) => (zh ? `${+d.slice(5, 7)}/${+d.slice(8, 10)} ${WEEKDAY.zh[weekday(d)]}` : `${WEEKDAY.en[weekday(d)]} ${shortDate(d, lang)}`);
  const dayName = `${day === today ? (zh ? "今天 " : "Today, ") : day === addDays(today, 1) ? (zh ? "明天 " : "Tomorrow, ") : ""}${zh ? `${shortDate(day, lang)} ${WEEKDAY.zh[weekday(day)]}` : `${WEEKDAY.en[weekday(day)]} ${shortDate(day, lang)}`}`;
  const w = weather?.days[day];
  const head = `<div class="head"><h2>${esc(dayName)}</h2>${w ? `<p><span class="wx">${weatherIcon(kindOf(w.code))}${esc(weatherWords(w, lang))}</span></p>` : ""}</div>`;
  const where = [e.venue, e.area ? L(AREA_LABEL[e.area]) : null].filter(Boolean).join(" · ");
  const time = whenLines(e, day, lang)[0] ?? "";
  const url = webUrl(e.url);
  const source = sourceName(e.sourceName, lang);
  // a Latin name in Chinese words gets a space either side ("去 Showpass 看详情", "去温哥华公共图书馆看详情")
  const spaced = `${/^[A-Za-z0-9]/.test(source) ? " " : ""}${source}${/[A-Za-z0-9.]$/.test(source) ? " " : ""}`;
  // what the share button sends: this event, its day, time and place (SHARE_SCRIPT)
  const acts =
    `<div class="acts" data-s="${slug}" data-d="${day}" data-w="${esc(time)}" data-t="${esc(name)}" data-v="${esc(where)}">` +
    (url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(zh ? `去${spaced}看详情` : `See it on ${source}`)}</a>` : "") +
    `<a class="btn2" href="/go/e/${slug}.ics?lang=${lang}">${CAL_ICON}<span>${zh ? "加到手机日历" : "Add to calendar"}</span></a>` +
    `<button type="button" class="btn2 share" hidden>${SHARE_ICON}<span>${zh ? "分享给朋友" : "Share"}</span></button></div>`;
  // its other days: a search for its name lists them, day by day
  const later = [...new Set(pub.events.filter((x) => key !== "" && nameKey(x) === key && dayOf(x.start) > day).map((x) => dayOf(x.start)))].sort();
  const search = `/go/?${new URLSearchParams({ lang, q: e.title.replace(/\s+/g, " ").trim().slice(0, 60) })}`;
  const alsoDays = later.length
    ? `<p class="also-days"><a href="${esc(search)}">${esc(zh ? `以后几天也有：${later.slice(0, 4).map(short).join("、")}${later.length > 4 ? " 等" : ""}` : `Also on ${later.slice(0, 4).map(short).join(", ")}${later.length > 4 ? " and more" : ""}`)}</a></p>`
    : "";
  const count = pick(pub.events, readView(new URLSearchParams({ day }), pub, lang, now), day).length;
  const dayLink = `/go/?${new URLSearchParams(day === first ? { lang } : { lang, day })}`;
  const dayAll = `<p class="day-all"><a href="${esc(dayLink)}">${zh ? `看${day === today ? "今天" : ` ${shortDate(day, lang)} `}的全部 ${count} 个活动` : `All ${count} ${count === 1 ? "event" : "events"} ${day === today ? "today" : `on ${shortDate(day, lang)}`}`}</a></p>`;
  const summary = zh ? e.summaryZh : e.summaryEn;
  const description = [`${short(day)} ${time}`.trim(), where, summary].filter(Boolean).join(" · ");
  const picture = e.imageUrl && !shared.has(e.imageUrl) ? webUrl(e.imageUrl.replace(/^http:\/\//i, "https://")) : null;
  const lead = `<p class="lead">${zh ? "大温这两周去哪玩，每天早上 6 点更新。" : "What's on around Greater Vancouver in the next two weeks, updated every morning at 6."}</p>`;
  const foot = `<footer><p>${zh ? "时间、地点和票价以主办方的页面为准。" : "Check the organiser's page for the latest times, places and prices."}</p><p><a href="https://changle.ca">changle.ca</a></p></footer>`;
  const body = `${lead}<div class="list evp">${head}<ol class="events">${rowItem(row, day, lang, shared)}</ol>${acts}${alsoDays}${dayAll}${foot}</div>`;
  return { status: 200, html: shell(lang, other, body, today, { back, title: `${name} · ${zh ? "玩什么" : "What's On"}`, description, url: `https://changle.ca/go/e/${slug}`, image: picture }) };
}

/**
 * A saved list as a page, /go/s/<slug>,… (30 at most, src/share.ts): what "发清单链接给朋友" in the
 * saved list (想去) sends. Its events by day, each card as the list shows it (its heart adds it to
 * the reader's own 想去), with a button that adds them all to the phone's calendar and one that
 * sends the page on; its first picture and names are a chat app's link preview. All of them gone from
 * the list: a 404 that says so, with the way to what's on.
 */
export function renderPlan(pub: Published | null, slugs: string[], lang: Lang, now = Date.now(), weather: Weather | null = null): { status: number; html: string } {
  const zh = lang === "zh";
  const today = vanParts(now).date;
  const path = `/go/s/${slugs.join(",")}`;
  const other = `${path}?lang=${zh ? "en" : "zh"}`;
  const back: [string, string] = [`/go/?lang=${lang}`, zh ? "玩什么" : "What's On"];
  const first = pub ? readView(new URLSearchParams(), pub, lang, now).day : today;
  const want = new Set(slugs);
  const found = (pub?.events ?? []).filter((e) => want.has(slugOf(e.id)) && dayOf(e.end ?? e.start) >= first);
  if (!pub || !found.length) {
    const body = `<p class="lead">${zh ? "这份清单里的活动都已经结束了，或者主办方改了它们的信息。" : "Everything on this list is over, or its organisers changed it."}</p><div class="acts"><a class="btn" href="${esc(back[0])}">${zh ? "看看大温这两周还有什么" : "See what else is on"}</a></div>`;
    return { status: 404, html: shell(lang, other, body, pub ? today : "", { back, title: zh ? "清单过期了 · 玩什么" : "List over · What's On" }) };
  }
  const shared = sharedPictures(pub.events);
  const shownOn = (e: PublicEvent) => (dayOf(e.start) < first ? first : dayOf(e.start));
  const sorted = [...found].sort((a, b) => cmp(shownOn(a), shownOn(b)) || order(a) - order(b) || cmp(a.start, b.start) || cmp(a.title, b.title));
  const dayName = (d: string) =>
    `${d === today ? (zh ? "今天 " : "Today, ") : d === addDays(today, 1) ? (zh ? "明天 " : "Tomorrow, ") : ""}${zh ? `${shortDate(d, lang)} ${WEEKDAY.zh[weekday(d)]}` : `${WEEKDAY.en[weekday(d)]} ${shortDate(d, lang)}`}`;
  const sections = [...new Set(sorted.map(shownOn))]
    .map((d) => {
      const w = weather?.days[d];
      const wx = w ? ` <span class="wx">${weatherIcon(kindOf(w.code))}${esc(weatherWords(w, lang))}</span>` : "";
      return `<section class="part"><h3>${esc(dayName(d))}${wx}</h3><ol class="events">${sorted.filter((e) => shownOn(e) === d).map((e) => eventItem(e, d, lang, shared)).join("")}</ol></section>`;
    })
    .join("");
  const names = sorted.map((e) => (zh && e.titleZh ? e.titleZh : e.title));
  const title = zh ? `想去清单（${found.length} 个活动）` : `A list of ${found.length} ${found.length === 1 ? "event" : "events"} to go to`;
  const listed = names.slice(0, 3).join(zh ? "、" : ", ") + (names.length > 3 ? (zh ? " 等" : "…") : "");
  // the share button sends this page (data-u), with the list's first names
  const acts =
    `<div class="acts" data-s="${slugOf(sorted[0].id)}" data-u="${esc(path)}" data-t="${esc(title)}" data-w="" data-v="${esc(listed)}">` +
    `<a class="btn" href="/go/e/${slugs.join(",")}.ics?lang=${lang}">${CAL_ICON}<span>${zh ? "全部加到手机日历" : "Add them all to my calendar"}</span></a>` +
    `<button type="button" class="btn2 share" hidden>${SHARE_ICON}<span>${zh ? "发给朋友" : "Send it on"}</span></button></div>`;
  const lead = `<p class="lead">${zh ? "一份想去清单。点活动时间下面的心，加到你自己的想去。" : "A list of events to go to. Tap the heart under an event's time to save it to your own list."}</p>`;
  const foot = `<footer><p>${zh ? "时间、地点和票价以主办方的页面为准。" : "Check the organiser's page for the latest times, places and prices."}</p><p><a href="${esc(back[0])}">${zh ? "大温这两周还有什么" : "What else is on"}</a> · <a href="https://changle.ca">changle.ca</a></p></footer>`;
  const picture = sorted.map((e) => (e.imageUrl && !shared.has(e.imageUrl) ? webUrl(e.imageUrl.replace(/^http:\/\//i, "https://")) : null)).find(Boolean) ?? null;
  const description = sorted
    .slice(0, 4)
    .map((e) => `${zh ? `${+shownOn(e).slice(5, 7)}/${+shownOn(e).slice(8, 10)}` : shortDate(shownOn(e), lang)} ${zh && e.titleZh ? e.titleZh : e.title}`)
    .join(zh ? "；" : "; ");
  const body = `${lead}<div class="list plan"><div class="head"><h2>${esc(title)}</h2></div>${acts}${sections}${foot}</div>`;
  return { status: 200, html: shell(lang, other, body, today, { back, title: `${title} · ${zh ? "玩什么" : "What's On"}`, description, url: `https://changle.ca${path}`, image: picture }) };
}

/**
 * The filters last used, offered back on a page without them (one tap; × forgets them), and kept
 * whenever a page has some (localStorage "changle.go.filters.v1"). Left from a filtered page to an
 * unfiltered one (clearing them), they're forgotten rather than offered straight back.
 */
const FILTERS_SCRIPT = ourScript(
  '(function(){try{var K="changle.go.filters.v1",u=new URL(location.href),p=u.searchParams,el=document.querySelector(".lastf"),zh=document.documentElement.getAttribute("data-lang")!=="en",keys=["cat","area","price"],now={},any=false;' +
  'keys.forEach(function(k){var v=p.get(k);if(v){now[k]=v;any=true}});if(any){localStorage.setItem(K,JSON.stringify(now));return}' +
  'var r=document.referrer?new URL(document.referrer):null;if(r&&r.origin===location.origin&&r.pathname.indexOf("/go")===0&&keys.some(function(k){return r.searchParams.get(k)})){localStorage.removeItem(K);return}' +
  'if(!el)return;var s=JSON.parse(localStorage.getItem(K)||"null");if(!s)return;var L=JSON.parse(el.getAttribute("data-labels")),names=[],q=new URLSearchParams();q.set("lang",zh?"zh":"en");p.forEach(function(v,k){if(k!=="lang"&&k!=="view")q.set(k,v)});' +
  'keys.forEach(function(k){if(s[k]&&L[k]&&L[k][s[k]]){names.push(L[k][s[k]]);q.set(k,s[k])}});if(p.get("view"))q.set("view",p.get("view"));if(!names.length)return;' +
  'var a=el.querySelector("a");a.textContent=(zh?"上次的筛选：":"Last filters: ")+names.join(" · ");a.setAttribute("href","/go/?"+q.toString());el.hidden=false;' +
  'el.querySelector(".x").addEventListener("click",function(){localStorage.removeItem(K);el.hidden=true})}catch(_){}})();');

/** The page's foot: the calendar feeds, where the events and the weather come from, sending one in. */
function footerOf(pub: Published, v: View, lang: Lang, weather: boolean): string {
  const zh = lang === "zh";
  const sources = [...new Set(pub.events.map((e) => sourceName(e.sourceName, lang)))];
  const from = sources.length ? (zh ? `活动来自 ${sources.map(esc).join("、")}。` : `From ${sources.map(esc).join(", ")}. `) : "";
  // Open-Meteo's weather is CC BY 4.0: said where it's from
  const sky = weather ? (zh ? ` 天气预报来自 <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>。` : ` Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>.`) : "";
  // the map's tiles and the places' coordinates: OpenStreetMap (ODbL) and the BC Address Geocoder (OGL-BC), said where they're from
  const ground = v.map
    ? `<p>${zh ? `地图 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> 贡献者。地点由 OpenStreetMap 和 BC Address Geocoder 查到（含 Open Government Licence – British Columbia 授权的信息），可能有偏差，以主办方写的地址为准。` : `Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors. Places found with OpenStreetMap and the BC Address Geocoder (contains information licensed under the Open Government Licence – British Columbia); they may be off, so go by the organiser's address.`}</p>`
    : "";
  // the weekend's picks as pictures to post (src/weekly.ts), under the weekend's list
  const weekly = v.weekend ? `<p><a href="/go/weekly?lang=${lang}">${zh ? "把本周末的精选做成图，发微信群、小红书" : "This weekend's picks as pictures to post"}</a></p>` : "";
  return `<footer>${feedLinks(v)}${ground}${weekly}<p>${from}${zh ? "时间、地点和票价以主办方的页面为准。" : "Check the organiser's page for the latest times, places and prices."}${sky}</p><p><a href="/go/submit?lang=${lang}">${zh ? "知道一个活动清单上没有？投稿给我们" : "Know an event that isn't here? Send it to us"}</a></p><p class="install" hidden><button type="button">${PHONE_ICON}<span>${zh ? "装到手机桌面，像 App 一样打开" : "Add it to your home screen, open it like an app"}</span></button></p><p><a href="https://changle.ca">changle.ca</a></p></footer>`;
}

/** Results shown at most: past these, a word more narrows them. */
const RESULTS_MAX = 150;

/**
 * A search's results: by day, from the first day shown (what's been on since before it, on that day),
 * each day by time, with how many; when nothing's found, common searches to try.
 */
function results(found: PublicEvent[], v: View, first: string, today: string, shared: Set<string>, clear: string): string {
  const zh = v.lang === "zh";
  const unit = zh ? " 个活动" : " events";
  const shownOn = (e: PublicEvent) => (dayOf(e.start) < first ? first : dayOf(e.start));
  const sorted = [...found].sort((a, b) => cmp(shownOn(a), shownOn(b)) || order(a) - order(b) || cmp(a.start, b.start) || cmp(a.title, b.title));
  const shown = sorted.slice(0, RESULTS_MAX);
  const leave = href(v, { q: null }, first);
  const filtered = v.cat !== null || v.area !== null || v.price !== null;
  const head = `<div class="head"><h2>${zh ? `搜索「${esc(v.q!)}」` : `Search: \u201c${esc(v.q!)}\u201d`}</h2><p>${found.length}${unit}${filtered ? ` · <a href="${esc(clear)}">${zh ? "清除筛选" : "Clear filters"}</a>` : ""} · <a href="${esc(leave)}">${zh ? "清除搜索" : "Clear search"}</a></p></div>`;
  if (!shown.length) {
    const tries = SUGGESTIONS[v.lang].map((s) => `<a class="chip" href="${esc(href(v, { q: s }, first))}">${esc(s)}</a>`).join("");
    return `${head}<div class="empty"><p>${zh ? "没有找到。换个词，或者试试：" : "Nothing found. Try another word, or one of these:"}</p><nav class="tries" aria-label="${zh ? "常搜的" : "Common searches"}">${tries}</nav></div>`;
  }
  const days = [...new Set(shown.map(shownOn))];
  const label = (d: string) =>
    `${d === today ? (zh ? "今天 " : "Today, ") : d === addDays(today, 1) ? (zh ? "明天 " : "Tomorrow, ") : ""}${zh ? `${shortDate(d, v.lang)} ${WEEKDAY.zh[weekday(d)]}` : `${WEEKDAY.en[weekday(d)]} ${shortDate(d, v.lang)}`}`;
  const sections = days
    .map((d) => {
      const on = shown.filter((e) => shownOn(e) === d);
      return `<section class="part"><h3>${esc(label(d))}<span class="n">${on.length}${hidden(unit)}</span></h3><ol class="events">${rowsOf(on).map((r) => rowItem(r, d, v.lang, shared)).join("")}</ol></section>`;
    })
    .join("");
  const more = sorted.length > shown.length ? `<p class="empty">${zh ? `只列了前 ${RESULTS_MAX} 个，多加一个词能缩小范围。` : `Showing the first ${RESULTS_MAX}: another word narrows it.`}</p>` : "";
  return `${head}${sections}${more}`;
}
