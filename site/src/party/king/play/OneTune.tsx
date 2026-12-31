import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { REC, type RecordId } from "../../../data/records";
import { Unkept } from "../../../games/Resume";
import { holdBackground } from "../../../lib/music";
import { cutOff, forgetPreviews } from "../../../lib/preview";
import { useStaysLit } from "../../../lib/wakeLock";
import { SONGS } from "../../../shared/kingPlay";
import { useStore } from "../../../store";
import { newSeed } from "../../tune/challenge";
import { TuneActionHost } from "../../tune/ShellActions";
import { Table, type RoundLog } from "../../tune/Table";
import { dealSongs, type Track } from "../../tune/tracks";
import type { Person } from "../../../lib/crowd";
import { PlayFrame } from "./Frame";
import { COURT, type Home } from "./lending";
import "../../../styles/party.css";

/**
 * Three songs of 猜歌名 on one phone, for an order of the king's: the record goes on and the ones called slap their own
 * 团子 (one alone picks from four titles). The game's own table (party/tune/Table.tsx), nobody else on it, and then back
 * to the court.
 */
export function OneTune({ people, rec, home = COURT, onWrong, onDone, onStop }: { home?: Home; people: Person[]; rec: RecordId; /** a wrong title is a sip, as in its own game */ onWrong: (name: string, then: () => void) => void; onDone: (r: { scores: Record<string, number>; named: number }) => void; onStop: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [tracks, setTracks] = useState<Track[]>([]);
  const [dealt, setDealt] = useState(false);
  const [lost, setLost] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [round, setRound] = useState(1);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const r = REC[rec];

  useEffect(() => holdBackground(), []);
  useStaysLit(true, 10);
  useEffect(() => () => forgetPreviews(), []);

  const dealing = useRef(0);
  const deal = useCallback(async () => {
    const n = ++dealing.current;
    setLost(false);
    setDealt(false);
    setTracks([]);
    const all = await dealSongs({ pool: `#${rec}`, total: SONGS, hard: false, seed: newSeed() }, (t) => n === dealing.current && setTracks([t])).catch(() => null);
    if (n !== dealing.current) return;
    if (!all?.length) return setLost(true);
    setTracks(all);
    setDealt(true);
  }, [rec]);
  useEffect(() => {
    void deal();
    return () => void dealing.current++;
  }, [deal]);
  // a song that's gone from Apple's shelves: a spare in its place, or one fewer
  const onDead = useCallback((i: number) => {
    if (cutOff()) return setLost(true);
    setTracks((ts) => {
      const spare = ts.length > SONGS ? ts[ts.length - 1] : null;
      if (spare && i < ts.length - 1) return ts.slice(0, -1).map((t, k) => (k === i ? spare : t));
      return ts.length > 1 ? ts.filter((_, k) => k !== i) : ts;
    });
  }, []);

  const total = dealt ? Math.min(SONGS, tracks.length) : SONGS;
  const end = (log: RoundLog[]) => onDone({ scores, named: log.filter((x) => x.pid && x.pts > 0).length });
  return (
    <PlayFrame
      game="tune"
      gel={r.gel}
      onStop={onStop}
      home={home}
      center={
        <span className="kp-bar">
          <strong className="tabular">{zh ? `第 ${Math.min(round, total)} 首` : `Song ${Math.min(round, total)}`}</strong>
          <small className="tabular">{zh ? `${r.zh} · 共 ${total} 首` : `${r.en} · of ${total}`}</small>
        </span>
      }
      actions={
        lost ? (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void deal()}>
            <RefreshCw size={19} aria-hidden="true" />
            {zh ? "再试一次" : "Try again"}
          </button>
        ) : (
          <div className="tb-acts" ref={setHost} />
        )
      }
    >
      {lost ? (
        <p className="kp-lost" role="status">
          {zh ? "歌没放出来，网好像断了。" : "The songs didn't load. The connection may be down."}
          <small>{home.lost[lang]}</small>
        </p>
      ) : (
        <Unkept>
          <TuneActionHost.Provider value={host}>
            <Table rec={r} tracks={tracks} rounds={total} dealt={dealt} way="whole" people={people} scores={scores} setScores={setScores} saved={null} keepWith={() => null} from={null} onRound={setRound} onWrong={onWrong} onDead={onDead} onEnd={end} back={home.back[lang]} />
          </TuneActionHost.Provider>
        </Unkept>
      )}
    </PlayFrame>
  );
}
