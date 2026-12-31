import { Eye, Smartphone, Volume2, VolumeX, ZapOff, type LucideIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { Toggle } from "../../games/Setup";
import { refreshAudio } from "../../lib/audio/engine";
import { loadAfresh } from "../../lib/freshness";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { LobbyFoot, seated } from "../../party/stand/LobbyFoot";
import { Stand, Stands } from "../../party/stand/Stand";
import { enableSensors, sensorStatus, useWakeLock } from "../../party/sensors";
import { Alone } from "../../party/strike/play";
import { Facts, SharePicture } from "../../party/strike/Result";
import { endLine, endTitle, HOUSE, lookOn, modeLine, MODE_NAME, rulesText, SIDE_COLOR, sideName, sizeName } from "../../party/strike/say";
import type { Ears } from "../../party/strike/scene";
import { sizes } from "../../party/strike/sim";
import { Size } from "../../party/strike/Strike";
import { Blind, Plate, Said, useTable } from "../../party/strike/Table";
import { Together, type Match } from "../../party/strike/together";
import type { StrikeView } from "../../shared/protocol";
import { END_MAX, MODES, SIDES, TOGETHER, wonBy } from "../../shared/strike/rules";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, Waiting } from "./common";

/** What a phone lets be heard: everything, or only what its own hands do. */
const ALL: Ears = { own: 1, table: 1, hall: 1 };
const OWN: Ears = { own: 0.8, table: 0.12, hall: 0 };
/** The picture of how it ended waits for the iron flowers; if this phone never saw them, this long. */
const SEEN_MS = 7000;

/** This phone's part in the table's lines, for as long as the game is open (party/strike/together.ts). */
export function useTogether(v: StrikeView) {
  const { sendBytes, onBytes, g, now } = useRoom();
  const net = useRef<Together | null>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const [links, setLinks] = useState(0);
  const last = useRef(v);
  last.current = v;
  useEffect(() => {
    const t = new Together({ post: sendBytes, act: g, now, old: () => void loadAfresh(), noDirect: import.meta.env.DEV && !!(window as unknown as { __noDirect?: boolean }).__noDirect });
    net.current = t;
    if (import.meta.env.DEV) (window as unknown as { __net?: Together }).__net = t;
    t.update(last.current);
    setMatch(t.match);
    const off = onBytes((b) => t.hear(b));
    const look = window.setInterval(() => setLinks(t.links), 800);
    return () => {
      off();
      window.clearInterval(look);
      t.close();
      net.current = null;
    };
  }, [sendBytes, onBytes, g, now]);
  useEffect(() => {
    net.current?.update(v);
    setMatch(net.current?.match ?? null);
  }, [v]);
  // a phone or a screen the table has no number for yet
  const nameless = v.line < 0;
  useEffect(() => {
    if (nameless) g("line");
  }, [nameless, g]);
  return { match, links };
}

/** 趁热打铁 with a phone each (rules of the table: shared/engine/games/strike.ts; the game: party/strike). */
export function NetStrike({ v, onLeave }: { v: StrikeView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf } = useRoom();
  const { lang, tvSound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  // the big screen plays it all when there is one, and the phones only buzz; without one, the host's phone. Anyone may
  const [speaker, setSpeaker] = useState<boolean | null>(null);
  const loud = !tvSound && (speaker ?? isHost);
  const [calm, setCalm] = useState(() => reduced());
  const [tilt, setTilt] = useState(false);
  const { box, scene, hud, blind } = useTable(calm, loud ? ALL : OWN);
  const { match, links } = useTogether(v);
  useEffect(() => holdBackground(), []);
  useWakeLock(v.phase !== "ready");
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [v.phase]);

  /* ---- the table on this phone ---- */
  const begun = useRef<Match | null>(null);
  const quiet = v.phase === "ready" || !match;
  useEffect(() => {
    if (!scene || !quiet) return;
    begun.current = null;
    const lay = () => ({ seed: 1 + Math.floor(Math.random() * 0x7ffffff), n: v.n, mode: MODES.indexOf(v.mode), level: 1 });
    scene.attract(new Alone(lay(), lay));
    scene.start();
  }, [scene, quiet, v.mode, v.n]);
  const men = v.match?.men.join() ?? "";
  useEffect(() => {
    if (!scene || !match) return;
    if (begun.current === match) return scene.sit(match.mine);
    if (v.phase !== "play") return;
    begun.current = match;
    void refreshAudio();
    scene.begin({ play: match, here: match.mine, who: v.who });
    scene.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, match, v.phase, men, v.term]);
  useEffect(() => {
    scene?.tilt(tilt && v.phase === "play");
    return () => scene?.tilt(false);
  }, [scene, tilt, v.phase]);

  // this page goes out of sight: whoever hands the hands round must be told at once
  useEffect(() => {
    if (watching) return;
    const see = () => g("hide", { on: document.visibilityState === "hidden" });
    if (document.visibilityState === "hidden") see();
    // (first in line: once the socket has heard it too, whatever is sent waits until the page is back)
    document.addEventListener("visibilitychange", see, true);
    return () => document.removeEventListener("visibilitychange", see, true);
  }, [g, watching]);

  /* ---- how it ended, once this phone has seen it ---- */
  const over = v.phase === "end";
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    setWaited(false);
    if (!over) return;
    const t = window.setTimeout(() => setWaited(true), begun.current ? SEEN_MS : 0);
    return () => window.clearTimeout(t);
  }, [over, v.match?.round]);
  const done = over && (waited || hud?.phase === "done");
  const praised = useRef(0);
  useEffect(() => {
    const top = v.result?.best[0];
    if (!done || !loud || !top || !scene || v.result!.over > 1 || praised.current === v.match?.round) return;
    praised.current = v.match!.round;
    scene.praise(({ goals: "tgoal", saves: "tsave", hot: "thot", shots: "tshot", lit: "tgoal", hits: "tshot" } as const)[top.k]);
  }, [done, loud, scene, v.result, v.match]);

  const hostName = nameOf(room?.host);
  const together = TOGETHER[v.mode];
  const mySide = v.phase === "ready" ? v.sides[me] : v.match && v.match.men.includes(me) ? SIDES[v.match.men.indexOf(me) < v.n ? 0 : 1] : undefined;
  const house = HOUSE[v.who][lang];
  const place = (i: number) => {
    const p = v.match?.men[i];
    return p === me ? (zh ? "你" : "You") : (p && nameOf(p)) || house;
  };
  const frame = { title: GAME_BY_ID.strike.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onLeave };
  const pick = (x: string, rest: Record<string, unknown>) => {
    sfx.tap();
    g(x, rest);
  };
  const askTilt = (on: boolean) => {
    if (!on) return setTilt(false);
    void (sensorStatus() === "on" ? Promise.resolve(true) : enableSensors()).then((ok) => setTilt(ok));
  };

  const view = (phase: "ready" | "play" | "end", children?: React.ReactNode) => (
    <div className="sk is-net" data-phase={phase}>
      <div className="sk-view" ref={box} role="img" aria-label={zh ? "石道两头各一座炉子" : "A stone lane with a forge at each end"} />
      {blind ? <Blind /> : children}
    </div>
  );
  const own = (
    <div className="sk-own" role="group" aria-label={zh ? "这部手机" : "This phone"}>
      {/* (a big screen has it, and no phone: online/oneSound.ts) */}
      {!tvSound && (
        <Tile icon={loud ? Volume2 : VolumeX} on={loud} onChange={setSpeaker} says={zh ? "播报和鼓点从这部手机放" : "The caller and the drums play on this phone"}>
          {zh ? "播报" : "Caller"}
        </Tile>
      )}
      {!watching && (
        <Tile icon={Smartphone} on={tilt} onChange={askTilt}>
          {zh ? "倾斜瞄准" : "Tilt to aim"}
        </Tile>
      )}
      <Tile icon={ZapOff} on={calm} onChange={setCalm}>
        {zh ? "少闪一点" : "Fewer flashes"}
      </Tile>
    </div>
  );
  const others = v.lines.filter((p, i) => p && i !== v.line).length;
  const linked = useMemo(() => {
    if (!others) return "";
    if (v.lines[v.line] === v.hub) return links >= others ? (zh ? "手机都直接连上了" : "All the phones are linked") : zh ? `${links} 台手机直接连上了，其余的走服务器也能打` : `${links} phones linked directly. The rest can play through the server`;
    return links ? (zh ? "手机之间直接连上了" : "Linked straight to the others") : "";
  }, [others, links, v.hub, v.line, v.lines, zh]);

  /* ================================================================ before a match */
  if (v.phase === "ready") {
    const at = (side: "gold" | "jade") => players.filter((p) => v.sides[p.id] === side).map((p) => p.id);
    const fewest = Math.max(1, at("gold").length, at("jade").length);
    const out = players.filter((p) => !v.sides[p.id]);
    const empty = 2 * v.n - (players.length - out.length);
    return (
      <NetFrame {...frame}>
        {view(
          "ready",
          <>
            <div className="sk-menu">
              <div className="sk-modes" role="radiogroup" aria-label={zh ? "怎么玩" : "How to play"} data-still={!isHost || undefined}>
                {MODES.map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={m === v.mode} disabled={!isHost && m !== v.mode} onClick={() => isHost && pick("mode", { mode: m })}>
                    {MODE_NAME[m][lang]}
                  </button>
                ))}
              </div>
              <p className="sk-what">{modeLine(v.mode, v.n, zh)}</p>
            </div>
            <Stands className="sk-stands">
              {SIDES.map((side) => (
                <Stand
                  key={side}
                  color={SIDE_COLOR[side]}
                  name={sideName(side, zh)}
                  people={seated(room?.seats ?? [], at(side))}
                  me={{ id: me, name: zh ? "你" : "You" }}
                  join={!watching && mySide !== side && at(side).length < END_MAX ? { says: zh ? "我去这边" : "Join", go: () => pick("side", { side }) } : undefined}
                />
              ))}
            </Stands>
            {out.length > 0 && <p className="sk-note sk-out">{lookOn(out.map((p) => p.name), !watching && !mySide, zh)}</p>}
            <LobbyFoot
              zh={zh}
              says={[sizeName(v.n, together, zh), empty > 0 && house, v.sky && v.n > 1 && !together && (zh ? "会变天" : "Weather")]}
              settings={
                <>
                  <div className="sk-row">
                    <Size n={v.n} min={fewest} zh={zh} together={together} onChange={(many) => g("set", { many })} />
                    <div className="seg sk-who" role="group" aria-label={zh ? "空炉口的人多厉害" : "How good the house is"}>
                      {HOUSE.map((h, i) => (
                        <button key={h.en} type="button" aria-pressed={i === v.who} onClick={() => pick("set", { who: i })}>
                          {h[lang]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="sk-note">{empty > 0 ? (zh ? `空着的 ${empty} 个炉口由${house}来打` : `The house (${house}) plays the ${empty} empty ${empty > 1 ? "spouts" : "spout"}`) : zh ? "每个炉口都有人" : "Somebody stands at every spout"}</p>
                  <Toggle label={zh ? "会变天" : "Weather"} note={zh ? "2 对 2 以上：下雪、下铁雨、熄灯" : "From 2 v 2: snow, iron rain, lights out"} on={v.sky} onChange={(sky) => g("set", { sky })} />
                </>
              }
              onMix={players.length > 1 ? () => g("mix") : undefined}
              start={zh ? "开炉" : "Light up"}
              onStart={() => g("go")}
              waiting={zh ? `等主人 ${hostName} 开炉` : `Waiting for ${hostName} to light up`}
            >
              {linked && <p className="sk-note sk-linked">{linked}</p>}
              {own}
            </LobbyFoot>
          </>,
        )}
      </NetFrame>
    );
  }

  const names: [string, string] = [sideName("gold", zh), sideName("jade", zh)];
  /* ================================================================ how it ended */
  if (done && v.result) {
    const r = v.result;
    const won = mySide && wonBy(r, mySide);
    return (
      <NetFrame {...frame}>
        {view(
          "end",
          <>
            {hud && hud.phase === "done" && <Plate hud={hud} names={names} mine={mySide} />}
            <div className="sk-result">
              <h2>{mySide ? endLine(r, zh, together ? undefined : won) : endTitle(r, zh)}</h2>
              <Facts zh={zh} result={r} name={place} jade={(i) => i >= v.n} />
              <Tally v={v} zh={zh} />
              <SharePicture make={() => ({ lang, shot: scene?.photo() ?? null, result: r, mode: v.mode, n: v.n, lines: r.best.map((b) => ({ k: b.k, who: v.match?.men[b.i] ? nameOf(v.match.men[b.i]) || house : house, v: b.v })) })} />
              {isHost ? (
                <div className="sk-again">
                  <button type="button" className="btn btn-ghost btn-lg" onClick={() => g("stop")}>
                    {zh ? "换个玩法" : "Change it"}
                  </button>
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => g("again")}>
                    {zh ? "再打一局" : "Play again"}
                  </button>
                </div>
              ) : (
                <Waiting>{zh ? `等主人 ${hostName} 再开炉` : `Waiting for ${hostName} to light up again`}</Waiting>
              )}
            </div>
          </>,
        )}
      </NetFrame>
    );
  }

  /* ================================================================ the match */
  const gone = v.match?.men.filter((p) => p && !room?.seats.find((s) => s.id === p)?.on).map((p) => nameOf(p)) ?? [];
  return (
    <NetFrame {...frame} dock={false}>
      {view(
        "play",
        <>
          {hud && <Plate hud={hud} names={names} mine={mySide} />}
          {hud && <Said hud={hud} hold={mySide ? sizes(v.n).hold : 0} />}
          {!mySide && (
            <p className="sk-watching">
              <Eye size={16} aria-hidden="true" /> {watching ? (zh ? "你在看这一局" : "You're watching") : zh ? "这局满了，下一局就有你" : "Full this time. You're in the next one"}
            </p>
          )}
          {gone.length > 0 && <p className="sk-gone" role="status">{zh ? `${gone.join("、")}掉线了，${house}先替着打` : `${gone.join(", ")} dropped off. The house is filling in`}</p>}
          {!mySide && isHost && (
            <HostRow>
              <HostButton onClick={() => g("stop")}>{zh ? "不打这局了" : "End this match"}</HostButton>
            </HostRow>
          )}
        </>,
      )}
    </NetFrame>
  );
}

/** Something each phone sets for itself: on or off. */
function Tile({ icon: Icon, on, onChange, says, children }: { icon: LucideIcon; on: boolean; onChange: (on: boolean) => void; /** said for a screen reader, when the word on it is too short (it begins with that word) */ says?: string; children: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={says} onClick={() => (sfx.tap(), onChange(!on))}>
      <Icon size={20} aria-hidden="true" />
      {children}
    </button>
  );
}

/** Matches won tonight, once there are two of them. */
function Tally({ v, zh }: { v: StrikeView; zh: boolean }) {
  const { gold, jade, both } = v.wins;
  if (gold + jade + both < 2) return null;
  const parts = [gold + jade > 0 && (zh ? `金炉 ${gold}，青炉 ${jade}` : `Gold ${gold}, Jade ${jade}`), both > 0 && (zh ? `一起赢了 ${both} 局` : `${both} won together`)].filter((x) => !!x);
  return <p className="sk-note">{(zh ? "今晚：" : "Tonight: ") + parts.join(zh ? "；" : "; ")}</p>;
}
