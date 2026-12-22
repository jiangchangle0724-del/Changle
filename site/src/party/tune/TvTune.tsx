import { Check, Zap } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { labelArt, REC, recOf, shelf, sleeveArt, type Rec, type RecordId } from "../../data/records";
import { TUNES } from "../../data/tunes";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { useCue, useRoom } from "../../online/RoomContext";
import type { SeatView, TuneView } from "../../shared/protocol";
import { RoundTag, TvShow, useArrivals, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import type { Say } from "../dj/Floor";
import { Floor3D } from "../dj/Floor3D";
import { Bloom } from "./Bloom";
import { Buddy, useFigures, type BuddyMood } from "./Buzzers";
import { looksOfSeats, type Look } from "./looks";
import { poolWords } from "./ChallengeParts";
import { Crate } from "./Crate";
import { Deck, type DeckMood } from "./Deck";
import { Podium, stepsOf } from "./Finale";
import { Four } from "./Four";
import { levelName, songsWord } from "./How";
import { netResult } from "./netResult";
import { tuneChoice } from "./parts";
import { headline, takes, type Result } from "./result";
import { specialBy, specialName } from "./specials";
import { tintOf, type Tint } from "./tint";
import { useNetSong } from "./useNetSong";
import "../../styles/party.css";
import "../../styles/tv-tune.css";

/**
 * 猜歌名 on the big screen (made over Dec 22 2026): the record player as big as the stage allows, the
 * four titles beside it, and everyone at the table along the front, in 3D, dancing to the song. The
 * record the host is looking at comes past before the first song; when a song is out its cover fills
 * the player and lights the room, and the scores overtake each other beside it. On the screen that
 * plays the show, the song plays from the same second as every phone.
 */
export default function TvTune({ v, sound }: TvViewProps<TuneView>) {
  const { room, nameOf } = useRoom();
  const { zh } = useLang();
  const { seats, players } = useSeats();
  const custom = !!room?.penalty.trim();
  const host = room?.host;
  const dj = v.mode === "dj";
  const song = useNetSong(v, sound);
  const rec = recOf(v.mode, v.pool);
  const ready = v.phase === "ready";
  const end = v.phase === "end";
  const reveal = v.phase === "reveal";
  const answering = v.phase === "answer";

  // the game has its own soundtrack: the lounge music waits
  useEffect(() => (sound ? holdBackground() : undefined), [sound]);

  // everyone in the colour and the hat they have on the phones (the DJ plays the songs, so isn't guessing)
  const seatKey = `${host}|${dj}|${seats.map((s) => `${s.id}:${s.c}:${s.h}:${s.on}:${s.watch}:${s.name}`).join()}`;
  const looks = useMemo(() => looksOfSeats(seats, host), [seatKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useFigures(looks);
  const floor = useMemo(() => seats.filter((s) => players.some((p) => p.id === s.id) && (!dj || ready || s.id !== host)), [seatKey, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- the song is out: its cover, and what it brought each of them ---------- */

  const [tint, setTint] = useState<Tint | null>(null);
  useEffect(() => {
    if (!reveal || !v.song?.art) return setTint(null);
    let on = true;
    void tintOf(v.song.art).then((t) => on && setTint(t));
    return () => {
      on = false;
    };
  }, [reveal, v.song?.art]);
  const [told, setTold] = useState(false);
  const marks = v.quiz && !dj;
  useEffect(() => {
    if (!reveal) return setTold(false);
    const id = window.setTimeout(() => setTold(true), marks ? 1500 : 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, v.round]);
  const before = useRef<{ round: number; scores: Record<string, number> } | null>(null);
  if (v.phase === "listen" && before.current?.round !== v.round) before.current = { round: v.round, scores: { ...v.scores } };
  const was = before.current?.round === v.round ? before.current.scores : v.scores;
  const won = (pid: string) => (reveal ? (v.scores[pid] ?? 0) - (was[pid] ?? 0) : 0);
  const winners = v.quiz ? v.right : v.correct ? [v.correct] : [];

  /* ---------- what they do on the floor ---------- */

  const fires = useRef(new Map<string, number>());
  const hop = (pid: string | null) => pid && fires.current.set(pid, performance.now());
  useCue(answering, () => {
    if (sound) sfx.buzz(Math.max(0, players.findIndex((s) => s.id === v.buzzer)));
    hop(v.buzzer);
  });
  useArrivals(v.answered, sound);
  const answered = useRef(0);
  useEffect(() => {
    v.answered.slice(answered.current).forEach(hop);
    answered.current = v.answered.length;
  }, [v.answered.length]);
  const burst = useConfetti();
  useEffect(() => {
    if (!told || !winners.length) return;
    const jump = () => winners.forEach(hop);
    jump();
    const id = window.setInterval(jump, 700);
    const off = window.setTimeout(() => window.clearInterval(id), 5600);
    return () => (window.clearInterval(id), window.clearTimeout(off));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [told]);
  const says = useMemo<Say[]>(
    () =>
      floor.flatMap((s, i): Say[] => {
        const say = (n: number, text: string, kind: string) => [{ id: v.round * 1000 + i * 10 + n, pid: s.id, text, kind, icon: Check }];
        if (told) return won(s.id) > 0 ? say(1, `+${won(s.id)}`, "good") : v.quiz && !winners.includes(s.id) ? say(2, custom ? (zh ? "受罚" : "penalty") : zh ? "喝" : "sip", "sip") : [];
        if (v.phase === "listen" && v.quiz && v.answered.includes(s.id)) return say(3, "", "in");
        if (!reveal && v.locked.includes(s.id)) return say(4, zh ? "歇一下" : "out", "out");
        if (answering && v.buzzer === s.id) return say(5, zh ? "我！" : "Me!", "good");
        return [];
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [floor, told, v.phase, v.round, v.answered.length, v.locked.length, v.buzzer, zh],
  );
  const moodOf = (pid: string): BuddyMood =>
    reveal ? (winners.includes(pid) ? "win" : v.quiz || v.locked.includes(pid) ? "lose" : "easy") : v.buzzer === pid ? "up" : v.locked.includes(pid) ? "out" : v.quiz && v.answered.includes(pid) ? "up" : song.hearing ? "bop" : "easy";

  /* ---------- the last screen ---------- */

  const playing = floor;
  const result = useMemo<Result | null>(
    () => (end ? netResult(v, rec, playing, looks, zh) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [end, v.log, v.cards, JSON.stringify(v.scores), zh, seatKey],
  );

  const tag = ready || end ? null : (
    <RoundTag>
      {zh ? `第 ${v.round} 首` : `Song ${v.round}`}
      {!dj && <small>{zh ? ` / 共 ${v.total} 首` : ` of ${v.total}`}</small>}
    </RoundTag>
  );
  const gel = tint?.main ?? rec.gel;

  if (end && result)
    return (
      <TvShow game="tune" className="tvt is-end" phase={v.phase} gel={result.people[0]?.score ? result.people[0].look.color : rec.gel}>
        <End r={result} zh={zh} sound={sound} burst={burst} />
      </TvShow>
    );

  const mood: DeckMood = answering ? "held" : reveal ? (winners.length ? "right" : "over") : song.hearing ? "play" : "idle";
  const said = v.song ? { t: v.song.t, by: zh ? v.song.a : v.song.ae } : song.melody && v.tune >= 0 && TUNES[v.tune] ? { t: tuneChoice(v.tune, zh).t, by: tuneChoice(v.tune, zh).a } : null;
  return (
    <TvShow game="tune" className={`tvt is-${v.phase} ${floor.length > 8 ? "is-crowded" : ""}`} phase={v.phase} round={tag} gel={gel}>
      <div className="tvt-deck" key={ready ? "empty" : "on"}>
        <Deck
          live={song.live}
          mood={mood}
          gel={rec.gel}
          deep={rec.deep}
          empty={ready}
          prices={dj || ready ? undefined : song.bands}
          stage={!dj && !reveal && !ready && (song.started || answering) ? song.stage : null}
          hand={v.buzzer ? looks.get(v.buzzer)?.color : undefined}
          label={ready ? null : <img className="is-toy" src={labelArt(rec)} alt="" draggable={false} />}
          zh={zh}
        >
          {reveal && said && <Bloom song={{ t: said.t, by: said.by, cover: v.song?.art || null, link: null, key: v.round }} tint={tint} got={winners.length > 0} toy={sleeveArt(rec)} />}
        </Deck>
      </div>
      {ready ? (
        <Ready v={v} rec={rec} host={nameOf(host)} zh={zh} />
      ) : (
        <div className="tvt-side" key={v.round}>
          {reveal && told ? (
            <Told said={said} year={v.song?.y} people={floor} looks={looks} scores={v.scores} was={was} winners={winners} zh={zh} nameOf={nameOf} />
          ) : (
            <Play v={v} song={song} looks={looks} n={floor.length} dj={dj} zh={zh} nameOf={nameOf} host={host} />
          )}
        </div>
      )}
      <Crowd seats={floor} looks={looks} host={host} song={song} says={says} fires={fires} moodOf={moodOf} slow={v.mood === "sad"} tint={{ main: tint?.main ?? rec.gel, second: tint ? rec.gel : REC.jpop.gel }} />
      {v.noSongs && <p className="tvt-note">{zh ? "这张唱片没有歌了，主人换一张" : "This record has run out of songs: the host picks another"}</p>}
    </TvShow>
  );
}

/* ------------------------------------------------------------------ before the first song */

/** The host's crate, going by on the TV as they flip through it. */
function Ready({ v, rec, host, zh }: { v: TuneView; rec: Rec; host: string; zh: boolean }) {
  const [today] = useState(() => new Date());
  const recs = useMemo(() => shelf(zh, today, false), [zh, today]);
  const special = v.pool.startsWith("@") ? specialBy(v.pool.slice(1)) : null;
  const titles: Partial<Record<RecordId, string>> | undefined = special ? { singer: specialName(special, zh) } : undefined;
  const how = [v.mode === "songs" && levelName(v.snap ? "snap" : v.hard ? "hard" : "easy", zh), v.mode === "dj" ? (zh ? "抢答" : "Buzz in") : v.quiz ? (zh ? "一起选" : "Everyone picks") : zh ? "抢答" : "Buzz in", songsWord(v.total, zh)].filter(Boolean).join(" · ");
  return (
    <div className="tvt-ready">
      <p className="tvt-line">{zh ? `${host} 在挑唱片` : `${host} is picking a record`}</p>
      <Crate recs={recs} at={rec.id} onAt={() => {}} onOpen={() => {}} titles={titles} disabled />
      <p className="tvt-sub">{rec.kind === "mix" ? poolWords(v.pool, zh) : zh ? rec.sub.zh : rec.sub.en}</p>
      <p className="tvt-how">{how}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ the song is on */

function Play({ v, song, looks, n, dj, zh, nameOf, host }: { v: TuneView; song: ReturnType<typeof useNetSong>; looks: Map<string, Look>; n: number; dj: boolean; zh: boolean; nameOf: (id: string | null | undefined) => string; host: string | undefined }) {
  const { offset } = useRoom();
  const answering = v.phase === "answer";
  const reveal = v.phase === "reveal";
  const [left, setLeft] = useState(10);
  useEffect(() => {
    if (!answering) return;
    const look = () => setLeft(Math.max(0, Math.ceil((v.answerEndsAt - (Date.now() + offset)) / 1000)));
    look();
    const id = window.setInterval(look, 200);
    return () => window.clearInterval(id);
  }, [answering, v.answerEndsAt, offset]);

  const choices = song.melody ? (v.options ?? []).map((o) => tuneChoice(o, zh)) : (v.choices ?? []);
  const right = !reveal ? null : song.melody ? v.tune : (v.song?.id ?? null);
  const price = 3 - song.stage;
  const who = v.buzzer ? looks.get(v.buzzer) : undefined;
  if (answering && who)
    return (
      <>
        <div className="tvt-who" style={{ ["--tc" as string]: who.color } as CSSProperties}>
          <Buddy look={who} mood="up" />
          <p>
            <strong>{nameOf(v.buzzer)}</strong>
            <span>{dj ? (zh ? "说出歌名！" : "Name it!") : zh ? "是哪首？" : "Which one?"}</span>
          </p>
          {!dj && <b className={`tabular ${left <= 3 ? "is-short" : ""}`}>{left}</b>}
        </div>
        {!dj && <Four choices={choices} disabled />}
      </>
    );
  if (dj || (!v.quiz && !reveal))
    return (
      <div className="tvt-race">
        {dj ? <p className="tvt-line">{zh ? `${nameOf(host)} 在放歌` : `${nameOf(host)} is playing`}</p> : <Price price={price} on={song.started} quiz={false} zh={zh} />}
        <p className="tvt-slap">
          <Zap size={92} strokeWidth={2.2} fill="currentColor" aria-hidden="true" />
          {zh ? "听出来就拍手机！" : "Know it? Slap your phone!"}
        </p>
      </div>
    );
  return (
    <>
      {reveal ? (
        <p className="tvt-line">{zh ? "答案是" : "It was"}</p>
      ) : (
        <Price price={price} on={song.started} quiz zh={zh}>
          <small className="tabular">{zh ? `${v.answered.length}/${n} 选好了` : `${v.answered.length} of ${n} in`}</small>
        </Price>
      )}
      {(v.quiz || reveal) && <Four key={v.round} choices={choices} right={right} blank={!song.started && !reveal} disabled />}
    </>
  );
}

/** What the song is worth now. */
function Price({ price, on, quiz, zh, children }: { price: number; on: boolean; quiz: boolean; zh: boolean; children?: React.ReactNode }) {
  return (
    <p className="tvt-line">
      {!on ? (
        zh ? "听好了" : "Listen"
      ) : (
        <span>
          {zh ? (quiz ? "现在选对，值" : "现在抢，值") : quiz ? "Get it now for" : "Buzz now for"}{" "}
          <b className="tabular" key={price}>
            {price}
          </b>{" "}
          {zh ? "分" : price === 1 ? "point" : "points"}
        </span>
      )}
      {on && children}
    </p>
  );
}

/* ------------------------------------------------------------------ the answer, and who's ahead */

/** how many of them, and how tall a row, so the board ends where the hats begin */
const rowsOf = (n: number, long: boolean, said: boolean) => (n <= 4 ? { max: long ? 3 : 4, row: 58 } : { max: 5 - (long ? 1 : 0) - (said ? 1 : 0), row: 54 });
function Told({ said, year, people, looks, scores, was, winners, zh, nameOf }: { said: { t: string; by: string } | null; year?: number; people: SeatView[]; looks: Map<string, Look>; scores: Record<string, number>; was: Record<string, number>; winners: string[]; zh: boolean; nameOf: (id: string) => string }) {
  // the board as it stood, then the points land and they overtake each other
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setLanded(true), 700);
    return () => window.clearTimeout(id);
  }, []);
  const at = landed ? scores : was;
  const order = (by: Record<string, number>) => people.slice().sort((a, b) => (by[b.id] ?? 0) - (by[a.id] ?? 0));
  const rank = new Map(order(at).map((s, i) => [s.id, i]));
  // (those on the board now or a moment ago: someone leaving it slides out under its edge)
  const top = Math.max(1, ...people.map((s) => scores[s.id] ?? 0));
  const long = [...(said?.t ?? "")].reduce((n, ch) => n + (/[⺀-鿿가-힯぀-ヿ]/.test(ch) ? 2 : 1.1), 0);
  // (past four, the tags on the floor say who got it: words only for nobody, or everybody)
  const say = people.length <= 4 || winners.length === 0 || winners.length === people.length;
  const { max, row } = rowsOf(people.length, long > 26, say);
  return (
    <div className="tvt-told">
      {said && (
        <div className="tvt-song">
          <strong className={long > 26 ? "is-long" : long > 14 ? "is-mid" : ""}>{said.t}</strong>
          <span>
            {said.by}
            {year ? <small className="tabular">{year}</small> : null}
          </span>
        </div>
      )}
      {say && (
        <p className="tvt-got">
          {winners.length === 0 ? (zh ? "这首没人猜到" : "Nobody got this one") : winners.length === people.length ? (zh ? "全都答对了！" : "Everyone got it!") : zh ? `${winners.map(nameOf).join("、")} 答对了` : `${winners.map(nameOf).join(", ")} got it`}
        </p>
      )}
      <ol className="tvt-board" style={{ ["--row" as string]: `${row}px`, height: Math.min(max, people.length) * row } as CSSProperties}>
        {people.map((s) => {
          const r = rank.get(s.id) ?? 0;
          const n = at[s.id] ?? 0;
          const more = (scores[s.id] ?? 0) - (was[s.id] ?? 0);
          return (
            <li key={s.id} className={more > 0 ? "is-hot" : ""} style={{ ["--tc" as string]: looks.get(s.id)?.color, transform: `translateY(${r * row}px)`, zIndex: people.length - r, opacity: r < max ? 1 : 0 } as CSSProperties}>
              <Buddy look={looks.get(s.id)!} mood={more > 0 ? "win" : "easy"} />
              <span className="tvt-name">{s.name}</span>
              <i style={{ transform: `scaleX(${Math.max(0.02, n / top)})` }} aria-hidden="true" />
              <b className="tabular" key={n}>
                {n}
              </b>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ everyone, along the front */

const NONE: never[] = [];

function Crowd({ seats, looks, host, song, says, fires, moodOf, slow, tint }: { seats: SeatView[]; looks: Map<string, Look>; host: string | undefined; song: ReturnType<typeof useNetSong>; says: Say[]; fires: { current: Map<string, number> }; moodOf: (pid: string) => BuddyMood; slow: boolean; tint: { main: string; second: string } }) {
  const [gl, setGl] = useState<"wait" | "on" | "off">("wait");
  // one clock for as long as the floor is up; what it reads is the song's of the moment
  const now = useRef(song.beatNow);
  now.current = song.beatNow;
  const [clock] = useState(() => ({ beat: () => now.current() }));
  const wear = useMemo(() => new Map([...looks].map(([id, l]) => [id, l.prop])), [looks]);
  const n = seats.length;
  return (
    <>
      {gl !== "off" && (
        <Floor3D seats={seats} flames={NONE} says={says} host={host} clock={clock} level={0.9} slow={slow} boiling={false} roomy={false} stagger fires={fires} tint={tint} wear={wear} shown={gl === "on"} onReady={() => setGl("on")} onFail={() => setGl("off")} />
      )}
      {gl !== "on" && (
        <div className={`tvt-row ${n > 8 ? "is-crowded" : ""}`} style={{ ["--n" as string]: Math.max(1, n), ["--beat" as string]: `${song.beat?.len ?? 0.6}s`, ["--since" as string]: `${-(song.beat?.since ?? 0)}s` } as CSSProperties} aria-hidden="true">
          {seats.map((s, i) => {
            const say = says.filter((x) => x.pid === s.id).at(-1);
            return (
              <span key={s.id} className={`tvt-one ${s.on ? "" : "is-away"}`} style={{ ["--tc" as string]: looks.get(s.id)?.color } as CSSProperties}>
                {say && (
                  <span className={`tvx-say is-${say.kind}`} key={say.id}>
                    {say.kind === "in" ? <Check size={26} strokeWidth={3.6} /> : say.text}
                  </span>
                )}
                <Buddy look={looks.get(s.id)!} mood={moodOf(s.id)} i={i} />
                <span className={`dj-name ${s.id === host ? "is-host" : ""}`}>{s.name}</span>
              </span>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ the end */

function End({ r, zh, sound, burst }: { r: Result; zh: boolean; sound: boolean; burst: ReturnType<typeof useConfetti> }) {
  useEffect(() => {
    const ids: number[] = [];
    if (sound) {
      sfx.drumroll(1.2);
      ids.push(window.setTimeout(() => sfx.cheer(2.6), 1500));
    }
    ids.push(window.setTimeout(() => burst({ x: 0.3, y: 0.5, count: 240, spread: 120, power: 28 }), 1300));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // once, as it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const rest = r.people.slice(stepsOf(r.people).length);
  const songs = r.songs.slice(0, 8);
  return (
    <div className={`tvt-end ${songs.length ? "" : "is-alone"}`}>
      <div className="tvt-stand">
        <h1>{headline(r, zh)}</h1>
        <Podium ranked={r.people} />
        {rest.length > 0 && (
          <ul className={`tvt-rest ${rest.length > 6 ? "is-many" : ""} ${rest.length > (songs.length > 6 ? 6 : 9) ? "is-faces" : ""}`}>
            {rest.map((p) => (
              <li key={p.id} style={{ ["--tc" as string]: p.look.color } as CSSProperties}>
                <Buddy look={p.look} mood={takes(r.people, p)} />
                <span>{p.name}</span>
                <b className="tabular">{p.score}</b>
              </li>
            ))}
          </ul>
        )}
      </div>
      {songs.length > 0 && (
        <section className="tvt-songs">
          <h2>{zh ? "这张唱片放了" : "On this record"}</h2>
          <ol className={songs.length > 6 ? "is-many" : ""}>
            {songs.map((x, i) => {
              const who = x.got.map((g) => r.people.find((p) => p.id === g.id)).filter((p) => !!p);
              return (
                <li key={x.key} style={{ ["--k" as string]: i } as CSSProperties}>
                  <img src={x.art || labelArt(r.rec)} alt="" onError={(e) => ((e.currentTarget.onerror = null), (e.currentTarget.src = labelArt(r.rec)))} />
                  <span>
                    <strong>{x.t}</strong>
                    <small>{x.by}</small>
                  </span>
                  <span className="tvt-by">
                    {who.slice(0, 4).map((p) => (
                      <Buddy key={p.id} look={p.look} />
                    ))}
                    {who.length > 4 && <b className="tabular">+{who.length - 4}</b>}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
