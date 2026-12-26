import { Crown, Eye, Volume2, VolumeX } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { JOKES } from "../../data/crack";
import { GAME_BY_ID } from "../../games/registry";
import { Toggle } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { useSecondsLeft } from "../../party/common";
import { Album, CamButton, camDown, CamNote, Meter, Mirror, Private, SharePoster, useFaceCam, type Shot } from "../../party/crack/Parts";
import { FaceOf, Row } from "../../party/crack/Faces";
import type { Poster } from "../../party/crack/poster";
import { rulesText, seconds } from "../../party/crack/say";
import { Sitting } from "../../party/crack/sitting";
import { pfft } from "../../party/crack/sound";
import { useTension } from "../../party/crack/useTension";
import { LobbyFoot, seated } from "../../party/stand/LobbyFoot";
import { Stands } from "../../party/stand/Stand";
import { perfAt, useWakeLock } from "../../party/sensors";
import { awards, LINE_MS, LINES, order } from "../../shared/crack/rules";
import type { CrackView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, joinNames, Waiting } from "./common";

/** 憋住别笑 with a phone each (rules: shared/engine/games/crack.ts). The phone watches its owner and only ever says that they laughed. */
export function NetCrack({ v, onLeave }: { v: CrackView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, now } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  const cam = useFaceCam();
  const sitting = useMemo(() => new Sitting(1), []);
  useEffect(() => holdBackground(), []);
  useWakeLock(v.phase !== "end");

  const how = v.how[me];
  const fell = v.fell.find((f) => f.pid === me);
  /** the round this phone has already called for its owner (the table hears of it a moment later) */
  const [gone, setGone] = useState(0);
  const playing = v.phase === "play" && v.in.includes(me);
  const holding = playing && !fell && gone !== v.round;
  const paused = v.pausedAt !== null;
  const judged = holding && how === "cam";
  const [shots, setShots] = useState<Shot[]>([]);

  useLayoutEffect(() => {
    // (braces: scrollTo may give something back, and React would take it for the clean-up)
    window.scrollTo(0, 0);
  }, [v.phase, holding]);

  useEffect(() => {
    cam.onLook = (faces, t) => sitting.feed(faces, t);
    return () => {
      cam.onLook = null;
    };
  }, [cam, sitting]);

  // this phone's camera is what watches me, for as long as it can
  const on = cam.status === "on";
  const down = camDown(cam.status);
  useEffect(() => {
    if (!watching && on && how !== "cam") g("ready", { how: "cam" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, how, watching]);
  // back from a reload: the camera again, by itself where the browser lets it
  useEffect(() => {
    if (!watching && how === "cam" && cam.status === "off") void cam.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- the round, on this phone's clock ---- */
  /** it wasn't sure, and the table is making up its mind */
  const asked = useRef(false);
  const pausedNow = useRef(paused);
  pausedNow.current = paused;
  const start = useMemo(() => perfAt(v.startAt, now()), [v.startAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ms, setMs] = useState(-1);
  useEffect(() => {
    if (v.phase !== "play") return setMs(-1);
    const tick = () => setMs((paused ? perfAt(v.pausedAt!, now()) : performance.now()) - start);
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, start, paused]);
  const begun = ms >= 0;

  useEffect(() => {
    if (!judged) return sitting.look();
    sitting.learn();
  }, [judged, v.round, sitting]);
  useEffect(() => {
    if (!judged || !begun) return;
    sitting.arm();
    // (not in the picture, or laughing since before it began: the table is asked. A slow phone, still learning a face it sees, goes on)
    let id = 0;
    const look = () => {
      if (sitting.known) return;
      if (sitting.seen && !sitting.laughing) id = window.setTimeout(look, 1000);
      else g("crack", { round: v.round, sure: false });
    };
    id = window.setTimeout(look, 6000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [judged, begun, v.round]);
  useEffect(() => {
    if (!judged) return;
    if (paused) sitting.hold();
    else if (sitting.mode === "still") sitting.resume(asked.current ? 0 : undefined);
    if (!paused) asked.current = false;
  }, [paused, judged, sitting]);
  sitting.onCrack = (_, c) => {
    const pic = c.why === "laugh" ? cam.photo() : null;
    if (pic) setShots((s) => [...s.slice(-5), { who: nameOf(me), pic }]);
    haptic([160, 60, 60]);
    g("crack", { round: v.round, sure: c.sure });
    if (c.sure) {
      setGone(v.round);
      if (sound) pfft();
      return;
    }
    asked.current = true;
    // (somebody else's moment was being looked at just then: this one goes by)
    window.setTimeout(() => {
      if (asked.current && sitting.mode === "still" && !pausedNow.current) ((asked.current = false), sitting.resume(0));
    }, 2500);
  };

  // locked, off in another app, or the camera is gone: the table starts counting
  const counted = !!v.away[me];
  // (a camera on its way, after a reload, isn't gone: on a slow phone that takes longer than the five seconds)
  const blind = how === "cam" && !on && cam.status !== "loading";
  useEffect(() => {
    if (!holding) return;
    const see = () => g("away", { on: document.visibilityState === "hidden" || blind });
    if (document.visibilityState === "hidden" || blind || counted) see();
    // (first in line: once the socket has heard it too, whatever is sent waits until the page is back)
    document.addEventListener("visibilitychange", see, true);
    return () => document.removeEventListener("visibilitychange", see, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding, v.round, blind, counted]);

  // someone else's 噗 is heard on the phones still holding
  const heard = useRef(v.fell.length);
  useEffect(() => {
    if (v.fell.length > heard.current && sound) pfft(v.fell[v.fell.length - 1].pid === me ? 1 : 0.4);
    heard.current = v.fell.length;
  }, [v.fell, me, sound]);
  const [speaker, setSpeaker] = useState<boolean | null>(null);
  const loud = speaker ?? (isHost && !room?.screens);
  useTension(v.phase === "play" && begun && !paused, sound, sitting.heads, loud);

  /* ---- how it went ---- */
  const last = v.log[v.log.length - 1];
  const over = v.phase === "end";
  const wonRound = (v.phase === "result" || over) && !!last?.winners.includes(me);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!wonRound) return;
    if (sound) window.setTimeout(() => sfx.win(), 300);
    if (reduced()) return;
    const t = window.setTimeout(() => confetti(paper.current, { x: 0.5, y: 0.5, angle: -90, spread: 90, count: over ? 140 : 70 }), 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wonRound, over]);
  const nextIn = useSecondsLeft(v.phase === "result" && v.nextAt ? v.nextAt : null, now);
  const awayIn = useSecondsLeft(Object.keys(v.away).length ? Math.min(...Object.values(v.away)) : null, now);
  const voteIn = useSecondsLeft(v.review?.until ?? null, now);

  const names = (ids: string[]) => joinNames(ids.map((p) => (p === me ? (zh ? "你" : "you") : nameOf(p))).filter(Boolean), lang);
  const hostName = nameOf(room?.host);
  const able = players.filter((p) => v.how[p.id]);
  const left = v.in.filter((p) => !v.fell.some((f) => f.pid === p));
  const frame = { title: GAME_BY_ID.crack.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onLeave };

  const speakerRow = (
    <button type="button" className="ck-quiet" aria-pressed={loud} onClick={() => (sfx.tap(), setSpeaker(!loud))}>
      {loud ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
      {loud ? (zh ? "音乐从这部手机放" : "Music plays from this phone") : room?.screens ? (zh ? "音乐从大屏放" : "Music plays from the big screen") : zh ? "这部手机不放音乐" : "No music from this phone"}
    </button>
  );
  /** the camera, or people's eyes: how this phone's owner is watched */
  const watchMe = !watching && (
    <>
      {!on && how !== "eyes" && <CamButton cam={cam} zh={zh} block />}
      {!on && (how !== "eyes" ? cam.status !== "loading" : true) && (
        <button type="button" className="ck-quiet" onClick={() => (sfx.tap(), g("ready", { how: how === "eyes" ? null : "eyes" }))}>
          <Eye size={16} aria-hidden="true" />
          {how === "eyes" ? (zh ? "还是用摄像头" : "Use the camera after all") : zh ? "不用摄像头，让旁边的人盯着我" : "No camera. The others will watch me"}
        </button>
      )}
    </>
  );
  const mirror = (
    <Mirror cam={cam} heads={sitting.heads}>
      <CamNote cam={cam} zh={zh} />
    </Mirror>
  );

  /* ================================================================ before a round */
  if (v.phase === "ready")
    return (
      <NetFrame {...frame}>
        <div className="stand-lobby">
          <h2>{watching ? (zh ? "你在看" : "You're watching") : how === "eyes" ? (zh ? "大家会盯着你" : "Everyone will be watching you") : on ? (zh ? "看到你了，先笑个够" : "Got you. Laugh now, while you can") : zh ? "你的手机看着你，谁最后笑谁赢" : "Your phone watches you. Last to laugh wins"}</h2>
          <Stands hero={on || cam.status === "loading" || down ? mirror : "/art/v1/crack/phone.webp"}>
            {/* (whoever is ready has their straight face on already) */}
            <Row people={seated(players, players.map((p) => p.id))} doing={(p) => (v.how[p] ? "calm" : "off")} me={{ id: me, name: zh ? "你" : "You" }} />
          </Stands>
          <LobbyFoot
            zh={zh}
            says={[loud ? (zh ? "音乐从这部手机放" : "Music plays from this phone") : room?.screens ? (zh ? "音乐从大屏放" : "Music plays from the big screen") : zh ? "这部手机不放音乐" : "No music from this phone"]}
            settings={<Toggle label={zh ? "音乐从这部手机放" : "Music from this phone"} note={room?.screens ? (zh ? "有大屏，不开就从大屏放" : "There's a big screen: off, and it plays there") : zh ? "关掉就得有别的手机放" : "Off, and another phone has to play it"} on={loud} onChange={setSpeaker} />}
            start={able.length < 2 ? (zh ? `还差 ${2 - able.length} 个人准备好` : `${2 - able.length} more to get ready`) : able.length < players.length ? (zh ? `${able.length} 个人，开始` : `Start with ${able.length}`) : zh ? "开始" : "Start"}
            quiet={!how && !watching}
            ready={able.length >= 2}
            onStart={() => g("go")}
            waiting={zh ? `等主人 ${hostName} 开始` : `Waiting for ${hostName} to start`}
          >
            {!watching && !on && how !== "eyes" && <Private zh={zh} />}
            {watchMe && <div className="ck-me">{watchMe}</div>}
            {!isHost && <div>{speakerRow}</div>}
          </LobbyFoot>
        </div>
      </NetFrame>
    );

  /* ================================================================ how it ended */
  if (over) {
    const a = awards(v.log);
    const say = (p: string) => (p === me ? (zh ? "你" : "You") : nameOf(p)) || (zh ? "走了的人" : "someone who left");
    const lines = [
      a.coolest && { label: zh ? "最憋得住" : "Straightest face", who: say(a.coolest.pid), say: seconds(a.coolest.ms, zh) },
      a.quickest && { label: zh ? "最快笑场" : "Quickest to go", who: say(a.quickest.pid), say: seconds(a.quickest.ms, zh) },
    ].filter((x) => !!x);
    const funny = a.funniest && JOKES[lang][a.funniest.line];
    const title = v.champions.length ? (v.champions.length === 1 && v.champions[0] === me ? (zh ? "石头脸就是你" : "The Stone Face is you") : zh ? `石头脸：${names(v.champions)}` : `Stone Face: ${names(v.champions)}`) : zh ? "谁也不服谁" : "Too close to call";
    const poster = (): Poster => ({
      lang,
      stone: v.champions.length > 0,
      title: joinNames(v.champions.map(nameOf).filter(Boolean), lang) || (zh ? "谁也不服谁" : "Too close to call"),
      sub: v.champions.length ? (zh ? "封为石头脸" : "is the Stone Face") : zh ? "再来一轮" : "Go again",
      lines: lines.map((l) => ({ label: l.label, say: `${l.who} ${l.say}` })),
    });
    const table = [...new Set(v.log.flatMap((r) => r.in))].filter((p) => nameOf(p)).sort((x, y) => (v.points[y] ?? 0) - (v.points[x] ?? 0));
    return (
      <NetFrame {...frame}>
        <canvas ref={paper} className="ck-confetti" aria-hidden="true" />
        <div className="ck-end">
          {v.champions.length ? (
            <Stands>
              <Row people={seated(room?.seats ?? [], v.champions)} doing={() => "stone"} color="var(--gel-amber)" me={{ id: me, name: zh ? "你" : "You" }} />
            </Stands>
          ) : (
            <img className="ck-hero" data-big src="/art/v1/crack/stone.webp" alt="" width={480} height={480} draggable={false} />
          )}
          <h2>{title}</h2>
          <dl className="ck-awards">
            {lines.map((l) => (
              <div key={l.label}>
                <dt>{l.label}</dt>
                <dd>
                  {l.who} <b className="tabular">{l.say}</b>
                </dd>
              </div>
            ))}
            {funny && (
              <div>
                <dt>{zh ? "最好笑的一条" : "What did it"}</dt>
                <dd>{funny}</dd>
              </div>
            )}
          </dl>
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => (setShots([]), g("again"))}>
              {zh ? "再来一局" : "Play again"}
            </button>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 再来一局` : `Waiting for ${hostName} to go again`}</Waiting>
          )}
          <Scores ids={table} v={v} zh={zh} me={me} name={nameOf} />
          <Album shots={shots} lang={lang} />
          <SharePoster make={poster} />
        </div>
      </NetFrame>
    );
  }

  /* ================================================================ between rounds */
  if (v.phase === "result") {
    const line = last ? order(last.in, last.fell) : [];
    return (
      <NetFrame {...frame}>
        <canvas ref={paper} className="ck-confetti" aria-hidden="true" />
        <div className="ck-end">
          <Stands>
            <Row people={seated(room?.seats ?? [], last?.in ?? [])} doing={(p) => (last?.fell.some((f) => f.pid === p) ? "burst" : "calm")} cheer={(p) => !!last?.winners.includes(p)} me={{ id: me, name: zh ? "你" : "You" }} />
          </Stands>
          <h2>{wonRound && last!.winners.length === 1 ? (zh ? "就你没笑！" : "You never cracked!") : zh ? `${names(last?.winners ?? [])} 没笑` : `${names(last?.winners ?? [])} held on`}</h2>
          <Scores ids={line} v={v} zh={zh} me={me} name={nameOf} log={last} />
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" disabled={able.length < 2} onClick={() => g("go")}>
              {zh ? `第 ${v.round + 1} 局` : `Round ${v.round + 1}`}
              {nextIn > 0 && <span className="tabular"> {nextIn}</span>}
            </button>
          ) : (
            <Waiting>{nextIn > 0 ? (zh ? `${nextIn} 秒后下一局，把脸摆好` : `Next round in ${nextIn}. Compose yourself`) : zh ? `等主人 ${hostName}` : `Waiting for ${hostName}`}</Waiting>
          )}
          {how !== "eyes" && watchMe}
        </div>
      </NetFrame>
    );
  }

  /* ================================================================ the round */
  const at = Math.min(LINES - 1, Math.max(0, Math.floor(ms / LINE_MS)));
  const joke = JOKES[lang][v.lines[at] ?? 0];
  const r = v.review;
  const mine = r?.votes[me];
  return (
    <NetFrame {...frame} dock={!holding}>
      <div className="ck-floor" data-phase="play" data-net>
        {judged && mirror}
        <div className="ck-side">
          {r ? (
            <div className="ck-verdict" role="alert">
              <h2>{r.pid === me ? (zh ? "你刚才笑了吗？大家在商量" : "Did you laugh? They're deciding") : zh ? `${nameOf(r.pid)} 刚才笑了吗？` : `Did ${nameOf(r.pid)} just laugh?`}</h2>
              {r.pid !== me && !watching && (
                <div className="ck-votes">
                  <button type="button" className={`btn btn-lg ${mine === false ? "btn-primary" : "btn-ghost"}`} aria-pressed={mine === false} onClick={() => (haptic(12), g("vote", { yes: false }))}>
                    {zh ? "没笑" : "No"}
                  </button>
                  <button type="button" className={`btn btn-lg ${mine === false ? "btn-ghost" : "btn-primary"}`} aria-pressed={mine === true} onClick={() => (haptic(12), g("vote", { yes: true }))}>
                    {zh ? "笑了" : "Yes"}
                  </button>
                </div>
              )}
              <p className="tabular">{zh ? `平票算没笑。${voteIn} 秒` : `A tie means no. ${voteIn}s`}</p>
            </div>
          ) : (
            <section className="ck-dare" key={begun ? at : "wait"} aria-live="polite">
              <small>{begun ? (zh ? `第 ${at + 1} 条` : `Number ${at + 1}`) : zh ? "别笑，记一下你平时的脸" : "Straight face. Learning yours"}</small>
              <p className="tabular">{begun ? joke : Math.max(1, Math.ceil(-ms / 1000))}</p>
            </section>
          )}
          {judged && (
            <div className="ck-meters">
              <Meter heads={sitting.heads} i={0} name={zh ? "你" : "You"} zh={zh} />
            </div>
          )}
          <p className="ck-hint" role="status">
            {fell || gone === v.round
              ? zh ? `你笑了。去逗剩下的 ${left.filter((p) => p !== me).length} 个` : `You cracked. Go and break the other ${left.filter((p) => p !== me).length}`
              : playing
                ? zh ? `还有 ${left.length} 个人没笑` : `${left.length} still holding`
                : zh ? `这局你在看。还有 ${left.length} 个没笑` : `You're watching this one. ${left.length} still holding`}
            {awayIn > 0 && (zh ? `，${names(Object.keys(v.away))}不见了 ${awayIn}` : `, ${names(Object.keys(v.away))} back in ${awayIn}?`)}
          </p>
          {holding && how === "cam" && !on && <CamButton cam={cam} zh={zh} block />}
          {/* (without a mirror over them they have the screen: two, three or four in a row) */}
          <ul className="ck-crowd" data-large={!judged || undefined} style={{ ["--cols" as string]: v.in.length > 9 ? 4 : v.in.length === 3 || v.in.length > 4 ? 3 : 2, ["--n" as string]: v.in.length } as CSSProperties}>
            {v.in.map((p) => {
              const seat = room?.seats.find((s) => s.id === p);
              const still = left.includes(p);
              return (
                seat && (
                  <li key={p} data-on={still || undefined}>
                    <FaceOf who={{ id: p, name: seat.name, seat }} doing={!still ? "burst" : r?.pid === p ? "strain" : "calm"} />
                    <span>{seat.name}</span>
                    {still && begun && !r && p !== me && !watching && v.how[p] === "eyes" && !v.cried.includes(`${me}>${p}`) && (
                      <button type="button" onClick={() => (haptic(20), g("point", { pid: p }))}>
                        {zh ? "TA 笑了" : "Laughed!"}
                      </button>
                    )}
                  </li>
                )
              );
            })}
          </ul>
          {!holding && (
            <HostRow>
              <HostButton onClick={() => g("stop")}>{zh ? "不玩这局了" : "End this game"}</HostButton>
            </HostRow>
          )}
        </div>
      </div>
    </NetFrame>
  );
}

function Scores({ ids, v, zh, me, name, log }: { ids: string[]; v: CrackView; zh: boolean; me: string; name: (p: string) => string; log?: CrackView["log"][number] }) {
  return (
    <ol className="ck-scores">
      {ids.map((p) => {
        const at = log?.fell.find((f) => f.pid === p)?.at;
        return (
          <li key={p} data-me={p === me || undefined}>
            <span>{p === me ? (zh ? "你" : "You") : name(p) || (zh ? "走了的人" : "Someone who left")}</span>
            {log && <em>{at === undefined ? (zh ? "没笑" : "never laughed") : seconds(at, zh)}</em>}
            <span className="ck-wins" role="img" aria-label={zh ? `赢了 ${v.wins[p] ?? 0} 局` : `${v.wins[p] ?? 0} rounds won`}>
              {Array.from({ length: v.wins[p] ?? 0 }, (_, i) => (
                <Crown key={i} size={15} aria-hidden="true" />
              ))}
            </span>
            <b className="tabular">{zh ? `${v.points[p] ?? 0} 分` : v.points[p] ?? 0}</b>
          </li>
        );
      })}
    </ol>
  );
}
