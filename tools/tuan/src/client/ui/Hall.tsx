import { came } from "../came";
import { track } from "../track";
// The halls' page (T94, /tuan/hall), to send to somebody who runs a billiards hall, a KTV, a salon: what 在线预约, 排队等位,
// 店里的大屏, 台面 and 桌码 do for such a place, told as one evening there. The hall is drawn from above and stays on
// screen while the evening goes by under it: a table lights as it's opened, a line forms at the door, the screen on the
// wall calls a number, two Cokes come to table 3. Under each part, what's on the phone at that moment. Then what it
// takes, the example hall to play with, and the way in (/tuan/my/apply). Loaded on its own (main.tsx), with its words
// (i18n-hall.ts).
import { CALLED } from "../i18n-hall";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { HomeShop } from "../../api";
import { BASE } from "../../base";
import { getHome } from "../api";
import { getLang, minuteText, t, type Key } from "../i18n";
import { lookHref } from "../look";
import { IconCalendar, IconCheck, IconNext, Stars, svg, TopBar, useLang, useTitle } from "./common";
import { SellFriend, SellShare } from "./SellShare";

const APPLY = `${BASE}/my/apply?book`;

// ---------- the hall, from above ----------

/** on: somebody plays there, its lamp lit and its clock running; soon: it's kept for someone; free: nobody's. */
type Table = { is: "on" | "soon" | "free"; says?: string };
interface Scene {
  at: string;
  /** the six tables */
  tables: Table[];
  /** where whoever took a number is: at the door, first or second in line, or on the way to the table that came free */
  line?: Record<number, "first" | "second" | "called">;
  /** the number on the screen on the wall */
  call?: number;
  /** the phone at the desk rings */
  rings?: true;
  /** two Cokes are taken to table 3 */
  drinks?: true;
  /** the hall's lamps are out, the desk's still on */
  shut?: true;
}
const on = (says: string): Table => ({ is: "on", says });
/** A time of the evening's, in the reader's language; a ticket's number as it is. */
const clock = (at: string, whole = false): string => (/:/.test(at) ? minuteText(Number(at.split(":")[0]) * 60 + Number(at.split(":")[1]), whole) : at);
const FREE: Table = { is: "free" };
const EVENING: Scene[] = [
  { at: "18:40", tables: [on("1:12"), on("0:35"), { is: "soon", says: "19:00" }, on("2:05"), FREE, on("0:18")], rings: true },
  { at: "19:00", tables: [on("1:32"), on("0:55"), on("0:00"), on("2:25"), FREE, on("0:38")] },
  { at: "19:30", tables: [on("2:02"), on("1:25"), on("0:30"), on("2:55"), on("0:21"), on("1:08")], line: { 12: "first", 13: "second" }, rings: true },
  { at: "20:05", tables: [on("2:37"), on("2:00"), on("1:05"), { is: "soon", says: "12" }, on("0:56"), on("1:43")], line: { 12: "called", 13: "first" }, call: 12 },
  { at: "20:55", tables: [FREE, on("2:50"), on("1:55"), on("0:46"), on("1:46"), on("2:33")], drinks: true },
  { at: "21:20", tables: [on("0:14"), FREE, { is: "free", says: "$50" }, on("1:11"), on("2:11"), on("2:58")] },
  { at: "23:45", tables: [FREE, FREE, FREE, FREE, FREE, FREE], shut: true },
];

const [WIDE, HIGH] = [138, 80];
const SPOTS = [[32, 82], [222, 82], [32, 186], [222, 186], [32, 290], [222, 290]] as const;
/** Three games: where each ball lies, where the first shot leaves it, and where the second does (the third puts them back). None rolls under the table's clock. */
type Lies = readonly [number, number, number, number, number, number];
const GAMES: Lies[][] = [
  [[60, 54, 88, 34, 58, 24], [96, 28, 116, 40, 110, 18], [72, 22, 72, 22, 50, 46], [106, 40, 100, 20, 100, 20]],
  [[52, 20, 76, 52, 108, 34], [84, 42, 112, 20, 112, 20], [98, 22, 90, 16, 62, 30], [66, 58, 48, 60, 72, 44]],
  [[78, 30, 50, 56, 94, 18], [56, 48, 46, 22, 70, 60], [112, 30, 112, 30, 118, 42], [92, 40, 64, 36, 64, 36]],
];
const BALLS = ["paper", "coral", "amber", "blue"] as const;
/** Who plays at each table: where they stand, which way they face (0 is up the picture) and what they wear. */
const PLAYERS = [
  [[WIDE + 9, 48, -90, "rose"], [48, -9, 180, "cyan"]],
  [[-9, 30, 90, "lemon"], [58, HIGH + 9, 0, "periwinkle"]],
  [[52, HIGH + 9, 0, "tangerine"], [WIDE + 9, 24, -90, "lime"]],
  [[WIDE + 9, 52, -90, "cyan"], [38, -9, 180, "rose"]],
  [[-9, 46, 90, "periwinkle"], [104, -9, 180, "lemon"]],
  [[-9, 34, 90, "lime"], [WIDE + 9, 46, -90, "tangerine"]],
] as const;

/** Somebody from above: shoulders, two arms held out in front (to a cue, or to a table with two Cokes), and a head. */
function Person({ wears, arms = "M-8 0Q-8 -10 4 -14M9 1Q12 -3 7 -7" }: { wears: string; arms?: string }) {
  return (
    <g class="hall-wear" data-wears={wears}>
      <path d={arms} />
      <ellipse rx="11" ry="5.5" />
      <circle class="hall-head" cy="-1.5" r="5" />
    </g>
  );
}

function Floor({ scene }: { scene: Scene }) {
  const free = scene.tables.filter((one) => one.is === "free" || /:/.test((one.is === "soon" && one.says) || "")).length;
  return (
    <svg class="hall-floor" viewBox="0 0 390 440" data-shut={scene.shut ? "" : undefined} aria-hidden="true">
      <defs>
        <radialGradient id="hall-lamp">
          <stop class="hall-warm" offset="0" />
          <stop class="hall-warm" offset="0.45" stop-opacity="0.55" />
          <stop class="hall-warm" offset="1" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect class="hall-wall" width="390" height="440" rx="28" />
      <rect class="hall-ground" x="10" y="10" width="370" height="392" rx="18" />
      <path class="hall-boards" d="M10 59H380M10 108H380M10 157H380M10 206H380M10 255H380M10 304H380M10 353H380M90 10V59M250 10V59M150 59V108M320 59V108M60 108V157M220 108V157M130 157V206M300 157V206M40 206V255M190 206V255M340 206V255M110 255V304M270 255V304M70 304V353M230 304V353M160 353V402M310 353V402" />
      {/* the door */}
      <rect class="hall-door" x="32" y="398" width="86" height="10" rx="5" />
      {/* the screen on the wall */}
      <g class="hall-screen" data-calls={scene.call ? "" : undefined}>
        <rect x="136" y="16" width="118" height="46" rx="8" />
        {!scene.shut && (
          <text x="195" y={scene.call ? 49 : 47} font-size={scene.call ? 30 : 21}>
            {scene.call ?? t("hlScreen", { n: free })}
          </text>
        )}
      </g>
      <text class="hall-time" x="364" y="47" font-size="21">
        {clock(scene.at, true)}
      </text>
      {scene.tables.map((table, n) => (
        <g key={n} class="hall-table" data-is={table.is} data-game={n} transform={`translate(${SPOTS[n].join(" ")})`}>
          <ellipse class="hall-lamp" cx={WIDE / 2} cy={HIGH / 2} rx="98" ry="66" fill="url(#hall-lamp)" />
          <rect class="hall-rail" width={WIDE} height={HIGH} rx="13" />
          <rect class="hall-cloth" x="8" y="8" width={WIDE - 16} height={HIGH - 16} rx="5" />
          <ellipse class="hall-light" cx={WIDE / 2} cy={HIGH / 2} rx="60" ry="31" fill="url(#hall-lamp)" />
          <g class="hall-pockets">
            {[[9, 9], [WIDE / 2, 6], [WIDE - 9, 9], [9, HIGH - 9], [WIDE / 2, HIGH - 6], [WIDE - 9, HIGH - 9]].map(([cx, cy]) => (
              <circle key={`${cx}/${cy}`} cx={cx} cy={cy} r="4.5" />
            ))}
          </g>
          <g class="hall-play">
            {GAMES[n % 3].map(([x, y, ax, ay, bx, by], ball) => (
              <circle key={ball} class="hall-ball" data-color={BALLS[ball]} cx={x} cy={y} r="4" style={{ "--ax": `${ax - x}px`, "--ay": `${ay - y}px`, "--bx": `${bx - x}px`, "--by": `${by - y}px` }} />
            ))}
            {PLAYERS[n].map(([x, y, faces, wears], who) => (
              <g key={who} transform={`translate(${x} ${y}) rotate(${faces})`}>
                <g class="hall-player" data-who={who}>
                  <Person wears={wears} />
                  <path class="hall-cue" d="M8.5 7L4 -30" />
                </g>
              </g>
            ))}
          </g>
          {n === 2 && (
            <g class="hall-cans" data-in={scene.drinks ? "" : undefined}>
              <rect x="88" y="-12" width="11" height="18" rx="3" />
              <rect x="102" y="-12" width="11" height="18" rx="3" />
            </g>
          )}
          <circle class="hall-no" cx="25" cy={HIGH / 2} r="11" />
          <text class="hall-n" x="25" y={HIGH / 2 + 4.5} font-size="13">
            {n + 1}
          </text>
          {table.says && (
            <text class="hall-says" x={WIDE - 14} y={HIGH - 15} font-size="16">
              {table.is === "soon" ? clock(table.says) : table.says}
            </text>
          )}
        </g>
      ))}
      {[12, 13].map((n) => (
        <g key={n} class="hall-waits" data-at={scene.line?.[n]}>
          <circle r="12" />
          <text y="4.5" font-size="13">
            {n}
          </text>
        </g>
      ))}
      <rect class="hall-dark" width="390" height="440" rx="28" />
      {/* the front desk, its phone, and whoever's at it: still there when the lamps are out */}
      <path class="hall-desk" d="M250 382h114v10a8 8 0 0 1-8 8H258a8 8 0 0 1-8-8z" />
      <g class="hall-phone" data-rings={scene.rings ? "" : undefined} data-lit={scene.shut ? "" : undefined}>
        <circle cx="276" cy="391" r="12" />
        <rect x="265" y="385" width="22" height="12" rx="3" />
      </g>
      <g class="hall-staff" data-out={scene.drinks ? "" : undefined}>
        <g transform="rotate(180)">
          <Person wears="honey" arms="M-9 0Q-11 -7 -7 -11M9 0Q11 -7 7 -11" />
        </g>
      </g>
    </svg>
  );
}

// ---------- the evening ----------

const BARS = [2, 3, 3, 4, 6, 8, 11, 12, 10, 7, 4];
/** What's on a phone, or on the wall, at each of its moments. */
const CARDS: (() => ComponentChildren)[] = [
  () => (
    <div class="eve">
      <p class="eve-free">
        <span class="live-dot" />
        {t("hlFree")}
      </p>
      <p class="eve-times">
        <span>{clock("18:45")}</span>
        <span data-on="">{clock("19:00")}</span>
        <span>{clock("19:30")}</span>
      </p>
      <p class="eve-ok">
        <IconCheck size={16} />
        {t("hlBooked")}
      </p>
    </div>
  ),
  () => (
    <div class="eve-tiles">
      <span data-on="">
        <small>3</small>
        <strong>0:00</strong>
      </span>
      <span>
        <small>5</small>
        <strong>{t("hlTileFree")}</strong>
      </span>
      <span data-on="">
        <small>6</small>
        <strong>0:38</strong>
      </span>
    </div>
  ),
  () => (
    <div class="eve eve-ticket">
      <strong>13</strong>
      <p>
        <b>{t("hlAhead")}</b>
        <span>{t("hlAbout")}</span>
      </p>
    </div>
  ),
  () => (
    <div class="eve-wall">
      <strong>12</strong>
      <p>
        <b lang="zh-CN">{CALLED.zh}</b>
        <span lang="en">{CALLED.en}</span>
      </p>
    </div>
  ),
  () => (
    <div class="eve eve-felt">
      <span class="token" data-unit="table" data-ball="3">
        <b>3</b>
      </span>
      <p>
        <strong>1:55</strong>
        <span>{t("hlSoFar")}</span>
      </p>
      <p class="eve-line">
        <span>{t("hlCoke")}</span>
        <span class="chip chip-good">{t("hlBrought")}</span>
      </p>
    </div>
  ),
  () => (
    <dl class="eve eve-bill">
      <div>
        <dt>{t("hlTime")}</dt>
        <dd>$45.00</dd>
      </div>
      <div>
        <dt>{t("hlCoke")}</dt>
        <dd>$5.00</dd>
      </div>
      <div class="eve-total">
        <dt>{t("hlTotal")}</dt>
        <dd>$50.00</dd>
      </div>
      <div class="eve-rate">
        <dt>{t("hlRate")}</dt>
        <dd>
          <Stars n={5} size={20} />
        </dd>
      </div>
    </dl>
  ),
  () => (
    <div class="eve eve-day">
      <p>
        <strong>{t("hlTook")}</strong>
        <span>{t("hlTimes")}</span>
      </p>
      <p class="eve-bars">
        {BARS.map((n, at) => (
          <i key={at} style={{ "--n": n / 12 }} data-most={n > 9 ? "" : undefined} />
        ))}
      </p>
    </div>
  ),
];
const TELLS: [Key, Key][] = [
  ["hlBookT", "hlBookL"],
  ["hlOpenT", "hlOpenL"],
  ["hlLineT", "hlLineL"],
  ["hlCallT", "hlCallL"],
  ["hlDrinkT", "hlDrinkL"],
  ["hlBillT", "hlBillL"],
  ["hlCloseT", "hlCloseL"],
];

function Evening() {
  const [at, setAt] = useState(0);
  const [past, setPast] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (typeof IntersectionObserver !== "function" || !list.current || !stage.current) return;
    const steps = [...list.current.children];
    const inSight = new IntersectionObserver((entries) => setPast(!entries[entries.length - 1].isIntersecting));
    inSight.observe(stage.current);
    // (the one whose words have reached the middle of what's under the hall)
    const watch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setAt(steps.indexOf(entry.target));
      },
      { rootMargin: "-62% 0px -37% 0px" },
    );
    for (const step of steps) watch.observe(step);
    return () => {
      watch.disconnect();
      inSight.disconnect();
    };
  }, []);
  return (
    <section class="hall-evening" aria-labelledby="hall-evening">
      <h2 class="sell-h2" id="hall-evening">
        {t("hlEvening")}
      </h2>
      <div ref={stage} class="hall-stage" data-past={past ? "" : undefined}>
        <Floor scene={EVENING[at]} />
      </div>
      <ol ref={list} class="hall-steps">
        {TELLS.map(([title, line], n) => (
          <li key={title} class="hall-step" data-now={n === at ? "" : undefined}>
            <p class="hall-at">{clock(EVENING[n].at)}</p>
            <h3>{t(title)}</h3>
            <p>{t(line)}</p>
            <div class="hall-card" aria-hidden="true">
              {CARDS[n]()}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ---------- the page ----------

const NEEDS: [Key, Key, ComponentChildren][] = [
  ["hlNeedPhone", "hlNeedPhoneL", <path d="M8.5 3h7A1.5 1.5 0 0 1 17 4.500v15a1.5 1.5 0 0 1-1.5 1.500h-7A1.5 1.5 0 0 1 7 19.500v-15A1.5 1.5 0 0 1 8.5 3zM10.5 17.500h3" />],
  ["hlNeedPaper", "hlNeedPaperL", <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2" />],
  ["hlNeedScreen", "hlNeedScreenL", <path d="M3.5 5h17v11.500h-17zM9 20h6M12 16.500V20" />],
];
/** The ways into the example hall, each with a picture of what's there. */
const looks = (slug: string): [Key, string, ComponentChildren][] => [
  ["hlSeeGuest", `${BASE}/s/${slug}`, <IconCalendar size={40} />],
  ["hlSeeDesk", lookHref(slug, `/s/${slug}/bookings`), svg(40, <path d="M4 4.5h6.5V11H4zM13.5 4.5H20V11h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z" />, 2)],
  [
    "hlSeeTable",
    `${BASE}/s/${slug}/table`,
    <span class="token" data-unit="table" data-ball="3">
      <b>3</b>
    </span>,
  ],
  ["hlSeeScreen", `${BASE}/s/${slug}/screen`, "12"],
];
const FITS: Key[] = ["hlForRoom", "hlForDesk", "hlForSeat", "hlForCourt"];

export function Hall() {
  const lang = useLang();
  useTitle(t("hlTitle"));
  const [example, setExample] = useState<HomeShop | null>(null);
  useEffect(() => {
    getHome().then(
      ({ shops }) => {
        const bookable = shops.filter((shop) => shop.demo && shop.books);
        setExample(bookable.find((shop) => shop.books?.unit === "table") ?? bookable[0] ?? null);
      },
      () => undefined,
    );
  }, []);
  const slug = example?.slug;
  return (
    <div
      class="page page-room sell hall"
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest("a")?.getAttribute("href") === APPLY) track({ kind: "sell", page: "sell", what: "open" });
      }}
    >
      <TopBar>
        <SellShare of="hall" />
      </TopBar>
      <section class="sell-hero">
        <h1 class="sell-h1">
          {t("hlHead1")}
          {getLang() === "en" ? " " : ""}
          <br />
          <mark class="sell-mark">{t("hlHead2")}</mark>
        </h1>
        <p class="sell-lead">{t("hlLead")}</p>
        <div class="hall-ways">
          <a class="btn btn-primary btn-lg grow" href={APPLY}>
            {t("hlApply")}
            <IconNext />
          </a>
          {slug && (
            <a class="btn btn-quiet btn-lg" href="#hall-see">
              {t("hlTry")}
            </a>
          )}
        </div>
      </section>

      <Evening key={lang} />

      <section class="sell-block" aria-labelledby="hall-need">
        <h2 class="sell-h2" id="hall-need">
          {t("hlNeedT")}
        </h2>
        <ul class="hall-needs">
          {NEEDS.map(([what, line, icon]) => (
            <li key={what}>
              <span class="sell-ico">{svg(22, icon, 2)}</span>
              <span>
                <strong>{t(what)}</strong>
                <span class="hint">{t(line)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {slug && (
        <section class="sell-block" aria-labelledby="hall-see">
          <h2 class="sell-h2" id="hall-see">
            {t("hlSeeT")}
          </h2>
          <p class="sell-line hall-line">{t("hlSeeL")}</p>
          <ul class="hall-see">
            {looks(slug).map(([what, href, picture], n) => (
              <li key={what}>
                <a class="hall-look" data-n={n} href={href}>
                  <span class="hall-pic" aria-hidden="true">
                    {picture}
                  </span>
                  <strong>
                    {t(what)}
                    <IconNext />
                  </strong>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section class="sell-block" aria-labelledby="hall-for">
        <h2 class="sell-h2" id="hall-for">
          {t("hlForT")}
        </h2>
        <ul class="hall-for">
          {FITS.map((one) => (
            <li key={one}>{t(one)}</li>
          ))}
        </ul>
      </section>

      <SellFriend of="hall" />

      <section class="sell-end" aria-labelledby="hall-end">
        <h2 class="sell-h2" id="hall-end">
          {t("hlEndT")}
        </h2>
        <p>{t("hlEndL")}</p>
        <a class="btn btn-primary btn-lg btn-block" href={APPLY}>
          {t("hlApply")}
          <IconNext />
        </a>
        <a class="link-btn" href={`${BASE}/sell`}>
          {t("hlGoods")}
        </a>
      </section>
    </div>
  );
}

came("hall", { Hall });
