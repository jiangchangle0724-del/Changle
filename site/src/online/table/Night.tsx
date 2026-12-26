import { Download, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Sheet } from "../../components/Sheet";
import { GAME_BY_ID } from "../../games/registry";
import type { NightView, SeatView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Art } from "../../ui/Art";
import { canShare } from "../share";
import { AddHere } from "./AddHere";
import { nightAwards, nightLength } from "./nightAwards";
import { Sitter } from "./Sitter";

/** 今晚战绩: what the table has played, who won, who had it worst; and a picture of it to send. */
export function NightSheet({ open, onClose, night, seats }: { open: boolean; onClose: () => void; night: NightView; /** who is still here: their own 公仔, if they have one */ seats: SeatView[] }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const awards = useMemo(() => nightAwards(night, custom), [night, custom]);
  const people = useMemo(() => night.people.filter((p) => p.games > 0).sort((a, b) => b.won - a.won || a.pens - b.pens), [night]);
  const asSeat = (p: NightView["people"][number]) => ({ ...seats.find((s) => s.id === p.id), id: p.id, c: p.c, h: p.h });
  const send = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const { shareNight } = await import("./nightPoster");
      await shareNight(night, { lang, custom, seats });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={zh ? "今晚战绩" : "Tonight"} gel="#ffcf6b">
      <div className="tally-night">
        <p className="hint">{zh ? `玩了 ${night.games.length} 局，${nightLength(night, lang)}` : `${night.games.length} ${night.games.length === 1 ? "game" : "games"}, ${nightLength(night, lang)}`}</p>
        <ul className="tally-night-awards">
          {awards.map((a) => (
            <li key={a.key} className={`tally-night-award is-${a.key}`}>
              <Sitter seat={asSeat(a.who[0])} crown={a.key === "winner"} mood={a.mood} />
              <span>
                <small>{a.title[lang]}</small>
                <strong>{a.who.map((p) => p.name).slice(0, 2).join(zh ? "、" : ", ")}{a.who.length > 2 ? (zh ? ` 等 ${a.who.length} 人` : ` +${a.who.length - 2}`) : ""}</strong>
                <em>{a.line[lang]}</em>
              </span>
            </li>
          ))}
        </ul>
        <table className="tally-night-table">
          <thead>
            <tr>
              <th scope="col">{zh ? "谁" : "Who"}</th>
              <th scope="col">{zh ? "玩" : "Played"}</th>
              <th scope="col">{zh ? "赢" : "Won"}</th>
              <th scope="col">{zh ? "罚" : "Penalties"}</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <th scope="row">
                  <span className="tally-night-who">
                    <Sitter seat={asSeat(p)} />
                    <b>{p.name}</b>
                  </span>
                </th>
                <td>{p.games}</td>
                <td>{p.won}</td>
                <td>{p.pens}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="tally-night-games" aria-label={zh ? "玩过的" : "Games played"}>
          {night.games.slice(-12).map((g, i) => (
            <li key={i}>
              <Art name={g.g} />
              <span>{GAME_BY_ID[g.g].name[lang]}</span>
            </li>
          ))}
        </ul>
        <AddHere seats={seats} />
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void send()} disabled={busy}>
          {canShare() ? <Share2 size={19} aria-hidden="true" /> : <Download size={19} aria-hidden="true" />}
          {canShare() ? (zh ? "发战绩图" : "Share the picture") : zh ? "存战绩图" : "Save the picture"}
        </button>
        {failed && <p className="hint" role="status">{zh ? "图没做出来，再试一次" : "The picture didn't work. Try again"}</p>}
      </div>
    </Sheet>
  );
}
