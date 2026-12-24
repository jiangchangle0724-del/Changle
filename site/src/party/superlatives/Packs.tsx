import { useRef } from "react";
import { countFor, defaultPacks, heatOf, isHot, PACK_NAMES, PACKS, packsFor, type Pack } from "../../data/superlatives";
import { Several } from "../../games/Setup";
import { sfx } from "../../lib/sfx";
import { useStore } from "../../store";

/** What is in play, on the line that opens the settings: how many packs, and the 18+ ones by name, so that nobody sits down to them unwarned. */
export function packsSay(packs: readonly string[], family: boolean, zh: boolean): string {
  const n = packs.length || packsFor(family).length;
  const hot = PACKS.filter((p) => isHot(p) && packs.includes(p)).map((p) => PACK_NAMES[p]);
  if (!hot.length) return zh ? `${n} 个题库` : `${n} pack${n > 1 ? "s" : ""}`;
  const names = zh ? hot.map((t) => t.zh).join("、") : hot.map((t) => t.en).join(", ");
  const rest = n - hot.length;
  return rest ? (zh ? `${names}，加 ${rest} 个题库` : `${names} + ${rest} pack${rest > 1 ? "s" : ""}`) : names;
}

/**
 * Which packs of titles are in play, in the settings sheet: at least one stays on; no 18+ in family mode.
 * 辣 or 特辣 coming on puts the others away (one tap brings any of them back): beside three tame packs a table that
 * asked for them met one hot title in five awards. Off again, and the ones that were on before are back.
 */
export function Packs({ picked, onChange, family }: { picked: readonly Pack[]; onChange: (next: Pack[]) => void; family: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const before = useRef<Pack[]>([]);
  const heat = heatOf(picked);
  return (
    <Several
      label={zh ? "题库" : "Title packs"}
      picked={picked as Pack[]}
      options={packsFor(family).map((p) => ({ value: p, label: zh ? PACK_NAMES[p].zh : PACK_NAMES[p].en }))}
      onToggle={(p) => {
        const on = picked.includes(p);
        const alone = on && picked.length === 1;
        if (alone && !isHot(p)) return;
        sfx.tap();
        if (!on && isHot(p) && !picked.some(isHot)) {
          before.current = [...picked];
          return onChange([p]);
        }
        const back = before.current.filter((x) => !isHot(x));
        onChange(alone ? (back.length ? back : defaultPacks(family)) : on ? picked.filter((x) => x !== p) : [...picked, p]);
      }}
      aside={<span className="set-note">{zh ? `共 ${countFor(picked, family)} 个称号` : `${countFor(picked, family)} titles`}</span>}
      note={
        heat === 3
          ? zh
            ? "特辣很露骨：全桌都满 18 岁、都愿意再开。谁不想玩哪一题，喊一声就换。"
            : "Extreme is explicit: only if everyone here is over 18 and in. Anyone can call for another title, no questions asked."
          : heat === 2
            ? zh
              ? "辣是成人题，别的题库先收起来了。想混着玩，点一下就回来。"
              : "Spicy is for adults only, so the other packs step aside. Tap any of them to mix it back in."
            : undefined
      }
    />
  );
}
