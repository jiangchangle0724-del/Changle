import { ChevronLeft, Crown, Dices, Drama, PenLine, RefreshCw, Stamp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { danceById, DANCERS, danceText, type Dance } from "../../data/kingDance";
import { HEAT_NAMES, HEATS, OWN_MAX, ownText, type Heat } from "../../data/kingKit";
import { RACERS, showText, type Show } from "../../data/kingPlay";
import type { Lang } from "../../i18n";
import type { KingOffer } from "../../shared/protocol";
import { Art } from "../../ui/Art";
import { reduced } from "../../lib/anim";
import { haptic } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { usePenaltyText } from "../../store";
import { coverOf, DanceMark } from "./DanceSheet";
import { Edict, Numbers, OrderWords, Origin, plainWords } from "./Edict";
import { FateMark } from "./Fate";
import { PlayMark } from "./play/Played";
import { ShowSheet } from "./play/ShowSheet";
import { playCoin } from "./sound";

export type Offer = KingOffer;
export type Given = { id: string; nums: number[] } | { own: string; nums: number[] } | { dance: string; nums: number[]; all?: true } | { show: Show; nums: number[]; all?: true };

/** One, two or three little chilis. */
function Chilis({ n }: { n: Heat }) {
  return (
    <svg className={`kg-chili is-${n}`} viewBox={`0 0 ${8.5 * n + 7.5} 16`} height="16" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${i * 8.5} 0)`} fill="none" strokeLinecap="round">
          <path d="M9.1 4.5c1.9-.7 4.3.1 4.5 2.3.4 3.9-4.2 8.3-11.2 7.7-.6-.1-.7-.8-.1-1 3.2-.9 4.6-2.9 5-5.4.2-1.6.6-3.1 1.8-3.6z" fill="currentColor" />
          <path d="M10.7 6.2c.9-.1 1.5.3 1.7 1.1" stroke="#fff" strokeOpacity="0.6" />
          <path className="kg-stem" d="M11 4.6c-.1-1.2.3-2.1 1.3-2.8" strokeWidth="1.7" />
        </g>
      ))}
    </svg>
  );
}

/**
 * What a king does with a crown: picks one of three orders (or gives his own, or puts on a show: play/ShowSheet.tsx), calls
 * the numbers, and brings the seal down. The panel is the page's; its buttons go in the dock through `dock`.
 */
export function Choose({
  offer,
  count,
  heat,
  lang,
  hotter,
  onHeat,
  onMore,
  onGive,
  dock,
}: {
  offer: Offer[];
  /** numbers 1 to this can be called */
  count: number;
  heat: Heat;
  lang: Lang;
  /** the heat can be changed (not at a family table) */
  hotter: boolean;
  onHeat: (h: Heat) => void;
  onMore: () => void;
  onGive: (g: Given) => void;
  dock: (buttons: ReactNode) => ReactNode;
}) {
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const [pick, setPick] = useState<Offer | "own" | Dance | Show | null>(null);
  const [shows, setShows] = useState(false);
  /** a dance or a race for the whole table */
  const [all, setAll] = useState(false);
  const [own, setOwn] = useState("");
  const [nums, setNums] = useState<number[]>([]);
  const offered = offer.map((o) => o.id).join();
  // three new ones: whatever was half chosen goes
  useEffect(() => {
    setPick((p) => (p && p !== "own" && "text" in p ? null : p));
    setNums((n) => (pick && (pick === "own" || !("text" in pick)) ? n : []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offered]);

  // (a hand still drumming when the orders come up doesn't pick one)
  const came = useRef(performance.now());
  const early = () => performance.now() - came.current < 500;

  const isOwn = pick === "own";
  const dance = pick && pick !== "own" && "kind" in pick ? pick : null;
  const show = pick && pick !== "own" && "game" in pick ? pick : null;
  const order = pick && pick !== "own" && "text" in pick ? pick : null;
  /** as many as he likes, up to `want` */
  const free = isOwn || !!dance || !!show;
  const want = isOwn ? Math.min(3, count) : dance ? Math.min(DANCERS, count) : show ? Math.min(show.game === "draw" ? 2 : RACERS, count) : order ? order.people : 0;
  const full = free ? all || nums.length >= 1 : !!order && (order.all ? true : nums.length === want);
  const start = (d: Dance | Show, everyone = false) => {
    setPick(d);
    setNums([]);
    setAll(everyone);
  };
  const tap = (n: number) => {
    setAll(false);
    setNums((now) => {
      const i = now.indexOf(n);
      if (i >= 0) {
        playCoin(i, true);
        return now.filter((x) => x !== n);
      }
      // full: the last one gives way
      const next = now.length >= want ? [...now.slice(0, want - 1), n] : [...now, n];
      playCoin(next.length - 1);
      return next;
    });
  };
  const any = () => {
    const everyone = Array.from({ length: count }, (_, i) => i + 1);
    for (let i = everyone.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [everyone[i], everyone[j]] = [everyone[j], everyone[i]];
    }
    const k = free ? nums.length || (dance && dance.for !== "all" ? Math.min(dance.for, want) : dance ? Math.min(3, want) : show?.game === "tune" ? Math.min(2, want) : 1) : want;
    setAll(false);
    setNums(everyone.slice(0, k));
    playCoin(2);
  };
  const back = () => {
    setPick(null);
    setNums([]);
    setAll(false);
  };
  const give = () => {
    if (!full) return;
    afterTap(() => onGive(isOwn ? { own: own.trim(), nums } : dance ? { dance: dance.id, nums: all ? [] : nums, ...(all ? { all: true as const } : {}) } : show ? { show, nums: all ? [] : nums, ...(all ? { all: true as const } : {}) } : { id: order!.id, nums }));
  };

  const calm = reduced();
  const come = calm ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } : { initial: { opacity: 0, y: 28 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -10 } };
  const words = pick ? (isOwn ? ownText(own.trim(), nums.length) : dance ? danceText(dance, all ? "all" : Math.max(1, nums.length)) : show ? showText(show, all ? "all" : Math.max(1, nums.length), custom) : order!.text) : null;
  const theirs = zh ? "其中一个是你自己的，没人知道是哪个。" : " One of them is yours, and nobody knows which.";

  return (
    <>
      <AnimatePresence mode="popLayout" initial={false}>
        {!pick ? (
          <motion.div key="three" className="kg-panel" {...come} transition={{ type: "spring", duration: 0.45, bounce: 0.12 }}>
            {hotter && (
              <div className="kg-heat" role="radiogroup" aria-label={zh ? "尺度" : "How spicy"}>
                {HEATS.map((h) => (
                  <button key={h} type="button" role="radio" aria-checked={heat === h} className={heat === h ? "is-on" : ""} onClick={() => h !== heat && onHeat(h)}>
                    <Chilis n={h} />
                    {HEAT_NAMES[h][lang]}
                    <Tick />
                  </button>
                ))}
              </div>
            )}
            {hotter && heat === 3 && <p className="kg-tip kg-adults">{zh ? "都成年、都愿意才玩。不想做就抗旨，不用说理由。" : "Adults only. Anyone can say no, any time."}</p>}
            <ul className="kg-offers">
              {offer.map((o, i) => (
                <motion.li key={o.id} initial={calm ? { opacity: 0 } : { opacity: 0, y: 22, rotateX: -28 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ type: "spring", duration: 0.5, bounce: 0.18, delay: calm ? 0 : 0.05 + i * 0.07 }}>
                  <button
                    type="button"
                    className="kg-offer"
                    lang={zh ? "zh-CN" : "en"}
                    onClick={() => {
                      if (early()) return;
                      haptic(6);
                      const d = danceById(o.dance);
                      if (d) return start(d, o.all);
                      setPick(o);
                      setNums([]);
                    }}
                  >
                    {o.dance ? <img className="kg-cover" src={coverOf(o.dance)} alt="" width="56" height="56" decoding="async" draggable={false} /> : <Art name={o.toy} eager />}
                    <span>
                      {o.from && <Origin from={o.from} lang={lang} />}
                      {o.fate && <FateMark lang={lang} />}
                      {o.dance && <DanceMark lang={lang} />}
                      {o.play && <PlayMark game={o.play.game} lang={lang} />}
                      <OrderWords text={o.text} lang={lang} />
                    </span>
                    <Tick />
                  </button>
                </motion.li>
              ))}
            </ul>
          </motion.div>
        ) : (
          <motion.div key="draft" className="kg-panel" {...come} transition={{ type: "spring", duration: 0.45, bounce: 0.12 }}>
            <button type="button" className="kg-back" onClick={back}>
              <ChevronLeft size={18} aria-hidden="true" />
              {zh ? "换一道" : "Pick another"}
            </button>
            <Edict lang={lang} say={words ? plainWords(words, lang, nums) : undefined} from={order?.from} over={order?.fate ? <FateMark lang={lang} /> : dance ? <DanceMark lang={lang} /> : show ? <PlayMark game={show.game} lang={lang} /> : order?.play ? <PlayMark game={order.play.game} lang={lang} /> : undefined}>
              <OrderWords text={words!} lang={lang} nums={nums} at={nums.length < want ? nums.length : undefined} />
            </Edict>
            {isOwn && (
              <input
                className="kg-own"
                value={own}
                maxLength={OWN_MAX}
                onChange={(e) => setOwn(e.target.value)}
                placeholder={zh ? "写下旨意，或者直接说出来" : "Type the order, or just say it out loud"}
                aria-label={zh ? "国王的旨意" : "The king's order"}
                enterKeyHint="done"
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              />
            )}
            <p className="kg-tip">
              {dance
                ? all
                  ? zh
                    ? `一个都不落下，你站最前面带着${dance.drill ? "做" : "跳"}。`
                    : "Nobody sits this one out, and you're up front."
                  : zh
                    ? `点一到${"一二三四五六"[want - 1]}个号，或者点全体，你来${dance.drill ? "领操" : "领舞"}。`
                    : `Call one to ${["one", "two", "three", "four", "five", "six"][want - 1]} numbers, or everyone, with you up front.`
                : show?.game === "draw"
                  ? zh
                    ? "点一个号，全桌来猜；点两个号，只许第二个猜。"
                    : "Call one number and everyone guesses. Call two and only the second may."
                  : show || order?.all
                    ? all || order?.all
                      ? zh
                        ? "人人有份，你也得抢。"
                        : "Everyone's in it, you too."
                      : zh
                        ? "点两个号以上抢答，点一个号就是单独闯关。也可以点全体。"
                        : "Two numbers or more for a race, one to go it alone. Or everyone."
                : isOwn
                  ? zh
                    ? "点一到三个号。"
                    : "Call one to three numbers."
                  : want === 1
                    ? zh
                      ? "点一个号。"
                      : "Call one number."
                    : want === 2
                      ? zh
                        ? "点两个号。"
                        : "Call two numbers."
                      : zh
                        ? "点三个号。"
                        : "Call three numbers."}
              {!dance && !show && !order?.all && theirs}
            </p>
            {!order?.all && (
              <Numbers count={count} picked={all ? [] : nums} lang={lang} onPick={tap}>
                {(dance || show?.game === "tune") && (
                  <button
                    type="button"
                    className={`kg-everyone${all ? " is-on" : ""}`}
                    aria-pressed={all}
                    onClick={() => {
                      haptic(8);
                      playCoin(2, all);
                      setNums([]);
                      setAll(!all);
                    }}
                  >
                    <Crown size={20} aria-hidden="true" />
                    {zh ? "全体" : "Everyone"}
                    <Tick />
                  </button>
                )}
              </Numbers>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <ShowSheet
        open={shows}
        lang={lang}
        onClose={() => setShows(false)}
        onPick={(x) => {
          setShows(false);
          start(x);
        }}
      />
      {dock(
        !pick ? (
          <>
            <button key="own" type="button" className="btn btn-quiet btn-lg kg-stack" onClick={() => setPick("own")}>
              <PenLine size={19} aria-hidden="true" />
              {zh ? "我自己说" : "My own"}
            </button>
            <button key="show" type="button" className="btn btn-quiet btn-lg kg-stack" onClick={() => early() || setShows(true)}>
              <Drama size={19} aria-hidden="true" />
              {zh ? "点节目" : "A show"}
            </button>
            <button key="more" type="button" className="btn btn-quiet btn-lg kg-stack" onClick={onMore}>
              <RefreshCw size={19} aria-hidden="true" />
              {zh ? "换三道" : "3 more"}
            </button>
          </>
        ) : (
          <>
            {!order?.all && (
              <button key="any" type="button" className="btn btn-quiet btn-lg" onClick={any}>
                <Dices size={20} aria-hidden="true" />
                {zh ? "随便点" : "Any"}
                <Tick />
              </button>
            )}
            <button key="seal" type="button" className="btn btn-primary btn-lg kg-wide" onClick={give} disabled={!full}>
              <Stamp size={20} aria-hidden="true" />
              {zh ? "盖章下旨" : "Seal it"}
              <Tick />
            </button>
          </>
        ),
      )}
    </>
  );
}
