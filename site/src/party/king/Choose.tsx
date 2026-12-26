import { ChevronLeft, Dices, PenLine, RefreshCw, Stamp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { HEAT_NAMES, HEATS, OWN_MAX, ownText, type Heat } from "../../data/kingKit";
import type { Lang } from "../../i18n";
import type { KingOffer } from "../../shared/protocol";
import { Art } from "../../ui/Art";
import { reduced } from "../../lib/anim";
import { haptic } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { Edict, Numbers, OrderWords, Origin, plainWords } from "./Edict";
import { FateMark } from "./Fate";
import { playCoin } from "./sound";

export type Offer = KingOffer;
export type Given = { id: string; nums: number[] } | { own: string; nums: number[] };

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
 * What a king does with a crown: picks one of three orders (or gives his own), calls the numbers, and
 * brings the seal down. The panel is the page's; its buttons go in the dock through `dock`.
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
  const [pick, setPick] = useState<Offer | "own" | null>(null);
  const [own, setOwn] = useState("");
  const [nums, setNums] = useState<number[]>([]);
  const offered = offer.map((o) => o.id).join();
  // three new ones: whatever was half chosen goes
  useEffect(() => {
    setPick((p) => (p && p !== "own" ? null : p));
    setNums((n) => (pick === "own" ? n : []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offered]);

  // (a hand still drumming when the orders come up doesn't pick one)
  const came = useRef(performance.now());
  const early = () => performance.now() - came.current < 500;

  const isOwn = pick === "own";
  const want = isOwn ? Math.min(3, count) : pick ? pick.people : 0;
  const full = isOwn ? nums.length >= 1 : !!pick && nums.length === want;
  const tap = (n: number) => {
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
    const all = Array.from({ length: count }, (_, i) => i + 1);
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    const k = isOwn ? Math.max(1, nums.length || 1) : want;
    setNums(all.slice(0, k));
    playCoin(2);
  };
  const back = () => {
    setPick(null);
    setNums([]);
  };
  const give = () => {
    if (!full) return;
    afterTap(() => onGive(isOwn ? { own: own.trim(), nums } : { id: (pick as Offer).id, nums }));
  };

  const calm = reduced();
  const come = calm ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } : { initial: { opacity: 0, y: 28 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -10 } };
  const words = pick ? (isOwn ? ownText(own.trim(), nums.length) : (pick as Offer).text) : null;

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
            {hotter && heat === 3 && <p className="kg-tip kg-adults">{zh ? "全桌都成年、都愿意才玩。不想做就抗旨，不用说理由。" : "Adults only. Anyone can say no, any time."}</p>}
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
                      setPick(o);
                      setNums([]);
                    }}
                  >
                    <Art name={o.toy} eager />
                    <span>
                      {o.from && <Origin from={o.from} lang={lang} />}
                      {o.fate && <FateMark lang={lang} />}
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
            <Edict lang={lang} say={words ? plainWords(words, lang, nums) : undefined} from={isOwn ? undefined : (pick as Offer).from} over={!isOwn && (pick as Offer).fate ? <FateMark lang={lang} /> : undefined}>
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
              {isOwn ? (zh ? "点一到三个号。" : "Call one to three numbers.") : want === 1 ? (zh ? "点一个号。" : "Call one number.") : want === 2 ? (zh ? "点两个号。" : "Call two numbers.") : zh ? "点三个号。" : "Call three numbers."}
              {zh ? "其中一个是你自己的，没人知道是哪个。" : " One of them is yours, and nobody knows which."}
            </p>
            <Numbers count={count} picked={nums} lang={lang} onPick={tap} />
          </motion.div>
        )}
      </AnimatePresence>
      {dock(
        !pick ? (
          <>
            <button key="own" type="button" className="btn btn-quiet btn-lg" onClick={() => setPick("own")}>
              <PenLine size={19} aria-hidden="true" />
              {zh ? "我自己说" : "My own"}
            </button>
            <button key="more" type="button" className="btn btn-quiet btn-lg" onClick={onMore}>
              <RefreshCw size={19} aria-hidden="true" />
              {zh ? "换三道" : "Three more"}
            </button>
          </>
        ) : (
          <>
            <button key="any" type="button" className="btn btn-quiet btn-lg" onClick={any}>
              <Dices size={20} aria-hidden="true" />
              {zh ? "随便点" : "Any"}
              <Tick />
            </button>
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
