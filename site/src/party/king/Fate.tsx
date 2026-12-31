/**
 * 国王游戏 · 天意: an order that isn't known until the ones called are found. Then its reels turn on every screen at
 * once (the big one first, like everything else: behind.ts), stop one after the other, and what they say is read
 * out as a sentence. The server has thrown for it when it was given (shared/engine/games/king.ts), so all the
 * screens stop at the same thing; an order's clock and its picture wait for it too.
 */
import { Dices } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lang, T } from "../../i18n";
import { reduced } from "../../lib/anim";
import type { KingFate } from "../../shared/protocol";
import { OrderWords, type Named } from "./Edict";
import { playReel, playReelStop } from "./sound";

/** the names are in for this long, then they turn; the first stops after that long, each one after it a little later (ms) */
const NAMES = 700;
const FIRST = 1200;
const EACH = 800;
/** and the sentence comes this long after the last has stopped */
const READ = 520;
/** how many go by */
const GO_BY = [12, 19, 26];

/** The line over an order that's left to the reels, on the king's card and on the edict. */
export function FateMark({ lang }: { lang: Lang }) {
  return (
    <span className="kg-from is-fate">
      <Dices size={18} aria-hidden="true" />
      <span>
        <b>{lang === "zh" ? "天意" : "Fate"}</b> {lang === "zh" ? "每次转出来都不一样" : "never the same twice"}
      </span>
    </span>
  );
}

/**
 * Whether what the order says may be told yet, and what to call when its reels have stopped. `key`: which order;
 * `late`: this phone came to it long after, and finds it as it stands.
 */
export function useTold(key: string, fate: KingFate | undefined, found: boolean, late: boolean) {
  const [told, setTold] = useState("");
  const tell = useCallback(() => setTold(key), [key]);
  return [found && (!fate || late || told === key), tell] as const;
}

/** The words of such an order: what it teases, its reels, and then what it is. All three have their room from the start, so the edict never changes size. */
export function FateWords({ fate, words, lang, nums, who, found, told, quiet, onTold }: { fate: KingFate; /** all written out */ words: T; lang: Lang; nums: number[]; who: (Named | undefined)[]; found: boolean; told: boolean; /** a big screen has the sounds */ quiet: boolean; onTold: () => void }) {
  const [turning, setTurning] = useState(false);
  useEffect(() => {
    if (!found || told) return setTurning(false);
    if (reduced()) return onTold();
    const id = window.setTimeout(() => setTurning(true), NAMES);
    return () => window.clearTimeout(id);
  }, [found, told, onTold]);
  return (
    <span className="kg-fate">
      <span className={told ? "is-told" : "is-away"} aria-hidden={!told || undefined}>
        <OrderWords text={words} lang={lang} nums={nums} who={who} />
      </span>
      <span className={told || turning ? "is-away" : ""} aria-hidden={told || turning || undefined}>
        <OrderWords text={fate.tease} lang={lang} nums={nums} who={who} />
      </span>
      {turning && !told ? (
        <Reels fate={fate} lang={lang} quiet={quiet} onDone={onTold} />
      ) : (
        <span className="kg-reels is-away" aria-hidden="true">
          {fate.reels.map((_, i) => (
            <span key={i} className="kg-reel" />
          ))}
        </span>
      )}
    </span>
  );
}

function Reels({ fate, lang, quiet, onDone }: { fate: KingFate; lang: Lang; quiet: boolean; onDone: () => void }) {
  // each strip: what goes by, the one it stops at, and one more under it (it runs over a little and comes back)
  const strips = useMemo(
    () =>
      fate.reels.map((reel, i) => {
        const n = GO_BY[i] ?? GO_BY[2];
        return Array.from({ length: n + 2 }, (_, k) => reel[(fate.at[i] + k - n + reel.length * 9) % reel.length][lang]);
      }),
    [fate, lang],
  );
  const rows = useRef<(HTMLSpanElement | null)[]>([]);
  const [set, setSet] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  const hush = useRef(quiet);
  hush.current = quiet;
  useEffect(() => {
    let last = 0;
    let frame = 0;
    // (whatever becomes of the motion, the order gets read out)
    let read = window.setTimeout(() => done.current(), FIRST + (strips.length - 1) * EACH + READ + 1500);
    if (!rows.current[0]?.animate) return () => window.clearTimeout(read);
    const turns = strips.map((strip, i) => {
      const stop = (-100 * (strip.length - 2)) / strip.length;
      return rows.current[i]!.animate([{ transform: "translateY(0)" }, { transform: `translateY(${stop}%)` }], { duration: FIRST + i * EACH, easing: "cubic-bezier(0.2, 0.62, 0.3, 1.025)", fill: "both" });
    });
    const passed = strips.map(() => 0);
    const listen = (now: number) => {
      turns.forEach((turn, i) => {
        const at = Math.round(Number(turn.effect?.getComputedTiming().progress ?? 0) * (strips[i].length - 2));
        if (at === passed[i]) return;
        passed[i] = at;
        // (three reels at full tilt would be one long rattle)
        if (hush.current || now - last < 42) return;
        last = now;
        playReel(at);
      });
      frame = requestAnimationFrame(listen);
    };
    frame = requestAnimationFrame(listen);
    turns.forEach((turn, i) => {
      turn.onfinish = () => {
        const end = i === turns.length - 1;
        setSet(i + 1);
        if (!hush.current) playReelStop(i, end);
        if (!end) return;
        window.clearTimeout(read);
        read = window.setTimeout(() => done.current(), READ);
      };
    });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(read);
      turns.forEach((turn) => turn.cancel());
    };
  }, [strips]);
  return (
    <span className="kg-reels" aria-hidden="true">
      {strips.map((strip, i) => (
        <span key={i} className={`kg-reel${i < set ? " is-set" : ""}`}>
          <span className="kg-strip" ref={(el) => void (rows.current[i] = el)}>
            {strip.map((s, k) => (
              <b key={k}>{s}</b>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
