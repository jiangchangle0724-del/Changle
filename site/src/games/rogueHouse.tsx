/**
 * 流氓十三张's rules sheet (Dec 22, made over): the thirteen cards as pictures, and whichever is tapped
 * up top with its whole rule. It is also where the table changes how a rank plays (每张牌可换玩法,
 * Steve, 11-26): the other ways of a rank stand in a row under its rule, pictures too, and a tap
 * switches; or the table writes one of its own. On one phone anyone switches and the phone remembers
 * for next time; online the host switches for the whole table (the room keeps it), the others read.
 */
import { Check, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CUSTOM_KINDS, CUSTOM_RULE_MAX, CUSTOM_TITLE_MAX, customWay, HOUSE_KEY, RANKS, ruleFor, ruleWords, VARIANTS, type CustomWay, type House, type Rank, type Rule } from "../data/rogue13";
import type { T } from "../i18n";
import { haptic } from "../lib/sfx";
import { usePenaltyText, useStore } from "../store";
import { Button } from "../ui/Button";
import { Switch } from "../ui/Switch";
import { Tabs } from "../ui/Tabs";
import { GAME_BY_ID } from "./registry";
import { sceneOf } from "./rogueArt";
import { CardFace } from "./rogueCards";
import { setHost, useHost } from "./rogueHost";
import "../styles/rogue-sheets.css";

const EMPTY: House = {};

/** The house rules one phone keeps between games. */
export function useHouseStorage(): [House, (h: House | ((h: House) => House)) => void] {
  const [house, setHouse] = useState<House>(() => {
    try {
      const raw = localStorage.getItem(HOUSE_KEY);
      const h = raw ? (JSON.parse(raw) as House) : EMPTY;
      // only choices that still exist, and written ways that are whole
      const kept: House = {};
      for (const [rank, way] of Object.entries(h)) {
        if (!(RANKS as string[]).includes(rank)) continue;
        if (typeof way === "string" && VARIANTS[rank as Rank].some((r) => r.id === way)) kept[rank as Rank] = way;
        else {
          const w = customWay(way);
          if (w) kept[rank as Rank] = w;
        }
      }
      return kept;
    } catch {
      return EMPTY;
    }
  });
  useEffect(() => {
    try {
      if (Object.keys(house).length) localStorage.setItem(HOUSE_KEY, JSON.stringify(house));
      else localStorage.removeItem(HOUSE_KEY);
    } catch {
      /* a phone that keeps nothing still plays */
    }
  }, [house]);
  return [house, setHouse];
}

export function RogueRules({
  house,
  onPick,
  onWrite,
  locked = null,
  how,
}: {
  house: House;
  /** present: this phone may switch a rank's way (one phone: anyone; online: the host) */
  onPick?: (rank: Rank, id: string) => void;
  /** present with onPick: this phone may write a way of the table's own for a rank */
  onWrite?: (rank: Rank, way: CustomWay) => void;
  /** the rank of the card up while its round is on: its way waits until the card is done */
  locked?: Rank | null;
  /** how this screen plays the rule, if it has anything to add */
  how: (rule: Rule) => T | undefined;
}) {
  const { tr, lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const host = useHost();
  const changed = RANKS.filter((rank) => ruleFor(rank, house).id !== VARIANTS[rank][0].id);
  // the card that is up is the one people open the rules for
  const [rank, setRank] = useState<Rank>(locked ?? "A");
  // the form for a way of the table's own is open
  const [writing, setWriting] = useState(false);
  const one = useRef<HTMLElement>(null);
  const rule = ruleFor(rank, house);
  const words = ruleWords(rule, custom);
  const h = how(rule);
  const ways = VARIANTS[rank];
  const look = (r: Rank) => {
    haptic(6);
    setRank(r);
    setWriting(false);
    // the whole rule is up top: bring it back into sight
    one.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <div className="rgs" style={{ "--gel": GAME_BY_ID.rogue.gel } as CSSProperties}>
      <section ref={one} className="rgs-one" aria-live="polite">
        <div className="rgs-pic">
          <CardFace key={rule.id} rank={rank} lang={lang} custom={custom} small />
        </div>
        <div className="rgs-words">
          <h3>{tr(words.title)}</h3>
          <p>{tr(words.rule)}</p>
          {h && <p className="rgs-how">{tr(h)}</p>}
        </div>
      </section>
      {onPick && (locked === rank || ways.length > 1 || onWrite) && (
        <section className="rgs-ways" aria-label={zh ? `${rank} 换个玩法` : `Other ways to play ${rank}`}>
          <p className="rgs-h">{locked === rank ? (zh ? "这张牌打完就能换玩法" : "You can switch once this card is done") : zh ? "换个玩法" : "Play it another way"}</p>
          {locked !== rank && (
            <div className="rgs-row">
              {ways.map((w) => {
                const on = !writing && rule.id === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    className={`rgs-way ${on ? "is-on" : ""}`}
                    aria-pressed={on}
                    onClick={() => {
                      haptic(10);
                      setWriting(false);
                      onPick(rank, w.id);
                    }}
                  >
                    <span className="rgs-way-pic">
                      <CardFace rank={rank} way={{ ...w, rank }} lang={lang} custom={custom} small />
                      {on && <Check className="rgs-tick" size={16} strokeWidth={3.4} aria-hidden="true" />}
                    </span>
                    {tr(ruleWords({ ...w, rank }, custom).title)}
                  </button>
                );
              })}
              {onWrite && (
                <button type="button" className={`rgs-way ${writing || rule.id === "custom" ? "is-on" : ""}`} aria-pressed={writing || rule.id === "custom"} aria-expanded={writing} onClick={() => setWriting(true)}>
                  <span className="rgs-way-pic is-pencil">
                    <img src={sceneOf({ id: "custom" }).actor} alt="" draggable={false} />
                  </span>
                  {zh ? "自己写" : "Write one"}
                </button>
              )}
            </div>
          )}
          {onWrite && writing && locked !== rank && (
            <WriteWay
              key={rank}
              rank={rank}
              was={typeof house[rank] === "object" ? (house[rank] as CustomWay) : null}
              onDone={(way) => {
                setWriting(false);
                onWrite(rank, way);
              }}
              onCancel={() => setWriting(false)}
            />
          )}
        </section>
      )}
      <p className="rgs-h">
        {zh ? "十三张牌，点一张看玩法" : "Thirteen cards. Tap one to read it"}
        {onPick && changed.length > 0 && (
          <button type="button" className="rgs-back" onClick={() => changed.forEach((r) => r !== locked && onPick(r, VARIANTS[r][0].id))}>
            <RotateCcw size={14} strokeWidth={2.6} aria-hidden="true" />
            {zh ? "全部恢复" : "Reset all"}
          </button>
        )}
      </p>
      <ul className="rgs-grid">
        {RANKS.map((r) => (
          <li key={r}>
            <button type="button" className={`rgs-card ${r === rank ? "is-on" : ""} ${changed.includes(r) ? "is-changed" : ""}`} aria-pressed={r === rank} aria-label={`${r} ${tr(ruleWords(ruleFor(r, house), custom).title)}`} onClick={() => look(r)}>
              <CardFace rank={r} lang={lang} custom={custom} small />
              <span>{tr(ruleWords(ruleFor(r, house), custom).title)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Switch block on={host} onChange={setHost}>
        {zh ? "主持人报牌" : "The host calls the cards"}
      </Switch>
    </div>
  );
}

/** The form for a way of the table's own: a name for the card's band, the rule in a line, and who pays. */
function WriteWay({ rank, was, onDone, onCancel }: { rank: Rank; was: CustomWay | null; onDone: (way: CustomWay) => void; onCancel: () => void }) {
  const idTitle = `rg-write-title-${rank}`;
  const idRule = `rg-write-rule-${rank}`;
  const { lang } = useStore();
  const zh = lang === "zh";
  const [title, setTitle] = useState(was?.title ?? "");
  const [rule, setRule] = useState(was?.rule ?? "");
  const [kind, setKind] = useState<CustomWay["kind"]>(was?.kind ?? "judge");
  const PAYS: Record<CustomWay["kind"], string> = zh
    ? { pick: "指定一个人", "self-sip": "抽牌的人", all: "全场", judge: "玩完点出输的人" }
    : { pick: "Someone pointed at", "self-sip": "The drawer", all: "Everyone", judge: "Whoever loses" };
  const way = customWay({ id: "custom", title, rule, kind });
  return (
    <form
      className="rg-write"
      onSubmit={(e) => {
        e.preventDefault();
        if (way) onDone(way);
      }}
    >
      <label className="field-label" htmlFor={idTitle}>
        {zh ? "叫什么" : "Its name"}
      </label>
      <div className="field">
        <input id={idTitle} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={CUSTOM_TITLE_MAX} placeholder={zh ? "比如：讲个笑话" : "Tell a joke, say"} enterKeyHint="next" />
      </div>
      <label className="field-label" htmlFor={idRule}>
        {zh ? "怎么玩" : "The rule"}
      </label>
      <div className="field">
        <textarea id={idRule} rows={2} value={rule} onChange={(e) => setRule(e.target.value)} maxLength={CUSTOM_RULE_MAX} placeholder={zh ? "一句话说清楚，比如：讲个笑话，没人笑就喝。" : "One line, like: tell a joke; nobody laughs, you drink."} />
      </div>
      <span className="field-label">{zh ? "谁受罚" : "Who pays"}</span>
      <Tabs variant="segmented" label={zh ? "谁受罚" : "Who pays"} items={CUSTOM_KINDS.map((k) => ({ key: k, label: PAYS[k] }))} value={kind} onChange={(k) => setKind(k as CustomWay["kind"])} />
      <div className="rg-write-actions">
        <Button tone="quiet" size="sm" type="button" onClick={onCancel}>
          {zh ? "算了" : "Cancel"}
        </Button>
        <Button tone="primary" size="sm" type="submit" disabled={!way}>
          {zh ? "就这么玩" : "Play it this way"}
        </Button>
      </div>
    </form>
  );
}
