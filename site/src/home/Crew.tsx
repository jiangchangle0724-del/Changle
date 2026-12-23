import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { howMany, MOST, type Person } from "../lib/crowd";
import { seatNumber } from "../lib/people";
import { Tick } from "../lib/tick";
import { Guest } from "../online/table/Guest";
import { useStore } from "../store";
import "./crew.css";

/** more than this many and the last ones are a number (fewer on the narrowest phones: a row of them, not a heap) */
const shown = () => (window.innerWidth < 350 ? 5 : 8);

/**
 * How many of us: tonight's people stand in a row, 骰子团子 in their own colors, the ones in the middle in
 * front as in a photo. − and + send one off or bring one in, whether anyone has a name or not; a tap on them
 * opens the table where names and places are (components/PlayersSheet).
 */
export function Crew({ people, onCount, onPeople }: { people: Person[]; onCount: (n: number) => void; onPeople: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const n = people.length;
  const named = people.some((p) => !seatNumber(p.name));
  const most = shown();
  const row = n > most ? people.slice(0, most - 1) : people;
  // whoever has just come is glad to be here; whoever leaves goes with a hop
  const [glad, setGlad] = useState<string>();
  const [leaving, setLeaving] = useState<{ p: Person; at: number }[]>([]);
  const before = useRef(row);
  useEffect(() => {
    const was = before.current;
    before.current = row;
    if (was === row) return;
    const came = row.filter((p) => !was.some((x) => x.id === p.id));
    const gone = was.flatMap((p, at) => (people.some((x) => x.id === p.id) ? [] : [{ p, at }]));
    // (all of them new: the page has just opened, or everyone changed)
    if (came.length && came.length < row.length) setGlad(came[came.length - 1].id);
    if (gone.length && gone.length < was.length) setLeaving(gone);
    const id = window.setTimeout(() => {
      setGlad(undefined);
      setLeaving([]);
    }, 900);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people]);
  const place = (i: number, of: number) => ({ "--i": i - (of - 1) / 2, zIndex: 20 - Math.abs(Math.round(i * 2 - (of - 1))) }) as CSSProperties;

  return (
    <div className="seats tonight crew" role="group" aria-label={zh ? "今晚几个人" : "How many of us"}>
      <button type="button" className="crew-step" onClick={() => onCount(n - 1)} disabled={n <= 1} aria-label={zh ? "少一个人" : "One fewer"}>
        <Minus size={20} aria-hidden="true" />
        <Tick />
      </button>
      {/* (the button beside it says the same thing in words) */}
      <button type="button" className="crew-row" style={{ "--n": Math.max(1, row.length - 1) } as CSSProperties} data-more={n > most || undefined} onClick={onPeople} tabIndex={-1} aria-hidden="true">
        {row.map((p, i) => (
          <span key={p.id} className={`crew-one${p.id === glad ? " is-new" : ""}`} style={place(i, row.length)}>
            <Guest c={p.c ?? i} hat={p.h} mood={p.id === glad ? "happy" : "idle"} later />
          </span>
        ))}
        {leaving.map(({ p, at }) => (
          <span key={`${p.id}-gone`} className="crew-one is-gone" style={place(at, row.length)}>
            <Guest c={p.c ?? 0} hat={p.h} later />
          </span>
        ))}
        {n > most && <b className="crew-more">+{n - row.length}</b>}
      </button>
      <button type="button" className="crew-step" onClick={() => onCount(n + 1)} disabled={n >= MOST} aria-label={zh ? "多一个人" : "One more"}>
        <Plus size={20} aria-hidden="true" />
        <Tick />
      </button>
      <button type="button" className="crew-who" onClick={onPeople}>
        <output>{howMany(lang, n)}</output>
        <small>
          {named ? (zh ? "改名单" : "Edit") : zh ? "写上名字" : "Add names"}
          {named && <span className="ui-visually-hidden">: {people.map((p) => p.name).join(zh ? "、" : ", ")}</span>}
        </small>
      </button>
    </div>
  );
}
