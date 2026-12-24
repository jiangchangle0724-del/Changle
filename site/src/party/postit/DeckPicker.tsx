import { useMemo, useState } from "react";
import { Sheet } from "../../components/Sheet";
import { decksFor, MIX_NAME, NOTES, type HeadsDeck } from "../../data/postit";
import { Tick } from "../../lib/tick";
import { nyeNow } from "../../router";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Shelf } from "./Shelf";

/** The online game's own deck: the mixed bag of people, animals and things (NOTES). */
export const MIX = "mix";
const MIXED: HeadsDeck = { id: MIX, name: MIX_NAME, group: "classic", words: NOTES.map((n) => n.t) };

/**
 * The host: which deck the notes nobody writes come from. The same shelf as on one phone, with the
 * mixed bag at the front of the classics; it is the one in the middle when they say so.
 */
export function DeckSheet({ open, onClose, pick, onPick }: { open: boolean; onClose: () => void; pick: string; onPick: (id: string) => void }) {
  const { lang, family } = useStore();
  const zh = lang === "zh";
  const day = useMemo(() => {
    const d = nyeNow();
    return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);
  const decks = useMemo(() => {
    const all = decksFor(family, day);
    const at = all.findIndex((d) => d.group === "classic");
    return [...all.slice(0, at), MIXED, ...all.slice(at)];
  }, [family, day]);
  const [at, setAt] = useState(pick);
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "随机的词从哪本出" : "Where random notes come from"}>
      {open && <Shelf decks={decks} value={decks.some((d) => d.id === at) ? at : MIX} onPick={setAt} zh={zh} family={family} day={day} fresh={false} />}
      <Button
        tone="primary"
        size="lg"
        block
        onClick={() => {
          onPick(decks.some((d) => d.id === at) ? at : MIX);
          onClose();
        }}
      >
        {zh ? "就用这本" : "Use this one"}
        <Tick />
      </Button>
    </Sheet>
  );
}
