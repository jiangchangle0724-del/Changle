import { useEffect } from "react";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { useSecondsLeft } from "../../party/common";
import { Fuse } from "../../party/saynext/Fuse";
import { Answers, AwardList, awardLines, CardFace, Wins } from "../../party/saynext/Parts";
import { kindName, sideName } from "../../party/saynext/say";
import type { SaynextView } from "../../shared/protocol";
import { cardOf, SIDES } from "../../shared/saynext/rules";
import { RoundTag, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";
import { useRoom } from "../RoomContext";
import { useFuse } from "./NetSayNext";

/** 接得上 on the big screen: the card, the fuse, and whose it is. */
export default function TvSayNext({ v, sound }: TvViewProps<SaynextView>) {
  const { zh } = useLang();
  const t = v.table;
  return (
    <TvShow game="saynext" className="sn-tv" phase={t?.phase ?? "ready"} round={t && t.phase !== "end" ? <RoundTag>{zh ? `第 ${t.round + 1} 局 / 3` : `Round ${t.round + 1} of 3`}</RoundTag> : null}>
      <Floor v={v} sound={sound} />
    </TvShow>
  );
}

function Floor({ v, sound }: { v: SaynextView; sound: boolean }) {
  const { zh } = useLang();
  const { now } = useRoom();
  const { players, name } = useSeats();
  const burst = useConfetti();
  useEffect(() => holdBackground(), []);
  const t = v.table;
  const burning = useFuse(v, sound);
  const voteIn = useSecondsLeft(t?.phase === "vote" && v.voteEnd ? v.voteEnd : null, now);
  const readIn = useSecondsLeft(t?.phase === "burn" ? t.at : null, now);
  const over = t?.phase === "end";
  useEffect(() => {
    if (!over) return;
    const id = window.setTimeout(() => {
      if (sound) sfx.win();
      burst({ x: v.winner === "left" ? 0.3 : 0.7, y: 0.55, angle: -90, spread: 100, count: 200, power: 34 });
    }, 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const who = (p: string | null | undefined) => name(p ?? "") || (zh ? "走了的人" : "someone");
  const team = (side: (typeof SIDES)[number]) => (
    <section key={side} data-side={side} data-now={(!!t && t.phase !== "end" && t.turn === side) || undefined}>
      <h3>{sideName(side, zh)}</h3>
      <ul>
        {v.teams[side].map((p) => {
          const s = players.find((x) => x.id === p);
          return (
            s && (
              <li key={p} data-called={t?.called === p || undefined}>
                <SeatFace seat={s} size={56} />
                <span>{s.name}</span>
              </li>
            )
          );
        })}
      </ul>
    </section>
  );
  const head = !t
    ? zh ? "接上一句，别让引线烧完" : "Say what comes next, before the fuse runs out"
    : over
      ? v.winner && (zh ? `${sideName(v.winner, true)}赢了` : `${sideName(v.winner, false)} wins`)
      : t.phase === "boom"
        ? zh ? `${sideName(t.turn, true)}没接上` : `${sideName(t.turn, false)} ran out`
        : t.phase === "vote"
          ? zh ? `刚才那个，算吗？${voteIn}` : `Does that one count? ${voteIn}`
          : readIn > 0 && t.n === 0
            ? zh ? `${kindName(cardOf(t).kind, true)}，${sideName(t.turn, true)}先来 ${readIn}` : `${kindName(cardOf(t).kind, false)}: ${sideName(t.turn, false)} starts ${readIn}`
            : t.called
              ? zh ? `${who(t.called)}来接！` : `${who(t.called)}, you!`
              : zh ? `${sideName(t.turn, true)}接！` : `${sideName(t.turn, false)}, go!`;
  return (
    <div className="sn-tv-floor" data-side={t?.turn}>
      <h2 className="tabular">{head}</h2>
      <div className="sn-tv-mid sn-teams">
        {team("left")}
        {!t ? (
          <img src="/art/v1/saynext/lit.webp" alt="" width={560} height={560} draggable={false} />
        ) : t.phase === "boom" || over ? (
          <div className="sn-tv-boom">
            <img src={over ? "/art/v1/saynext/lit.webp" : "/art/v1/saynext/boom.webp"} alt="" width={560} height={560} draggable={false} />
            <Wins wins={t.wins} zh={zh} />
          </div>
        ) : (
          <Fuse burning={burning} side={t.turn}>
            <CardFace t={t} zh={zh} />
          </Fuse>
        )}
        {team("right")}
      </div>
      {t?.phase === "boom" && <Answers t={t} zh={zh} />}
      {over && v.awards && <AwardList lines={awardLines(v.awards, (p) => who(p), zh)} />}
      {t && !over && t.phase !== "boom" && <Wins wins={t.wins} zh={zh} now={t.turn} />}
    </div>
  );
}
