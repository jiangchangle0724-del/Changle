import { Crown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { Stand } from "../../party/stand/Stand";
import { Alone } from "../../party/strike/play";
import { BEST, endTitle, HOUSE, lookOn, modeLine, MODE_NAME, SIDE_COLOR, sideName, sizeName } from "../../party/strike/say";
import type { Ears } from "../../party/strike/scene";
import { Blind, Plate, useTable } from "../../party/strike/Table";
import type { Match } from "../../party/strike/together";
import type { StrikeView } from "../../shared/protocol";
import { MODES, SIDES, TOGETHER, wonBy } from "../../shared/strike/rules";
import { TvShow, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { useTogether } from "./NetStrike";

const ALL: Ears = { own: 1, table: 1, hall: 1 };
const NONE: Ears = { own: 0, table: 0, hall: 0 };
const SEEN_MS = 7000;

/** 趁热打铁 on the big screen: the table from the side, both forges at its ends, everybody's name by their spout, and all the noise. */
export default function TvStrike({ v, sound }: TvViewProps<StrikeView>) {
  return (
    <TvShow game="strike" className="sk-tv" phase={v.phase}>
      <Forges v={v} sound={sound} />
    </TvShow>
  );
}

function Forges({ v, sound }: { v: StrikeView; sound: boolean }) {
  const { zh, lang } = useLang();
  const { players, name } = useSeats();
  const { box, scene, hud, blind } = useTable(reduced(), sound ? ALL : NONE);
  const { match } = useTogether(v);
  const [spouts, setSpouts] = useState<{ x: number; y: number }[]>([]);
  useEffect(() => holdBackground(), []);

  const begun = useRef<Match | null>(null);
  const quiet = v.phase === "ready" || !match;
  useEffect(() => {
    if (!scene || !quiet) return;
    begun.current = null;
    const lay = () => ({ seed: 1 + Math.floor(Math.random() * 0x7ffffff), n: v.n, mode: MODES.indexOf(v.mode), level: 1 });
    scene.attract(new Alone(lay(), lay));
    scene.start();
  }, [scene, quiet, v.mode, v.n]);
  useEffect(() => {
    if (!scene || !match || begun.current === match || v.phase !== "play") return;
    begun.current = match;
    scene.begin({ play: match, here: [], view: "side", who: v.who });
    setSpouts(scene.spouts());
    scene.start();
  }, [scene, match, v.phase, v.who]);

  const over = v.phase === "end";
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    setWaited(false);
    if (!over) return;
    const t = window.setTimeout(() => setWaited(true), begun.current ? SEEN_MS : 0);
    return () => window.clearTimeout(t);
  }, [over, v.match?.round]);
  const done = over && (waited || hud?.phase === "done");
  const top = done && begun.current && v.result && v.result.over < 2 ? v.result.best[0] : undefined;
  const praised = useRef(0);
  useEffect(() => {
    if (!top || !scene || !sound || praised.current === v.match?.round) return;
    praised.current = v.match!.round;
    scene.praise(({ goals: "tgoal", saves: "tsave", hot: "thot", shots: "tshot", lit: "tgoal", hits: "tshot" } as const)[top.k]);
  }, [top, scene, sound, v.match]);

  const together = TOGETHER[v.mode];
  const out = players.filter((p) => !v.sides[p.id]).map((p) => p.name);
  const house = HOUSE[v.who][lang];
  const names: [string, string] = [sideName("gold", zh), sideName("jade", zh)];
  const who = (i: number) => {
    const p = v.match?.men[i];
    return (p && name(p)) || house;
  };
  return (
    <>
      <div className="sk-tv-view" ref={box} role="img" aria-label={zh ? "石道两头各一座炉子" : "A stone lane with a forge at each end"} />
      {blind && <Blind />}
      {v.phase === "ready" && (
        <div className="sk-tv-lobby">
          <h2>{MODE_NAME[v.mode][lang]}</h2>
          <p>{modeLine(v.mode, v.n, zh)}</p>
          <div className="sk-tv-stands">
            {SIDES.map((side) => (
              <Stand key={side} color={SIDE_COLOR[side]} name={sideName(side, zh)} people={players.filter((p) => v.sides[p.id] === side).map((seat) => ({ id: seat.id, name: seat.name, seat }))} />
            ))}
          </div>
          <p className="sk-tv-size">
            {sizeName(v.n, together, zh)}
            {2 * v.n > players.length && (zh ? `，空炉口由${house}来打` : `, the ${house.toLowerCase()} fills in`)}
          </p>
          {out.length > 0 && <p className="sk-tv-out">{lookOn(out, false, zh)}</p>}
        </div>
      )}
      {v.phase !== "ready" && !done && hud && (
        <>
          <Plate hud={hud} names={names} />
          <p className="sk-tv-line" data-on={!!hud.line || undefined}>
            {hud.line}
          </p>
          <ul className="sk-tv-names">
            {spouts.map((at, i) => (
              <li key={i} data-side={i < v.n ? "gold" : "jade"} data-house={!v.match?.men[i] || undefined} style={{ left: `${at.x}%`, top: `${at.y}%`, ["--room" as string]: `${i < v.n ? at.x : 100 - at.x}%` }}>
                {who(i)}
              </li>
            ))}
          </ul>
        </>
      )}
      {done && v.result && (
        <div className="sk-tv-end">
          <h2 data-side={v.result.over === 1 ? "jade" : "gold"}>{endTitle(v.result, zh)}</h2>
          <div className="sk-tv-stands">
            {SIDES.filter((side) => wonBy(v.result!, side)).map((side) => {
              const ids = (v.match?.men ?? []).filter((_, i) => (i < v.n ? "gold" : "jade") === side);
              const people = players.filter((p) => ids.includes(p.id)).map((seat) => ({ id: seat.id, name: seat.name, seat }));
              return people.length ? <Stand key={side} color={SIDE_COLOR[side]} people={people} wear={() => "crown"} mood={() => "cheer"} /> : null;
            })}
          </div>
          <ul className="sk-best">
            {v.result.best.map((b, i) => (
              <li key={b.k}>
                <span>{BEST[b.k].name[lang]}</span>
                <b data-side={b.i < v.n ? "gold" : "jade"}>
                  {i === 0 && <Crown size={24} aria-hidden="true" />} {who(b.i)}
                </b>
                <em className="tabular">{BEST[b.k].say(b.v, zh)}</em>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
