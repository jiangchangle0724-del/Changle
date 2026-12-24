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

const IconPageMenu = ({ size = 20 }: { size?: number }) => svg(size, <path d="M4 6.500h16M4 12h16M4 17.500h9" />, 2.4);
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
// Everything on it stands where it does on an iPhone (402 by 874 points, scripts/ios), at three tenths of the size.

/** Where the finger is, by the row being shown. */
const spot = (row: Row, browser: Browser): [number, number] =>
  ({
    awake: [64, 247],
    menu: [40, 240],
    more: [107, 240],
    bar: [64, 243],
    top: [110, 32],
    any: [110, 32],
    share: browser === "menu" ? [40, 123] : [53, 162],
    fold: [104, 226],
    home: [18, 190],
    add: [106, 35],
    open: [24, 142],
  } as Partial<Record<Row, [number, number]>>)[row] ?? [64, 130];

const Line = ({ x, y, w, h = 4 }: { x: number; y: number; w: number; h?: number }) => <rect class="put-line" x={x} y={y - h / 2} width={w} height={h} rx={h / 2} />;
/** A button's own drawing, small, its middle at `x`, `y`. */
const At = ({ x, y, size = 12, children }: { x: number; y: number; size?: number; children: ComponentChildren }) => (
  <g class="put-drawn" transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`}>
    {children}
  </g>
);
const PAGE_MENU = <path d="M4 6.500h16M4 12h16M4 17.500h9" />;
const PAGE_MENU_26 = <path d="M4 4h16v8H4zM4 16h16M4 20h10" />;
const TABS = <path d="M9 9h11v11H9zM5 15V5h10" />;
const SHARE = <path d="M12 14.500v-11M7.500 8L12 3.500 16.500 8M5 12.500v5A2.500 2.500 0 0 0 7.500 20h9a2.500 2.500 0 0 0 2.500-2.500v-5" />;
const DOTS = <path d="M5.500 12h.01M12 12h.01M18.500 12h.01" />;
const FOLD = <path d="M5.500 9l6.500 6.500L18.500 9" />;
const ADD_TO = <path d="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12 8.500v7M8.500 12h7" />;

/** The page as it stands in the browser, with the browser's bar. */
function Behind({ browser, away }: { browser: Browser; away: boolean }) {
  const top = browser === "tablet" || browser === "other";
  return (
    <>
      <Line x={14} y={top ? 56 : 38} w={52} h={7} />
      {[0, 1].map((row) => [0, 1].map((col) => <rect key={`${row}${col}`} class="put-good" data-tint={row * 2 + col} x={14 + col * 52} y={(top ? 68 : 50) + row * 62} width="48" height="42" rx="9" />))}
      {[0, 1].map((row) => [0, 1].map((col) => <Line key={`l${row}${col}`} x={14 + col * 52} y={(top ? 117 : 99) + row * 62} w={col ? 26 : 34} />))}
      {away ? (
        <g>
          <rect class="put-bar" x="46" y="241" width="36" height="12" rx="6" />
          <Line x={53} y={247} w={22} />
        </g>
      ) : top ? (
        <g>
          <rect class="put-bar" x="12" y="23" width="84" height="18" rx="9" />
          <Line x={36} y={32} w={36} />
          <circle class="put-bar" cx="110" cy="32" r="9" />
          <At x={110} y={32}>
            {SHARE}
          </At>
        </g>
      ) : browser === "bar" ? (
        <g>
          <path class="put-bar" d="M3 208h122v49H3z" />
          <rect class="put-field" x="12" y="212" width="104" height="16" rx="8" />
          <Line x={46} y={220} w={36} />
          <At x={64} y={243} size={14}>
            {SHARE}
          </At>
          {[22, 43, 85, 106].map((x) => (
            <Line key={x} x={x - 4} y={243} w={8} />
          ))}
        </g>
      ) : (
        <g>
          <circle class="put-bar" cx="20.500" cy="240" r="8.500" />
          <rect class="put-bar" x="31.500" y="231.500" width="64" height="17" rx="8.500" />
          <circle class="put-bar" cx="107" cy="240" r="8.500" />
          <At x={40} y={240} size={11}>
            {browser === "menu" ? PAGE_MENU : PAGE_MENU_26}
          </At>
          <Line x={50} y={240} w={30} />
          <At x={107} y={240} size={browser === "menu" ? 11 : 12}>
            {browser === "menu" ? TABS : DOTS}
          </At>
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
const FOUR = [24, 51, 77.500, 104];
/** The head of the share sheet, from `y`: what's shared, the apps to send it to, and four things to do with it. */
const ShareHead = ({ y }: { y: number }) => (
  <>
    <Mark x={13} y={y} size={19} />
    <Line x={38} y={y + 5} w={46} />
    <Line x={38} y={y + 13} w={28} />
    {FOUR.slice(0, 3).map((x) => (
      <rect key={x} class="put-app" x={x - 9} y={y + 32} width="18" height="18" rx="5" />
    ))}
    {FOUR.map((x) => (
      <circle key={x} class="put-round" cx={x} cy={y + 75} r="9.500" />
    ))}
  </>
);

/** A menu's rows: a small mark and its words, `wide` as they are. */
const Rows = ({ x, rows }: { x: number; rows: readonly (readonly [y: number, wide: number])[] }) => (
  <>
    {rows.map(([y, wide]) => (
      <g key={y}>
        <Line x={x - 4} y={y} w={8} h={6} />
        <Line x={x + 11} y={y} w={wide} />
      </g>
    ))}
  </>
);
/** iOS 27: the page menu, Share its second. */
const PageMenu = () => (
  <>
    <rect class="put-menu" x="28" y="95" width="76" height="153" rx="12" />
    <Rows x={40} rows={[[105, 30], [135, 32], [148, 40], [166, 38], [178, 28], [190, 20], [202, 36], [220, 26], [238, 32]]} />
    <Line x={51} y={123} w={20} />
    <At x={40} y={123} size={13}>
      {SHARE}
    </At>
  </>
);
/** iOS 26: what's behind the three dots, Share its first. */
const MoreMenu = () => (
  <>
    <rect class="put-menu" x="41" y="150" width="77" height="98" rx="12" />
    <Rows x={53} rows={[[174, 32], [186, 38], [201, 30], [213, 44]]} />
    <Line x={64} y={162} w={20} />
    <At x={53} y={162} size={13}>
      {SHARE}
    </At>
    {[62, 98].map((x) => (
      <Line key={x} x={x - 6} y={233} w={12} h={8} />
    ))}
  </>
);

/** What the browser puts over the page at a step: its menu, the share sheet (short, then long), the last question, and then the home screen. */
function Over({ row, browser }: { row: Row; browser: Browser }) {
  const on = (rows: Row[]) => (rows.includes(row) ? "" : undefined);
  return (
    <>
      <g class="put-scene" data-on={on(["share"])}>
        <g class="put-up">
          {browser === "menu" ? <PageMenu /> : <MoreMenu />}
        </g>
      </g>
      <g class="put-scene" data-on={on(["fold", "home", "add"])}>
        <path class="put-shade" d="M3 3h122v254H3z" />
      </g>
      <g class="put-scene" data-on={on(["fold"])}>
        <g class="put-up">
          <rect class="put-menu" x="6" y="142" width="116" height="112" rx="15" />
          <ShareHead y={151} />
          <At x={104} y={226}>
            {FOLD}
          </At>
          {FOUR.map((x) => (
            <Line key={x} x={x - 8} y={242} w={16} h={3} />
          ))}
        </g>
      </g>
      <g class="put-scene" data-on={on(["home"])}>
        <g class="put-up">
          <path class="put-menu" d="M3 36a14 14 0 0 1 14-14h94a14 14 0 0 1 14 14v221H3z" />
          <ShareHead y={31} />
          <rect class="put-list" x="8" y="136" width="112" height="63" rx="9" />
          {[145, 160, 175, 190].map((y, n) => (
            <Line key={y} x={30} y={y} w={[46, 52, 40, 58][n]} />
          ))}
          {[145, 160, 175].map((y) => (
            <Line key={`d${y}`} x={14} y={y} w={8} h={6} />
          ))}
          <At x={18} y={190} size={14}>
            {ADD_TO}
          </At>
          <rect class="put-list" x="8" y="205" width="112" height="33" rx="9" />
          <Line x={30} y={214} w={24} />
          <Line x={30} y={229} w={30} />
        </g>
      </g>
      <g class="put-scene" data-on={on(["add"])}>
        <g class="put-up">
          <path class="put-menu" d="M3 36a14 14 0 0 1 14-14h94a14 14 0 0 1 14 14v221H3z" />
          <circle class="put-round" cx="19" cy="35" r="7" />
          <Line x={45} y={35} w={38} />
          <rect class="put-blue" x="93" y="28" width="26" height="14" rx="7" />
          <path class="put-tick" d="M102 35.500l3 3 6-6.500" />
          <rect class="put-list" x="3" y="50" width="122" height="27" rx="0" />
          <Mark x={9} y={54} size={19} />
          <Line x={34} y={59} w={34} h={5} />
          <Line x={34} y={69} w={62} h={3} />
          <rect class="put-list" x="3" y="87" width="122" height="19" rx="0" />
          <Line x={9} y={96.500} w={42} />
          <rect class="put-on" x="99" y="90.500" width="19" height="12" rx="6" />
          <circle class="put-knob" cx="112" cy="96.500" r="4.700" />
        </g>
      </g>
      <g class="put-scene" data-on={on(["open"])}>
        <path class="put-desk" d="M3 3h122v254H3z" />
        {[0, 1].map((r) => FOUR.map((x) => <rect key={`${r}${x}`} class="put-icon" x={x - 10} y={72 + r * 30} width="20" height="20" rx="6" />))}
        <rect class="put-dock" x="8" y="222" width="112" height="28" rx="12" />
        {FOUR.map((x) => (
          <rect key={x} class="put-icon" x={x - 10} y="226" width="20" height="20" rx="6" />
        ))}
        <g class="put-drop">
          <Mark x={14} y={132} size={20} />
        </g>
        <g class="put-news">
          <rect class="put-menu" x="8" y="22" width="112" height="34" rx="12" />
          <Mark x={15} y={30} size={18} />
          <Line x={39} y={34} w={42} />
          <Line x={39} y={43} w={62} />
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
      <g class="put-finger" data-dark={row === "open" ? "" : undefined} style={{ transform: `translate(${x}px, ${y}px)` }}>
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
