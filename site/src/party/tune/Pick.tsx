import { Check, Plus, Search, Shuffle, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import type { OurTheme } from "../../data/ourThemes";
import { REC, sleeveArt } from "../../data/records";
import { reduced } from "../../lib/motion";
import { shuffle } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import { artUrl } from "../../shared/songs";
import { useStore } from "../../store";
import "../../ui/base.css";
import { askApple, fold, loadFinder, startersFor, type Finder, type Found } from "./find";
import { under, useSaid } from "./letters";
import "./gather.css";
import { wholeOf } from "./whole";

/** songs to start from at a time */
const SEEDS = 6;
/** Apple is asked by itself once the typing has stopped this long, and only when ours have next to nothing */
const STILL_MS = 900;
const FEW = 3;
/** the colour of the little record beside a song, by its language */
const LABEL = ["#ff5fa2", "#31b9ff", "#ff8c42", "#e765f0", "#b072ff", "#22d3a6", "#8c86ff", "#ffb82e"];

type Props = {
  /** what it has to be, said to them: 你今年单曲循环最多的一首 */
  ask: ReactNode;
  theme: OurTheme;
  /** their own others: not twice */
  taken?: readonly number[];
  onPut: (f: Found) => void;
  /** where this screen's buttons go (the shell's foot on one phone, under it at a table of phones) */
  Act: ComponentType<{ children: ReactNode }>;
  /** another way on while nothing is chosen */
  other?: ReactNode;
};

/**
 * 一人一首: finding the one song to sneak in. A few to start from, a field that finds the rest the way a KTV
 * does (a title, a singer, or first letters), and Apple's search for what isn't among ours. No sound here:
 * whoever sits beside them would hear it.
 */
export function Picker({ ask, theme, taken = [], onPut, Act, other }: Props) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [finder, setFinder] = useState<Finder | null>(null);
  const [lost, setLost] = useState(false);
  const [q, setQ] = useState("");
  /** a Chinese keyboard is still spelling: these letters aren't what they'll ask for, and Apple isn't troubled with them */
  const [spelling, setSpelling] = useState(false);
  const [seeds, setSeeds] = useState<Found[]>([]);
  const [page, setPage] = useState(0);
  const [chosen, setChosen] = useState<Found | null>(null);
  /** they've been at the field, with a keyboard over half the screen: the page is held where that put it (.pk.is-up) */
  const [up, setUp] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  /* ---------- ours ---------- */

  useEffect(() => {
    let on = true;
    void Promise.all([loadFinder(), import("../../data/recordIds")]).then(
      ([f, { RECORD_IDS }]) => {
        if (!on) return;
        setFinder(f);
        setSeeds(startersFor(f, RECORD_IDS, theme.from, zh, shuffle));
        setPage(0);
      },
      () => on && setLost(true),
    );
    return () => {
      on = false;
    };
  }, [theme, zh]);
  const typed = useDeferredValue(q.trim());
  const hits = useMemo(() => (finder && typed ? finder.find(typed, 30) : []), [finder, typed]);

  /* ---------- and Apple's ---------- */

  const [apple, setApple] = useState<{ q: string; list: Found[] | null | "wait" }>({ q: "", list: [] });
  const asking = useRef<AbortController | null>(null);
  const askNow = (words: string) => {
    if (!words || (apple.q === words && apple.list !== null)) return;
    asking.current?.abort();
    const ctl = new AbortController();
    asking.current = ctl;
    setApple({ q: words, list: "wait" });
    void askApple(words, zh, finder?.simple ?? ((s) => s), ctl.signal).then(
      (list) => !ctl.signal.aborted && setApple({ q: words, list }),
      () => {},
    );
  };
  const askRef = useRef(askNow);
  askRef.current = askNow;
  // (found by its first letters, or by that very title: Apple isn't troubled for more unless they ask)
  const letters = zh && hits.length > 0 && /^(?:[a-z]{2,6}|[a-z](?:\s+[a-z])+)$/i.test(typed);
  const few = !spelling && typed.length > 1 && hits.length < FEW && !letters && !hits.some((h) => h.known && fold(h.t) === fold(typed)) && (!!finder || lost);
  useEffect(() => {
    if (!few) return;
    const id = window.setTimeout(() => askRef.current(typed), STILL_MS);
    return () => window.clearTimeout(id);
  }, [few, typed]);
  useEffect(() => () => asking.current?.abort(), []);
  const more = useMemo(() => {
    if (apple.q !== typed || !Array.isArray(apple.list)) return [];
    const have = new Set(hits.map((h) => `${h.t}|${h.a}`.toLowerCase()));
    const ids = new Set(hits.map((h) => h.id));
    return apple.list.filter((x) => !ids.has(x.id) && !have.has(`${x.t}|${x.a}`.toLowerCase())).slice(0, 20);
  }, [apple, typed, hits]);
  const waiting = apple.q === typed && apple.list === "wait";
  const refused = apple.q === typed && apple.list === null;
  const askedIt = apple.q === typed && Array.isArray(apple.list);

  const choose = (f: Found) => {
    field.current?.blur();
    sfx.tick(0.9);
    haptic(10);
    setChosen(f);
    setUp(false);
    top.current?.closest(".game-body, .net-body")?.scrollIntoView({ block: "start" });
  };
  const shown = seeds.slice(page * SEEDS, page * SEEDS + SEEDS);
  const row = (f: Found, i: number) => <Row key={f.id} f={f} i={i} zh={zh} taken={taken.includes(f.id)} onPick={() => choose(f)} />;

  if (chosen)
    return (
      <div className="pk is-chosen" ref={top}>
        <p className="pk-ask">{ask}</p>
        <Chosen f={chosen} zh={zh} />
        {/* (keys: or the list's own button stays where it is and the other goes after it) */}
        <Act key="again">
          <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={() => setChosen(null)}>
            {zh ? "换一首" : "Another one"}
          </button>
        </Act>
        <Act key="put">
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => {
              haptic([12, 30, 12]);
              onPut(chosen);
            }}
          >
            <Check size={20} aria-hidden="true" />
            {zh ? "放进去" : "Put it in"}
          </button>
        </Act>
      </div>
    );
  return (
    <div className={`pk ${up ? "is-up" : ""}`} ref={top}>
      <div className="pk-top">
        <p className="pk-ask">{ask}</p>
        <div className="field pk-field">
          <Search size={19} aria-hidden="true" />
          <input
            ref={field}
            type="search"
            inputMode="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value.slice(0, 80));
              setSpelling((e.nativeEvent as InputEvent).isComposing === true);
            }}
            onCompositionEnd={() => setSpelling(false)}
            onBlur={() => setSpelling(false)}
            onFocus={() => {
              // (a phone's keyboard takes half the screen: what it has to be and the field go to the top, what it finds has the rest)
              if (!matchMedia("(pointer: coarse)").matches || matchMedia("(orientation: landscape) and (max-height: 520px)").matches) return;
              setUp(true);
              window.setTimeout(() => top.current?.querySelector(".pk-ask")?.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" }), 280);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.currentTarget.blur();
              if (typed && !hits.length) askNow(typed);
            }}
            placeholder={zh ? "歌名、歌手，或首字母：qt" : "Song or singer"}
            aria-label={zh ? "找一首歌" : "Find a song"}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {q && (
            <button
              type="button"
              className="icon-btn"
              aria-label={zh ? "清空" : "Clear"}
              onClick={() => {
                setQ("");
                field.current?.focus();
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>
      <div className="pk-found">
        {!typed ? (
          <>
            <div className="pk-head">
              <h3>{zh ? "没想好？这些里挑一首" : "Nothing in mind? Start here"}</h3>
              {seeds.length > SEEDS && (
                <button type="button" className="pk-again" onClick={() => setPage((p) => ((p + 1) * SEEDS + SEEDS <= seeds.length ? p + 1 : 0))}>
                  <Shuffle size={16} aria-hidden="true" />
                  {zh ? "换一批" : "More"}
                </button>
              )}
            </div>
            <ul className="pk-list" key={page}>
              {shown.length ? shown.map(row) : !lost && Array.from({ length: SEEDS }, (_, i) => <li key={i} className="pk-blank" aria-hidden="true" />)}
            </ul>
            {lost && <p className="pk-say">{zh ? "网断了，歌单没加载出来" : "No connection: the songs didn't load"}</p>}
          </>
        ) : (
          <>
            {hits.length > 0 && <ul className="pk-list is-typed">{hits.map(row)}</ul>}
            {more.length > 0 && (
              <>
                <div className="pk-head">
                  <h3>{zh ? "Apple Music 上还有" : "Also on Apple Music"}</h3>
                </div>
                <ul className="pk-list">{more.map(row)}</ul>
              </>
            )}
            {waiting && <p className="pk-say" role="status">{zh ? "去 Apple Music 找…" : "Asking Apple Music…"}</p>}
            {refused && <p className="pk-say" role="status">{zh ? "Apple 这会儿忙不过来，等几秒再找一次" : "Apple is busy. Try again in a few seconds"}</p>}
            {askedIt && !more.length && !hits.length && <p className="pk-say" role="status">{zh ? "没找到。换个写法，或者只写歌名" : "Not found. Try the title alone"}</p>}
            {spelling && !hits.length && !more.length && <p className="pk-say">{zh ? "选好字，马上就找" : "Pick the word, and we'll look"}</p>}
            {!waiting && !askedIt && !spelling && typed.length > 1 && (finder || lost) && !letters && (
              <button type="button" className="pk-apple" onClick={() => askNow(typed)}>
                <Search size={17} aria-hidden="true" />
                <span>{zh ? `去 Apple Music 找「${typed}」` : `Look on Apple Music for “${typed}”`}</span>
              </button>
            )}
          </>
        )}
      </div>
      {other && <Act key="other">{other}</Act>}
    </div>
  );
}

function Row({ f, i, zh, taken, onPick }: { f: Found; i: number; zh: boolean; taken: boolean; onPick: () => void }) {
  const said = useSaid()(f.id, f.t);
  const art = f.row ? artUrl(f.row[7], 100) : "";
  return (
    <li style={{ ["--i" as string]: Math.min(i, 8) } as CSSProperties}>
      <button type="button" className="pk-row" disabled={taken} onClick={onPick}>
        {art ? <img className="pk-art" src={art} alt="" loading="lazy" /> : <span className="pk-art pk-wax" style={{ ["--c" as string]: LABEL[f.l] ?? LABEL[7] } as CSSProperties} aria-hidden="true" />}
        <span className="pk-words">
          <strong>{said.t}</strong>
          <small>
            {under(said, zh ? f.a : f.ae)}
            {f.y && !f.row ? <span className="tabular"> · {f.y}</span> : null}
          </small>
        </span>
        <span className="pk-plus" aria-hidden="true">
          {taken ? <Check size={18} /> : <Plus size={18} />}
        </span>
      </button>
    </li>
  );
}

/** The one they've chosen, in its cover, before it goes in. */
export function Chosen({ f, zh }: { f: Found; zh: boolean }) {
  const said = useSaid()(f.id, f.t);
  const [art, setArt] = useState(f.row ? artUrl(f.row[7], 600) : "");
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let on = true;
    void wholeOf([f]).then(
      ([s]) => on && s && setArt(artUrl(s.art, 600)),
      () => {},
    );
    return () => {
      on = false;
    };
  }, [f]);
  return (
    <div className="pk-one">
      <span className="pk-sleeve">
        <span className="pk-disc" aria-hidden="true">
          <img src="/art/v1/deck/vinyl.webp" alt="" draggable={false} />
        </span>
        <span className="pk-cover">{art && !bad ? <img src={art} alt="" draggable={false} onError={() => setBad(true)} /> : <img className="is-toy" src={sleeveArt(REC.ours)} alt="" draggable={false} />}</span>
      </span>
      <strong>{said.t}</strong>
      <small>{under(said, zh ? f.a : f.ae)}</small>
    </div>
  );
}
