import { Hand, Shuffle } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { useSecondsLeft } from "../../party/common";
import { Fuse, type Burning } from "../../party/saynext/Fuse";
import { Answers, AwardList, awardLines, CardFace, LookUp, SettingsRows, settingsSay, SharePoster, Wins } from "../../party/saynext/Parts";
import { kindName, rulesText, sideName } from "../../party/saynext/say";
import { boomSound, burning as hiss, passSound, ruledSound, waitSound } from "../../party/saynext/sound";
import { perfAt, useWakeLock } from "../../party/sensors";
import type { SaynextView } from "../../shared/protocol";
import { cardOf, face, letterAt, OBJECTIONS, other, SIDES } from "../../shared/saynext/rules";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, Waiting } from "./common";

/** The table's fuse on this phone's clock, its hiss, and the bang: for a phone, and for the big screen. */
export function useFuse(v: SaynextView, sound: boolean): Burning {
  const { now } = useRoom();
  const t = v.table;
  const until = t?.until ?? 0;
  const at = useMemo(() => (until ? perfAt(until, now()) : 0), [until, t?.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const burning: Burning = !t ? { span: 1 } : t.phase === "burn" ? { span: t.span, until: at } : t.phase === "vote" ? { span: t.span, left: t.left } : { span: 1, out: true };
  const live = useRef(burning);
  live.current = burning;
  const phase = t?.phase;
  useEffect(() => {
    if (phase !== "burn" || !sound) return;
    return hiss(() => {
      const b = live.current;
      const left = b.until === undefined ? null : (b.until - performance.now()) / b.span;
      return left !== null && left <= 1 ? left : null;
    });
  }, [phase, sound]);
  // what changed since the last word from the table, heard
  const was = useRef({ phase, n: t?.n ?? 0, round: t?.round ?? 0 });
  useEffect(() => {
    const p = was.current;
    was.current = { phase, n: t?.n ?? 0, round: t?.round ?? 0 };
    if (!t || p.phase === undefined || !sound) return;
    if ((phase === "boom" || phase === "end") && p.phase === "burn") boomSound();
    else if (phase === "vote" && p.phase === "burn") waitSound();
    else if (phase === "burn" && p.phase === "vote") ruledSound(t.n >= p.n);
    else if (phase === "burn" && p.phase === "burn" && t.n > p.n) passSound(t.turn === "right", t.n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, t?.n, t?.round]);
  return burning;
}

/** 接得上 at a table (rules: shared/engine/games/saynext.ts): everybody's own phone is a side to slap. */
export function NetSayNext({ v, onLeave }: { v: SaynextView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, now } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  useEffect(() => holdBackground(), []);
  const t = v.table;
  const phase = t?.phase ?? "ready";
  useWakeLock(!!t && phase !== "end");
  // (one phone in the room makes the noise when there's a big screen to do it)
  const burning = useFuse(v, sound && !room?.screens);
  const [settings, setSettings] = useState(false);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [phase === "ready", phase === "end", t?.round]); // eslint-disable-line react-hooks/exhaustive-deps
  // the first game speaks the language of whoever opened it
  const told = useRef(false);
  useEffect(() => {
    if (told.current || !isHost || t || v.lang === lang) return;
    told.current = true;
    g("set", { lang });
  }, [isHost, t, v.lang, lang, g]);

  const side = SIDES.find((s) => v.teams[s].includes(me)) ?? null;
  const mine = !!t && !!side && !watching && t.turn === side;
  const named = !!t?.called && t.called === me;
  const mayPass = mine && (!t!.called || named);
  useEffect(() => {
    if (phase === "burn" && mine) haptic(named ? [60, 40, 60, 40, 60] : 30);
    if (phase === "boom" || phase === "end") haptic([260, 50, 160]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, t?.n, mine]);

  const over = phase === "end";
  const won = over && !!v.winner && v.teams[v.winner].includes(me);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!won) return;
    const id = window.setTimeout(() => {
      if (sound) sfx.win();
      if (!reduced()) confetti(paper.current, { x: 0.5, y: 0.5, angle: -90, spread: 90, count: 130 });
    }, 900);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [won]);
  const nextIn = useSecondsLeft(phase === "boom" && v.nextAt ? v.nextAt : null, now);
  const voteIn = useSecondsLeft(phase === "vote" && v.voteEnd ? v.voteEnd : null, now);
  const readIn = useSecondsLeft(phase === "burn" && t ? t.at : null, now);

  const hostName = nameOf(room?.host);
  const call = (p: string | null | undefined) => (p === me ? (zh ? "你" : "You") : nameOf(p ?? "")) || (zh ? "走了的人" : "someone who left");
  const frame = { title: GAME_BY_ID.saynext.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onLeave };

  /* ================================================================ before it */
  if (!t)
    return (
      <NetFrame {...frame}>
        <div className="sn-over">
          <img className="sn-pic" src="/art/v1/saynext/lit.webp" alt="" width={560} height={560} draggable={false} />
          <h2>{zh ? "接上一句，别让引线烧完" : "Say what comes next, before the fuse runs out"}</h2>
          <div className="sn-teams">
            {SIDES.map((s) => (
              <section key={s} data-side={s}>
                <h3>{sideName(s, zh)}</h3>
                <ul>
                  {v.teams[s].map((p) => {
                    const seat = players.find((x) => x.id === p);
                    return (
                      seat && (
                        <li key={p}>
                          <SeatFace seat={seat} size={28} />
                          <span>{seat.name}</span>
                        </li>
                      )
                    );
                  })}
                </ul>
                {!watching && side !== s && (
                  <button type="button" className="sp-quiet" onClick={() => (sfx.tap(), g("side", { side: s }))}>
                    {zh ? "我去这队" : "Join this team"}
                  </button>
                )}
              </section>
            ))}
          </div>
          {isHost ? (
            <>
              <div className="sn-row">
                <button type="button" className="sp-quiet" onClick={() => (sfx.shuffle(), g("mix"))}>
                  <Shuffle size={16} aria-hidden="true" /> {zh ? "重新分队" : "Shuffle the teams"}
                </button>
                <button type="button" className="sp-quiet" onClick={() => (sfx.tap(), setSettings(true))}>
                  {settingsSay(v, zh).join(zh ? "，" : ", ")}
                </button>
              </div>
              <button type="button" className="btn btn-primary btn-lg btn-block" disabled={players.length < 2} onClick={() => g("go")}>
                {players.length < 2 ? (zh ? "还差 1 个人" : "One more to go") : zh ? "开始" : "Start"}
              </button>
              <Sheet open={settings} onClose={() => setSettings(false)} lang={lang} title={zh ? "玩哪种" : "This game"}>
                <SettingsRows zh={zh} value={v} onChange={(s) => g("set", s)} />
              </Sheet>
            </>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 开始` : `Waiting for ${hostName} to start`}</Waiting>
          )}
        </div>
      </NetFrame>
    );

  const kind = cardOf(t).kind;
  /* ================================================================ how it ended */
  if (over && v.winner) {
    const lines = (n: typeof call) => (v.awards ? awardLines(v.awards, (p) => n(p), zh) : []);
    const title = zh ? `${sideName(v.winner, true)}赢了` : `${sideName(v.winner, false)} wins`;
    return (
      <NetFrame {...frame}>
        <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
        <div className="sn-over" data-side={v.winner}>
          <img src="/art/v1/saynext/lit.webp" alt="" width={560} height={560} draggable={false} />
          <h2>{title}</h2>
          <Wins wins={t.wins} zh={zh} />
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("again")}>
              {zh ? "再来一局" : "Play again"}
            </button>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 再开一局` : `Waiting for ${hostName} to go again`}</Waiting>
          )}
          <AwardList lines={lines(call)} />
          <Answers t={t} zh={zh} />
          <SharePoster zh={zh} make={() => ({ lang, title, sub: `${t.wins.left} : ${t.wins.right}`, kind: kindName(kind, zh), card: face(cardOf(t), letterAt(t)).big, said: zh ? `一共接了 ${v.awards?.said ?? 0} 个` : `${v.awards?.said ?? 0} said in all`, win: v.winner, lines: lines((p) => nameOf(p ?? "") || (zh ? "走了的人" : "someone")) })} />
        </div>
      </NetFrame>
    );
  }
  /* ================================================================ out: whose it was */
  if (phase === "boom")
    return (
      <NetFrame {...frame}>
        <div className="sn-over" data-side={t.turn}>
          <img src="/art/v1/saynext/boom.webp" alt="" width={560} height={560} draggable={false} />
          <h2>{zh ? `${sideName(t.turn, true)}没接上` : `${sideName(t.turn, false)} ran out`}</h2>
          <Wins wins={t.wins} zh={zh} />
          <Answers t={t} zh={zh} />
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("next")}>
              {zh ? "下一局" : "Next round"}
              {nextIn > 0 && <span className="tabular"> {nextIn}</span>}
            </button>
          ) : (
            <Waiting>{zh ? `${nextIn} 秒后下一局` : `Next round in ${nextIn}`}</Waiting>
          )}
          <HostRow>
            <HostButton onClick={() => g("stop")}>{zh ? "不玩这局了" : "End this game"}</HostButton>
          </HostRow>
        </div>
      </NetFrame>
    );

  /* ================================================================ burning, or being argued about */
  const slap = (to: string | null) => {
    if (!mayPass) return;
    haptic(25);
    g("pass", { to, n: t.n });
  };
  const them = v.teams[other(t.turn)].filter((p) => players.some((x) => x.id === p));
  const vote = phase === "vote";
  const reading = phase === "burn" && readIn > 0 && t.n === 0;
  return (
    <NetFrame {...frame} dock={!mine || vote}>
      <div className="sn-net" data-side={t.turn}>
        <Wins wins={t.wins} zh={zh} now={t.turn} />
        <Fuse burning={burning} side={t.turn}>
          <CardFace t={t} zh={zh} />
        </Fuse>
        {vote ? (
          <div className="sn-ask">
            <h2>{zh ? "刚才那个，算吗？" : "Does that one count?"}</h2>
            <p className="sp-note">
              {zh ? `${call(t.log[t.log.length - 1]?.who)}说的。${voteIn} 秒，一样多就算` : `${call(t.log[t.log.length - 1]?.who)} said it. ${voteIn}s, and a tie means yes`}
            </p>
            {!watching && (
              <div className="sn-row">
                {[false, true].map((c) => (
                  <button key={String(c)} type="button" className={`btn btn-lg ${v.voted[me] === c ? "btn-primary" : "btn-ghost"}`} aria-pressed={v.voted[me] === c} onClick={() => (sfx.tap(), g("vote", { counts: c }))}>
                    {c ? (zh ? "算" : "It counts") : zh ? "不算" : "It doesn't"}
                  </button>
                ))}
              </div>
            )}
            {kind === "idiom" && <LookUp />}
          </div>
        ) : reading ? (
          <h2>
            {zh ? `${sideName(t.turn, true)}先来` : `${sideName(t.turn, false)} starts`} <span className="tabular">{readIn}</span>
          </h2>
        ) : mayPass ? (
          <button type="button" className="sn-slap" onPointerDown={() => slap(null)} onClick={(e) => e.detail === 0 && slap(null)}>
            <Hand size={40} aria-hidden="true" />
            <b>{named ? (zh ? "点了你，快接！" : "It's you. Go!") : zh ? "说完拍这里" : "Say it, slap here"}</b>
          </button>
        ) : (
          <h2>
            {mine ? (zh ? `点了 ${call(t.called)}，别帮腔` : `${call(t.called)} has to answer`) : t.called ? (zh ? `等 ${call(t.called)} 接` : `Waiting for ${call(t.called)}`) : zh ? `等${sideName(t.turn, true)}接` : `${sideName(t.turn, false)}'s turn`}
          </h2>
        )}
        {!vote && !reading && mine && (
          <div className="sn-row">
            {t.n > 0 && t.no[side!] < OBJECTIONS && (
              <button type="button" className="sn-no" onClick={() => g("no", { n: t.n })}>
                {zh ? "不算！" : "Doesn't count"}
              </button>
            )}
            {mayPass &&
              them.length > 1 &&
              them.map((p) => (
                <button key={p} type="button" className="sn-name" data-side={other(t.turn)} onPointerDown={() => slap(p)} onClick={(e) => e.detail === 0 && slap(p)}>
                  {zh ? `点 ${nameOf(p)}` : nameOf(p)}
                </button>
              ))}
          </div>
        )}
      </div>
    </NetFrame>
  );
}
