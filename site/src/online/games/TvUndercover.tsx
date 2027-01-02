import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { sfx } from "../../lib/sfx";
import { castOnline, type Member } from "../../party/undercover/cast";
import type { StageEngine, Shot } from "../../party/undercover/engine";
import type { FaceName } from "../../party/undercover/Face";
import { asTheySit } from "../../party/undercover/layout";
import type { Look } from "../../party/undercover/Puppet";
import { ucSfx } from "../../party/undercover/sounds";
import { tellQuick } from "../../party/undercover/quick";
import { Stage, type Light } from "../../party/undercover/Stage";
import { Stamp } from "../../party/undercover/Stamp";
import { useVerdict } from "../../party/undercover/useVerdict";
import { Name, Say, WordPairCards } from "../../party/undercover/Words";
import { READ_MS, WRITE_MS } from "../../shared/engine/games/undercover";
import type { UcRole, UndercoverView } from "../../shared/protocol";
import { RoundTag, TvClock, TvShow, useArrivals, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { useRoom } from "../RoomContext";
import "../../styles/tv-undercover.css";

const TALK_MS = 40_000;
const VOTE_MS = 60_000;
const GUESS_MS = 50_000;
const IDLE: FaceName[] = ["calm", "think", "calm", "sly", "calm", "worry", "calm", "happy"];

/**
 * 谁是卧底 on the big screen: the same office as on the phones, from the door. Whoever is describing
 * stands under the lamp, with what has been said down the side; for the vote they line up with
 * their own words under them; the threads fly over when it's counted, the lamp goes out, and comes
 * back on who it was. No word, and no role, is on this screen before the game says it.
 */
export default function TvUndercover({ v, sound }: TvViewProps<UndercoverView>) {
  const runoff = v.pk.length > 0 && (v.phase === "talk" || v.phase === "vote");
  const { zh } = useLang();
  const clock =
    v.phase === "talk" && v.quick ? (
      <TvClock key={`w${v.round}`} endsAt={v.endsAt} total={WRITE_MS} sound={sound} />
    ) : v.phase === "talk" ? (
      <TvClock key={`t${v.round}-${runoff ? "pk" : ""}${v.speaker}`} endsAt={v.endsAt} total={TALK_MS} sound={sound} />
    ) : v.phase === "vote" ? (
      <TvClock key={`v${v.round}${runoff ? "pk" : ""}`} endsAt={v.endsAt} total={v.quick ? READ_MS : VOTE_MS} sound={sound} />
    ) : v.phase === "guess" ? (
      <TvClock key={`g${v.round}`} endsAt={v.endsAt} total={GUESS_MS} sound={sound} />
    ) : null;
  const tag = v.round > 0 && v.phase !== "setup" ? <RoundTag>{v.quick ? (zh ? "快局" : "Quick game") : zh ? `第 ${v.round} 轮${runoff ? " · 加赛" : ""}` : `Round ${v.round}${runoff ? " · run-off" : ""}`}</RoundTag> : null;
  return (
    <TvShow game="undercover" className="tvu" phase={v.phase} round={tag} clock={clock}>
      <Office v={v} sound={sound} />
    </TvShow>
  );
}

/** How much of the 1600x900 the words and the list of lines leave the picture. */
const FREE = { wide: { top: 96, bottom: 214, left: 60, right: 60 }, beside: { top: 96, bottom: 214, left: 0, right: 500 }, close: { top: 84, bottom: 236, left: 0, right: 0 }, end: { top: 110, bottom: 330, left: 60, right: 60 } };

function Office({ v, sound }: { v: UndercoverView; sound: boolean }) {
  const { zh, lang } = useLang();
  const { seats, players } = useSeats();
  const { room, offset } = useRoom();
  const engine = useRef<StageEngine | null>(null);
  const burst = useConfetti();
  const verdict = useVerdict(v, engine, !sound);
  const { step } = verdict;
  const playing = v.phase !== "setup";
  // (自己出题: whoever wrote the words isn't in the game, but they're in the photo at the end)
  const judge = v.judge ?? null;
  const seated = useMemo(() => (playing ? seats.filter((s) => v.inGame.includes(s.id) || (v.phase === "end" && s.id === judge)) : players), [playing, seats, players, v.inGame, v.phase, judge]);
  const cast = useMemo(() => castOnline(seated, room?.host), [seated, room?.host]);
  const round = useMemo(() => asTheySit(cast), [cast]);
  const writer = useMemo(() => castOnline(seats.filter((s) => s.id === judge), room?.host)[0], [seats, room?.host, judge]);
  const who = (id: string | null | undefined): Member | undefined => cast.find((m) => m.id === id) ?? (id && id === judge ? writer : undefined);
  const N = ({ id }: { id: string | null | undefined }) => {
    const m = who(id);
    return m ? <Name who={m} /> : <>?</>;
  };
  const names = (ids: string[]): ReactNode =>
    ids.map((id, i) => (
      <span key={id}>
        {i > 0 && (zh ? "、" : i === ids.length - 1 ? " and " : ", ")}
        <N id={id} />
      </span>
    ));

  const word = v.phase === "word";
  // 快局: everyone writes at once, on their own phone
  const quick = playing && !!v.quick;
  const writing = quick && v.phase === "talk";
  const lines = v.wrote ?? [];
  const speaker = v.phase === "talk" && !writing ? (v.order[v.speaker] ?? null) : null;
  useArrivals(v.ready, sound && word);
  const from = v.words ?? (v.adult ? "adult" : "daily");
  const wrote = (v.phase === "setup" && v.own?.wrote) || null;
  useArrivals(wrote ?? [], sound && !!wrote);
  useArrivals(lines, sound && writing);
  useArrivals(v.voted, sound && v.phase === "vote");
  useEffect(() => {
    if (speaker && sound) sfx.woodblock(1.1, 0.7);
  }, [speaker, v.round, sound]);
  useEffect(() => {
    if (v.phase === "setup") engine.current?.enter();
  }, [v.phase]);
  useEffect(() => {
    engine.current?.glance(v.phase === "setup" || word);
  }, [v.phase, word]);
  const cages = v.inGame.length - v.alive.length;
  const before = useRef(cages);
  useEffect(() => {
    if (v.phase === "talk" && cages > before.current && sound) ucSfx.cage();
    if (v.phase === "talk" || v.phase === "setup" || word) before.current = cages;
  }, [v.phase, cages, word, sound]);
  useEffect(() => {
    if (v.phase !== "end") return;
    const t = window.setTimeout(() => {
      burst({ x: 0.12, y: 0.7, angle: -62, spread: 50, count: 140, power: 30 });
      burst({ x: 0.88, y: 0.7, angle: -118, spread: 50, count: 140, power: 30 });
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase]);

  const roleName = (r: UcRole) => (r === "civ" ? (zh ? "平民" : "Civilian") : r === "uc" ? (zh ? "卧底" : "Undercover") : zh ? "白板" : "Blank");
  const lost = (r: UcRole) => (v.winner === "civ" ? r !== "civ" : v.winner === "blank" ? r !== "blank" : r === "civ");

  /* ================================================================ the picture */
  const looks: Record<string, Look> = {};
  let shot: Shot = { kind: "ring" };
  let light: Light = "on";
  let watch: string | null = null;
  let free = FREE.wide;
  const outId = v.out?.pid ?? null;
  const showing = v.phase === "reveal" || v.phase === "guess";
  for (const m of cast) if (playing && !v.alive.includes(m.id) && !(showing && m.id === outId)) looks[m.id] = { out: true, face: "dizzy", pose: "slump" };
  const each = (f: (id: string, i: number) => Look) => cast.forEach((m, i) => (v.alive.includes(m.id) || !playing) && (looks[m.id] = f(m.id, i)));
  if (v.phase === "setup") each((id, i) => (wrote?.includes(id) ? { face: "sly", badge: { text: "✓", tone: "ok" } } : { face: (wrote ? "think" : (["calm", "happy", "calm", "think", "sly"] as FaceName[])[i % 5]) as FaceName }));
  else if (word) {
    light = "low";
    each((id) => (v.ready.includes(id) ? { face: "happy", badge: { text: "✓", tone: "ok" } } : { face: "think", pose: "shy" }));
  } else if (writing) {
    each((id) => (lines.includes(id) ? { face: "happy", badge: { text: "✓", tone: "ok" } } : { face: "think" }));
  } else if (v.phase === "talk") {
    free = FREE.beside;
    shot = { kind: "ring", front: speaker, centre: speaker };
    watch = speaker;
    each((id, i) => (id === speaker ? { face: "talk", pose: "talk" } : { face: IDLE[(i + v.speaker + v.round) % IDLE.length] }));
  } else if (v.phase === "vote") {
    // everyone with what they said this round under them, while the table makes up its mind
    const lines = v.said.at(-1)?.desc ?? {};
    const some = Object.keys(lines).length > 0;
    shot = { kind: "line", ids: cast.filter((m) => v.alive.includes(m.id)).map((m) => m.id), head: 44, label: some ? 116 : 52 };
    each((id, i) => ({ face: v.pk.includes(id) ? "worry" : IDLE[(i * 5 + v.round) % IDLE.length], tag: lines[id] ?? (some && (!v.pk.length || v.pk.includes(id)) ? (quick ? (zh ? "没写" : "wrote nothing") : zh ? "口头说了" : "said it aloud") : null), badge: v.voted.includes(id) ? { text: "✓", tone: "ok" } : null }));
  } else if (showing) {
    if (step === "count" || !v.out) {
      const ids = cast.filter((m) => v.alive.includes(m.id) || m.id === outId).map((m) => m.id);
      shot = { kind: "line", ids, head: 44, label: 52 };
      for (const id of ids) looks[id] = { face: verdict.landed[id] ? "shock" : "calm", badge: verdict.landed[id] ? { text: zh ? `${verdict.landed[id]} 票` : String(verdict.landed[id]), tone: v.pk.includes(id) && step !== "count" ? "doubt" : "vote" } : null };
    } else if (outId) {
      const role = v.out.role;
      const dark = step === "dark";
      const right = v.guess?.right;
      free = FREE.close;
      shot = { kind: "close", id: outId };
      watch = outId;
      light = dark ? "off" : right ? "party" : v.phase === "guess" ? "low" : role === "uc" ? "siren" : role === "civ" ? "cold" : "on";
      each(() => (dark || role === "civ" ? { face: "shock" } : right ? { face: "worry" } : { face: "happy", pose: step === "told" ? "cheer" : "rest" }));
      looks[outId] = dark ? { face: "shock" } : { role, face: role === "uc" ? "sly" : "cry", pose: right || role === "uc" ? "cheer" : role === "civ" ? "slump" : "rest" };
      for (const id of Object.keys(looks)) if (id !== outId) looks[id] = { ...looks[id], nameless: true };
    }
  } else if (v.phase === "end" && v.roles) {
    const ids = cast.filter((m) => v.roles![m.id] || m.id === judge).map((m) => m.id);
    free = FREE.end;
    shot = { kind: "line", ids, label: 84 };
    light = "party";
    for (const id of ids) {
      if (id === judge) {
        looks[id] = { role: "judge", face: "happy", tag: zh ? "法官" : "Judge", tone: "judge" };
        continue;
      }
      const r = v.roles[id];
      looks[id] = { role: r, face: lost(r) ? "cry" : r === "uc" ? "sly" : "happy", pose: lost(r) ? "slump" : "cheer", tag: quick && r !== "civ" && (v.side ?? 0) > 1 && v.alive.includes(id) ? (zh ? "漏网" : "Got away") : roleName(r), tone: r };
    }
  }
  const bulbs = useMemo(() => {
    const ms = quick ? WRITE_MS : TALK_MS;
    return v.phase === "talk" && v.endsAt ? { from: v.endsAt - offset - ms, ms } : null;
  }, [v.phase, v.endsAt, offset, quick]);

  /* ================================================================ the words */
  const say = (() => {
    if (v.phase === "setup" && wrote)
      return (
        <Say
          k="setup-own"
          head={zh ? "在手机上写两个像又不一样的词" : "On your phone, write two similar words"}
          sub={
            players.length < 5
              ? zh
                ? `自己出题要 5 个人，还差 ${5 - players.length} 个`
                : `Your own words need 5 players: ${5 - players.length} more`
              : zh
                ? `${wrote.length} 个人写好了。抽到谁的，谁当法官`
                : `${wrote.length} handed in. Whoever's pair is drawn judges`
          }
        />
      );
    if (v.phase === "setup")
      return (
        <Say
          k="setup"
          head={
            zh ? (
              <>
                {players.length} 个人里，混进了 {v.uc} 个卧底{v.blank ? "和 1 个白板" : ""}
              </>
            ) : (
              <>
                {players.length} at the table, {v.uc} undercover{v.blank ? " and 1 blank" : ""}
              </>
            )
          }
          sub={
            players.length < 4
              ? zh
                ? `至少 4 个人，还差 ${4 - players.length} 个`
                : `Needs 4 players: ${4 - players.length} more`
              : `${zh ? "大家的词都一样，只有卧底的差一点点。主人在手机上发词" : "Everyone gets the same word; the undercover's is a little off. The host deals on their phone"}${from === "adult" ? (zh ? "（成人档）" : " (adults only)") : from === "van" ? (zh ? "（温哥华的词）" : " (Vancouver words)") : ""}`
          }
        />
      );
    if (word)
      return (
        <Say
          k={`word-${v.redeals}`}
          head={v.redeals > 0 ? (zh ? "换了一组新词，再看一次" : "A fresh pair: look again") : zh ? "在自己的手机上按住看词" : "Hold the card on your phone to see your word"}
          sub={
            <>
              {writer && (zh ? <><N id={judge} /> 出的题，当法官。</> : <><N id={judge} /> wrote the words and judges. </>)}
              {zh ? `${v.ready.length} / ${v.alive.length} 看好了` : `${v.ready.length} / ${v.alive.length} ready`}
            </>
          }
        />
      );
    if (writing) return <Say k="write" head={zh ? "在手机上写一句话描述你的词" : "On your phone, describe your word in one line"} sub={<span className="tabular">{zh ? `大家同时写，写完一起亮出来。${lines.length} / ${v.alive.length} 写好了` : `Everyone at once; then all the lines are shown. ${lines.length} / ${v.alive.length} in`}</span>} />;
    if (v.phase === "talk")
      return (
        <Say
          k={`talk-${v.round}-${v.speaker}`}
          head={
            <>
              <N id={speaker} /> {zh ? "在描述自己的词" : "is describing their word"}
            </>
          }
          sub={v.pk.length ? (zh ? "平票加赛，再说一句" : "Tie run-off: one more line") : `${Math.min(v.speaker + 1, v.order.length)} / ${v.order.length}`}
        />
      );
    if (v.phase === "vote") return <Say k="vote" head={v.pk.length ? zh ? <>加赛：在 {names(v.pk)} 之间投</> : <>Run-off: vote between {names(v.pk)}</> : zh ? "谁是卧底？在手机上投" : "Who's undercover? Vote on your phone"} sub={<span className="tabular">{quick && (v.side ?? 1) > 1 ? (zh ? `票最多的 ${v.side} 个一起逮捕。` : `The ${v.side} with the most are arrested. `) : ""}{zh ? `${v.voted.length} / ${v.voters.length} 投了` : `${v.voted.length} / ${v.voters.length} voted`}</span>} />;
    if (showing && step === "count") return <Say k="count" head={zh ? "开票" : "Counting the votes"} sub={quick && (v.side ?? 1) > 1 ? (zh ? `票最多的 ${v.side} 个一起逮捕` : `The ${v.side} with the most are arrested`) : undefined} />;
    if (showing && !v.out && quick) return <Say k="no-votes" head={zh ? "没人投票，卧底溜了" : "Nobody voted, so they got away"} />;
    if (showing && !v.out) return <Say k={`tie-${v.round}`} head={v.pk.length ? (zh ? "平票，加赛" : "A tie: run-off") : zh ? "平票，这轮没人出局" : "A tie. Nobody goes this round"} sub={v.pk.length ? zh ? <>{names(v.pk)} 再各说一句，其他人只在他们中间投</> : <>{names(v.pk)} say one more line each, then the rest vote between them</> : undefined} />;
    if (showing && step === "dark") return <Say k={`dark-${outId}`} head={zh ? <><N id={outId} /> 的真实身份是…</> : <><N id={outId} /> is really…</>} />;
    if (v.phase === "guess") return <Say k="guess" head={<Stamp side="blank">{roleName("blank")}</Stamp>} sub={zh ? <>白板猜词：<N id={outId} /> 正在猜平民的词，猜中就一个人赢</> : <>The blank's guess: if <N id={outId} /> gets the civilians' word, they win alone</>} />;
    if (v.phase === "reveal" && v.out) {
      const role = v.out.role;
      const left = v.alive.length;
      const lamp = quick && !v.guess?.right ? tellQuick(zh, { role, held: v.held ?? 0, caught: v.caught ?? 0, side: v.side ?? 1, civWon: v.winner === "civ" }) : null;
      const result = lamp && !v.guess
        ? lamp
        : v.guess
        ? v.guess.text
          ? zh
            ? `猜「${v.guess.text}」，${v.guess.right ? "猜中了，一个人赢！" : "没猜中"}`
            : `Guessed "${v.guess.text}": ${v.guess.right ? "right, and wins alone!" : "wrong"}`
          : zh
            ? "没猜，时间到了"
            : "Ran out of time"
        : v.winner === "civ"
          ? zh
            ? "一个不剩，全抓到了"
            : "That's all of them"
          : v.winner === "uc"
            ? zh
              ? "平民不够多了，卧底赢了"
              : "Too few civilians left: the undercover side wins"
            : role === "civ"
              ? zh
                ? `抓错人了，还剩 ${left} 人`
                : `The wrong one. ${left} left`
              : zh
                ? `抓到了！还剩 ${left} 人`
                : `Got one! ${left} left`;
      return <Say k={`out-${v.round}-${outId}-${!!v.guess}`} head={<Stamp side={role}>{roleName(role)}</Stamp>} sub={step === "told" ? (lamp && v.guess ? `${result}${zh ? "。" : ". "}${lamp}` : result) : "\u00a0"} />;
    }
    if (v.phase === "end" && v.pair)
      return (
        <Say k="end" head={v.winner === "civ" ? (zh ? "结案：平民赢了" : "Case closed: civilians win") : v.winner === "blank" ? (zh ? "结案：白板一个人赢了" : "Case closed: the blank wins alone") : zh ? "结案：卧底赢了" : "Case closed: undercovers win"} sub={!v.out ? (zh ? "有人离开了桌子，这局提前结束" : "Someone left the table, so this game ended early") : undefined}>
          <WordPairCards civ={v.pair.civ} uc={v.pair.uc} lang={lang} delay={0.5} />
        </Say>
      );
    return null;
  })();

  return (
    <>
      <div className="tvu-office">
        <Stage cast={round} looks={looks} shot={shot} light={light} watch={watch} free={free} engineRef={engine} threads={verdict.threads} bulbs={bulbs} />
        <i className="tvu-shade" aria-hidden="true" />
      </div>
      {v.phase === "talk" && !writing && <Lines v={v} who={who} />}
      <div className="tvu-words" data-beside={(v.phase === "talk" && !writing) || undefined}>
        {say}
      </div>
    </>
  );
}

/** 口供: what each has said this round, down the side; under it what the same one said before, since a story that changes gives people away. */
function Lines({ v, who }: { v: UndercoverView; who: (id: string) => Member | undefined }) {
  const { zh } = useLang();
  const order = v.order.filter((id) => who(id));
  // a long table: whoever is up now stays in the middle of what fits
  const now = Math.max(0, order.indexOf(v.order[v.speaker] ?? ""));
  const fit = 8;
  const from = Math.max(0, Math.min(order.length - fit, now - 5));
  return (
    <aside className="tvu-lines">
      <h2>{v.pk.length ? (zh ? "加赛" : "Run-off") : zh ? "口供" : "On the record"}</h2>
      <ol>
        {order.slice(from, from + fit).map((id) => {
          const m = who(id)!;
          const i = v.order.indexOf(id);
          const state = i < v.speaker ? "done" : i === v.speaker ? "now" : "next";
          const earlier = v.said
            .filter((r) => r.desc[id])
            .map((r) => r.desc[id])
            .slice(-1)[0];
          return (
            <li key={id} data-state={state}>
              <Name who={m} />
              <p>{v.desc[id] ?? (state === "done" ? (zh ? "口头说了" : "said it aloud") : state === "now" ? "…" : "")}</p>
              {earlier && <small>{zh ? `之前：${earlier}` : `Before: ${earlier}`}</small>}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
