import { ChartLine, Coins, ReceiptText, RefreshCw, Send, WifiOff } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { play } from "../lib/motion";
import { haptic, sfx } from "../lib/sfx";
import { Tick } from "../lib/tick";
import { useStore } from "../store";
import { Arrange } from "./Arrange";
import { convert, CURRENCIES, CURRENCY_BY_CODE, DEFAULT_CODES, isCode, sizeClass, useRates, type Code } from "./fx";
import { Keypad } from "./Keypad";
import { bill, NONE, type Extras } from "./notes/extras";
import { paintNote } from "./notes/note";
import { TillSheet } from "./notes/Till";
import { Trend, trendTitle, TrendSheet } from "./notes/Trend";
import { money, nameOf, rateText, saidAs } from "./notes/words";
import { updatedText } from "./RateStatus";
import { Roll } from "./Roll";
import { ShareSheet } from "./ShareSheet";
import { prettySum, pressKey, sumOf, TOP, type Key } from "./sum";

const CODES_KEY = "changle.fx.codes";
const BASE_KEY = "changle.fx.base";

function stored<T>(key: string, read: (raw: unknown) => T | null, fallback: T): T {
  try {
    return read(JSON.parse(localStorage.getItem(key) ?? "null")) ?? fallback;
  } catch {
    return fallback;
  }
}
const keep = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* a private window keeps nothing */
  }
};

/** An amount as the keypad would have typed it: no commas, no zeros at the end of the cents. */
const typedAs = (v: number, code: Code) => (Number.isFinite(v) && v > 0 ? String(Number(v.toFixed(CURRENCY_BY_CODE[code].decimals))) : "");

/** What a link sent round carries: ?a=100&f=CAD&c=CAD,CNY */
function readLink(q: string) {
  const p = new URLSearchParams(q);
  const codes = [...new Set((p.get("c") ?? "").split(","))].filter(isCode);
  const from = p.get("f");
  const amount = p.get("a") ?? "";
  return isCode(from) && /^\d{1,12}(\.\d{1,2})?$/.test(amount) ? { from, amount, codes: codes.includes(from) ? codes : [from, ...codes] } : null;
}

/** a computer's page has the room for the year beside the keypad, so it needs no opening */
const ROOMY = "(min-width: 900px) and (min-height: 890px)";
function useRoomy() {
  const [roomy, setRoomy] = useState(() => window.matchMedia(ROOMY).matches);
  useEffect(() => {
    const m = window.matchMedia(ROOMY);
    const on = () => setRoomy(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return roomy;
}

/** the refresh arrow goes round once in this long, in ms */
const TURN = 900;

const ORDER: Key[] = ["1", "2", "3", "back", "4", "5", "6", "×", "7", "8", "9", "+", ".", "0", "00", "clear"];

/**
 * 汇率: a strip of toy banknotes, and a keypad under the thumb. The note that glows is the one typed in;
 * every other shows the same money in its own. Tap another and it takes over.
 */
export function Currency({ q = "" }: { q?: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const fx = useRates();
  const link = useMemo(() => readLink(q), [q]);

  const [codes, setCodes] = useState<Code[]>(() => (link && link.codes.length > 1 ? link.codes : stored(CODES_KEY, (raw) => (Array.isArray(raw) && raw.some(isCode) ? [...new Set(raw.filter(isCode))] : null), DEFAULT_CODES)));
  const [base, setBase] = useState<{ code: Code; text: string }>(() =>
    link
      ? { code: link.from, text: link.amount }
      : stored(
          BASE_KEY,
          (raw) => {
            const b = raw as { code?: unknown; text?: unknown } | null;
            const text = typeof b?.text === "string" ? b.text.replace(/[^\d.+×]/g, "").slice(0, 120) : null;
            return isCode(b?.code) && text !== null && sumOf(text) <= TOP ? { code: b.code, text } : null;
          },
          { code: "CAD", text: "100" },
        ),
  );
  // (someone else's sum and currencies are shown, not kept, until something is changed here)
  const theirs = useRef(!!link);
  useEffect(() => {
    if (theirs.current) return;
    keep(CODES_KEY, codes);
    keep(BASE_KEY, base);
  }, [codes, base]);
  const touch = () => {
    theirs.current = false;
  };

  /** the number on show isn't typed yet: the next digit starts a new one */
  const [fresh, setFresh] = useState(true);
  const [extras, setExtras] = useState<Extras>(NONE);
  const [sheet, setSheet] = useState<"till" | "trend" | "list" | "share" | null>(null);

  // the note typed in must be one of those on show
  const on = codes.includes(base.code) ? base.code : codes[0];
  const text = base.text;
  const price = sumOf(text);
  const paid = on === "CAD" ? bill(price, extras) : bill(price, NONE);
  const amount = paid.total;
  const worth = useCallback((code: Code) => (code === on ? amount : fx.rates ? convert(fx.rates, amount, on, code) : NaN), [amount, fx.rates, on]);
  const sum = /[+×]/.test(text);
  const more = extras.tax || extras.tip ? on === "CAD" : false;

  const type = (key: Key) => {
    touch();
    setBase({ code: on, text: pressKey(text, key, { fresh, decimals: CURRENCY_BY_CODE[on].decimals }) });
    setFresh(false);
  };
  /** Another note takes over with what it shows, so nothing on the page moves. */
  const pick = (code: Code) => {
    if (code === on) return;
    touch();
    setBase({ code, text: typedAs(worth(code), code) || text });
    setExtras(NONE);
    setFresh(true);
    haptic(8);
    sfx.pop();
  };

  // the arrow keys go from note to note, as with a list of choices
  const strip = useRef<HTMLDivElement>(null);
  const walk = (e: React.KeyboardEvent) => {
    const by = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const next = codes[(codes.indexOf(on) + by + codes.length) % codes.length];
    pick(next);
    strip.current?.querySelector<HTMLElement>(`[data-code="${next}"]`)?.focus();
  };

  const digits = CURRENCY_BY_CODE[on].decimals;
  const shown = (code: Code) => (code === on ? (sum || more ? money(price, code) : prettySum(text) || "0") : money(worth(code), code));
  // every figure is the same size: what the longest of them has room for beside the names (tools-day.css; an older browser goes by the class)
  const longest = codes.map(shown).reduce((a, b) => (b.length > a.length ? b : a), "");
  const size = sizeClass(longest, [9, 12]);
  const names = zh ? Math.max(...codes.map((c) => nameOf(c, lang).length)) : 2.8;
  const under = (code: Code) => {
    if (code === on) {
      if (more) return `${zh ? "加上税和小费，实付" : "With tax and tip:"} ${money(amount, code)}`;
      return sum ? prettySum(text) : saidAs(amount, lang);
    }
    const said = saidAs(worth(code), lang);
    return said || (fx.rates ? `1 ${zh ? nameOf(on, lang) : on} = ${rateText(convert(fx.rates, 1, on, code))}` : "");
  };

  const roomy = useRoomy();
  const spinner = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!fx.loading) return;
    const turn = play(spinner.current, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: TURN, iterations: Infinity });
    // (it finishes the turn it's in, rather than jump back)
    return () => turn?.effect?.updateTiming({ iterations: Math.ceil((Number(turn.currentTime) || 1) / TURN) });
  }, [fx.loading]);

  const url = (from: string) => `https://changle.ca/tools/currency?a=${typedAs(amount, on) || "0"}&f=${on}&c=${codes.join(",")}&from=${from}`;
  const lines = codes.map((code) => ({ code, name: nameOf(code, lang), amount: code === on ? money(amount, code) : money(worth(code), code), on: code === on }));
  const missing = CURRENCIES.filter((c) => !codes.includes(c.code));

  return (
    <section className="cash" aria-labelledby="cash-title">
      <h2 id="cash-title" className="ui-visually-hidden">
        {zh ? "汇率换算" : "Currency converter"}
      </h2>
      <div className="cash-now">
        <button type="button" className={`cash-fresh ${fx.error ? "is-off" : ""}`} onClick={fx.refresh}>
          {fx.error ? <WifiOff size={16} aria-hidden="true" /> : <span className="live-dot" aria-hidden="true" />}
          <span role="status">
            {fx.error
              ? fx.at
                ? zh
                  ? `没连上，用的是${updatedText(fx.at, lang).replace("更新", "")}的汇率`
                  : `Offline. Rates ${updatedText(fx.at, lang).replace("Updated ", "from ")}`
                : zh
                  ? "没连上，检查一下网络"
                  : "Couldn't connect. Check your connection"
              : fx.at
                ? updatedText(fx.at, lang)
                : zh
                  ? "正在取汇率"
                  : "Getting the rates"}
          </span>
          <span className="ui-visually-hidden">{zh ? "，刷新汇率" : ", refresh the rates"}</span>
          <RefreshCw ref={spinner} size={15} aria-hidden="true" />
        </button>
        {!fx.error && <span className="cash-mid">{zh ? "市场中间价，银行会差一点" : "Mid-market. Banks differ a little"}</span>}
      </div>

      <div className="notes" data-copy-off="" ref={strip} role="radiogroup" aria-label={zh ? "在哪种钱里输入" : "Which currency to type in"} style={{ ["--n" as string]: codes.length, ["--len" as string]: longest.length || 1, ["--who" as string]: names }} onKeyDown={walk}>
        {codes.map((code) => (
          <button key={code} type="button" role="radio" aria-checked={code === on} data-code={code} tabIndex={code === on ? 0 : -1} className={`note ${code === on ? "is-on" : ""}`} onClick={() => pick(code)}>
            <Paper code={code} />
            <span className="note-who">
              <b>{zh ? nameOf(code, lang) : code}</b>
              <small>{zh ? code : nameOf(code, lang)}</small>
            </span>
            <span className="note-sum">
              <span className={`note-figure tabular ${size}`}>
                {code === on ? shown(code) : shown(code) ? <Roll text={shown(code)} /> : fx.error ? "—" : <span className="note-wait" />}
                {code === on && <i className={`note-caret ${fresh ? "" : "is-typing"}`} aria-hidden="true" />}
              </span>
              {under(code) && <small className="tabular">{under(code)}</small>}
            </span>
            <Tick />
          </button>
        ))}
      </div>

      <div className="day-dock">
        <div className="day-tools">
          <button
            type="button"
            className={`day-tool ${more ? "is-lit" : ""}`}
            onClick={() => {
              pick("CAD");
              setSheet("till");
            }}
            disabled={!codes.includes("CAD")}
          >
            <ReceiptText size={22} aria-hidden="true" />
            {zh ? "税和小费" : "Tax & tip"}
          </button>
          {!roomy && (
            <button type="button" className="day-tool" onClick={() => setSheet("trend")}>
              <ChartLine size={22} aria-hidden="true" />
              {zh ? "走势" : "Trend"}
            </button>
          )}
          <button type="button" className="day-tool" onClick={() => setSheet("list")}>
            <Coins size={22} aria-hidden="true" />
            {zh ? "货币" : "Currencies"}
          </button>
          <button type="button" className="day-tool" onClick={() => setSheet("share")} disabled={!fx.rates}>
            <Send size={22} aria-hidden="true" />
            {zh ? "分享" : "Share"}
          </button>
        </div>
        <Keypad keys={ORDER} lang={lang} onKey={type} off={digits ? undefined : ["."]} />
        {roomy && (
          <section className="cash-year" aria-labelledby="year-title">
            <h3 id="year-title" className="ui-visually-hidden">
              {trendTitle(on, lang)}
            </h3>
            <Trend open brief lang={lang} from={on} others={codes.filter((c) => c !== on)} rates={fx.rates} />
          </section>
        )}
      </div>

      <TillSheet open={sheet === "till"} onClose={() => setSheet(null)} lang={lang} price={price} extras={extras} onChange={setExtras} also={codes.find((c) => c !== "CAD") ?? "CNY"} rates={fx.rates} />
      <TrendSheet open={sheet === "trend"} onClose={() => setSheet(null)} lang={lang} from={on} others={codes.filter((c) => c !== on)} rates={fx.rates} />
      <Arrange
        open={sheet === "list"}
        onClose={() => setSheet(null)}
        lang={lang}
        title={zh ? "货币" : "Currencies"}
        kept={codes.map((c) => ({ id: c, name: nameOf(c, lang), hint: c }))}
        more={missing.map((c) => ({ id: c.code, name: c[lang], other: c.code, find: `${c.code} ${c.zh} ${c.en}` }))}
        full={!missing.length}
        onOrder={(ids) => {
          touch();
          setCodes(ids.filter(isCode));
        }}
        onRemove={(id) => {
          const left = codes.filter((c) => c !== id);
          if (!left.length) return;
          if (id === on) pick(left[0]);
          touch();
          setCodes(left);
        }}
        onAdd={(id) => {
          if (!isCode(id)) return;
          touch();
          setCodes([...codes, id]);
        }}
        words={{
          hint: zh ? "按住左边拖动换顺序。" : "Hold the grip to reorder.",
          add: zh ? "加货币" : "Add a currency",
          find: zh ? "找货币" : "Find a currency",
          none: zh ? "没有这种货币" : "No such currency",
          full: zh ? "都加上了" : "They're all here",
        }}
      />
      <ShareSheet
        open={sheet === "share"}
        onClose={() => setSheet(null)}
        lang={lang}
        tool="currency"
        title={zh ? "发给朋友" : "Send it to a friend"}
        text={[...lines.map((l) => `${l.amount} ${l.name}`), url("friend")].join("\n")}
        make={async () => (await import("./notes/poster")).cashPoster({ lang, lines, at: fx.at, link: url("poster") })}
      />
    </section>
  );
}

/** The banknote behind the words, drawn once for its size. */
function Paper({ code }: { code: Code }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-display");
    let was = "";
    const draw = () => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      const size = `${w} ${h}`;
      if (!w || !h) return;
      was = size;
      const k = Math.min(3, window.devicePixelRatio || 1);
      el.width = Math.round(w * k);
      el.height = Math.round(h * k);
      const ctx = el.getContext("2d");
      if (!ctx) return;
      ctx.scale(k, k);
      paintNote(ctx, w, h, code, font);
    };
    draw();
    // (the coin's sign once more, when its typeface has arrived)
    void document.fonts?.load(`700 20px "Unbounded Variable"`).then(draw, () => {});
    const watch = new ResizeObserver(() => `${el.clientWidth} ${el.clientHeight}` !== was && draw());
    watch.observe(el);
    return () => watch.disconnect();
  }, [code]);
  return <canvas ref={canvas} aria-hidden="true" />;
}
