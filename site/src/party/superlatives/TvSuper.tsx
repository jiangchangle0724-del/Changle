import { useEffect, useRef, useState } from "react";
import { seatColor } from "../../account/Avatar";
import { heatOf, PACK_NAMES, PACKS, proveOf } from "../../data/superlatives";
import { useCue, useRoom, useRoomEvent } from "../../online/RoomContext";
import { HIDDEN } from "../../shared/engine/games/superlatives";
import type { SuperView } from "../../shared/protocol";
import { RoundTag, TvClock, TvShow, useArrivals, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { Art } from "../../ui/Art";
import { useNightHost } from "./host";
import { bestOf, lastTitles, type Won } from "./last";
import { Cast, Doll } from "./night/Cast";
import { Envelope, SlipBack, type EnvelopeHandle } from "./night/Envelope";
import { House, KINDS, type HouseHandle } from "./night/House";
import { Sign } from "./night/Sign";
import { Theatre, type Scene } from "./night/Theatre";
import type { WinnerHandle, WinnerStar } from "./night/Winner";
import { FinaleScene, hitBy, Named, Said, tellTitle, Told, WinScene } from "./parts";
import { Offer, ProveScene } from "./Prove";
import { modeName } from "./Rules";
import { useSeatMemory } from "./seats";
import { play } from "./sounds";
import "../../styles/tv-superlatives.css";

const VOTE_MS = 45_000;
const ASK_MS = 60_000;
const DARE_MS = 45_000;

/**
 * 最佳称号 on the big screen: the same little theatre as on the phones, on its wide stage. The title on its
 * sign and everyone under it, a tick by whoever has voted (never for whom); the envelope with the card coming
 * up exactly as the presenter pulls it on their phone; the winner on the podium with the house in front of
 * the stage, throwing what the phones throw; and the group photo.
 */
export default function TvSuper({ v, sound }: TvViewProps<SuperView>) {
  const { zh, tr, other } = useLang();
  const { players } = useSeats();
  // (a winner who left the table mid-award is still the winner, with their own name and colour)
  const { seat, name, gone } = useSeatMemory();
  const star = (id: string): WinnerStar => {
    const s = seat(id);
    return { id, name: name(id), color: s ? seatColor(s) : 0, hat: s?.h, seat: s };
  };
  const cast = players.map((p) => star(p.id));
  const and = (ids: string[]) => ids.map(name).join(zh ? "、" : " & ");

  const envelope = useRef<EnvelopeHandle>(null);
  const winner = useRef<WinnerHandle>(null);
  const house = useRef<HouseHandle>(null);
  /** the presenter has broken the seal */
  const [unsealed, setUnsealed] = useState(false);
  useEffect(() => setUnsealed(false), [v.phase, v.round]);
  useRoomEvent((e) => {
    if (e.k !== "fx" || !e.pid || !e.data) return;
    if (e.fx === "pull") {
      envelope.current?.follow(e.data[0] / 100);
      if (e.data[0] > 0) setUnsealed(true);
    }
    if (e.fx === "throw") house.current?.toss(e.pid, KINDS[e.data[0]] ?? "rose");
  });
  useArrivals(v.phase === "vote" ? v.voted : [], sound);
  // (one voice in the room: a phone that only watches leaves it to the host's, unless it is the host's, or was asked to play the show)
  const { screen, isHost, room } = useRoom();
  const speaks = !v.quiet && (screen || isHost || (room?.screens ?? 0) > 0);
  const mc = useNightHost(v, sound && speaks, zh ? "zh" : "en", unsealed);

  const scene: Scene = v.phase === "setup" ? "wait" : v.phase === "vote" ? "ballot" : v.phase === "open" ? "open" : v.phase === "reveal" ? "win" : v.phase === "ceremony" ? "photo" : "hush";
  const voted = v.voted.filter((id) => players.some((p) => p.id === id));
  const ids = [...players.map((p) => p.id), ...gone(Object.keys(v.awards).filter((id) => v.awards[id].length > 0))];
  const awards: Record<string, Won[]> = Object.fromEntries(Object.entries(v.awards).map(([id, list]) => [id, list.map((a) => ({ ...a, by: a.by ? name(a.by) : undefined }))]));

  /** 来真的: what whoever won this title can do about it */
  const dare = v.phase === "reveal" && !v.custom && !v.ours ? proveOf(v.title) : null;
  /** AI 写你们的奖: who it was about, once it has been told */
  const about = v.phase === "reveal" ? (v.about ?? null) : null;
  useCue(!!about, () => tellTitle(hitBy(v.winners, about), !sound));
  const tag = (
    <RoundTag>
      {v.phase === "setup" ? (zh ? `${v.total} 个奖` : `${v.total} awards`) : zh ? `第 ${v.round} 个奖` : `Award ${v.round}`}
      {v.phase !== "setup" && <small>{zh ? ` / 共 ${v.total} 个` : ` of ${v.total}`}</small>}
    </RoundTag>
  );
  return (
    <TvShow
      game="superlatives"
      className="tvs"
      phase={v.phase}
      round={tag}
      clock={v.phase === "vote" ? <TvClock endsAt={v.endsAt} total={VOTE_MS} sound={sound} /> : v.phase === "ask" ? <TvClock endsAt={v.endsAt} total={ASK_MS} sound={false} /> : v.phase === "dare" ? <TvClock endsAt={v.endsAt} total={DARE_MS} sound={sound} /> : null}
    >
      <Theatre wide className="is-tv" scene={scene} heat={heatOf(v.packs)} shut={v.phase === "setup"} quiet={!sound}>
        {v.phase === "setup" && (
          <div className="aw-pass tvs-wait">
            <span className="tvs-cup" aria-hidden="true">
              <Art name="superlatives" set="hero" eager />
            </span>
            <h2 className="aw-pass-name is-wide">{zh ? "颁奖夜，马上开场" : "Awards night starts soon"}</h2>
            <p className="aw-pass-note">
              {[modeName(v.mode === "whisper" ? "whisper" : "secret", zh), ...PACKS.filter((p) => v.packs.includes(p)).map((p) => tr(PACK_NAMES[p]))].join(" · ")}
            </p>
            <Cast people={cast} label={zh ? "今晚的人" : "Tonight's people"} />
          </div>
        )}

        {v.phase !== "setup" && v.phase !== "reveal" && v.phase !== "ceremony" && <Sign key={v.phase === "open" ? "open" : "sign"} className={v.phase === "open" ? "is-small is-aside" : ""} main={tr(v.title)} second={v.custom || v.title.zh === HIDDEN.zh ? undefined : other(v.title)} onDown={() => (sound && play("sign"), mc.announce())} late={v.phase === "vote" && v.round === 1 ? 0.3 : 0} />}

        {v.phase === "vote" && (
          <>
            <p className="aw-ask">
              {v.ours === "one" ? (zh ? "写的是你们当中一个人，在手机上投：是谁？" : "It was written about one of you. Vote on your phone: who?") : zh ? "在手机上投票：这个奖给谁？" : "Vote on your phone: who gets it?"}
              <b className="tvs-count tabular">
                {voted.length}/{players.length}
              </b>
            </p>
            <div className="aw-gap" />
            <Cast people={cast} done={voted} label={zh ? "今晚的人" : "Tonight's people"} />
          </>
        )}

        {v.phase === "open" && (
          <>
            {v.opener && (
              <div className="tvs-host">
                <Doll star={star(v.opener)} mood="wow" />
                <p>
                  <small>{zh ? "开奖嘉宾" : "Presented by"}</small>
                  <strong>{name(v.opener)}</strong>
                </p>
              </div>
            )}
            {unsealed && <p className="tvs-and">{zh ? "得奖的是……" : "And the award goes to…"}</p>}
            <Envelope key={`${v.round}:${v.opener}`} ref={envelope} held quiet={!sound} label={zh ? "装着得奖人的信封" : "The winner's envelope"} card={<SlipBack />} />
          </>
        )}

        {v.phase === "reveal" && v.real === "on" && dare && (
          <ProveScene stars={v.winners.map(star)} names={and(v.winners)} dare={dare} zh={zh} handle={winner} still>
            <House key={v.round} ref={house} people={cast.filter((s) => !v.winners.includes(s.id))} target={winner} only="" label={zh ? "台下的人" : "The house"} quiet={!sound} />
          </ProveScene>
        )}
        {v.phase === "reveal" && v.counts && !(v.real === "on" && dare) && (
          <WinScene
            winners={v.winners.map(star)}
            names={and(v.winners)}
            title={tr(v.title)}
            handle={winner}
            quiet={!sound}
            said={
              <>
                {about ? <Told zh={zh} name={name(about)} hit={hitBy(v.winners, about)} /> : <Said zh={zh} winners={v.winners} counts={v.counts} voted={v.voted} streak={v.streak} name={name} />}
                {v.real === "asked" && dare && <Offer dare={dare} zh={zh} />}
              </>
            }
          >
            <House key={v.round} ref={house} people={cast.filter((s) => !v.winners.includes(s.id))} target={winner} only="" label={zh ? "台下的人" : "The house"} quiet={!sound} caught={about} />
          </WinScene>
        )}

        {v.phase === "ask" && v.asker && <Named star={star(v.asker)} lead={zh ? "正在偷偷看题的是" : "Reading the title alone:"} name={name(v.asker)} line={zh ? "等TA大声说出一个名字" : "They are about to name someone"} />}
        {(v.phase === "dare" || v.phase === "peek") && v.named && (
          <Named
            star={star(v.named)}
            mood="wow"
            lead={zh ? `${name(v.asker ?? "")} 说的是` : `${name(v.asker ?? "")} says`}
            name={zh ? `${name(v.named)}！` : `${name(v.named)}!`}
            line={
              v.phase === "dare" ? (zh ? "想知道题目吗？" : "Want to know the title?") : v.seen ? (zh ? "TA看过题了。想知道？问TA" : "They saw it. Want to know? Ask them") : zh ? "不想知道也行，最后大合照时揭晓" : "Fair enough. It comes out with the group photo"
            }
          />
        )}

        {v.phase === "ceremony" && (
          <>
            <FinaleScene people={ids.map(star)} last={lastTitles({ ids, awards, hits: v.hits, nods: v.nods ?? {}, threw: v.threw ?? {}, proved: v.proved, rounds: v.round })} awards={awards} best={bestOf({ ids, awards })} tr={tr} zh={zh} quiet={!sound} />
            <p className="tvs-take">{zh ? "合照在每个人的手机上，点「存合照」" : "The photo is on everyone's phone"}</p>
          </>
        )}
      </Theatre>
    </TvShow>
  );
}
