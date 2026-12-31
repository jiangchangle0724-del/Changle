import { useRoom } from "../../online/RoomContext";
import { Ktv } from "../../party/drama/Ktv";
import { colorOfSeat } from "../../party/drama/Puppet";
import { Words } from "../../party/drama/Words";
import type { T } from "../../i18n";
import { RoundTag, TvShow } from "../../tv/show";
import type { FollowProps } from "./GuestFollow";
import { PlayStage, playOf, usePlay, useScript, useSince, whoColor, type Onstage, type PlayAt } from "./acting";
import { dareOf } from "./TruthGuest";
import "../../styles/tv-drama.css";

/**
 * 戏精大赏 for a dare, on the big screen: the whole stage, and under it the line they are on, all of it at once and lit as it is said, the way
 * karaoke has it: whoever is acting can read it from here, with both hands free.
 */
export default function ActWatch({ show, lang, heat, by, people, sound, aside }: FollowProps) {
  const zh = lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  const { room, now } = useRoom();
  const { guest, live } = show;
  const play = playOf(guest);
  const seed = show.seed ?? show.at;
  const script = useScript(guest, heat, seed);
  const me = people.find((p) => p.id === show.by);
  const mate = live?.with ? people.find((p) => p.id === live.with) : undefined;
  const cast: Onstage[] = script.roles.map((_, k) => (k === 0 ? (me ?? { id: "", name: by }) : (mate ?? { id: "", name: aside ? tx(aside) : zh ? "TA" : "Them" })));
  const where: PlayAt = live && (live.step === "play" || live.step === "bow") ? { step: live.step, line: live.line ?? 0, at: live.at } : { step: "title", line: 0, at: 0 };
  const { step } = where;
  const i = Math.min(where.line, script.lines.length - 1);
  const line = script.lines[i];
  const p = usePlay({ guest, script, cast, seats: room?.seats, where, seed, lang, plays: sound, now });
  const since = useSince(`${step}|${i}`, () => now() - (p.cue?.starts ?? 0));
  const color = colorOfSeat(p.actors[line.by].seat);
  const words = tx(line.say);
  return (
    <TvShow game="drama" className={`tvd is-act tg-tvact`} phase="act" round={<RoundTag>{dareOf(by, lang)}</RoundTag>}>
      <div className="tvd-theatre is-act">
        <PlayStage p={p} step={step} line={i} sound={sound} title={<strong>{zh ? `《${play.name.zh}》` : play.name.en}</strong>} />
      </div>
      {step === "title" ? (
        <div className="tvd-sub is-free">
          <strong>{zh ? "马上开演" : "The show is about to start"}</strong>
          <span>
            {script.roles.map((r, k) => (
              <span key={k} className="tg-act-role" style={whoColor(colorOfSeat(p.actors[k].seat))}>
                <b>{cast[k].name}</b>
                {tx(r.name)}
              </span>
            ))}
          </span>
        </div>
      ) : step === "bow" ? (
        <div className="tvd-sub is-free">
          <strong>{zh ? "演完了！" : "Bravo!"}</strong>
          <span>{tx(play.done ?? { zh: "谁笑了？认罚！", en: "Who laughed? Take the penalty!" })}</span>
        </div>
      ) : (
        <div className="tvd-sub tg-tvact-sub" key={i}>
          <span className="tvd-sub-who" style={whoColor(color)}>
            <strong>{cast[line.by].name}</strong>
            <small>{line.how ? tx(line.how.name) : tx(script.roles[line.by].name)}</small>
          </span>
          <span className="tvd-sub-words">
            {line.how && (
              <span className="tg-tvact-tip">
                <Words text={tx(line.how.tip)} />
              </span>
            )}
            <span className="tvd-sub-say" data-long={(zh ? Array.from(words).length : words.length / 2.3) > 42 || undefined}>
              <Ktv text={line.how ? (zh ? `「${words}」` : `“${words}”`) : words} zh={zh} mode="fill" since={since} />
            </span>
          </span>
        </div>
      )}
    </TvShow>
  );
}
