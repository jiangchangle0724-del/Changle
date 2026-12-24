// 放到手机桌面 (T116): how to put the app on this phone's home screen, taught where someone wants it: an iPhone can
// notify only from there, so its bells open this (push.tsx), and so does 我的's card (install.tsx). Every tap is a row
// with the button as it looks, under its name on this phone (src/engine/install.ts), and a small phone beside them does
// it over and over; a row tapped shows its own step and stays there. Safari's own menus cover the page while it's done,
// so all of it is read at one glance, and an arrow at the sheet's foot points at the button to begin with, which is
// right under it. With Safari's bar drawn in (the page was scrolled) its buttons aren't there: then that comes first,
// and the arrow moves on by itself once they're back.
import { useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { browserOf, phoneWords, TAPS, type Browser, type Tap } from "../../engine/install";
import { BASE } from "../../base";
import { t } from "../i18n";
import "../i18n-install";
import { CopyButton, IconBell, IconCopy, IconShare, Sheet, svg } from "./common";

/** What it's for: a merchant's new orders, something of a buyer's, or the app itself. */
export type Why = "shop" | "push" | "app";
type Row = Tap | "awake" | "open" | "again";

const IconPageMenu = ({ size = 20 }: { size?: number }) =>
  svg(
    size,
    <>
      <rect x="4" y="4.500" width="16" height="8" rx="2" />
      <path d="M4 16.500h16M4 20.500h10" />
    </>,
    2,
  );
const IconDots = ({ size = 20 }: { size?: number }) => svg(size, <path d="M5.500 12h.01M12 12h.01M18.500 12h.01" />, 3.6);
const IconFold = ({ size = 20 }: { size?: number }) => svg(size, <path d="M5.500 9l6.500 6.500L18.500 9" />, 2.4);
const IconAddTo = ({ size = 20 }: { size?: number }) =>
  svg(
    size,
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.500v7M8.500 12h7" />
    </>,
    2,
  );
const IconAddress = ({ size = 20 }: { size?: number }) =>
  svg(
    size,
    <>
      <rect x="2.500" y="7.500" width="19" height="9" rx="4.500" />
      <path d="M7.500 12h9" />
    </>,
    2,
  );

/** Safari's bar is drawn in, its buttons away: the page is taller than it is at its least. */
function useBarAway(): { away: boolean; ruler: { current: HTMLElement | null } } {
  const ruler = useRef<HTMLElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const look = () => {
      const least = ruler.current?.offsetHeight ?? 0;
      setAway(least > 0 && innerHeight - least > 12);
    };
    look();
    addEventListener("resize", look);
    return () => removeEventListener("resize", look);
  }, []);
  return { away, ruler };
}

// ---------- the small phone (128 by 260) ----------

/** Where the finger is, by the row being shown. */
const spot = (row: Row, browser: Browser): [number, number] =>
  ({
    awake: [64, 240],
    menu: [46, 236],
    more: [106, 236],
    bar: [64, 239],
    top: [110, 32],
    any: [110, 32],
    share: browser === "menu" ? [30, 128] : [52, 128],
    fold: [104, 186],
    home: [24, 190],
    add: [106, 78],
    open: [37, 196],
  } as Partial<Record<Row, [number, number]>>)[row] ?? [64, 130];

const Line = ({ x, y, w, h = 4 }: { x: number; y: number; w: number; h?: number }) => <rect class="put-line" x={x} y={y} width={w} height={h} rx={h / 2} />;
/** A button's own drawing, small, its middle at `x`, `y`. */
const At = ({ x, y, size = 12, children }: { x: number; y: number; size?: number; children: ComponentChildren }) => (
  <g class="put-drawn" transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`}>
    {children}
  </g>
);
const PAGE_MENU = <path d="M4 4.500h16v8H4zM4 16.500h16M4 20.500h10" />;
const SHARE = <path d="M12 14.500v-11M7.500 8L12 3.500 16.500 8M5 12.500v5A2.500 2.500 0 0 0 7.500 20h9a2.500 2.500 0 0 0 2.500-2.500v-5" />;
const DOTS = <path d="M5.500 12h.01M12 12h.01M18.500 12h.01" />;
const FOLD = <path d="M5.500 9l6.500 6.500L18.500 9" />;
const ADD_TO = <path d="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 8.500v7M8.500 12h7" />;

/** The page as it stands in the browser, with the browser's bar. */
function Behind({ browser, away }: { browser: Browser; away: boolean }) {
  const top = browser === "tablet" || browser === "other";
  return (
    <>
      <Line x={14} y={top ? 52 : 34} w={52} h={7} />
      {[0, 1].map((row) => [0, 1].map((col) => <rect key={`${row}${col}`} class="put-good" data-tint={row * 2 + col} x={14 + col * 52} y={(top ? 68 : 50) + row * 62} width="48" height="42" rx="9" />))}
      {[0, 1].map((row) => [0, 1].map((col) => <Line key={`l${row}${col}`} x={14 + col * 52} y={(top ? 115 : 97) + row * 62} w={col ? 26 : 34} />))}
      {away ? (
        <g>
          <rect class="put-bar" x="38" y="230" width="52" height="18" rx="9" />
          <Line x={48} y={237} w={32} />
        </g>
      ) : top ? (
        <g>
          <rect class="put-bar" x="12" y="22" width="84" height="20" rx="10" />
          <Line x={36} y={30} w={36} />
          <circle class="put-bar" cx="110" cy="32" r="10" />
          <At x={110} y={32}>
            {SHARE}
          </At>
        </g>
      ) : browser === "bar" ? (
        <g>
          <path class="put-bar" d="M3 206h122v51H3z" />
          <rect class="put-field" x="12" y="211" width="104" height="16" rx="8" />
          <Line x={46} y={217} w={36} />
          <At x={64} y={239} size={14}>
            {SHARE}
          </At>
          {[22, 43, 85, 106].map((x) => (
            <Line key={x} x={x - 4} y={237} w={8} />
          ))}
        </g>
      ) : (
        <g>
          <circle class="put-bar" cx="22" cy="236" r="10" />
          <rect class="put-bar" x="36" y="226" width="56" height="20" rx="10" />
          <circle class="put-bar" cx="106" cy="236" r="10" />
          <At x={46} y={236} size={11}>
            {PAGE_MENU}
          </At>
          <Line x={55} y={234} w={28} />
          {browser === "more" && (
            <At x={106} y={236}>
              {DOTS}
            </At>
          )}
        </g>
      )}
    </>
  );
}

const Mark = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size / 24})`}>
    <rect class="mark-ground" width="24" height="24" rx="6" />
    <path class="mark-sun" d="M7 14.200a5 5 0 0 1 10 0z" />
    <path class="mark-sea" d="M5 17.200c2.330-1.200 4.670-1.200 7 0s4.670 1.200 7 0" fill="none" stroke-width="1.800" stroke-linecap="round" />
  </g>
);

/** What the browser puts over the page at a step: its menu, the share sheet (short, then long), the last question, and then the home screen. */
function Over({ row, browser }: { row: Row; browser: Browser }) {
  const on = (rows: Row[]) => (rows.includes(row) ? "" : undefined);
  const long = browser !== "menu" && browser !== "more";
  return (
    <>
      <g class="put-scene" data-on={on(["share"])}>
        <g class="put-up">
          <rect class="put-menu" x={browser === "menu" ? 12 : 32} y="112" width="86" height="106" rx="14" />
          <At x={browser === "menu" ? 30 : 52} y={128} size={14}>
            {SHARE}
          </At>
          {[0, 1, 2, 3, 4].map((n) => (
            <Line key={n} x={browser === "menu" ? 42 : 64} y={126 + n * 20} w={[30, 40, 34, 44, 28][n]} />
          ))}
          {[1, 2, 3, 4].map((n) => (
            <Line key={`d${n}`} x={browser === "menu" ? 26 : 48} y={125 + n * 20} w={8} h={6} />
          ))}
        </g>
      </g>
      <g class="put-scene" data-on={on(["fold", "home", "add"])}>
        <path class="put-shade" d="M3 3h122v254H3z" />
      </g>
      <g class="put-scene" data-on={on(["fold", "home"])}>
        <g class="put-up">
          <path class="put-menu" d={long ? "M3 106a14 14 0 0 1 14-14h94a14 14 0 0 1 14 14v151H3z" : "M3 116a14 14 0 0 1 14-14h94a14 14 0 0 1 14 14v141H3z"} />
          <Mark x={14} y={long ? 101 : 111} size={18} />
          <Line x={38} y={long ? 104 : 114} w={44} />
          <Line x={38} y={long ? 112 : 122} w={28} />
          {[24, 51, 78, 105].map((x) => (
            <circle key={x} class="put-app" cx={x} cy={long ? 142 : 150} r="10" />
          ))}
        </g>
      </g>
      <g class="put-scene" data-on={on(["fold"])}>
        {[24, 51, 78].map((x) => (
          <circle key={x} class="put-round" cx={x} cy="186" r="10" />
        ))}
        <circle class="put-round" cx="104" cy="186" r="10" />
        <At x={104} y={186}>
          {FOLD}
        </At>
        {[24, 51, 78, 104].map((x) => (
          <Line key={x} x={x - 9} y={202} w={18} h={3} />
        ))}
      </g>
      <g class="put-scene" data-on={on(["home"])}>
        <rect class="put-list" x="10" y="164" width="108" height="84" rx="10" />
        {[0, 1, 2, 3].map((n) => (
          <Line key={n} x={38} y={172 + n * 20} w={[46, 62, 40, 52][n]} />
        ))}
        {[0, 2, 3].map((n) => (
          <Line key={`d${n}`} x={20} y={171 + n * 20} w={8} h={6} />
        ))}
        <At x={24} y={194} size={14}>
          {ADD_TO}
        </At>
      </g>
      <g class="put-scene" data-on={on(["add"])}>
        <g class="put-up">
          <path class="put-menu" d="M3 76a14 14 0 0 1 14-14h94a14 14 0 0 1 14 14v181H3z" />
          <circle class="put-round" cx="22" cy="78" r="8" />
          <rect class="put-blue" x="90" y="70" width="28" height="16" rx="8" />
          <path class="put-tick" d="M99 78.500l3 3 6-6.500" />
          <Mark x={14} y={100} size={26} />
          <rect class="put-field" x="46" y="101" width="70" height="24" rx="8" />
          <Line x={53} y={111} w={38} />
          <rect class="put-list" x="12" y="138" width="104" height="24" rx="8" />
          <Line x={20} y={148} w={44} />
          <rect class="put-on" x="92" y="143.500" width="19" height="13" rx="6.500" />
          <circle class="put-knob" cx="104.500" cy="150" r="5" />
        </g>
      </g>
      <g class="put-scene" data-on={on(["open"])}>
        <path class="put-desk" d="M3 3h122v254H3z" />
        {[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (r === 3 && c > 0 ? null : r === 3 ? null : <rect key={`${r}${c}`} class="put-icon" x={14 + c * 27} y={70 + r * 38} width="20" height="20" rx="6" />)))}
        <rect class="put-dock" x="10" y="222" width="108" height="28" rx="12" />
        {[0, 1, 2, 3].map((c) => (
          <rect key={c} class="put-icon" x={16 + c * 25.500} y="226" width="20" height="20" rx="6" />
        ))}
        <g class="put-drop">
          <Mark x={26} y={184} size={22} />
        </g>
        <g class="put-news">
          <rect class="put-menu" x="9" y="22" width="110" height="34" rx="12" />
          <Mark x={16} y={30} size={18} />
          <Line x={40} y={32} w={42} />
          <Line x={40} y={41} w={62} />
        </g>
      </g>
    </>
  );
}

function Phone({ row, browser, away, office }: { row: Row; browser: Browser; away: boolean; office: boolean }) {
  const [x, y] = spot(row, browser);
  return (
    <svg class="put-phone" data-office={office ? "" : undefined} viewBox="0 0 128 260" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="put-glass">
          <rect x="3" y="3" width="122" height="254" rx="20" />
        </clipPath>
      </defs>
      <rect class="put-case" x="1" y="1" width="126" height="258" rx="22" />
      <g clip-path="url(#put-glass)">
        <rect class="put-glass" x="3" y="3" width="122" height="254" />
        <Behind browser={browser} away={away && row === "awake"} />
        <Over row={row} browser={browser} />
        <rect class="put-island" x="48" y="9" width="32" height="8" rx="4" />
      </g>
      <g class="put-finger" style={{ transform: `translate(${x}px, ${y}px)` }}>
        <circle key={row} class="put-ring" r="13" />
        <circle class="put-tip" r="8" />
      </g>
    </svg>
  );
}

// ---------- the sheet ----------

const IconOut = ({ size = 20 }: { size?: number }) =>
  svg(
    size,
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M15.500 8.500l-2.200 4.800-4.800 2.200 2.200-4.800z" />
    </>,
    2,
  );
const GLYPHS: Record<Row, ComponentChildren> = {
  awake: <IconAddress />,
  menu: <IconPageMenu />,
  more: <IconDots />,
  bar: <IconShare size={20} />,
  top: <IconShare size={20} />,
  any: <IconShare size={20} />,
  share: <IconShare size={20} />,
  fold: <IconFold />,
  home: <IconAddTo />,
  add: null,
  open: null,
  copy: <IconCopy size={20} />,
  paste: <IconOut />,
  corner: <IconDots />,
  out: <IconOut />,
  again: <IconBell />,
};

/** A line with a button's drawing in it, where it says {icon}. */
function WithIcon({ text, icon }: { text: string; icon: ComponentChildren }) {
  const [before, after = ""] = text.split("\u0000");
  return (
    <>
      {before}
      <span class="put-inline" aria-hidden="true">
        {icon}
      </span>
      {after}
    </>
  );
}

export function InstallSheet({ why, onClose }: { why: Why; onClose: () => void }) {
  const ipad = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const browser = browserOf(navigator.userAgent, ipad);
  const names = phoneWords(navigator.language || "en");
  const { away, ruler } = useBarAway();
  const drawn = browser !== "inside" && browser !== "wechat";
  const taps = TAPS[browser];
  const rows: Row[] = [...(away && (browser === "menu" || browser === "more" || browser === "bar") ? (["awake"] as const) : []), ...taps, drawn ? "open" : "again"];
  const [row, setRow] = useState<Row>(rows[0]);
  // (one tapped stays: nothing keeps moving that the reader wants still)
  const [held, setHeld] = useState(false);
  const shown = rows.includes(row) ? row : rows[0];
  // the bar drawn in, or back again: from the tap that's next now
  useEffect(() => {
    setRow(rows[0]);
    setHeld(false);
  }, [away]);
  useEffect(() => {
    if (held || !drawn) return;
    const timer = setInterval(() => setRow((now) => rows[(rows.indexOf(now) + 1) % rows.length]), 2400);
    return () => clearInterval(timer);
  }, [held, drawn, rows.length]);
  const say: Record<Row, string> = {
    awake: t("putAwake"),
    menu: t("putMenu"),
    more: t("putMore"),
    bar: t("putBar"),
    top: t("putTop"),
    any: t("putAny"),
    share: t("putTap", { name: names.share }),
    fold: t("putTap", { name: names.fold }),
    home: t("putTap", { name: names.home }),
    add: t("putAdd", { name: names.add }),
    open: t(why === "app" ? "putOpenApp" : "putOpen"),
    copy: t("putCopy"),
    paste: t("putPaste"),
    corner: t("putCorner"),
    out: t("putOut"),
    again: t("putAgain"),
  };
  // the button to begin with is right under the sheet, where the browser keeps its bar at the bottom
  const aim = browser === "bar" ? "50%" : browser === "menu" ? "var(--aim-left)" : browser === "more" ? "var(--aim-right)" : null;
  return (
    <Sheet
      title={t(drawn ? "putTitle" : "putTitleOut")}
      onClose={onClose}
      footer={
        aim && (
          <p class="put-aim" style={{ "--aim": away ? "50%" : aim }}>
            <span>{t(away ? "putHereFirst" : "putHere")}</span>
          </p>
        )
      }
    >
      <i class="put-ruler" ref={ruler} aria-hidden="true" />
      <p class="put-why">{t(!drawn ? "putWhyOut" : why === "shop" ? "putWhyShop" : why === "push" ? "putWhyPush" : "putWhyApp")}</p>
      <div class="put" data-drawn={drawn ? "" : undefined}>
        {drawn && <Phone row={shown} browser={browser} away={away} office={why === "shop"} />}
        <ol class="put-steps">
          {rows.map((one, n) => {
            const step = (
              <>
                <span class="put-glyph" data-name={one === "add" ? "" : undefined} aria-hidden="true">
                  {one === "add" ? names.add : one === "open" ? <img src={`${BASE}/icons/${why === "shop" ? "my" : "icon"}-192.png`} alt="" width={40} height={40} /> : GLYPHS[one]}
                  <span class="put-n">{n + 1}</span>
                </span>
                <span class="put-say">{say[one]}</span>
              </>
            );
            return (
              <li key={one}>
                {drawn ? (
                  <button
                    type="button"
                    class="put-step"
                    aria-current={one === shown ? "step" : undefined}
                    onClick={() => {
                      setRow(one);
                      setHeld(true);
                    }}
                  >
                    {step}
                  </button>
                ) : (
                  <div class="put-step">
                    {step}
                    {one === "copy" && <CopyButton text={location.href} label={t("putCopy")} short />}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {drawn && (
        <details class="put-else">
          <summary>{t("putElse")}</summary>
          {(browser === "menu" || browser === "more") && (
            <p class="hint">
              <WithIcon text={t("putSees", { icon: "\u0000", name: names.home })} icon={<IconShare size={16} />} />
            </p>
          )}
          <p class="hint">{t("putNone", { name: names.home, edit: names.edit })}</p>
        </details>
      )}
    </Sheet>
  );
}
