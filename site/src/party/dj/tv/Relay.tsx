/**
 * 禁词接歌 on the big screen (Dec 24): the round's word on a sign in the middle, its bulbs going out with the line's
 * time, whoever sings under it with the mic; red down one side and blue down the other, each with a word under tape
 * that only the other team's phones show. Sung, the tape comes off, the sign turns to it, struck through. The dancer
 * stays where she is, at the left. What's said and heard at each turn is here too.
 */
import { Lock } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useRoom } from "../../../online/RoomContext";
import { Sitter } from "../../../online/table/Sitter";
import type { Mood } from "../../../online/table/Guest";
import { other, RELAY, type RelayView, type Side } from "../../../shared/dj/relay";
import { SFX } from "../../../shared/dj/sfx";
import { sayLine } from "../announce";
import { Sign } from "../relay/Sign";
import { nope, passed, tick } from "../relay/sounds";
import { askOf, L, quoted, RELAY_NAME, setWord, sideName } from "../relay/words";
import type { SfxPlayer } from "../sfx/player";
import type { Speaker } from "../speaker/speaker";
import { Toy } from "../toys";
import { RowName } from "./fit";

const sound = (id: string) => SFX.findIndex((x) => x.id === id);

export function RelayScene({ r, zh, nameOf, speaker, sfx, voice }: { r: RelayView; zh: boolean; nameOf: (pid: string) => string; speaker: Speaker | null; sfx: RefObject<SfxPlayer | null>; voice: boolean }) {
  const { now, room } = useRoom();
  const seat = (pid: string) => room?.seats.find((s) => s.id === pid);
  const lost = r.at === "out" || r.at === "over" ? r.out : null;
  const won: Side | null = lost ? other(lost.side) : null;
  const who = nameOf(r.who);

  // what's heard: once for each thing that happens while this screen watches
  const was = useRef<{ key: string; nope: number } | null>(null);
  useEffect(() => {
    const key = `${r.id}|${r.round}|${r.at}|${r.chain}|${r.say}`;
    const before = was.current;
    was.current = { key, nope: r.nope?.at ?? 0 };
    // (this screen just opened, the game going on: nothing that's been said already)
    if (before && before.key === key) return;
    if (!before && now() - r.from > 4000) return;
    const ctx = speaker?.ctx;
    const play = (id: string) => void sfx.current?.play(sound(id));
    // (said in the language they sing in: a voice reads the other one's words wrong)
    const said = r.deck === "zh";
    const line = (a: string, b: string) => voice && sayLine(said ? a : b, said, speaker);
    if (r.at === "ready") {
      play(r.round === 1 && r.chain === 0 ? "hype-gong" : "hype-bell");
      line(`${r.about ? r.about.zh : `主题，${r.say}`}。${sideName(r.turn, true)}先唱，${who}`, `${r.about ? r.about.en : `The word is ${r.say}`}. ${sideName(r.turn, false)} goes first: ${who}`);
    } else if (r.at === "sing" && ctx) passed(ctx);
    else if (r.at === "out" && r.out) {
      play(r.out.why === "ban" ? "shock-alert" : "fail-cricket");
      if (r.out.why === "ban") line(`抓到了！禁词是，${r.bans[r.out.side] ?? ""}`, `Caught! The word was ${r.bans[r.out.side] ?? ""}`);
      else line(`${sideName(r.out.side, true)}没接上`, `${sideName(r.out.side, false)} ran out of songs`);
    } else if (r.at === "over" && won) {
      play("dj-airhorn");
      line(`${sideName(won, true)}赢了！`, `${sideName(won, false)} wins!`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.id, r.round, r.at, r.chain, r.say]);
  useEffect(() => {
    if (r.nope && now() - r.nope.at < 2000 && speaker) nope(speaker.ctx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.nope?.at]);
  const low = (s: number) => {
    if (speaker) tick(speaker.ctx, s);
  };

  /** a hint listened to: why the clock has more on it */
  const heardAt = r.at === "sing" ? r.help?.at : undefined;
  const [hearing, setHearing] = useState(false);
  useEffect(() => {
    const left = heardAt ? 8000 - (now() - heardAt) : 0;
    setHearing(left > 0);
    if (left <= 0) return;
    const t = window.setTimeout(() => setHearing(false), left);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heardAt]);

  const team = (side: Side) => {
    const all = r.teams[side];
    // (whoever sings is out in front)
    const out = r.at === "ready" || r.at === "sing" ? r.who : "";
    const mood: Mood = won ? (won === side ? "cheer" : "dizzy") : "idle";
    const ban = r.bans[side];
    const n = Math.max(1, all.filter((p) => p !== out).length);
    return (
      <section className={`rlt-team is-${side} ${r.turn === side && !lost ? "is-on" : ""} ${won === side ? "is-won" : lost ? "is-lost" : ""}`} aria-label={sideName(side, zh)}>
        <header>
          <b>{sideName(side, zh)}</b>
          <span role="img" aria-label={String(r.score[side])}>
            {Array.from({ length: r.win }, (_, i) => (
              <i key={i} className={i < r.score[side] ? "is-in" : undefined} />
            ))}
          </span>
        </header>
        <div className={`rlt-ban ${ban !== undefined ? "is-open" : ""} ${lost?.side === side && lost.why === "ban" ? "is-sung" : ""}`}>
          <small>{L(zh, "不能唱", "Can't sing")}</small>
          {ban !== undefined ? (
            <strong style={{ "--k": Math.min(1, 3.4 / Math.max(1, 0.68 / setWord(ban).k)) } as CSSProperties}>{ban}</strong>
          ) : (
            <span>
              <Lock size={26} aria-hidden="true" />
              {L(zh, `只有${sideName(other(side), zh)}知道`, `Only ${sideName(other(side), zh)} knows`)}
            </span>
          )}
        </div>
        <ul data-n={n > 6 ? "many" : n > 4 ? "some" : n > 1 ? "few" : "one"}>
          {all
            .filter((p) => p !== out)
            .map((p) => {
              const s = seat(p);
              return (
                <li key={p}>
                  {s && <Sitter seat={s} crown={room?.host === p} mood={s.on || won ? mood : "sleep"} />}
                  <span>{nameOf(p)}</span>
                </li>
              );
            })}
        </ul>
      </section>
    );
  };

  const front = seat(r.who);
  return (
    <section className={`rlt is-${r.at} turn-${r.at === "over" && won ? won : r.turn}`} aria-label={zh ? RELAY_NAME.zh : RELAY_NAME.en}>
      <div className="rlt-wash is-a" aria-hidden="true" />
      <div className="rlt-wash is-b" aria-hidden="true" />
      <p className="rlt-top">
        <b>{zh ? RELAY_NAME.zh : RELAY_NAME.en}</b>
        <span>{r.at === "over" ? L(zh, "结束", "Game over") : L(zh, `第 ${r.round} 局 · 先赢 ${r.win} 局`, `Round ${r.round} · first to ${r.win}`)}</span>
      </p>
      {team("a")}
      {team("b")}
      <div className="rlt-mid">
        {r.at === "over" && won ? (
          <div className="rlt-won">
            <Toy name="popper" />
            <strong>{L(zh, `${sideName(won, zh)}赢了！`, `${sideName(won, zh)} wins!`)}</strong>
            <b className="tabular">
              <span className="is-a">{r.score.a}</span>
              <i>:</i>
              <span className="is-b">{r.score.b}</span>
            </b>
            <p>{r.best > 1 ? L(zh, `今晚最长的一局接了 ${r.best} 句`, `Tonight's longest round: ${r.best} lines`) : ""}</p>
          </div>
        ) : (
          <>
            <Sign r={r} now={now} low={low} />
            {r.nope && r.at === "sing" && now() - r.nope.at < 3000 && (
              <span key={r.nope.at} className="rlt-nope" role="status">
                {L(zh, "不算！再来一句", "Doesn't count!")}
              </span>
            )}
            {lost ? (
              <div className="rlt-out" role="status">
                <strong>{lost.why === "ban" ? L(zh, "抓到了！", "Caught!") : L(zh, "没接上！", "Time's up!")}</strong>
                <p>
                  {lost.why === "ban"
                    ? L(zh, `${nameOf(lost.who)} 唱到了${quoted(r.bans[lost.side] ?? "", true)}${lost.by ? `，${nameOf(lost.by)} 抓的` : ""}`, `${nameOf(lost.who)} sang ${quoted(r.bans[lost.side] ?? "", false)}${lost.by ? `. ${nameOf(lost.by)} heard it` : ""}`)
                    : L(zh, `${nameOf(lost.who)} 没想出来`, `${nameOf(lost.who)} had nothing left`)}
                </p>
                <p className="rlt-to">{L(zh, `这一局归${sideName(won!, zh)}`, `The round goes to ${sideName(won!, zh)}`)}</p>
              </div>
            ) : (
              <div key={`${r.who}${r.chain}${r.at}`} className="rlt-front">
                <span className="rlt-spot" aria-hidden="true" />
                {front && (
                  <span className="rlt-singer" aria-hidden="true">
                    <Sitter seat={front} crown={room?.host === r.who} mood={r.at === "sing" ? "happy" : "wave"} />
                    <Toy name="mic" />
                  </span>
                )}
                <span className="rlt-line">
                  <strong>
                    <RowName text={r.at === "sing" ? L(zh, `${who} 在唱`, `${who} is singing`) : L(zh, `${who} 准备`, `${who}, get ready`)} room={420} />
                  </strong>
                  <span>{askOf(r, zh)}</span>
                  {r.at === "ready" && r.round === 1 && <em>{L(zh, "唱到自己队的禁词、或者接不上，整队受罚", "Sing your own forbidden word, or run out, and your whole team pays")}</em>}
                  {hearing && r.help?.by ? (
                    <em role="status">{L(zh, `${nameOf(r.help.by)} 听了一首提示，多 ${RELAY.hearMs / 1000} 秒`, `${nameOf(r.help.by)} is hearing a hint: ${RELAY.hearMs / 1000} more seconds`)}</em>
                  ) : (
                    r.at === "sing" && r.chain > 0 && <em className="tabular">{L(zh, `已经接了 ${r.chain} 句`, `${r.chain} ${r.chain === 1 ? "line" : "lines"} so far`)}</em>
                  )}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
