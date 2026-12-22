import type { CSSProperties, ReactNode } from "react";
import { isRed, rankOf, suitOf } from "../../shared/euchre";
import type { Advice } from "../../shared/euchreBrain";
import type { ESuit, EuchreView } from "../../shared/protocol";
import type { EMove } from "../../shared/euchre";
import { afterTap, Tick } from "../../lib/tick";
import { botPic, coinPic } from "./art";
import { Suit } from "./Cards";
import { beside, type Layout } from "./space";
import { suitWord, SuitWord, type Lang } from "./words";

const SUITS: ESuit[] = ["S", "H", "D", "C"];

/** What the rules ask of me right now, in a few words. */
export function askOf(v: EuchreView, lang: Lang, dealerName: string): string {
  const zh = lang === "zh";
  const me = v.mySeat!;
  const up = v.upcard ? suitOf(v.upcard) : null;
  if (v.phase === "bid1" && up) {
    const mine = me === v.dealer;
    const mate = (me + 2) % 4 === v.dealer;
    if (zh) return `要${suitWord(up, lang)}做主吗？${mine ? "这张牌归你" : mate ? "这张牌归队友" : `这张牌归${dealerName}`}`;
    return `Make ${suitWord(up, lang)} trump? ${mine ? "You take the card." : mate ? "Your partner takes the card." : `${dealerName} takes the card.`}`;
  }
  if (v.phase === "bid2") return me === v.dealer ? (zh ? "没人要，你必须叫一门" : "Nobody did, so you must name one") : zh ? "换一门做主？" : "Name another suit?";
  if (v.phase === "discard") return zh ? "多了一张，点一张扔掉" : "One too many: throw one away";
  if (v.phase === "play") {
    if (v.hand.length === 1) return zh ? "最后一张" : "Your last card";
    if (!v.trick.length) return zh ? "你先出，哪张都行" : "You lead: play anything";
    const led = ledSuit(v)!;
    // (every card allowed and none of that suit: it isn't in the hand)
    const has = v.legal.length < v.hand.length || v.hand.every((c) => playsAs(c, v.trump) === led);
    return has ? (zh ? `跟${suitWord(led, lang)}` : `Follow ${suitWord(led, lang)}`) : zh ? `没有${suitWord(led, lang)}，随便出` : `No ${suitWord(led, lang)}: play anything`;
  }
  return "";
}

const playsAs = (c: string, trump: ESuit | null): ESuit => (trump && rankOf(c) === "J" && isRed(suitOf(c)) === isRed(trump) ? trump : suitOf(c));
/** The suit that has to be followed. */
export const ledSuit = (v: EuchreView): ESuit | null => (v.trick.length ? playsAs(v.trick[0].card, v.trump) : null);

/**
 * What to do now, and in bold what your partner would do and why. The face is the switch: tap it and the
 * advice stops (or comes back). It is the same face, 芒果's, wherever it whispers.
 */
export function Ask({ L, ask, advice, go, coach, onCoach, up, no, lang }: { L: Layout; ask: string; advice: string | null; /** it says yes */ go: boolean; coach: boolean; onCoach?: (on: boolean) => void; /** above the buttons, not in their place */ up: boolean; /** what was just refused, and why */ no: string | null; lang: Lang }) {
  const zh = lang === "zh";
  const face = no ? "wow" : !advice ? "think" : go ? "happy" : "smug";
  const bottom = L.h - (up && !L.wide ? L.dock.top - 8 : L.dock.top + L.dock.h);
  const style: CSSProperties = L.wide ? { left: L.side, width: Math.max(150, L.w / 2 - Math.max(L.R * 1.12, L.cw * 2.2) - 12 - L.side), bottom } : { left: L.dock.left, right: L.w - L.dock.right, bottom };
  return (
    <div className={`eu-ask ${up ? "is-up" : ""} ${L.wide ? "is-wide" : ""}`} style={style}>
      <div className={`eu-ask-in ${no ? "is-no" : ""}`}>
        {onCoach && (
          <button type="button" className="eu-coach" aria-pressed={coach} onClick={() => onCoach(!coach)} aria-label={zh ? "队友教我" : "Whisper tips to me"}>
            <img src={botPic("mango", "front", coach ? face : "blink")} alt="" draggable={false} />
          </button>
        )}
        <p>
          <span>{phrases(no ?? ask, zh)}</span>
          {coach && advice && !no && <b key={advice}>{phrases(advice, zh)}</b>}
        </p>
      </div>
    </div>
  );
}

/** Chinese has no spaces to break a line at: each phrase, with the mark that ends it, stays in one piece. */
const phrases = (text: string, zh: boolean): ReactNode => (zh ? text.match(/[^，。？！：]+[，。？！：]*/g)?.map((x, i) => <span key={i} className="eu-ph">{x}</span>) ?? text : text);

/** Pass, or name trump. The one the whisper means glows. */
export function Bids({ v, lang, alone, setAlone, onMove, advice, L }: { v: EuchreView; lang: Lang; alone: boolean; setAlone: (on: boolean) => void; onMove: (mv: EMove) => void; advice: Advice | null; L: Layout }) {
  const zh = lang === "zh";
  const up = v.upcard ? suitOf(v.upcard) : null;
  if (!up) return null;
  const must = v.phase === "bid2" && v.mySeat === v.dealer;
  const say = advice?.move;
  // (strong enough to go alone: first the switch for that glows, then the button that says it)
  const solo = !!say && "alone" in say && !!say.alone && !alone;
  const pass = !must && (
    <button type="button" className={`eu-btn is-pass ${say?.t === "pass" ? "is-hint" : ""}`} onClick={() => afterTap(() => onMove({ t: "pass" }))}>
      <Tick />
      {zh ? "不要" : "Pass"}
    </button>
  );
  return (
    <Row L={L}>
      {pass}
      {v.phase === "bid1" ? (
        <button type="button" className={`eu-btn is-main ${say?.t === "order" && !solo ? "is-hint" : ""}`} onClick={() => afterTap(() => onMove({ t: "order", alone }))}>
          <Tick />
          <Suit suit={up} />
          {alone ? (zh ? `${suitWord(up, lang)}单干` : "Go alone") : zh ? `要${suitWord(up, lang)}` : `Take ${suitWord(up, lang)}`}
        </button>
      ) : (
        SUITS.filter((s) => s !== up).map((s) => (
          <button key={s} type="button" className={`eu-btn is-suit ${say?.t === "call" && say.suit === s && !solo ? "is-hint" : ""}`} onClick={() => afterTap(() => onMove({ t: "call", suit: s, alone }))} aria-label={zh ? `${suitWord(s, lang)}做主` : `Make ${suitWord(s, lang)} trump`}>
            <Tick />
            <img src={coinPic(s)} alt="" draggable={false} />
            {SuitWord(s, lang)}
          </button>
        ))
      )}
      <button type="button" className={`eu-alone ${alone ? "is-on" : ""} ${solo ? "is-hint" : ""}`} aria-pressed={alone} onClick={() => setAlone(!alone)}>
        <Tick />
        <i aria-hidden="true" />
        <span>
          <b>{zh ? "单干" : "Alone"}</b>
          <small>{zh ? "队友歇着，全拿 4 分" : "All five: 4 points"}</small>
        </span>
      </button>
    </Row>
  );
}

/** The buttons under the thumb. `next`: the one that deals the next hand, where the first was dealt from. */
export function Row({ L, children, next = false }: { L: Layout; children: ReactNode; next?: boolean }) {
  const { left, right } = next && L.wide ? beside(L) : { left: L.dock.left, right: L.w - L.dock.right };
  return (
    <div className={`eu-dock ${L.wide ? "is-wide" : ""} ${next ? "is-next" : ""}`} style={next && !L.wide ? undefined : { left, right, ...(L.wide ? { bottom: L.h - L.dock.top - L.dock.h } : { top: L.dock.top, height: L.dock.h }) }}>
      {children}
    </div>
  );
}
