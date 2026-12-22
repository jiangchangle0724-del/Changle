import { ChevronLeft, Dices, PenLine, RefreshCw, Stamp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { HEAT_NAMES, HEATS, type Heat } from "../../data/king";
import type { Lang, T } from "../../i18n";
import { Art } from "../../ui/Art";
import { reduced } from "../../lib/anim";
import { Edict, Numbers, OrderWords, plainWords } from "./Edict";
import { playCoin } from "./sound";

export type Offer = { id: string; text: T; people: number; heat: number; toy: string };
export type Given = { id: string; nums: number[] } | { own: string; nums: number[] };
/** The king's own words, as the page types them: none means he'll say it out loud. */
export const OWN_MAX = 60;

const OWN: T = { zh: "{a}号，听国王的。", en: "No. {a}, do as the king says." };
const ownWords = (n: number): T =>
  n <= 1 ? OWN : n === 2 ? { zh: "{a}号和{b}号，听国王的。", en: "Nos. {a} and {b}, do as the king says." } : { zh: "{a}号、{b}号、{c}号，听国王的。", en: "Nos. {a}, {b} and {c}, do as the king says." };
/** The king's own order in words: what he typed after the numbers, or just that he'll say it. */
export const ownText = (own: string, n: number): T => {
  if (!own) return ownWords(n);
  const who = ["{a}", "{b}", "{c}"].slice(0, Math.max(1, n));
  return { zh: `${who.map((x) => `${x}号`).join("、")}：${own}`, en: `${who.length > 1 ? "Nos." : "No."} ${who.join(", ")}: ${own}` };
};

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
    onGive(isOwn ? { own: own.trim(), nums } : { id: (pick as Offer).id, nums });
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
                    <i className={`kg-chili is-${h}`} aria-hidden="true" />
                    {HEAT_NAMES[h][lang]}
                  </button>
                ))}
              </div>
            )}
            <ul className="kg-offers">
              {offer.map((o, i) => (
                <motion.li key={o.id} initial={calm ? { opacity: 0 } : { opacity: 0, y: 22, rotateX: -28 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ type: "spring", duration: 0.5, bounce: 0.18, delay: calm ? 0 : 0.05 + i * 0.07 }}>
                  <button
                    type="button"
                    className="kg-offer"
                    onClick={() => {
                      setPick(o);
                      setNums([]);
                    }}
                    aria-label={plainWords(o.text, lang, [])}
                  >
                    <Art name={o.toy} eager />
                    <span>
                      <OrderWords text={o.text} lang={lang} />
                    </span>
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
            <Edict lang={lang} say={words ? plainWords(words, lang, nums) : undefined}>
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
            <Numbers count={count} picked={nums} max={want} lang={lang} onPick={tap} />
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
            </button>
            <button key="seal" type="button" className="btn btn-primary btn-lg kg-wide" onClick={give} disabled={!full}>
              <Stamp size={20} aria-hidden="true" />
              {zh ? "盖章下旨" : "Seal it"}
            </button>
          </>
        ),
      )}
    </>
  );
}
