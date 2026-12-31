import { Check, Crosshair, Eye, Lightbulb, Paintbrush, Pencil, Shapes, Star, Zap } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { awardLines, awardText } from "../../party/draw/awards";
import type { Piece } from "../../party/draw/LapEnd";
import { CALM, type Neon } from "../../party/draw/neon/neon";
import { lit, mainColor } from "../../party/draw/neon/show";
import { keepInk, Replay } from "../../party/draw/Replay";
import { useFuse } from "../../party/draw/useFuse";
import { useLights } from "../../party/draw/useLights";
import { Slots, slotsOf } from "../../party/draw/Slots";
import { TvStreet } from "../../party/draw/TvStreet";
import { TvPass } from "../../party/draw/pass/TvPass";
import { glows, Wall } from "../../party/draw/Wall";
import { Word } from "../../party/draw/Word";
import { DRAW_ROUND_MS, type DrawView, type SeatView } from "../../shared/protocol";
import { Bi, FacesIn, RoundTag, TvBoard, TvClock, TvShow, useArrivals, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { NetPlate } from "../NetPlate";
import { SeatFace } from "../People";
import { useRoom, useRoomEvent } from "../RoomContext";
import { useLapArt } from "../useLapArt";
import { hintSay, hintZh, hintZhSay } from "./drawHint";
import "../../styles/draw-wall.css";
import "../../styles/tv-draw.css";

const GEL = "#ff5fa2";

/**
 * 你画我猜 on the big screen: the same wall the phones have (party/draw/neon), the whole stage of it:
 * the drawing, large, line by line as it's drawn; who's drawing, the word's length, the clock, and
 * every guess as it comes in (a right one says who, never what). The word itself only goes up when the
 * round is over: the lights go, run through the drawing, and the sign comes on with it.
 */
export default function TvDraw({ v, sound }: TvViewProps<DrawView>) {
  // (传画, everyone drawing at once: party/draw/pass)
  return v.pass ? <TvPass v={v.pass} sound={sound} /> : <OneDraws v={v} sound={sound} />;
}

function OneDraws({ v, sound }: TvViewProps<DrawView>) {
  const { zh, tx, tr, other } = useLang();
  const { seats, players, seat, name } = useSeats();
  // the seats as last seen: a drawer who walks off mid-round is still shown, by face and name
  const known = useRef(new Map<string, SeatView>());
  useEffect(() => {
    for (const s of seats) known.current.set(s.id, s);
  }, [seats]);
  // a pop for each wrong guess as it comes in (a right one gets the room's "correct" chime); each by
  // its own number, so one counted as right, or the list kept to its last 40, doesn't throw it off
  useArrivals(
    v.guesses.flatMap((g, i) => (g.ok ? [] : [g.n === undefined ? `i${i}` : `${g.n}`])),
    sound,
  );
  // (one word in the middle of 国王游戏: no rounds, no points, and what it costs is for the court to say)
  const once = !!v.once;
  const tag = once ? undefined : <RoundTag>{tx(`第 ${v.round} 轮`, `Round ${v.round}`)}</RoundTag>;
  const drawer = seat(v.drawer);
  const { code, strokes, offset } = useRoom();

  // the wall fills the stage; the board is a square on it
  const room = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  /** this screen can't light the street at the lap's end: the drawings on the wall instead */
  const [flat, setFlat] = useState(() => !glows());
  const lights = useLights(neon, GEL);
  const { calm } = lights;
  useFuse(neon, { seconds: DRAW_ROUND_MS / 1000, running: v.phase === "draw", round: v.round, gel: GEL, endsAt: v.endsAt, offset, quiet: true });

  // each round's drawing, kept as the word goes up, for the wall at the lap's end; and the lights
  const gallery = useLapArt(code, v.lap ?? 1);
  const [color, setColor] = useState(GEL);
  const [shown, setShown] = useState(v.phase === "result");
  const seen = useRef("");
  useEffect(() => {
    const now = `${v.phase}.${v.round}`;
    const was = seen.current;
    seen.current = now;
    if (v.phase !== "result") {
      setShown(false);
      calm();
      if (v.phase !== "draw") neon?.set([]);
      if (neon) Object.assign(neon.look, v.phase === "draw" ? { frame: CALM.frame } : { frame: -1, gelLight: 0.08 });
      return;
    }
    const ink = strokes.list.length ? keepInk(strokes.list) : (gallery.get(v.round) ?? []);
    gallery.keep(v.round, ink);
    const c = mainColor(ink, GEL);
    setColor(c);
    if (!was || was === now) {
      // (the screen opens on an answer already up)
      if (neon) {
        neon.set(ink, true);
        Object.assign(neon.look, v.solved.length ? lit(c) : { lit: 0.12, frame: 0 });
        neon.wake();
      }
      setShown(true);
    } else if (v.solved.length) lights.on(ink, c, () => setShown(true));
    else if (v.left || v.alone) {
      calm();
      neon?.set(ink, true);
      setShown(true);
    } else {
      setShown(true);
      lights.off(ink, () => {});
    }
    // (once as each round's word goes up: strokes still holds the drawing then)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round, neon]);
  // came back while the answer is up: the drawing arrives a moment after the rest
  useEffect(() => {
    if (v.phase !== "result" || strokes.list.length) return;
    return strokes.subscribe(() => {
      if (!strokes.list.length) return;
      const ink = keepInk(strokes.list);
      const c = mainColor(ink, GEL);
      gallery.keep(v.round, ink);
      setColor(c);
      neon?.set(ink, true);
      if (neon && v.solved.length) Object.assign(neon.look, lit(c));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round, neon]);
  const wall = (
    <>
      <div ref={room} className="tvdr-room" />
      {(v.phase !== "final" || flat) && <Wall at={board} onNeon={setNeon} inside={room} quiet={v.phase !== "draw"} />}
    </>
  );

  // a right guess goes up over the drawing, big, with what it scored and a burst of confetti
  const latest = useRef(v);
  latest.current = v;
  const burst = useConfetti();
  const [pop, setPop] = useState<{ id: number; pid: string; pts: number } | null>(null);
  const pops = useRef(0);
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "correct" || !e.pid || latest.current.phase !== "draw") return;
    const now = latest.current;
    const first = !now.solved.length || now.solved[0] === e.pid;
    const id = ++pops.current;
    setPop({ id, pid: e.pid, pts: first ? 2 * now.d : now.d });
    burst({ x: 0.35, y: 0.4, count: first ? 220 : 120, spread: 120, power: first ? 22 : 16 });
    window.setTimeout(() => setPop((p) => (p?.id === id ? null : p)), 1900);
  });

  if (v.phase === "final") {
    const lap = v.lap ?? 1;
    // (someone who has drawn and left is still named under their drawing)
    const by = (pid: string) => known.current.get(pid)?.name ?? name(pid);
    const rounds = v.rounds ?? [];
    const icons = { artist: Paintbrush, eye: Eye, fast: Zap, close: Crosshair, abstract: Shapes };
    const top = players
      .map((s) => ({ seat: s, score: v.scores[s.id] ?? 0 }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    const pieces = rounds.map((r): Piece => ({ key: `${r.round}`, ink: gallery.get(r.round), word: r.word, by: by(r.drawer), got: r.solved.map(by) }));
    const lapTag = <RoundTag>{tx(`第 ${lap} 圈`, `Lap ${lap}`)}</RoundTag>;
    if (!flat)
      return (
        <TvShow game="draw" className="tvdr is-street" phase="final" set={wall} round={lapTag}>
          <TvStreet
            zh={zh}
            inside={room}
            sound={sound}
            top={top.map((r) => ({ id: r.seat.id, name: r.seat.name, pts: r.score, face: <SeatFace seat={r.seat} size={48} /> }))}
            awards={awardLines(v.awards ?? [], zh, by)}
            pieces={pieces}
            onArrive={() => burst({ x: 0.5, y: 0.2, count: 260, spread: 130, power: 24 })}
            onFlat={() => setFlat(true)}
          />
        </TvShow>
      );
    return (
      <TvShow game="draw" className="tvdr is-final" phase="final" set={wall} round={lapTag}>
        <div className={`tvdr-wall ${rounds.length > 8 ? "is-lots" : rounds.length > 6 ? "is-many" : rounds.length > 4 ? "is-six" : ""}`}>
          {rounds.map((r, i) => {
            const ink = gallery.get(r.round);
            return (
              <figure key={r.round} className="tvdr-frame">
                {ink ? <Replay ink={ink} ms={2400} delay={600 + i * 500} /> : <div className="plate-surface" />}
                <figcaption>
                  <b>{tr(r.word)}</b>
                  <span>{tx(`${by(r.drawer)} 画`, `by ${by(r.drawer)}`)}</span>
                </figcaption>
              </figure>
            );
          })}
        </div>
        <aside className="tvdr-final-side">
          <h1 className="tvdr-final-head">{tx("这一圈画完了！", "Everyone has drawn!")}</h1>
          <ol className="tvdr-podium" aria-label={tx("前三名", "Top three")}>
            {[top[1], top[0], top[2]].map((r, i) => {
              if (!r) return <li key={`none-${i}`} aria-hidden="true" />;
              const place = top.indexOf(r) + 1;
              return (
                <li key={r.seat.id} className={`is-${place}`} style={{ animationDelay: `${place === 1 ? 0.6 : place === 2 ? 0.35 : 0.1}s` }}>
                  <SeatFace seat={r.seat} size={place === 1 ? 84 : 68} />
                  <b>{r.seat.name}</b>
                  <span className="tabular">{tx(`${r.score} 分`, `${r.score} pts`)}</span>
                  <i className="tvdr-podium-block tabular">{place}</i>
                </li>
              );
            })}
          </ol>
          <ul className="tvdr-awards">
            {(v.awards ?? []).map((a, i) => {
              const Icon = icons[a.id];
              const { title, why } = awardText(a, zh);
              return (
                <motion.li key={a.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1 + i * 0.35, type: "spring", stiffness: 240, damping: 20 }}>
                  <span className="tvdr-award-icon">
                    <Icon size={26} strokeWidth={2.4} aria-hidden="true" />
                  </span>
                  <span className="tvdr-award-text">
                    <b>{title}</b>
                    <span>
                      {name(a.pid)} · {why}
                    </span>
                  </span>
                </motion.li>
              );
            })}
          </ul>
        </aside>
      </TvShow>
    );
  }

  if (v.phase === "pick")
    return (
      <TvShow game="draw" className="tvdr is-pick" phase={v.phase} set={wall} round={tag}>
        <div className="tvdr-pick">
          {drawer && <SeatFace seat={drawer} size={160} className="tvdr-face" />}
          <h1 className="tvdr-head">{once ? tx(`${name(v.drawer)} 来画`, `${name(v.drawer)} draws`) : tx(`轮到 ${name(v.drawer)} 画`, `${name(v.drawer)} draws next`)}</h1>
          <p className="tvdr-line">{tx("画的人在手机上从三个词里挑一个，只有他的手机看得到", "The drawer picks one of three words on their phone; only their phone shows them")}</p>
        </div>
      </TvShow>
    );

  const result = v.phase === "result";
  const rows = players.map((s) => ({ seat: s, score: v.scores[s.id] ?? 0, hot: v.solved.includes(s.id) }));
  // the drawer left before the round was over: `drawer` is already the next one, so say who left
  const left = result && !!v.left;
  const gone = result && v.left ? (seat(v.left) ?? known.current.get(v.left)) : undefined;
  const goneName = gone?.name ?? tx("画的人", "The drawer");
  const face = left ? gone : drawer;
  return (
    <TvShow game="draw" className={`tvdr is-${v.phase}`} phase={v.phase} set={wall} round={tag} clock={!result ? <TvClock endsAt={v.endsAt} total={DRAW_ROUND_MS} sound={sound} /> : undefined}>
      <div ref={board} className="tvdr-board">
        <NetPlate neon={neon} still={result && !!neon} />
        <AnimatePresence>
          {pop && !result && (
            <motion.div key={pop.id} className="tvdr-pop" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ type: "spring", stiffness: 360, damping: 17 }}>
              <SeatFace seat={seat(pop.pid)} size={96} />
              <span className="tvdr-pop-name">{tx(`${name(pop.pid)} 猜中了！`, `${name(pop.pid)} got it!`)}</span>
              {!once && <span className="tvdr-pop-pts tabular">+{pop.pts}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <aside className="tvdr-side" style={result && shown ? ({ "--ink": color, "--gel": color } as CSSProperties) : undefined}>
        <p className="tvdr-who">
          {face && <SeatFace seat={face} size={60} />}
          <Pencil size={30} strokeWidth={2.4} aria-hidden="true" />
          {/* (one line, as ever: the phones say there's no penalty) */}
          {left
            ? tx(`${goneName} 不画了`, `${goneName} stopped drawing`)
            : result && v.alone
              ? tx("没人猜了", "Nobody left to guess")
              : result
                ? tx(`${name(v.drawer)} 画的`, `Drawn by ${name(v.drawer)}`)
                : tx(`${name(v.drawer)} 在画`, `${name(v.drawer)} is drawing`)}
          <span className="tvdr-stars" aria-label={tx(`难度 ${v.d}`, `difficulty ${v.d}`)}>
            {[1, 2, 3].map((n) => (
              <Star key={n} size={26} strokeWidth={2.4} className={n <= v.d ? "is-on" : ""} aria-hidden="true" />
            ))}
          </span>
        </p>
        {result && !shown ? null : result && v.word ? (
          <div className="tvdr-word" key="word">
            <Word as="p" text={tr(v.word)} most={9} className="tvdr-word-main" />
            <p className="tvdr-word-sub">{other(v.word)}</p>
          </div>
        ) : (
          v.hint && (
            <>
              {zh && v.hint.latin && !v.hint.zhShown ? (
                <p className="tvdr-hint tabular">{hintZh(v.hint)}</p>
              ) : zh ? (
                <Slots words={v.hint.zhShown ? slotsOf(v.hint.zhShown) : [Array<string>(v.hint.zh).fill("")]} label={v.hint.zhShown ? hintZhSay(v.hint.zhShown) : hintZh(v.hint)} />
              ) : (
                <Slots words={slotsOf(v.hint.en)} label={hintSay(v.hint.en)} />
              )}
              {v.hint.kind && (
                <motion.p key="kind" className="tvdr-kind" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 360, damping: 16 }}>
                  <Lightbulb size={30} strokeWidth={2.4} aria-hidden="true" />
                  {tx(`提示：${v.hint.kind.zh}`, `Hint: ${v.hint.kind.en}`)}
                </motion.p>
              )}
            </>
          )
        )}
        {result && !shown ? null : result && once ? (
          <p className="tvdr-solved is-once">
            {v.solved.length > 0 && <FacesIn seats={v.solved.map((pid) => seat(pid))} size={56} />}
            {!v.left && !v.alone && <Bi t={v.solved.length ? { zh: "猜中了", en: "got it" } : { zh: "没人猜中", en: "Nobody got it" }} />}
          </p>
        ) : result ? (
          <TvBoard rows={rows} unit={tx("分", "pts")} max={6} className="tvdr-scores" />
        ) : (
          <ol className="tvdr-guesses">
            {/* (one fewer once the hint's kind is up, and once somebody has it, so the list still fits) */}
            {v.guesses.slice((v.hint?.kind ? 1 : 0) + (v.solved.length ? 1 : 0) - 6).map((g, i, list) => (
              <li key={g.n ?? `i${v.guesses.length - list.length + i}`} className={g.ok ? "is-ok" : ""}>
                <SeatFace seat={seat(g.pid)} size={44} />
                {g.ok ? (
                  <span>
                    <Check size={26} strokeWidth={3} aria-hidden="true" />
                    {tx(`${name(g.pid)} 猜中了！`, `${name(g.pid)} got it!`)}
                  </span>
                ) : (
                  <span className="tvdr-guess">{g.text}</span>
                )}
              </li>
            ))}
            {!v.guesses.length && <li className="is-empty">{tx("在手机上猜", "Guess on your phone")}</li>}
          </ol>
        )}
        {!result && v.solved.length > 0 && (
          <p className="tvdr-solved">
            <FacesIn seats={v.solved.map((pid) => seat(pid))} size={44} />
            <Bi t={{ zh: "猜中了", en: "got it" }} />
          </p>
        )}
      </aside>
    </TvShow>
  );
}
