import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { DECK_GROUPS, inSeason, wordsOf, type DeckGroup, type HeadsDeck } from "../../data/postit";
import type { T } from "../../i18n";
import { landing } from "../../lib/flight";
import { EASE, play, reduced } from "../../lib/motion";
import { Tick } from "../../lib/tick";
import { Tabs } from "../../ui/Tabs";
import { deckArt, padArt, padOf, warm } from "./art";
import { BUZZ, buzz, paper } from "./feel";
import { freshIn } from "./words";
import "./shelf.css";

type Place = DeckGroup | "season";
const SEASON: T = { zh: "当季", en: "Now" };
const MINE: T = { zh: "自己写", en: "Ours" };

/** How big a name can be written across a pad: hundredths of the pad's width for each letter. */
function nameSize(text: string) {
  const han = /[㐀-鿿]/.test(text);
  // (what people call their own may be long: past five it goes on two lines)
  const long = [...text].length;
  if (han) return Math.min(21, 68 / (long > 5 ? Math.ceil(long / 2) : long));
  const words = text.split(" ");
  const longest = Math.max(...words.map((w) => w.length));
  return Math.min(16, 70 / (longest * 0.58), words.length > 2 ? 12 : 16);
}

/**
 * The decks, as pads of paper standing in a row: swipe through them, the one in the middle is what will
 * be played. Each is written on in marker pen, its figure in front. The browser does the swiping (its
 * own momentum and snapping); this only leans the pads as they go by, and ticks for each one passed.
 */
export function Shelf({ decks, value, onPick, zh, family, day, fresh = true, mine }: { decks: HeadsDeck[]; value: string; onPick: (id: string) => void; zh: boolean; family: boolean; day: string; /** say how many words haven't come up on this phone tonight */ fresh?: boolean; /** decks written on this phone: what to say under one, and what a tap on it does (own.ts) */ mine?: { says: (id: string) => ReactNode; open: (id: string) => void } }) {
  const lang = zh ? "zh" : "en";
  const track = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLButtonElement | null)[]>([]);
  const mids = useRef<number[]>([]);
  const at = useRef(Math.max(0, decks.findIndex((d) => d.id === value)));
  /** scrolling to a pad that was asked for: the ones on the way only tick */
  const aim = useRef<number | null>(null);
  const raf = useRef(0);
  const placeOf = useCallback((d: HeadsDeck): Place => (inSeason(d, day) ? "season" : d.group), [day]);
  const places = useMemo(() => {
    const has = (p: Place) => decks.some((d) => placeOf(d) === p);
    return [...(has("season") ? [{ id: "season" as Place, name: SEASON }] : []), ...DECK_GROUPS, ...(has("own") ? [{ id: "own" as Place, name: MINE }] : [])];
  }, [decks, placeOf]);
  const deck = decks.find((d) => d.id === value) ?? decks[0];
  const pick = useRef(onPick);
  pick.current = onPick;

  /** The figures of these pads, on their way here before anybody sees them. */
  const bring = useCallback((...ns: number[]) => warm(...ns.filter((n) => decks[n]).map((n) => deckArt(decks[n].id))), [decks]);

  const lean = useCallback(() => {
    const el = track.current;
    if (!el || !mids.current.length) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    const stepW = mids.current.length > 1 ? mids.current[1] - mids.current[0] : el.clientWidth;
    let near = 0;
    mids.current.forEach((m, i) => {
      const d = (m - mid) / stepW;
      if (Math.abs(d) < Math.abs((mids.current[near] - mid) / stepW)) near = i;
      const card = slots.current[i]?.firstElementChild as HTMLElement | null;
      if (!card || Math.abs(d) > 2.5) return;
      const a = Math.max(-1.5, Math.min(1.5, d));
      const far = Math.abs(a);
      // (as if seen from 900px and pushed 110px back, but said as a size: Linux's WebKit draws a pad that is
      // only pushed back as big as before, and lower)
      const eye = 900 + far * 110;
      card.style.transform = reduced() ? `scale(${1 - far * 0.12})` : `scale(${900 / eye}) perspective(${eye}px) translate(${-a * 15}%, ${far * 2}%) rotateY(${-a * 26}deg)`;
      card.style.opacity = String(1 - Math.min(1, far) * 0.42);
      const figure = card.lastElementChild as HTMLElement | null;
      if (figure && !reduced()) figure.style.transform = `translate(${a * -9}%, ${far * 5}%) scale(${1 - far * 0.1})`;
    });
    if (near !== at.current) {
      paper.slide(near > at.current ? 1 : -1);
      buzz(BUZZ.notch);
      at.current = near;
      if (aim.current === null) pick.current(decks[near].id);
      bring(near - 2, near - 1, near + 1, near + 2);
    }
    if (aim.current !== null && Math.abs(mids.current[aim.current] - mid) < 2) aim.current = null;
  }, [decks, bring]);

  /** `told`: whoever holds the shelf asked for it themselves, and isn't told it was picked. */
  const goTo = useCallback((i: number, smooth = true, told = false) => {
    const el = track.current;
    if (!el || mids.current[i] === undefined) return;
    const to = (n: number, behavior: ScrollBehavior) => el.scrollTo({ left: mids.current[n] - el.clientWidth / 2, behavior });
    if (!smooth) {
      at.current = i;
      return to(i, "instant");
    }
    aim.current = i;
    if (!told) pick.current(decks[i].id);
    if (reduced()) return to(i, "instant");
    const off = i - at.current;
    if (Math.abs(off) <= 4) return to(i, "smooth");
    // (a long way along, an iPhone has nothing painted, neither on the way nor there: from two pads off it has)
    bring(i - 2, i - 1, i, i + 1, i + 2);
    to(i - Math.sign(off) * 2, "instant");
    lean();
    requestAnimationFrame(() => aim.current === i && to(i, "smooth"));
  }, [decks, lean, bring]);

  // where each pad stands, and the chosen one in the middle: at first, and whenever the screen changes size
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      mids.current = slots.current.slice(0, decks.length).map((s) => (s ? s.offsetLeft + s.offsetWidth / 2 : 0));
      // (on its way to a pad: that one, and not the one it was passing)
      goTo(aim.current ?? at.current, false);
      lean();
    };
    aim.current = null;
    at.current = Math.max(0, decks.findIndex((d) => d.id === value));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // (a pick made by swiping must not scroll again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decks, goTo, lean]);
  // another way to play has its own pad to begin with (Postit.tsx): the shelf goes there
  useEffect(() => {
    const i = decks.findIndex((d) => d.id === value);
    if (i >= 0 && i !== (aim.current ?? at.current)) goTo(i, true, true);
  }, [value, decks, goTo]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // every kind of deck is one tap away: its first pad, and the two before it that go by, are here by then
  useEffect(() => {
    const id = window.setTimeout(() => bring(...places.map((g) => decks.findIndex((d) => placeOf(d) === g.id)).flatMap((n) => [n, n - 1, n - 2])), 1500);
    return () => window.clearTimeout(id);
  }, [decks, places, placeOf, bring]);

  // it comes over from the home page's table, like every game's toy (games/GameToy.tsx)
  useLayoutEffect(() => {
    const from = landing();
    const slot = slots.current[at.current];
    if (!from || !slot) return;
    const to = slot.getBoundingClientRect();
    play(slot, [{ transform: `translate(${from.left + from.width / 2 - (to.left + to.width / 2)}px, ${from.top + from.height / 2 - (to.top + to.height / 2)}px) scale(${Math.min(1.4, from.width / to.width)})` }, { transform: "none" }], { duration: 520, easing: EASE.settle });
  }, []);

  const hop = (slot: HTMLElement | null) => {
    const figure = slot?.firstElementChild?.lastElementChild;
    play(figure, [{ translate: "0 0" }, { translate: "0 -9%", rotate: "-4deg", offset: 0.35 }, { translate: "0 0", rotate: "2deg", offset: 0.7 }, { translate: "0 0" }], { duration: 420, easing: "ease-out" });
    paper.stick();
    buzz(BUZZ.tick);
  };

  const key = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? decks.length - 1 : at.current + step;
    if ((!step && e.key !== "Home" && e.key !== "End") || !decks[to]) return;
    e.preventDefault();
    goTo(to);
    slots.current[to]?.focus({ preventScroll: true });
  };

  const total = wordsOf(deck, family).length;
  const left = fresh ? freshIn(deck, family) : total;
  const i = decks.indexOf(deck);
  return (
    <section className="pi-shelf" aria-label={zh ? "猜什么" : "Guess what"}>
      <div className="pi-shelf-tabs">
        <Tabs
          variant="segmented"
          label={zh ? "词库分类" : "Kinds of deck"}
          value={placeOf(deck)}
          onChange={(g) => {
            const to = decks.findIndex((d) => placeOf(d) === g);
            if (to >= 0) goTo(to);
          }}
          items={places.map((g) => ({
            key: g.id,
            label: (
              <>
                {g.name[lang]}
                <Tick />
              </>
            ),
          }))}
        />
      </div>
      <div className="pi-shelf-row side-picture">
        <button type="button" className="pi-shelf-arrow is-prev" aria-label={zh ? "上一本" : "Previous"} disabled={i <= 0} onClick={() => goTo(i - 1)}>
          <ChevronLeft aria-hidden="true" />
          <Tick />
        </button>
        <div
          className="pi-shelf-track"
          ref={track}
          role="radiogroup"
          aria-label={zh ? "猜什么" : "Guess what"}
          onKeyDown={key}
          onPointerDown={() => {
            // (caught on its way: the pad under the finger, or whichever it's pushed on to, and not the one it was going to)
            if (aim.current !== null) pick.current(decks[at.current].id);
            aim.current = null;
          }}
          onScroll={() => {
            cancelAnimationFrame(raf.current);
            raf.current = requestAnimationFrame(lean);
          }}
        >
          {decks.map((d, n) => {
            const on = d.id === deck.id;
            const color = padOf(d.id);
            const count = wordsOf(d, family).length;
            return (
              <button
                key={d.id}
                ref={(el) => {
                  slots.current[n] = el;
                }}
                type="button"
                role="radio"
                className="pi-shelf-slot"
                aria-checked={on}
                aria-label={count ? `${d.name[lang]} (${zh ? `${count} 个词` : `${count} words`})` : d.name[lang]}
                tabIndex={on ? 0 : -1}
                onClick={(e) => (n !== at.current ? goTo(n) : d.group === "own" && mine ? mine.open(d.id) : hop(e.currentTarget))}
              >
                <span className="pi-shelf-pad">
                  <img src={padArt(color)} alt="" width={480} height={480} decoding={Math.abs(n - i) < 2 ? "sync" : "async"} draggable={false} />
                  <span className="pi-shelf-name" style={{ "--n": nameSize(d.name[lang]) } as CSSProperties}>
                    <span lang={zh ? "zh-CN" : "en"}>{d.name[lang]}</span>
                    {d.name.zh !== d.name.en && <small lang={zh ? "en" : "zh-CN"}>{d.name[zh ? "en" : "zh"]}</small>}
                  </span>
                  {placeOf(d) === "season" && <span className="pi-shelf-tag">{zh ? "当季限定" : "This season"}</span>}
                  <img className="pi-shelf-figure" src={deckArt(d.id)} alt="" width={480} height={480} decoding={Math.abs(n - i) < 2 ? "sync" : "async"} loading={Math.abs(n - i) > 3 ? "lazy" : undefined} draggable={false} />
                </span>
                <Tick />
              </button>
            );
          })}
        </div>
        <button type="button" className="pi-shelf-arrow is-next" aria-label={zh ? "下一本" : "Next"} disabled={i >= decks.length - 1} onClick={() => goTo(i + 1)}>
          <ChevronRight aria-hidden="true" />
          <Tick />
        </button>
      </div>
      <p className={`pi-shelf-says ${deck.group === "own" ? "is-own" : ""}`} key={deck.id}>
        {total > 0 && <strong>{left < total ? (zh ? `还有 ${left} 个新词` : `${left} new words left`) : zh ? `${total} 个词` : `${total} words`}</strong>}
        {deck.group === "own" && mine ? mine.says(deck.id) : <span>{wordsOf(deck, family).slice(0, 3).map((w) => w[lang]).join(zh ? "、" : ", ")}…</span>}
      </p>
    </section>
  );
}
