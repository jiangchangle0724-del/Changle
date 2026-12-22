// The map: every place that has something on, as the toy of what's there, and the same tickets along
// the foot. Swiping them walks the map from place to place; tapping a toy brings its ticket up.
// Leaflet and OpenStreetMap's tiles, loaded only when the map is opened.
import { esc, weekday, WEEKDAY } from "../labels";
import { LEAFLET_VERSION } from "../vendor/leaflet";
import { cmp, isOver, km, type Card, type Shown, type View, type World } from "../view/days";
import { dayOf, type Ev } from "../view/ev";
import * as I from "../view/icons";
import { pick2, ticket } from "../view/parts";
import { ART } from "../view/sky";
import type { Saved } from "./saved";
import { Sheet } from "./sheet";
import { still, tick } from "./spring";

interface Tools {
  w: World;
  v: View;
  shown: Shown;
  open: string;
  close: string;
  saved: Saved;
  one: (slug: string, day: string, from: HTMLElement | null) => void;
  say: (words: string, ms?: number) => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

let loading: Promise<Any> | null = null;
function leaflet(): Promise<Any> {
  loading ??= new Promise((done, fail) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = `/go/assets/leaflet-${LEAFLET_VERSION}.css`;
    const js = document.createElement("script");
    js.src = `/go/assets/leaflet-${LEAFLET_VERSION}.js`;
    js.onload = () => done((window as Any).L);
    js.onerror = () => {
      loading = null;
      fail(new Error("the map didn't come"));
    };
    document.head.append(css, js);
  });
  return loading;
}

interface Spot {
  lat: number;
  lon: number;
  cards: number[];
  toy: string;
}

export async function openMap(o: Tools) {
  const { w, v } = o;
  const t = pick2(w.lang);
  const zh = w.lang === "zh";
  const url = new URL(location.href);
  if (!/^\/go\/?$/.test(url.pathname)) url.pathname = "/go/";
  url.searchParams.set("view", "map");
  const all = [...o.shown.days.flatMap((d) => d.list.map((e) => ({ e, day: d.day }))), ...o.shown.running.map((e) => ({ e, day: o.shown.days[0]?.day ?? v.day }))].filter(({ e }) => !isOver(e, w.now));
  const placed = all.filter(({ e }) => e.y !== undefined && e.z !== undefined);
  const s = Sheet.open({
    id: "s-map",
    cover: true,
    close: o.close,
    url: `${url.pathname}${url.search}`,
    html: `<div class="map" role="region" aria-label="${t("地图", "Map")}"></div>`,
  });
  s.body.style.cssText = "position:absolute;inset:0;padding:0;overflow:hidden";
  const x = s.el.querySelector<HTMLElement>(".x")!;
  x.style.top = "calc(var(--safe-t) + 10px)";
  const bar = document.createElement("div");
  bar.className = "map-top";
  bar.innerHTML = `<button type="button" class="round" data-me aria-label="${t("我在哪", "Where am I")}">${I.LOCATE}</button><span class="map-n">${esc(zh ? `${placed.length} 个活动${all.length > placed.length ? `，${all.length - placed.length} 个没写地点` : ""}` : `${placed.length} events`)}</span><span style="width:44px"></span>`;
  s.panel.append(bar);

  // the tickets, nearest the middle of things first when nobody has said where they are
  const middle = w.me ?? { lat: 49.2788, lon: -123.115 };
  const far = (e: Ev) => km(middle, e.y!, e.z!);
  const score = (e: Ev) => far(e) - (e.g ? 3 : 0) - (e.lib ? 0 : 5) - (e.w ? 6 : 0);
  const list = [...placed].sort((a, b) => score(a.e) - score(b.e) || cmp(a.e.a, b.e.a)).slice(0, 60);
  const cards: Card[] = list.map(({ e, day }) => ({ e, day, h: 12, soft: false }));
  const deck = document.createElement("div");
  deck.className = "deck mapdeck";
  deck.innerHTML = `<ol>${cards.map((c, i) => ticket(c, i === 0, w)).join("")}</ol>`;
  s.panel.append(deck);
  o.saved.show(deck);
  const ol = deck.firstElementChild as HTMLElement;

  let L: Any;
  try {
    L = await leaflet();
  } catch {
    return o.say(t("地图没加载出来，检查一下网络", "The map didn't load: check your network"));
  }
  if (!s.el.isConnected) return;
  const el = s.el.querySelector<HTMLElement>(".map")!;
  const map = L.map(el, { zoomControl: false, zoomAnimation: !still(), fadeAnimation: !still(), markerZoomAnimation: !still(), inertia: !still(), minZoom: 9, maxBounds: [[48.6, -124.2], [49.9, -121.0]], maxBoundsViscosity: 0.8, attributionControl: true });
  map.attributionControl.setPrefix(false).setPosition("topleft");
  el.querySelector<HTMLElement>(".leaflet-top.leaflet-left")!.style.cssText = "top:calc(var(--safe-t) + 60px)";
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>' }).addTo(map);

  // one toy a place: points within 40 m of each other are one
  const spots: Spot[] = [];
  const spotFor = new Map<number, Spot>();
  cards.forEach((c, i) => {
    const { y, z } = c.e as { y: number; z: number };
    let spot = spots.find((p) => km({ lat: p.lat, lon: p.lon }, y, z) < 0.04);
    if (!spot) spots.push((spot = { lat: y, lon: z, cards: [], toy: c.e.c ?? "all" }));
    spot.cards.push(i);
    spotFor.set(i, spot);
  });
  const pins = L.layerGroup().addTo(map);
  let on: Spot | null = null;
  const draw = () => {
    pins.clearLayers();
    const z = map.getZoom();
    const pts = spots.map((p) => map.project([p.lat, p.lon], z));
    const taken = new Set<number>();
    // the one chosen first, then the fuller: those under it at this zoom join it
    const order = spots.map((_, i) => i).sort((a, b) => Number(spots[b] === on) - Number(spots[a] === on) || spots[b].cards.length - spots[a].cards.length);
    for (const i of order) {
      if (taken.has(i)) continue;
      taken.add(i);
      const group = [i];
      if (z < 17) for (const j of order) if (!taken.has(j) && pts[i].distanceTo(pts[j]) < 50) (taken.add(j), group.push(j));
      const n = group.reduce((k, g) => k + spots[g].cards.length, 0);
      const chosen = group.some((g) => spots[g] === on);
      const icon = L.divIcon({ className: chosen ? "mp-on" : "", html: `<div class="mp"><img src="${ART}/toy/${spots[i].toy}-s.webp" width="38" height="38" alt="">${n > 1 ? `<i>${n}</i>` : ""}</div>`, iconSize: [46, 46], iconAnchor: [23, 55] });
      const m = L.marker([spots[i].lat, spots[i].lon], { icon, keyboard: true, title: cards[spots[i].cards[0]].e.v ?? "", zIndexOffset: chosen ? 1000 : n, riseOnHover: true });
      m.on("click", () => {
        if (group.length > 1 && z < 16) return map.fitBounds(L.latLngBounds(group.map((g) => [spots[g].lat, spots[g].lon])), { padding: [70, 200], maxZoom: 17 });
        go(spots[i].cards[0]);
      });
      pins.addLayer(m);
    }
  };
  const under = () => deck.offsetHeight - 20;
  const go = (i: number) => {
    const li = ol.children[i] as HTMLElement | undefined;
    if (li) ol.scrollTo({ left: li.offsetLeft + li.offsetWidth / 2 - ol.clientWidth / 2, behavior: still() ? "auto" : "smooth" });
  };
  let at = -1;
  const middleOne = () => {
    const mid = ol.scrollLeft + ol.clientWidth / 2;
    let best = 0;
    [...ol.children].forEach((c, i) => {
      const a = c as HTMLElement;
      const b = ol.children[best] as HTMLElement;
      if (Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) < Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid)) best = i;
    });
    return best;
  };
  const land = (i: number, move = true) => {
    if (i === at) return;
    at = i;
    const spot = spotFor.get(i) ?? null;
    if (spot === on) return;
    on = spot;
    draw();
    if (spot && move) {
      tick(4);
      const p = map.project([spot.lat, spot.lon]).add([0, under() / 2 - 30]);
      map.panTo(map.unproject(p), { animate: !still(), duration: 0.45 });
    }
  };
  let idle = 0;
  ol.addEventListener("scroll", () => {
    clearTimeout(idle);
    idle = window.setTimeout(() => land(middleOne()), 90);
  }, { passive: true });
  ol.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLElement>(".tk-a");
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    const i = [...ol.children].indexOf(a.closest("li")!);
    if (i !== middleOne()) return go(i);
    o.one(cards[i].e.s, cards[i].day, a.querySelector(".tk-pic"));
  });
  // it opens on where most of it is: four fifths of the events, the nearest to their middle
  const near = [...placed].sort((a, b) => far(a.e) - far(b.e)).slice(0, Math.max(1, Math.ceil(placed.length * 0.72)));
  if (near.length) map.fitBounds(L.latLngBounds(near.map(({ e }) => [e.y, e.z])), { paddingTopLeft: [40, 80], paddingBottomRight: [40, under()], maxZoom: 14, animate: false });
  else map.setView([49.25, -123.1], 11);
  map.on("zoomend", draw);
  draw();
  land(0, false);

  let dot: Any = null;
  bar.querySelector("[data-me]")!.addEventListener("click", (e) => {
    const b = e.currentTarget as HTMLElement;
    if (!navigator.geolocation) return o.say(t("这个浏览器找不到你在哪", "This browser can't tell where you are"));
    b.setAttribute("aria-busy", "true");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        b.removeAttribute("aria-busy");
        const me = [coords.latitude, coords.longitude];
        if (dot) dot.setLatLng(me);
        else dot = L.marker(me, { icon: L.divIcon({ className: "me-dot", iconSize: [20, 20] }), interactive: false, zIndexOffset: 2000 }).addTo(map);
        if (km({ lat: 49.22, lon: -122.95 }, coords.latitude, coords.longitude) > 60) return o.say(t("你好像不在大温，地图没有挪过去", "You seem to be away from Greater Vancouver"));
        map.setView(me, Math.max(map.getZoom(), 14), { animate: !still() });
      },
      () => {
        b.removeAttribute("aria-busy");
        o.say(t("没拿到位置：在手机设置里允许浏览器定位，再点一次", "Couldn't get your location: allow it in your phone's settings, then tap again"));
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  });
  s.onClose = () => setTimeout(() => map.remove(), 600);
}

export { dayOf, WEEKDAY, weekday };
