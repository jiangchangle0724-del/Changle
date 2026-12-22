import { countFor, PACK_NAMES, packsFor, type Pack } from "../../data/superlatives";
import { Several } from "../../games/Setup";
import { sfx } from "../../lib/sfx";
import { useStore } from "../../store";

/** Which packs of titles are in play, in the settings sheet: at least one stays on; no 18+ in family mode. */
export function Packs({ picked, onChange, family }: { picked: readonly Pack[]; onChange: (next: Pack[]) => void; family: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <Several
      label={zh ? "题库" : "Title packs"}
      picked={picked as Pack[]}
      options={packsFor(family).map((p) => ({ value: p, label: zh ? PACK_NAMES[p].zh : PACK_NAMES[p].en }))}
      onToggle={(p) => {
        const on = picked.includes(p);
        if (on && picked.length === 1) return;
        sfx.tap();
        onChange(on ? picked.filter((x) => x !== p) : [...picked, p]);
      }}
      aside={<span className="set-note">{zh ? `共 ${countFor(picked, family)} 个称号` : `${countFor(picked, family)} titles`}</span>}
    />
  );
}
