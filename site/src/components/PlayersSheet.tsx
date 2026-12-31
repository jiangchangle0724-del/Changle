import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { freshHat, howMany, MOST, type Person } from "../lib/crowd";
import { seatNumber } from "../lib/people";
import { forgetRegulars, regulars, remember, type Regular } from "../lib/regulars";
import { LONGEST, moved, welcomed, without, written } from "../lib/roster";
import { sfx } from "../lib/sfx";
import { Tick } from "../lib/tick";
import { SEAT_COLORS } from "../shared/looks";
import { useStore } from "../store";
import { Sheet } from "./Sheet";
import { WhoRing } from "./WhoRing";
import "./PlayersSheet.css";

/** How much of its height the little table gets: less on a short screen, least with the keyboard up. (Nobody writing, it is the
 * screen's own height that counts: an iPhone can go on saying it is short with the keyboard long gone, lib/unstick.ts.) */
function useTall(typing: boolean) {
  const [, look] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    const size = () => look((n) => n + 1);
    vv?.addEventListener("resize", size);
    return () => vv?.removeEventListener("resize", size);
  }, []);
  const h = (typing && window.visualViewport?.height) || window.innerHeight;
  return h < 460 ? (typing ? 0.6 : 0.76) : h < 600 ? 0.72 : h < 700 ? 0.92 : 1;
}

/**
 * 谁来了: tonight's people, round a small table. How many of them is all it takes (− and + in the middle of
 * the table); a name goes on whoever is tapped, several can be written at once, whoever has been here before
 * is a tap away, and holding someone moves them to where they really sit.
 */
export function PlayersSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { players, lang, ui, setCount, setPlayers } = useStore();
  const zh = lang === "zh";
  const [typing, setTyping] = useState(false);
  const tall = useTall(typing);
  const [chosen, setChosen] = useState<string>();
  const [text, setText] = useState("");
  const [known, setKnown] = useState<Regular[]>([]);
  const field = useRef<HTMLInputElement>(null);
  const at = players.findIndex((p) => p.id === chosen);
  const who = players[at] as Person | undefined;
  useEffect(() => {
    if (open) setKnown(regulars());
  }, [open]);

  /** What is still in the field belongs to whoever it was written for: it isn't lost by going on. */
  const keep = () => {
    if (text.trim() && text.trim() !== who?.name) setPlayers((list) => written(list, text, lang, chosen));
  };
  const choose = (id?: string) => {
    const p = players.find((x) => x.id === id);
    if (p && p.id === chosen) {
      // tapped once more: something else on their head
      setPlayers((list) => list.map((x) => (x.id === p.id ? { ...x, h: freshHat(list, x.id, x.h) } : x)));
      sfx.pop();
      return;
    }
    keep();
    setChosen(p?.id);
    setText(p && !seatNumber(p.name) ? p.name : "");
    if (p) {
      sfx.tap();
      field.current?.focus({ preventScroll: true });
    }
  };

  // written down: on to the next one without a name, or the keyboard goes when there is none
  const onward = useRef(false);
  const write = () => {
    if (!text.trim() && !who) return;
    onward.current = !!who;
    setPlayers((list) => written(list, text, lang, chosen));
    setText("");
    sfx.pop();
  };
  useEffect(() => {
    if (!onward.current) return;
    onward.current = false;
    const from = players.findIndex((p) => p.id === chosen);
    const next = [...players.slice(from + 1), ...players.slice(0, Math.max(0, from))].find((p) => seatNumber(p.name));
    setChosen(next?.id);
    if (!next) field.current?.blur();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players]);

  const count = (n: number) => {
    keep();
    setText("");
    setChosen(undefined);
    if (n > players.length) sfx.pop();
    else sfx.tap();
    // (a name that leaves with the last seat is one tap away below)
    remember(players);
    setKnown(regulars());
    setCount(n);
  };
  const leave = () => {
    if (!who) return;
    remember([who]);
    setKnown(regulars());
    setPlayers((list) => without(list, who.id, lang));
    setChosen(undefined);
    setText("");
    sfx.tap();
  };
  const done = () => {
    keep();
    onClose();
    setChosen(undefined);
    setText("");
  };
  // (after what was still in the field is written)
  useEffect(() => {
    if (!open) remember(players);
  }, [open, players]);

  const back = known.filter((k) => !players.some((p) => p.name === k.name));
  const number = at + 1;
  return (
    <Sheet open={open} onClose={done} title={zh ? "谁来了" : "Who's here"}>
      <div style={{ ["--tall" as string]: tall }}>
        <WhoRing
          people={players}
          chosen={chosen}
          onChoose={choose}
          onMove={(id, to) => setPlayers((list) => moved(list, id, to, lang))}
          hub={
            <div className="who-count" data-small={tall < 0.7 || undefined} role="group" aria-label={zh ? "今晚几个人" : "How many of us"}>
              <button type="button" onClick={() => count(players.length - 1)} disabled={players.length <= 1} aria-label={zh ? "少一个人" : "One fewer"}>
                <Minus size={20} aria-hidden="true" />
                <Tick />
              </button>
              <output>{howMany(lang, players.length)}</output>
              <button type="button" onClick={() => count(players.length + 1)} disabled={players.length >= MOST} aria-label={zh ? "多一个人" : "One more"}>
                <Plus size={20} aria-hidden="true" />
                <Tick />
              </button>
            </div>
          }
        />
        <p className="who-hint">
          {who ? (zh ? "再点一下，换一顶帽子" : "Tap again for another hat") : zh ? "点一下写名字，按住拖动换座位" : "Tap to name someone, hold and drag to change seats"}
        </p>
        <form
          className="field who-field"
          style={who ? { ["--who" as string]: SEAT_COLORS[who.c ?? at] } : undefined}
          onSubmit={(e) => {
            e.preventDefault();
            write();
          }}
        >
          <input
            ref={field}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            // one name, or everyone's at once
            maxLength={LONGEST * 8}
            placeholder={who ? (zh ? `第 ${number} 个叫什么？` : `Who is number ${number}?`) : zh ? "写名字，可以一次写几个" : "A name, or several at once"}
            aria-label={who ? (zh ? `第 ${number} 个的名字` : `Name for number ${number}`) : zh ? "名字，可以一次写几个" : "Names"}
            enterKeyHint={who ? "next" : "done"}
            autoComplete="off"
          />
          {who && players.length > 1 && (!text.trim() || text.trim() === who.name) ? (
            <button type="button" className="btn btn-quiet btn-sm" onClick={leave}>
              {zh ? "先走了" : "Has left"}
            </button>
          ) : (
            <button type="submit" className="btn btn-moon btn-sm" disabled={!text.trim()}>
              {zh ? "写上" : "Add"}
            </button>
          )}
        </form>
        {back.length > 0 && (
          <div className="who-back" role="group" aria-label={zh ? "上次来过的人" : "Who has been here before"}>
            <span aria-hidden="true">{zh ? "上次来过" : "Before"}</span>
            {back.map((k) => (
              <button
                key={k.name}
                type="button"
                className="chip"
                disabled={players.length >= MOST && !players.some((p) => seatNumber(p.name))}
                onClick={() => {
                  setPlayers((list) => welcomed(list, k, lang, chosen));
                  setChosen(undefined);
                  setText("");
                  sfx.pop();
                }}
              >
                {k.name}
              </button>
            ))}
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                forgetRegulars();
                setKnown([]);
              }}
            >
              {zh ? "清空" : "Clear"}
            </button>
          </div>
        )}
        <button type="button" className="btn btn-primary btn-block who-done" onClick={done}>
          {ui("done")}
        </button>
      </div>
    </Sheet>
  );
}
