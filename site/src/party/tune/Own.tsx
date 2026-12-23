import { Check, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { labelArt, type Rec } from "../../data/records";
import { useKeepProgress } from "../../games/Resume";
import { soundAs } from "../../lib/audio/core";
import { haptic, sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { Buddy, Buzzers, padCols, useLooks, type Pad } from "./Buzzers";
import { Deck, type DeckLive } from "./Deck";
import { useFlight, type From } from "./flight";
import type { Dressed } from "./looks";
import { TuneAction } from "./ShellActions";
import "./table.css";

export type OwnKept = { out: string[] };

/**
 * 放你自己的歌: someone plays DJ from their own music app; this phone is everyone's buzzers and the
 * score. First hand down answers out loud, the table says whether it's right.
 */
export function Own({
  rec,
  people,
  scores,
  setScores,
  saved,
  keepWith,
  from,
  onWrong,
  onEnd,
}: {
  rec: Rec;
  people: (Dressed & { name: string })[];
  scores: Record<string, number>;
  setScores: (s: Record<string, number>) => void;
  saved: OwnKept | null;
  keepWith: (k: OwnKept) => unknown;
  from: From | null;
  onWrong: (name: string, then: () => void) => void;
  onEnd: () => void;
}) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const looks = useLooks(people);
  const [who, setWho] = useState<string | null>(null);
  const [out, setOut] = useState<string[]>(saved?.out ?? []);
  const [won, setWon] = useState<string | null>(null);
  const [played, setPlayed] = useState(!!saved);
  useKeepProgress(keepWith({ out }), played);
  const deck = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  useFlight(from, deck, disc);
  // their songs may come from this very phone: our buzzers are heard over them, and don't stop them
  useEffect(() => {
    soundAs("ambient");
    return () => soundAs("playback");
  }, []);

  const buzz = (id: string, i: number) => {
    if (who || out.includes(id)) return;
    setPlayed(true);
    setWon(null);
    setWho(id);
    sfx.buzz(i);
    haptic(30);
  };
  const judge = (ok: boolean) => {
    if (!who) return;
    if (ok) {
      setScores({ ...scores, [who]: (scores[who] ?? 0) + 1 });
      sfx.correct();
      haptic([12, 30, 12]);
      setOut([]);
      setWon(who);
      setWho(null);
      return;
    }
    sfx.wrong();
    const name = people.find((p) => p.id === who)?.name ?? "";
    onWrong(name, () => {
      const gone = [...out, who];
      setOut(people.every((p) => gone.includes(p.id)) ? [] : gone);
      setWho(null);
    });
  };
  const live = (): DeckLive => ({ turning: !who, at: null });
  const pads: Pad[] = people.map((p) => ({
    id: p.id,
    name: p.name,
    look: looks.get(p.id)!,
    score: scores[p.id] ?? 0,
    mood: who === p.id ? "up" : won === p.id ? "win" : out.includes(p.id) ? "out" : who ? "easy" : "bop",
    plus: won === p.id ? 1 : undefined,
  }));
  const name = people.find((p) => p.id === (who ?? won))?.name ?? "";
  const hand = who ? looks.get(who)?.color : undefined;
  return (
    <div className={`tb n${people.length}`} style={{ ["--rows" as string]: Math.ceil(people.length / padCols(people.length)) } as CSSProperties}>
      <p className="tb-line" role="status" aria-live="polite">
        {who ? (
          <>
            <Buddy look={looks.get(who)!} mood="up" className="tb-who" />
            <span className="tb-say">
              <b style={{ color: hand }}>{name}</b>
              {zh ? "，说出歌名！" : ", name it!"}
            </span>
          </>
        ) : won ? (
          <>
            <b style={{ color: looks.get(won)?.color }}>{name}</b> {zh ? "答对了" : "got it"} <b className="tabular">+1</b>
          </>
        ) : zh ? (
          "用你的音乐 App 放歌，听出来就拍"
        ) : (
          "Play from your music app. Know it? Slap!"
        )}
      </p>
      <div className="tb-deck" ref={deck}>
        <Deck live={live} mood={who ? "held" : won ? "right" : "play"} gel={rec.gel} deep={rec.deep} hand={hand} label={<img className="is-toy" src={labelArt(rec)} alt="" draggable={false} />} discRef={disc} zh={zh} />
      </div>
      <div className="tb-below">
        <Buzzers pads={pads} live={!who} onBuzz={buzz} beat={null} />
      </div>
      {who ? (
        <>
          <TuneAction>
            <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={() => judge(false)}>
              <X size={18} aria-hidden="true" />
              {zh ? "不对" : "Wrong"}
            </button>
          </TuneAction>
          <TuneAction>
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => judge(true)}>
              <Check size={18} aria-hidden="true" />
              {zh ? "对了" : "Right"}
            </button>
          </TuneAction>
        </>
      ) : (
        <>
          <TuneAction>
            <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={onEnd}>
              {zh ? "结束，看分数" : "Finish"}
            </button>
          </TuneAction>
          <TuneAction>
            <button
              type="button"
              className="btn btn-ghost btn-lg btn-block"
              onClick={() => {
                setOut([]);
                setWon(null);
              }}
            >
              {zh ? "下一首" : "Next song"}
            </button>
          </TuneAction>
        </>
      )}
    </div>
  );
}
