import { fetched } from "../again";
import { came } from "../came";
import { track } from "../track";
// 开店 (/tuan/sell): for whoever might open a shop here, what it is and why, the tool at work in three
// short films (the demo films, tools/tuan/demo: 一分钟开团, 卖出第一单, 收款对账, in the reader's
// language), a post it made, the three steps to open, what comes with a shop, the money, the questions people ask,
// and the way in (/tuan/my/apply). Loaded on its own (main.tsx), with its words (i18n-sell.ts) and
// films (src/client/media/, played by the Worker a piece at a time: src/server/media.ts).
import "../i18n-sell";
import type { VNode } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { HomeShop } from "../../api";
import { BASE } from "../../base";
import { getHome, photoUrl } from "../api";
import { t, type Key } from "../i18n";
import firstEn from "../media/first-en.mp4";
import firstEnStill from "../media/first-en.jpg";
import firstZh from "../media/first-zh.mp4";
import firstZhStill from "../media/first-zh.jpg";
import matchEn from "../media/match-en.mp4";
import matchEnStill from "../media/match-en.jpg";
import matchZh from "../media/match-zh.mp4";
import matchZhStill from "../media/match-zh.jpg";
import openEn from "../media/open-en.mp4";
import openEnStill from "../media/open-en.jpg";
import openZh from "../media/open-zh.mp4";
import openZhStill from "../media/open-zh.jpg";
import postEn from "../media/post-en.jpg";
import postZh from "../media/post-zh.jpg";
import { keepList, keepPictures, TABLE_FILES } from "../list";
import { brandStyle, IconCalendar, IconCheck, IconCopy, IconNext, kindWord, svg, TopBar, useLang, useTitle } from "./common";
import { SellFriend, SellShare } from "./SellShare";

/** The three films, in the order the work goes: each in Chinese and English, its first picture shown until it plays. */
const FILMS: { name: Key; line: Key; zh: Film; en: Film }[] = [
  { name: "sellFilmOpen", line: "sellFilmOpenLine", zh: { film: openZh, still: openZhStill, secs: 21 }, en: { film: openEn, still: openEnStill, secs: 21 } },
  { name: "sellFilmFirst", line: "sellFilmFirstLine", zh: { film: firstZh, still: firstZhStill, secs: 21 }, en: { film: firstEn, still: firstEnStill, secs: 21 } },
  { name: "sellFilmMatch", line: "sellFilmMatchLine", zh: { film: matchZh, still: matchZhStill, secs: 16 }, en: { film: matchEn, still: matchEnStill, secs: 16 } },
];
interface Film {
  film: string;
  still: string;
  secs: number;
}

const STEPS: [Key, Key][] = [
  ["sellStep1", "sellStep1Line"],
  ["sellStep2", "sellStep2Line"],
  ["sellStep3", "sellStep3Line"],
];

const IconShop = () => svg(22, <path d="M4.5 9.5L6 5h12l1.5 4.5M4.5 9.5h15M4.5 9.5a2.5 2.5 0 0 0 5 0a2.5 2.5 0 0 0 5 0a2.5 2.5 0 0 0 5 0M6 12v7.5h12V12M10 19.5v-4h4v4" />, 2);
const IconBag = () => svg(22, <path d="M5.5 8h13l1 12.5h-15zM9 10.5V7a3 3 0 0 1 6 0v3.5" />, 2);
const IconWand = () => svg(22, <path d="M4 20l9.500-9.500M15 4.500v3M15 13v3M9.500 9h3M18 9h3M19 4.500l-1.500 1.500M11 4.500l1.500 1.500M19 13.500L17.500 12" />, 2);
const IconCoupon = () => svg(22, <path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5v2.8a1.750 1.750 0 0 0 0 3.4v2.800a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 16.500v-2.800a1.750 1.750 0 0 0 0-3.400zM14 6v12" />, 2);
const IconPhone = () => svg(22, <path d="M8.5 3h7A1.5 1.5 0 0 1 17 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19.5v-15A1.5 1.5 0 0 1 8.5 3zM10.5 17.5h3" />, 2);
const IconRing = () => svg(22, <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0M3.5 9a8.5 8.5 0 0 1 2.5-4.5M20.5 9A8.5 8.5 0 0 0 18 4.5" />, 2);
const IconBars = () => svg(22, <path d="M4 20h16M7 16.5V12M12 16.5V7M17 16.5V10" />, 2);
const IconUp = () => svg(22, <path d="M9 20V10.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V20M9 20H5a1 1 0 0 1-1-1v-3.5a1 1 0 0 1 1-1h4M15 20h4a1 1 0 0 0 1-1v-1.5a1 1 0 0 0-1-1h-4M9 20h6M12 5v0" />, 2);
const IconVan = () => svg(22, <path d="M3 7h11v9.5H3zM14 10.5h3.5l3.5 3.5v2.5h-7M7 19a1.75 1.75 0 1 0 0-3.5A1.75 1.75 0 0 0 7 19zM17 19a1.75 1.75 0 1 0 0-3.5A1.75 1.75 0 0 0 17 19z" />, 2);
const IconWorld = () => svg(22, <path d="M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM3.5 12h17M12 3.2c2.4 2.6 3.6 5.5 3.6 8.8s-1.2 6.2-3.6 8.8c-2.4-2.6-3.6-5.5-3.6-8.8s1.2-6.2 3.6-8.8z" />, 2);
const IconPlay = () => svg(30, <path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor" />, 2);

/** What comes with a shop: what everybody asks for first, the rest folded away. */
const GETS: [Key, () => VNode][] = [
  ["sellGetPage", IconShop],
  ["sellGetNoApp", IconPhone],
  ["sellGetAnyDay", IconBag],
  ["sellGetRing", IconRing],
  ["sellGetNumbers", IconBars],
];
const MORE: [Key, () => VNode][] = [
  ["sellGetMade", IconWand],
  ["sellGetBook", () => <IconCalendar size={22} />],
  ["sellGetBack", IconCoupon],
  ["sellGetAds", IconUp],
  ["sellGetMore", IconVan],
  ["sellGetLangs", IconWorld],
];

const FAQ: [Key, Key][] = [
  ["sellQCost", "sellACost"],
  ["sellQHome", "sellAHome"],
  ["sellQApp", "sellAApp"],
  ["sellQPaid", "sellAPaid"],
  ["sellQWeb", "sellAWeb"],
  ["sellQBuys", "sellABuys"],
];

const APPLY = `${BASE}/my/apply`;

export function Sell() {
  const lang = useLang();
  useTitle(t("sellTitle"));
  // the way in follows the page down: once the first one has gone by, until the last one comes
  const first = useRef<HTMLAnchorElement>(null);
  const last = useRef<HTMLElement>(null);
  const [dock, setDock] = useState(false);
  /** a list tried here (Try, below): the way in goes on with it */
  const [list, setList] = useState<{ text: string; n: number } | null>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver !== "function" || !first.current || !last.current) return;
    const seen = new Map<Element, IntersectionObserverEntry>();
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) seen.set(entry.target, entry);
      const top = seen.get(first.current!);
      const end = seen.get(last.current!);
      setDock(Boolean(top && !top.isIntersecting && top.boundingClientRect.top < 0 && !end?.isIntersecting));
    });
    watch.observe(first.current);
    watch.observe(last.current);
    return () => watch.disconnect();
  }, []);

  return (
    <div class="page page-room sell" onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest("a")?.getAttribute("href") === APPLY)
        track({ kind: "sell", page: "sell", what: "open" });
    }}>
      <TopBar>
        <SellShare of="sell" />
      </TopBar>
      <section class="sell-hero">
        <h1 class="sell-h1">
          {t("sellHead1")}
          {/* (English words keep their space where the line breaks) */}
          {lang === "en" ? " " : ""}
          <br />
          <mark class="sell-mark">{t("sellHead2")}</mark>
        </h1>
        <p class="sell-lead">{t("sellLead")}</p>
        <a ref={first} class="btn btn-primary btn-lg btn-block" href={APPLY}>
          {t("sellApply")}
          <IconNext />
        </a>
        <ul class="sell-facts">
          {(["sellFactCut", "sellFactMoney", "sellFactFree"] as const).map((fact) => (
            <li key={fact}>
              <IconCheck size={16} />
              {t(fact)}
            </li>
          ))}
        </ul>
      </section>

      <Try onList={setList} onNear={setNear} />
      <Stage />
      <Post />
      <Demos />

      <section class="sell-block" aria-labelledby="sell-steps">
        <h2 class="sell-h2" id="sell-steps">
          {t("sellStepsTitle")}
        </h2>
        <ol class="sell-steps">
          {STEPS.map(([title, line], at) => (
            <li key={title} class="sell-step">
              <span class="sell-n" aria-hidden="true">
                {at + 1}
              </span>
              <div>
                <h3>{t(title)}</h3>
                <p>{t(line)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section class="sell-block" aria-labelledby="sell-get">
        <h2 class="sell-h2" id="sell-get">
          {t("sellGetTitle")}
        </h2>
        <Gets of={GETS} />
        <details class="sell-more">
          <summary class="btn btn-quiet">
            {t("sellGetRest", { n: MORE.length })}
            <IconNext />
          </summary>
          <Gets of={MORE} />
        </details>
      </section>

      <a class="sell-hall" href={`${BASE}/hall`}>
        <span>
          <strong>{t("sellHall")}</strong>
          <span>{t("sellHallLine")}</span>
        </span>
        <IconNext />
      </a>

      <section class="sell-money" aria-labelledby="sell-money">
        <h2 id="sell-money">{t("sellMoneyTitle")}</h2>
        <p>{t("sellMoneyLine")}</p>
      </section>

      <section class="sell-block" aria-labelledby="sell-faq">
        <h2 class="sell-h2" id="sell-faq">
          {t("sellFaqTitle")}
        </h2>
        <div class="sell-faq">
          {FAQ.map(([asked, answer]) => (
            <details key={asked} class="sell-q">
              <summary>
                {t(asked)}
                <IconNext />
              </summary>
              <p>{t(answer)}</p>
            </details>
          ))}
        </div>
      </section>

      <SellFriend of="sell" />

      <section ref={last} class="sell-end" aria-labelledby="sell-end">
        <h2 class="sell-h2" id="sell-end">
          {t("sellEndTitle")}
        </h2>
        <p>{t("sellEndLine")}</p>
        <a class="btn btn-primary btn-lg btn-block" href={APPLY}>
          {t("sellApply")}
          <IconNext />
        </a>
        <a class="link-btn" href={`${BASE}/my`}>
          {t("sellHave")}
        </a>
      </section>

      {dock && !near && (
        <div class="dock sell-dock">
          <a class="btn btn-primary btn-block" href={APPLY} onClick={() => list && keepList(list.text)}>
            {list ? t("sellTryOpen", { n: list.n }) : t("sellApply")}
            <IconNext />
          </a>
        </div>
      )}
    </div>
  );
}

const Gets = ({ of }: { of: typeof GETS }) => (
  <ul class="sell-gets">
    {of.map(([words, Icon]) => (
      <li key={words}>
        <span class="sell-ico">
          <Icon />
        </span>
        {t(words)}
      </li>
    ))}
  </ul>
);

/** 发朋友圈 (T181) as it comes out: the example kitchen's nine pictures, as a friend sees them, in one (media/post-*.jpg, demo/README.md). */
function Post() {
  const lang = useLang();
  return (
    <section class="sell-block" aria-labelledby="sell-post">
      <h2 class="sell-h2" id="sell-post">
        {t("sellPost")}
      </h2>
      <p class="sell-try-line">{t("sellPostLine")}</p>
      <figure class="sell-post">
        <span class="sell-post-who" aria-hidden="true">
          {[...t("sellPostShop")][0]}
        </span>
        <figcaption>
          <strong>{t("sellPostShop")}</strong>
          <span>{t("sellPostWords")}</span>
        </figcaption>
        <img src={lang === "zh" ? postZh : postEn} alt={t("sellPostAlt")} width={1000} height={1000} loading="lazy" decoding="async" />
      </figure>
    </section>
  );
}

/**
 * 先试试 (T121): the list a merchant has in a group chat, pasted here, is their shop at once, before any sign-up. What
 * reads it and draws it comes when the box is first touched (TryList.tsx). Going on to open one keeps the list on this
 * phone (saying.ts), for the shop's own editor to put in once it's open.
 */
function Try({ onList, onNear }: { onList: (list: { text: string; n: number } | null) => void; onNear: (near: boolean) => void }) {
  useLang();
  const [text, setText] = useState("");
  const [mod, setMod] = useState<typeof import("./TryList") | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const shown = useRef<HTMLDivElement>(null);
  const [reading, setReading] = useState(false);
  const [pictures, setPictures] = useState<readonly Blob[]>([]);
  /** why the file chosen can't be read, in words */
  const [unread, setUnread] = useState("");
  const load = () => void fetched(() => import("./TryList")).then(setMod, () => undefined);
  const n = mod && text.trim() ? mod.tried(text) : 0;
  const write = (next: string) => {
    load();
    setText(next);
    setUnread("");
  };
  /** 价目表文件 (T190): a file's rows as text, read here and sent nowhere (table-text.ts). */
  async function take(file: File | undefined) {
    if (!file || reading) return;
    setReading(true);
    const got = await fetched(() => import("./table-text")).then(({ textOf }) => textOf(file)).catch(() => ({ wrong: t("netDown") }));
    setReading(false);
    if ("wrong" in got) return setUnread(got.wrong);
    setPictures(got.pictures);
    void keepPictures(got.pictures);
    write(got.text);
  }
  // (what it makes comes into view, where it's below the screen)
  const seen = n > 0;
  const open = useRef<HTMLAnchorElement>(null);
  useEffect(() => onList(n ? { text, n } : null), [n, text]);
  // (its own button on the screen: the one at the foot of the page waits)
  useEffect(() => {
    if (!open.current || typeof IntersectionObserver !== "function") return onNear(false);
    const watch = new IntersectionObserver(([entry]) => onNear(entry.isIntersecting));
    watch.observe(open.current);
    return () => watch.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return;
    track({ kind: "sell", page: "sell", what: "try" });
    shown.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [seen]);
  async function paste() {
    load();
    try {
      write(await navigator.clipboard.readText());
    } catch {
      field.current?.focus();
    }
  }
  return (
    <section class="sell-block sell-try" aria-labelledby="sell-try">
      <h2 class="sell-h2" id="sell-try">
        {t("sellTry")}
      </h2>
      <p class="sell-try-line">{t("sellTryLine")}</p>
      <div class="field">
        <textarea ref={field} name="try" class="try-text" rows={4} aria-label={t("sellTryBox")} placeholder={t("sellTryHint")} spellcheck={false} value={text} onFocus={load} onInput={(event) => write(event.currentTarget.value)} />
      </div>
      <div class="row">
        <button type="button" class="btn btn-quiet btn-sm" onClick={() => void paste()}>
          <IconCopy size={16} />
          {t("sellTryPaste")}
        </button>
        <label class="btn btn-quiet btn-sm photo-pick" aria-busy={reading ? "true" : undefined}>
          <input
            type="file"
            name="try-file"
            accept={TABLE_FILES}
            disabled={reading}
            onChange={(event) => {
              void take(event.currentTarget.files?.[0]);
              // (the same one again, once it's been put right)
              event.currentTarget.value = "";
            }}
          />
          {t(reading ? "sellTryReading" : "sellTryFile")}
        </label>
        {!text.trim() && (
          <button type="button" class="btn btn-quiet btn-sm" onClick={() => write(t("sellTryExample"))}>
            {t("sellTryShow")}
          </button>
        )}
        {text.trim() && mod && !n ? <span class="hint" role="status">{t("sellTryNone")}</span> : null}
      </div>
      {unread ? (
        <p class="problem" role="alert">
          {unread}
        </p>
      ) : (
        !text.trim() && <p class="hint">{t("sellTryPicture")}</p>
      )}
      {seen && mod && (
        <div ref={shown} class="try-made">
          <mod.TryList text={text} pictures={pictures} />
          <a ref={open} class="btn btn-primary btn-lg btn-block" href={APPLY} onClick={() => keepList(text)}>
            {t("sellTryOpen", { n })}
            <IconNext />
          </a>
          <p class="hint">{t(pictures.length > 0 && /〔\d+〕/.test(text) ? "sellTryKeptPics" : "sellTryKept")}</p>
        </div>
      )}
    </section>
  );
}

function Demos() {
  const [shops, setShops] = useState<HomeShop[]>([]);
  useEffect(() => {
    getHome().then(
      (home) => setShops(home.shops.filter((shop) => shop.demo)),
      () => setShops([]),
    );
  }, []);
  if (!shops.length) return null;
  return (
    <section class="sell-block" aria-labelledby="sell-demos">
      <h2 class="sell-h2" id="sell-demos">
        {t("sellDemos")}
      </h2>
      <ul class="stores stores-row">
        {shops.map((shop) => {
          const photo = shop.cover ?? shop.shots[0];
          return (
            <li key={shop.slug}>
              <a class="sell-shop" href={`${BASE}/s/${shop.slug}`} style={brandStyle(shop.color)}>
                <span class="sell-shop-cover">
                  {photo ? <img src={photoUrl(photo, "m")} alt="" loading="lazy" decoding="async" /> : <span class="store-blank" />}
                </span>
                <strong class="sell-shop-name">{shop.name}</strong>
                <span class="hint">{kindWord(shop.kind)}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The tool at work: three films, one at a time, picked by name. Each shows its first picture until
 * it's played; nothing is downloaded before (a film is a megabyte or so). A film picked comes in;
 * a film played plays here, with its sound, and the phone's own controls.
 */
function Stage() {
  const lang = useLang();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const film = FILMS[at][lang];
  useEffect(() => setPlaying(false), [at, lang]);
  const play = () => {
    const shown = video.current;
    if (!shown) return;
    if (shown.error) shown.load();
    setPlaying(true);
    shown.play().catch(() => setPlaying(false));
  };
  return (
    <section class="sell-block" aria-labelledby="sell-see">
      <h2 class="sell-h2" id="sell-see">
        {t("sellSee")}
      </h2>
      <div class="seg" role="group" aria-label={t("sellSee")}>
        {FILMS.map((one, n) => (
          <button key={one.name} type="button" class="seg-btn" aria-pressed={n === at} onClick={() => setAt(n)}>
            {t(one.name)}
          </button>
        ))}
      </div>
      <div class="sell-film">
        {/* (webkit- and x5-playsinline: older iPhones and WeChat on Android play it here, not full screen) */}
        <video
          key={`${at}-${lang}`}
          ref={video}
          class="sell-video"
          src={film.film}
          poster={film.still}
          width={720}
          height={1280}
          preload="none"
          playsInline
          controls={playing}
          onPlay={() => track({ kind: "sell", page: "sell", what: "play" })}
          onEnded={() => setPlaying(false)}
          {...{ "webkit-playsinline": "", "x5-playsinline": "" }}
        />
        {!playing && (
          <button type="button" class="sell-play" onClick={play} aria-label={t("sellPlay", { name: t(FILMS[at].name), secs: t("sellSecs", { n: film.secs }) })}>
            <IconPlay />
            <span>{t("sellSecs", { n: film.secs })}</span>
          </button>
        )}
      </div>
      <p class="sell-line">{t(FILMS[at].line)}</p>
    </section>
  );
}

came("sell", { Sell });
