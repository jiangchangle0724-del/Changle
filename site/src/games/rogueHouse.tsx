/**
 * 流氓十三张's rules sheet, which is also where the table changes how a rank plays (每张牌可换玩法,
 * Steve, 11-26, the last of the four ideas from the open-source Kings Cup apps). Every rank lists
 * the way it plays now; the ranks with other ways get a row of them under the words, and a tap
 * switches. On one phone anyone switches and the phone remembers for next time; online the host
 * switches for the whole table (the room keeps it), the others read.
 */
import { useEffect, useState } from "react";
import { CUSTOM_KINDS, CUSTOM_RULE_MAX, CUSTOM_TITLE_MAX, customWay, HOUSE_KEY, RANKS, ruleFor, ruleWords, VARIANTS, type CustomWay, type House, type Rank, type Rule } from "../data/rogue13";
import type { T } from "../i18n";
import { usePenaltyText, useStore } from "../store";
import { Button } from "../ui/Button";
import { Tabs } from "../ui/Tabs";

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
  const changed = RANKS.filter((rank) => ruleFor(rank, house).id !== VARIANTS[rank][0].id);
  // the rank whose own way is being written (the form is open under it)
  const [writing, setWriting] = useState<Rank | null>(null);
  return (
    <div className="rg-rules">
      <p className="rg-house-intro">
        {onPick
          ? zh
            ? "有别的玩法的牌，点一下就换。"
            : "A rank with other ways to play switches with a tap."
          : zh
            ? "主人可以给每张牌换玩法。"
            : "The host can change how each rank plays."}
        {onPick && changed.length > 0 && (
          <Button tone="quiet" size="sm" onClick={() => changed.forEach((rank) => onPick(rank, VARIANTS[rank][0].id))}>
            {zh ? "全部恢复经典" : "Back to classic"}
          </Button>
        )}
      </p>
      <ul className="rule-list">
        {RANKS.map((rank) => {
          const options = VARIANTS[rank];
          const rule = ruleFor(rank, house);
          const words = ruleWords(rule, custom);
          const h = how(rule);
          return (
            <li key={rank}>
              <span className="rule-rank en-display">{rank}</span>
              <span>
                <strong>{tr(words.title)}</strong>
                <br />
                {tr(words.rule)}
                {h && (
                  <>
                    <br />
                    <span style={{ color: "var(--lamp)" }}>{tr(h)}</span>
                  </>
                )}
                {onPick && (
                  <span className="rg-house-pick">
                    {locked === rank ? (
                      <span className="rg-house-locked">{zh ? "这张牌打完再换" : "Switch once this card is done"}</span>
                    ) : (
                      <>
                        <Tabs
                          variant="segmented"
                          label={zh ? `${rank} 的玩法` : `How ${rank} plays`}
                          items={[...options.map((o) => ({ key: o.id, label: tr(ruleWords(o, custom).title) })), ...(onWrite ? [{ key: "custom", label: zh ? "自己写" : "Write one" }] : [])]}
                          value={writing === rank ? "custom" : rule.id}
                          onChange={(id) => {
                            if (id === "custom") setWriting(rank);
                            else {
                              setWriting((w) => (w === rank ? null : w));
                              onPick(rank, id);
                            }
                          }}
                        />
                        {onWrite && (writing === rank || rule.id === "custom") && (
                          <WriteWay
                            key={rank}
                            rank={rank}
                            was={typeof house[rank] === "object" ? (house[rank] as CustomWay) : null}
                            onDone={(way) => {
                              setWriting(null);
                              onWrite(rank, way);
                            }}
                            onCancel={() => setWriting(null)}
                          />
                        )}
                      </>
                    )}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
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
