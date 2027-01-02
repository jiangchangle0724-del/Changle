import { BookOpenText, Check, Crown, Dices, Hand, Link2, Play, RotateCw, Share2, Trophy, Tv, UserPlus, UsersRound, VolumeX } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID, isNewGame, type GameId } from "../games/registry";
import { mod } from "../home/round";
import { takeOff } from "../lib/flight";
import { reduced } from "../lib/motion";
import { haptic, sfx } from "../lib/sfx";
import { Tick } from "../lib/tick";
import { track } from "../lib/track";
import { Snowing } from "../season/Snowing";
import { ONLINE_GAMES, ONLINE_MIN, type SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { Tile } from "../ui/Tile";
import { QUEUE } from "./config";
import { loadScreen } from "./games/screens";
import { amid, first } from "./names";
import { NetFrame, useFrame } from "./NetFrame";
import { read, write } from "./phone";
import { useFromTheTop } from "./fromTheTop";
import { useRoom, useRoomEvent } from "./RoomContext";
import { canShare, useInvite } from "./share";
import { CallCard } from "./table/CallCard";
import { EveCard } from "./fire/eve";
import { CallFriends } from "./table/CallFriends";
import { Emotes } from "./table/Emotes";
import { Sitter } from "./table/Sitter";
import { knownSeats, STOOL_UNTIL } from "./table/layout";
import { cameBack, keepTonight, nextDish, plain, servable, settled } from "./table/menu";
import { NightSheet } from "./table/Night";
import { RoundTable } from "./table/RoundTable";
import { useLastLook } from "./table/Serve";
import { TableSign } from "./table/TableSign";
import { useCrowd } from "./table/useCrowd";
import { useTurning } from "./table/useTurning";
import { useUnheard } from "./Unheard";
import "./table/lobby.css";

const NOBODY: SeatView[] = [];
const loadCard = () => import("./table/DishSheet");
/** 报数 (OnlineRoom.tsx puts it up): its own file */
const loadCount = () => import("./table/Count");
const DishSheet = lazy(loadCard);

const indexOf = (id: GameId) => ONLINE_GAMES.indexOf(id);
/** From so many on, left and right are anybody's guess (Steve, 2027-01-01): counting off is said louder. */
const MANY = 6;
/** how often the host's phone tells the others where the table is while it turns */
const TELL_MS = 90;

/**
 * The online lobby is the table itself: everyone sits round it as 骰子团子, the games are its dishes. The
 * host turns it and every phone (and the TV) turns with it. Tapping a game, on the table or in the list, opens
 * its card first, for everybody (Steve, 2026-12-22): there the host picks it, and the others say they'd like it,
 * which shows over their head.
 */
export function Lobby({ onLeave }: { onLeave: () => void }) {
  useLastLook(".lobby-screen");
  useFromTheTop();
  return (
    <NetFrame center={null} onLeave={onLeave} className="lobby-screen" follow={false} dock={false} tv>
      <LobbyTable />
    </NetFrame>
  );
}

function LobbyTable() {
  const { room, me, isHost, act, nameOf, code, status, reconnect } = useRoom();
  const { ui, tr, lang } = useStore();
  const zh = lang === "zh";
  const frame = useFrame();
  // (while this phone's line is down it can't know more than that: its own 团子 dozes off)
  const down = status !== "open";
  const all = room?.seats ?? NOBODY;
  const seats = useMemo(() => (down ? all.map((s) => (s.id === me ? { ...s, on: false } : s)) : all), [all, down, me]);
  const host = room?.host ?? "";
  const stool = seats.length < STOOL_UNTIL;
  const known = knownSeats(room);
  const { crowd, say, wave } = useCrowd(seats, host, stool, known);
  const { table, games, front, place, at, game, still, setStill, own, setOwn, onFront } = useTurning(wave, loadScreen);
  const mine = seats.find((s) => s.id === me);
  const played = room?.night?.games;
  const had = useMemo(() => played?.map((x) => x.g) ?? [], [played]);
  useEffect(() => void keepTonight(had), [had]);
  const dress = () => {
    write(globalThis.localStorage, DRESSED, "1");
    frame.openDress();
  };
  const [night, setNight] = useState(false);
  /** the game whose card is open (undefined: none has been yet, so its pictures aren't fetched) */
  const [card, setCard] = useState<GameId | null>();
  const look = (id: GameId, from?: Element | null) => {
    takeOff(from);
    setCard(id);
  };
  const onDish = () => document.querySelector(".lobby-scene .susan-dish[data-front] .susan-toy");
  // the card's own file, once the table stands: a tap on a slow line then has it at once
  useEffect(() => {
    const id = window.setTimeout(() => void loadCard().catch(() => {}), 1800);
    return () => window.clearTimeout(id);
  }, []);

  // (and the one they count off with, on every phone: when the host says so, all of them have it up at once)
  const many = seats.length > 2;
  useEffect(() => {
    if (!many) return;
    const id = window.setTimeout(() => void loadCount().catch(() => {}), 2600);
    return () => window.clearTimeout(id);
  }, [many]);

  /* ---------- this phone's hand on the table ---------- */
  const turned = (i: number, stopped: boolean, byHand: boolean) => {
    onFront(i, stopped);
    if (!byHand) return;
    window.clearTimeout(serving.current);
    const id = games[i].id;
    if (!isHost) setOwn(id !== front);
    else if (stopped && id !== front) act({ a: "spin", scope: "lobby", index: indexOf(id), delta: 0, duration: 0.2 });
  };
  const told = useRef(0);
  const alone = seats.filter((s) => s.on).length < 2 && !room?.screens;
  const tell = (pos: number, v: number) => {
    const now = performance.now();
    if (alone || now - told.current < TELL_MS) return;
    told.current = now;
    const i = Math.round(pos);
    act({ a: "turn", g: games[mod(i, games.length)].id, f: pos - i, v });
  };

  // a table opened from a game's card starts with that game up
  useEffect(() => {
    if (!isHost) return;
    try {
      const raw = sessionStorage.getItem(QUEUE);
      if (!raw) return;
      const q = JSON.parse(raw) as { code: string; game: string };
      sessionStorage.removeItem(QUEUE);
      const id = q.game as GameId;
      if (q.code === code && indexOf(id) >= 0 && id !== front) bring(id);
    } catch {
      /* fine */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost]);

  // 下一道: back from a game, the table turns itself to the next dish while everyone looks on (menu.ts); a hand on it first wins
  const serving = useRef(0);
  useEffect(() => {
    const was = cameBack();
    if (!was) return;
    const next = was.to ?? (had[had.length - 1] === was.from ? nextDish(games, seats, had, was.from)?.id : undefined);
    if (!isHost || !next || next === front) return void settled();
    serving.current = window.setTimeout(() => {
      settled();
      bring(next);
    }, SERVE_MS);
    return () => window.clearTimeout(serving.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // somebody said 想玩: the table turns to it by itself (shared/engine/room.ts), and the host, who only has to start it, hears that
  useRoomEvent((e) => {
    if (e.k !== "spin" || e.scope !== "lobby" || e.by === host) return;
    window.clearTimeout(serving.current);
    settled();
    if (!isHost) return;
    haptic([8, 30, 8]);
    sfx.pop();
  });

  // the first time: yours is the one you can dress up
  useEffect(() => {
    if (!mine || read(globalThis.localStorage, DRESSED)) return;
    const id = window.setTimeout(() => say(me, zh ? "点我换装" : "Dress me up", "tip", 7000), 2600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!mine]);

  const [later, setLater] = useState(false);
  const { copied, copy, share } = useInvite(code, lang);
  if (!room || !game) return null;

  /* ---------- who, and enough of them ---------- */
  const players = seats.filter((s) => !s.watch);
  const need = Math.max(0, ONLINE_MIN[game.id] - players.length);
  /** More people than the game seats at a time (尤克牌 with ten): the host hears it before picking it. */
  const crowded = (id: GameId) => players.length > GAME_BY_ID[id].maxPlayers;
  const turns = (id: GameId) =>
    crowded(id) && (
      <p className="hint dish-short">
        {zh ? `一次最多 ${GAME_BY_ID[id].maxPlayers} 个人玩，你们 ${players.length} 个，轮着来` : `${GAME_BY_ID[id].maxPlayers} play at a time, and there are ${players.length} of you: take turns`}
      </p>
    );
  const hostName = nameOf(host);
  const casting = !!mine?.watch;
  const unheard = useUnheard();
  const wish = mine?.want === game.id;
  const fans = seats.filter((s) => s.want === game.id);
  // nobody else yet: the QR code is the table's centre until someone sits down (or the host would rather look round first)
  const calling = isHost && seats.length === 1 && !room.screens && !later;

  /** The host brings a game to the front for everyone. */
  function bring(id: GameId) {
    window.clearTimeout(serving.current);
    table.current?.go(place(id));
    if (id !== front) act({ a: "spin", scope: "lobby", index: indexOf(id), delta: 0, duration: 0.2 });
  }
  const spin = () => {
    window.clearTimeout(serving.current);
    const others = games.filter((g) => g.id !== game.id);
    const enough = others.filter((g) => servable(g, players.length));
    // several wishes: it lands on one of them, the more often wished the likelier (the one in front too: the table has
    // turned to the last of them by itself); else on something new tonight
    const wished = seats.flatMap((s) => games.filter((g) => g.id === s.want && servable(g, players.length)));
    const fresh = enough.filter((g) => !had.includes(g.id));
    const pool = new Set(wished).size > 1 ? wished : fresh.length ? fresh : enough.length ? enough : others.filter(plain);
    const g = pool[Math.floor(Math.random() * pool.length)];
    act({ a: "spin", scope: "lobby", index: indexOf(g.id), delta: 1, duration: SPIN_S });
    setStill(false);
    table.current?.whirlTo(place(g.id));
  };
  const wishFor = (id: GameId) => {
    const next = mine?.want === id ? null : id;
    act({ a: "want", game: next });
    // (everyone's table turns to it, this one at once)
    if (next) {
      setOwn(id !== front);
      table.current?.go(place(id));
    }
    haptic(next ? [8, 30, 8] : 6);
    if (next) sfx.pop();
    else sfx.tap();
  };
  const again = had.includes(game.id);
  const start = () => {
    act({ a: "start", game: game.id });
    track(again ? "again" : "start", game.id, room.screens ? "tv" : "net");
  };
  const poke = (s: SeatView) => {
    if (s.id === me) return dress();
    haptic(12);
    act({ a: "poke", pid: s.id });
  };

  /** The one button on a game's card. */
  const choice = (id: GameId) => {
    if (!isHost) {
      const wished = mine?.want === id;
      return (
        <button
          type="button"
          className={`btn btn-lg btn-block ${wished ? "btn-ghost is-wished" : "btn-primary"}`}
          aria-pressed={wished}
          onClick={() => {
            wishFor(id);
            if (!wished) setCard(null);
          }}
        >
          {wished ? <Check size={19} aria-hidden="true" /> : <Hand size={19} aria-hidden="true" />}
          {wished ? (zh ? `${first(hostName)}知道你想玩了` : `${hostName} knows`) : zh ? "想玩这个" : "I want this one"}
        </button>
      );
    }
    const short = Math.max(0, ONLINE_MIN[id] - players.length);
    // it's the one on the table already, and on this phone's too (a table opened from a game's card may still be
    // turning to it, and 开始 starts what is up here): on with it
    if (id === front && id === game.id && still)
      return short ? (
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => { setCard(null); frame.openInvite(); }}>
          <UserPlus size={19} aria-hidden="true" />
          {zh ? `还差 ${short} 人，叫人来` : `${short} more to play. Invite`}
        </button>
      ) : (
        <>
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => { setCard(null); start(); }}>
            <Play size={19} aria-hidden="true" />
            {had.includes(id) ? (zh ? "再来一局" : "Play again") : zh ? "开始" : "Start"}
          </button>
          {turns(id)}
        </>
      );
    return (
      <>
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          onClick={() => {
            setCard(null);
            setLater(true);
            sfx.settle();
            window.setTimeout(() => {
              bring(id);
              window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
            }, PICK_MS);
          }}
        >
          <Check size={19} aria-hidden="true" />
          {zh ? "就玩这个" : "Let's play this"}
        </button>
        {short > 0 && <p className="hint dish-short">{zh ? `还差 ${short} 人，先选好也行` : `${short} more needed. You can pick it now`}</p>}
        {turns(id)}
      </>
    );
  };

  const people = game.minPlayers === game.maxPlayers ? `${game.minPlayers}` : `${ONLINE_MIN[game.id]}–${game.maxPlayers}`;
  return (
    <div className="lobby" style={{ ["--gel" as string]: game.gel }}>
      <div className="lobby-scene">
        <div className="lobby-light" aria-hidden="true" />
        <Snowing />
        <RoundTable
          ref={table}
          seats={seats}
          host={host}
          known={known}
          me={me}
          you={ui("you")}
          crowd={crowd}
          watching={!still}
          games={games}
          first={at}
          onFront={turned}
          onTurn={isHost ? tell : undefined}
          onOpen={(g) => look(g.id, onDish())}
          onBody={poke}
          onTag={(s) => (s.id === me ? dress() : frame.openPerson(s))}
          onWant={isHost ? bring : undefined}
          wantLabel={(s) => (zh ? `${first(s.name)}想玩${s.want ? GAME_BY_ID[s.want].name.zh : ""}，转过去` : `${s.name} wants ${s.want ? GAME_BY_ID[s.want].name.en : ""}. Turn to it`)}
          labelOf={(s) => (s.id === me ? (zh ? "你，点一下换装" : "You. Tap to dress up") : zh ? `拍一拍${amid(s.name).trimEnd()}` : `Boop ${s.name}`)}
          stool={stool && !calling ? { label: zh ? "叫人" : "Invite", onTap: frame.openInvite } : undefined}
          hub={calling ? <CallCard code={code} /> : <TableSign code={code} onTap={frame.openInvite} label={zh ? `桌号 ${code}，看二维码` : `Table ${code}. Show the QR code`} />}
          className={calling ? "is-calling" : ""}
        />
        {!calling && (
          <button type="button" className="corner-btn lobby-how-btn" onClick={() => look(game.id, onDish())}>
            <i>
              <BookOpenText aria-hidden="true" />
            </i>
            <span>{zh ? "怎么玩" : "Rules"}</span>
          </button>
        )}
        {fans.length > 0 && still && !calling && (
          <p className="lobby-fans" key={game.id}>
            {fans.slice(0, 4).map((s) => (
              <Sitter key={s.id} seat={s} />
            ))}
            {zh ? `${fans.map((s) => (s.id === me ? "你" : s.name)).slice(0, 2).join("、")}${fans.length > 2 ? ` 等 ${fans.length} 人` : ""}想玩` : fans.length === 1 ? (fans[0].id === me ? "You want this" : `${fans[0].name} wants this`) : `${fans.length} want this`}
          </p>
        )}
        {mine && !calling && <Emotes seat={mine} onFire={frame.openFire} onLoud={frame.openLoud} />}
      </div>

      {unheard && !casting && (
        <div className="lobby-cast is-on" role="status">
          <VolumeX size={18} aria-hidden="true" />
          <span className="lobby-cast-text">
            <strong>{zh ? "大屏还没有声音" : "The big screen is silent"}</strong>
            <small>{zh ? "去点一下大屏，声音就都从那里出来" : "Go and tap it once: all the sound comes from there"}</small>
          </span>
        </div>
      )}

      {casting && (
        <div className="lobby-cast is-on" role="status">
          <Tv size={18} aria-hidden="true" />
          <span className="lobby-cast-text">
            <strong>{zh ? "这台手机正在投屏电视" : "This phone is the TV"}</strong>
            <small>{zh ? "游戏开始后这里是大屏画面，你不参加游戏" : "When a game starts, this shows the big screen's view; you sit the games out"}</small>
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => act({ a: "watch", on: false })}>
            {zh ? "变回玩家" : "Play instead"}
          </button>
        </div>
      )}

      {calling ? (
        <div className="pick lobby-pick">
          <h2 className="pick-name">{zh ? "叫朋友来坐" : "Call your friends over"}</h2>
          <CallFriends code={room.code} seats={seats} alone={<p className="pick-line">{zh ? "扫桌上的码就能坐下，不用注册，不用下载" : "Scan to sit down. No app, no sign-up"}</p>} />
        </div>
      ) : (
        <div className={still ? "pick lobby-pick" : "pick lobby-pick is-turning"}>
          <h2 className="pick-name" key={game.id} aria-live={still ? "polite" : "off"}>
            {tr(game.name)}
          </h2>
          <p className="pick-line" key={`${game.id}-line`}>
            {tr(game.blurb)}
          </p>
          <p className="pick-meta">
            <span lang={zh ? "en" : "zh-CN"}>{zh ? game.name.en : game.name.zh}</span>
            <span className={need || crowded(game.id) ? "is-off" : undefined}>{ui("playersCount", { n: people })}</span>
            <span>{zh ? `${game.minutes} 分钟` : `${game.minutes} min`}</span>
            {again && <span>{zh ? "今晚玩过" : "Played tonight"}</span>}
          </p>
        </div>
      )}

      <div className="lobby-dock">
        {down ? (
          // (nothing pressed here would reach the table: the one useful thing takes the buttons' place)
          <div className="lobby-actions" role="status">
            <button type="button" className="btn btn-lg lobby-down" onClick={() => { haptic(12); reconnect(); }}>
              <RotateCw size={19} aria-hidden="true" />
              {zh ? "网断了，正在重连" : "Reconnecting"}
            </button>
          </div>
        ) : calling ? (
          <>
            <div className="lobby-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => void share()}>
                {canShare() ? <Share2 size={19} /> : copied ? <Check size={19} /> : <Link2 size={19} />}
                {canShare() ? (zh ? "发给朋友" : "Send it to friends") : copied ? ui("copied") : ui("copyLink")}
              </button>
              {canShare() && (
                <button type="button" className="btn btn-ghost btn-lg lobby-copy" onClick={() => void copy()} aria-label={ui("copyLink")}>
                  {copied ? <Check size={20} /> : <Link2 size={20} />}
                </button>
              )}
            </div>
            <button type="button" className="link-btn lobby-later" onClick={() => setLater(true)}>
              {zh ? "先挑游戏" : "Look at the games first"}
            </button>
          </>
        ) : isHost ? (
          <div className="lobby-actions">
            <button type="button" className="btn btn-ghost btn-lg lobby-spin" onClick={spin} disabled={!still}>
              <Dices size={20} aria-hidden="true" />
              {zh ? "随便转" : "Surprise us"}
              <Tick />
            </button>
            {/* (while the table turns it goes past games that want more people: 开始 waits, and is nothing else for that moment.
                It changed into 叫人来 under the finger of whoever was already pressing it, and the QR code came up) */}
            {need && still ? (
              <button type="button" className="btn btn-primary btn-lg is-short" onClick={frame.openInvite}>
                <UserPlus size={19} aria-hidden="true" />
                {zh ? `还差 ${need} 人，叫人来` : `${need} more to play. Invite`}
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={!still}>
                <Play size={19} aria-hidden="true" />
                {again ? (zh ? "再来一局" : "Play again") : zh ? "开始" : "Start"}
                <Tick />
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="lobby-actions">
              {/* (the site owner, at somebody else's table: it is his when he likes) */}
              {room.boss && (
                <button type="button" className="btn btn-ghost btn-lg lobby-spin" onClick={() => { haptic(12); act({ a: "takeHost" }); }}>
                  <Crown size={20} aria-hidden="true" />
                  {zh ? "我来当主人" : "I'll host"}
                  <Tick />
                </button>
              )}
              <button type="button" className={`btn btn-lg ${wish ? "btn-ghost is-wished" : "btn-primary"}`} aria-pressed={wish} onClick={() => wishFor(game.id)} disabled={!still || casting}>
                {wish ? <Check size={19} aria-hidden="true" /> : <Hand size={19} aria-hidden="true" />}
                {wish ? (zh ? `${first(hostName)}知道你想玩了` : `${hostName} knows`) : zh ? "想玩这个" : "I want this one"}
                <Tick />
              </button>
            </div>
            <p className="lobby-wait">
              {own ? (
                <button type="button" className="link-btn" onClick={() => { setOwn(false); table.current?.go(place(front)); }}>
                  {zh ? `大家在看${GAME_BY_ID[front].name.zh}，转回去` : `Everyone's at ${GAME_BY_ID[front].name.en}. Go back`}
                </button>
              ) : zh ? (
                `等${amid(hostName)}开始`
              ) : (
                `Waiting for ${hostName} to start`
              )}
            </p>
          </>
        )}
        {/* 报数 (Jan 1): then the table sits as the room does, and every game that goes round goes round the room. Said until it has;
            after that it is among the host's other things (TableSheet.tsx) */}
        {isHost && !down && !calling && players.length > 2 && !known && (
          <p className="lobby-wait">
            <button type="button" className={`link-btn lobby-count ${players.length >= MANY ? "is-many" : ""}`} onClick={() => { haptic(12); act({ a: "line" }); }}>
              <UsersRound size={17} aria-hidden="true" />
              {players.length < MANY ? (
                zh ? "人齐了？报个数，座位就和真人一样" : "All here? Count off for your seats"
              ) : (
                <>
                  <span>{zh ? "人齐了？让座位和真人一样" : "Match your real seats"}</span>
                  <em>{zh ? "报数" : "Count off"}</em>
                </>
              )}
            </button>
          </p>
        )}
        <i className="foot-edge" />
      </div>

      <EveCard />
      <section className="lobby-all" aria-labelledby="lobby-games">
        <div className="board-head">
          <h2 className="section-title" id="lobby-games">
            {zh ? "全部游戏" : "All games"} <small>{games.length}</small>
          </h2>
          {room.night && (
            <button type="button" className="btn btn-ghost btn-sm lobby-night" onClick={() => setNight(true)}>
              <Trophy size={16} aria-hidden="true" />
              {zh ? `今晚 ${room.night.games.length} 局` : `Tonight: ${room.night.games.length}`}
            </button>
          )}
        </div>
        <p className="hint lobby-how">{isHost ? (zh ? "点一个，看怎么玩，再选定" : "Tap one to see how it goes, then pick it") : zh ? "点一个，看怎么玩，想玩就说一声" : "Tap one to see how it goes, and say if you'd like it"}</p>
        <div className="board">
          {games.map((g) => {
            const wants = seats.filter((s) => s.want === g.id);
            return (
              <div key={g.id} className="board-cell" data-tile={indexOf(g.id)}>
                <Tile
                  name={g.name}
                  lang={lang}
                  art={g.id}
                  category={g.category}
                  players={{ min: ONLINE_MIN[g.id], max: g.maxPlayers }}
                  minutes={g.minutes}
                  drinking={g.drinking}
                  isNew={isNewGame(g)}
                  lit={isHost ? g.id === game.id && still : mine?.want === g.id}
                  onOpen={() => {
                    sfx.tap();
                    look(g.id, document.querySelector(`.lobby-all [data-tile="${indexOf(g.id)}"] .ui-art`));
                  }}
                />
                {wants.length > 0 && (
                  <span className="tile-fans" aria-hidden="true">
                    {wants.slice(0, 4).map((s) => (
                      <Sitter key={s.id} seat={s} />
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {card !== undefined && (
        <Suspense fallback={null}>
          <DishSheet
            game={card ? GAME_BY_ID[card] : null}
            onClose={() => setCard(null)}
            played={!!card && had.includes(card)}
            fans={card ? seats.filter((s) => s.want === card).map((s) => ({ seat: s, name: s.id === me ? (zh ? "你" : "You") : s.name })) : []}
          >
            {card && !casting && choice(card)}
          </DishSheet>
        </Suspense>
      )}
      {room.night && <NightSheet open={night} onClose={() => setNight(false)} night={room.night} seats={room.seats} />}
    </div>
  );
}

const DRESSED = "changle.dressed";
/** back at the table, this long before it turns to the next dish: everyone has seen where they are */
const SERVE_MS = 1100;
/** picked on its card: the card is away by then (and the page back where it was, which the browser sees to), and everyone sees the table turn */
const PICK_MS = 300;
/** the host's 随便转: the table's own long turn (home/Table.tsx, WINDUP + WHIRL) */
const SPIN_S = 3.24;
