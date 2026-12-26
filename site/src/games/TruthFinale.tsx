import { BottleWine, Ear, FastForward, GlassWater, MessageCircleQuestionMark, Wine, Zap, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { Heat } from "../data/truthDare";
import type { Lang, T } from "../i18n";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sfx";
import { useBackCloses } from "../router";
import type { TruthTally } from "../shared/protocol";
import { bottlePicture } from "./TruthBottle";
import type { Face } from "./TruthDumpling";
import { useFeast } from "./TruthFest";
import { TruthBeen } from "./TruthFrom";
import { beatAt, LEAP, nextBeat, paintRing, RING_BOX, scriptOf, TruthFilm, type Beat, type Lying, type Pictures } from "./truthFilm";
import { drawLabel, GLASS_REACH, GLASS_ROOMS, pictureOf } from "./truthGlass";
import { board, scoresOf, shown, totals, type AwardKey, type Score } from "./truthScores";
import { truthSfx } from "./truthSound";
import "./truthFinale.css";

/** Somebody at the table: `face` draws them with one of the table's faces (data-face on what is round them does the rest). */
export type Guest = { id: string; name: string; color: string; face: ReactNode; me?: boolean };

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const ICONS: Record<AwardKey, LucideIcon> = { picked: BottleWine, t: MessageCircleQuestionMark, d: Zap, n: Ear, p: Wine };
/** the scoreboard is up, and the waves have gone on for so long: they lie still, and the phone rests */
const CALM_MS = 24_000;
/** a drawing takes longer than this (ms), again and again: fewer of everything small, and a coarser sheet */
const SLOW = 30;

/**
 * 结算: the host has ended the game. The bottle comes up off the table and bursts, the room fills with what was in
 * it, everyone floats, and the light goes looking for whoever earned a title (truthFilm.ts); then the scoreboard.
 * `since`: how long ago it was ended, in ms: every phone and the big screen are at the same moment of it, and one
 * that comes later finds the scoreboard. A tap goes on to the next title. With less motion there is only the board.
 */
export function TruthFinale({
  guests,
  picked,
  tally,
  been = [],
  heat,
  dry,
  lang,
  since,
  sound,
  table,
  tv = false,
  onBoard,
  children,
}: {
  guests: Guest[];
  picked: Record<string, number>;
  tally: Record<string, TruthTally>;
  /** the countries its cards came from, by flag (data/truthWorld.ts) */
  been?: string[];
  heat: Heat;
  dry: boolean;
  lang: Lang;
  since: number;
  sound: boolean;
  /** the table it all starts from, while it is still there */
  table?: RefObject<HTMLElement | null>;
  /** on the big screen: inside its stage, nothing to press */
  tv?: boolean;
  /** the scoreboard is there (nobody sees the table any more) */
  onBoard?: () => void;
  /** what's under the scoreboard: the host's buttons */
  children?: ReactNode;
}) {
  const zh = lang === "zh";
  const tr = (t: T) => t[lang];
  const feast = useFeast();
  // (whoever was here when it ended is who it is about: somebody leaving doesn't change the film)
  const [people] = useState(guests);
  const scores = useMemo(() => scoresOf(people.map((p) => p.id), picked, tally), [people, picked, tally]);
  const [awards] = useState(() => shown(scores));
  const sum = totals(scores);
  const script = useMemo(() => scriptOf(awards.length), [awards]);
  const winners = useMemo(() => awards.map((a) => a.who.map((id) => people.findIndex((p) => p.id === id))), [awards, people]);

  /** the moment it began, by this screen's own clock; a tap moves it back */
  const began = useRef(performance.now() - Math.max(0, since));
  const moment = () => performance.now() - began.current;
  const [beat, setBeat] = useState<Beat>(() => (reduced() ? "board" : beatAt(script, Math.max(0, since))));
  const [over, setOver] = useState(() => reduced() || since > script.clear);
  const onBoardNow = useRef(onBoard);
  onBoardNow.current = onBoard;
  const isBoard = beat === "board";
  useLayoutEffect(() => {
    if (isBoard) onBoardNow.current?.();
  }, [isBoard]);

  const under = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const dolls = useRef<(HTMLElement | null)[]>([]);
  const rings = useRef<(HTMLCanvasElement | null)[][]>([[], []]);
  /** where the words go: under whoever is up there, and how large they are (set with the stage) */
  const [place, setPlace] = useState<{ low: number; crowd: number; wide: boolean; size: number } | null>(null);
  const hears = useRef(sound);
  hears.current = sound;

  /** on to the next title; `all`: straight to the board */
  const go = useCallback(
    (all = false) => {
      const t = performance.now() - began.current;
      if (t >= script.cover) return;
      haptic(8);
      began.current -= (all ? script.cover : nextBeat(script, t)) - t;
    },
    [script],
  );
  useBackCloses(!tv && !isBoard, () => go(true));
  // (without a finger: a key goes on, Esc to the board)
  useEffect(() => {
    if (tv || isBoard) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") go(true);
      else if ((e.key === "Enter" || e.key === " " || e.key === "ArrowRight") && !(e.target as HTMLElement | null)?.closest?.("button, a, input")) go();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [tv, isBoard, go]);

  useEffect(() => {
    if (reduced()) return;
    const box = under.current;
    // (the front one isn't there for somebody who comes when it's all over)
    const [bc, fc] = [back.current?.getContext("2d"), front.current?.getContext("2d")];
    if (!box || !bc) {
      setBeat("board");
      setOver(true);
      return;
    }
    const room = GLASS_ROOMS[heat];
    const colors = { night: token("--night"), moon: token("--moon"), honey: token("--gel-honey"), gel: token(room.gel), gel2: token(room.gel2) };
    const pics: Pictures = { bottle: null, label: drawLabel({ heat, dry, color: token, feast }) };
    void pictureOf(bottlePicture(heat)).then(
      (img) => (pics.bottle = img),
      () => {},
    );
    // the bottle as it lies on the table now
    const glass = table?.current?.querySelector<HTMLElement>(".td-glass");
    const at = glass?.getBoundingClientRect();
    const here = box.getBoundingClientRect();
    const zoom = here.width / Math.max(1, box.clientWidth);
    const lying: Lying | null = at?.width ? { x: (at.left + at.width / 2 - here.left) / zoom, y: (at.top + at.height / 2 - here.top) / zoom, angle: Number(glass?.dataset.angle ?? 0), long: ((at.width / zoom) * 0.65846) } : null;
    /** the table's own bottle: this one takes its place */
    let hid = false;
    for (const [k, half] of (["back", "front"] as const).entries()) rings.current[k].forEach((el, i) => el && paintRing(el, half, Math.round(90 * GLASS_REACH), people[i].color, colors));

    let film: TruthFilm | null = null;
    let sharp = 1;
    let few = false;
    let base = 1;
    let gone = false;
    let raf = 0;
    let last = -1;
    let shownBeat: Beat | null = null;
    const slow = { n: 0, late: 0, was: 0 };
    const lay = () => {
      const [w, h] = [box.clientWidth, box.clientHeight];
      if (!w || !h) return;
      // (in the end the pool lies over the page's own buttons)
      const dock = tv ? null : document.querySelector(".td-dock")?.getBoundingClientRect();
      const low = dock ? Math.max(0.07, Math.min(0.3, (box.getBoundingClientRect().bottom - dock.top + 10) / h)) : 0.07;
      // (what the words take, as truthFinale.css has them: an English title may need two lines)
      const side = Math.min(w, h);
      const above = parseFloat(getComputedStyle(box).paddingTop) + h * 0.09 + side * (zh ? 0.34 : 0.385) + 6;
      const below = Math.max(20, Math.min(60, side * 0.066)) * 1.25 + Math.max(16, Math.min(40, side * 0.046)) * 1.35 + 14;
      film = new TruthFilm(winners, people.length, w, h, colors, lying, { low, above, below }, few);
      const real = (window.devicePixelRatio || 1) * zoom;
      const s = Math.min(real, 2, Math.sqrt(1_400_000 / (w * h))) * sharp;
      for (const c of [bc, fc]) {
        if (!c) continue;
        c.canvas.width = Math.round(w * s);
        c.canvas.height = Math.round(h * s);
        c.setTransform(c.canvas.width / w, 0, 0, c.canvas.height / h, 0, 0);
      }
      base = film.stage.high.size;
      box.style.setProperty("--doll", `${base}px`);
      setPlace({ low: film.stage.high.y + base * 0.58, crowd: film.stage.crowd, wide: film.stage.wide, size: side });
    };
    lay();
    const sizes = new ResizeObserver(() => {
      lay();
      last = -1;
    });
    sizes.observe(box);

    /** what is heard, and when: once each, and not if a tap has gone past it */
    const cues: [number, () => void][] = [
      [560, () => truthSfx.shaken(0)],
      [900, () => truthSfx.shaken(1)],
      [1230, () => truthSfx.shaken(2)],
      [script.pop, () => truthSfx.burst()],
      [script.pop + 260, () => truthSfx.poured(true, 1.5)],
      [script.full + 80, () => truthSfx.poured(false, 1)],
      ...awards.flatMap((_, i): [number, () => void][] => {
        const from = script.pool + i * script.each;
        return [
          [from + 40, () => truthSfx.sought((LEAP - 60) / 1000)],
          [from + LEAP, () => truthSfx.splashed(true)],
          [from + LEAP + 330, () => truthSfx.titled(i + 5 - awards.length, i === awards.length - 1)],
          [from + 2540, () => truthSfx.splashed(false)],
        ];
      }),
      ...(awards.length
        ? ([
            [script.last, () => truthSfx.poured(true, 0.9)],
            [script.cover + 60, () => truthSfx.poured(false, 1.1)],
          ] as [number, () => void][])
        : []),
      [script.cover + 420, () => truthSfx.settled()],
    ];
    const buzz: [number, number | number[]][] = [
      [560, 12],
      [900, [14, 30, 14]],
      [1230, [18, 24, 18, 24, 18]],
      [script.pop, [60, 40, 90]],
      ...awards.map((_, i): [number, number[]] => [script.pool + i * script.each + LEAP + 330, [20, 30, 40]]),
    ];

    const draw = (t: number) => {
      if (!film) return;
      film.back(bc, t, pics);
      if (fc && t < script.clear) film.front(fc, t);
      if (pics.bottle && glass && !hid) {
        hid = true;
        glass.style.visibility = "hidden";
      }
      if (t >= script.cover) return;
      const swims = t >= script.full;
      people.forEach((_, i) => {
        const el = dolls.current[i];
        if (!el || !film) return;
        const p = film.pose(i, t);
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.turn.toFixed(1)}deg) scale(${(p.size / base).toFixed(4)})`;
        el.style.visibility = swims ? "visible" : "hidden";
        const row = film.stage.slots[i]?.row ?? 0;
        el.style.zIndex = String(p.up ? 30 : (3 - row) * 3 + 1);
        // (up there with their arms in the air; the others wide-eyed as the light goes over them, then glad for them)
        const face: Face = p.up ? "laugh" : p.lit ? "near" : t >= script.pool && t < script.last && (t - script.pool) % script.each > LEAP + 420 ? "laugh" : "idle";
        if (el.dataset.face !== face) el.dataset.face = face;
        const r = film.ring(i, t);
        for (const k of [0, 1]) {
          const ring = rings.current[k][i];
          if (!ring) continue;
          ring.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px) rotate(${r.turn.toFixed(1)}deg) scale(${(r.size / 90).toFixed(4)})`;
          ring.style.visibility = swims ? "visible" : "hidden";
          ring.style.zIndex = String((3 - row) * 3 + (k ? 2 : 0));
        }
      });
    };
    const frame = (now: number) => {
      raf = 0;
      if (gone) return;
      const t = now - began.current;
      // can it keep up? (not while the page is still opening, nor after a pause)
      const took = now - slow.was;
      slow.was = now;
      if (took < 250) {
        slow.n++;
        if (took > SLOW) slow.late++;
        if (slow.n === 24) {
          if (slow.late > 14 && (!few || sharp > 0.45)) {
            few = true;
            sharp = Math.max(0.4, sharp * 0.66);
            lay();
          }
          slow.n = slow.late = 0;
        }
      }
      const resting = t > script.end + CALM_MS;
      // (the scoreboard's waves are slow: every other frame is plenty)
      if (t < script.clear || last < 0 || t - last > 30) {
        draw(t);
        const from = last < 0 ? t - 40 : last;
        for (const [when, what] of cues) if (when > from && when <= t && t - when < 220 && hears.current) what();
        if (!tv) for (const [when, what] of buzz) if (when > from && when <= t && t - when < 120) haptic(what);
        last = t;
        const now = beatAt(script, t);
        if (now !== shownBeat) {
          shownBeat = now;
          setBeat(now);
        }
        if (t > script.clear) setOver(true);
      }
      if (!resting) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      gone = true;
      if (hid && glass) glass.style.visibility = "";
      cancelAnimationFrame(raf);
      sizes.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spins = sum.spins;
  const n = typeof beat === "number" ? beat : -1;
  const won = awards[n];
  // (a phone a moment late starts each of its words that much further on; set once for each, or they would jump)
  const late = useRef<{ beat: Beat; ms: number } | null>(null);
  if (late.current?.beat !== beat) late.current = { beat, ms: Math.max(0, moment() - (n >= 0 ? script.pool + n * script.each : beat === "pour" ? script.pop : 0)) };
  const words = (
    <div className="tf-words" data-wide={place?.wide || undefined} style={{ "--low": `${place?.low ?? 0}px`, "--crowd": `${place?.crowd ?? 0}px`, "--side": `${place ? (place.wide ? Math.min(place.size, place.crowd * 1.9) : place.size) : 390}px`, "--late": `${-Math.round(late.current.ms)}ms` } as CSSProperties} aria-live="polite">
      {beat === "shake" && (
        <p key="open" className="tf-open">
          {zh ? "开瓶，算账！" : "Let's settle up!"}
        </p>
      )}
      {beat === "pour" && spins > 0 && (
        <p key="spins" className="tf-spins">
          <span>{zh ? "这局瓶子转了" : "The bottle spun"}</span>
          <Roll to={spins} ms={1100} className="tf-big" />
          <span>{zh ? "次" : spins === 1 ? "time" : "times"}</span>
        </p>
      )}
      {won && (
        <div key={won.award.key} className="tf-won">
          <span className="tf-icon" aria-hidden="true">
            <Icon name={won.award.key} dry={dry} />
          </span>
          <h2 className="tf-title" aria-label={tr(won.award.title)}>
            <Letters text={tr(won.award.title)} />
          </h2>
          <p className="tf-who">
            <strong>{together(won.who.map((id) => people.find((p) => p.id === id)?.name ?? ""), zh)}</strong>
            <span className="tf-says tabular">{tr(won.award.says(won.n))}</span>
          </p>
        </div>
      )}
    </div>
  );
  const film = !over && (
    <div className="tf tf-over" data-tv={tv || undefined} data-board={isBoard || undefined} style={{ "--gel": `var(${GLASS_ROOMS[heat].gel})` } as CSSProperties} onClick={tv || isBoard ? undefined : () => go()}>
      <canvas ref={front} aria-hidden="true" />
      {!isBoard && words}
      {!tv && !isBoard && (
        <button
          type="button"
          className="tf-skip"
          onClick={(e) => {
            e.stopPropagation();
            go(true);
          }}
        >
          {zh ? "跳过" : "Skip"}
          <FastForward aria-hidden="true" />
        </button>
      )}
      {!tv && awards.length > 1 && n >= 0 && (
        <span className="tf-dots" aria-hidden="true">
          {awards.map((a, i) => (
            <i key={a.award.key} data-on={i <= n || undefined} />
          ))}
        </span>
      )}
    </div>
  );
  const pool = !reduced() && (
    <div ref={under} className="tf tf-under" data-tv={tv || undefined} data-board={isBoard || undefined} aria-hidden="true">
      <canvas ref={back} />
      {!isBoard && (
        <div className="tf-pool">
          {people.map((p, i) => (
            <canvas key={`b${p.id}`} className="tf-ring" ref={(el) => void (rings.current[0][i] = el)} style={{ "--w": RING_BOX.w * 90, "--h": RING_BOX.h * 90 } as CSSProperties} />
          ))}
          {people.map((p, i) => (
            <span key={p.id} className="tf-doll" ref={(el) => void (dolls.current[i] = el)} data-face="idle">
              {p.face}
            </span>
          ))}
          {people.map((p, i) => (
            <canvas key={`f${p.id}`} className="tf-ring" ref={(el) => void (rings.current[1][i] = el)} style={{ "--w": RING_BOX.w * 90, "--h": RING_BOX.h * 90 } as CSSProperties} />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      {tv ? pool : pool && createPortal(pool, document.body)}
      {isBoard && <Board people={people} scores={scores} sum={sum} been={been} lang={lang} dry={dry} tv={tv} still={reduced()} />}
      {isBoard && children}
      {tv ? film : film && createPortal(film, document.body)}
    </>
  );
}

/** Whose it is: up to three names, or two and how many more. */
const together = (names: string[], zh: boolean) => {
  const some = names.slice(0, names.length > 3 ? 2 : 3);
  const more = names.length - some.length;
  return zh ? some.join("、") + (more ? ` 等 ${names.length} 人` : "") : more ? `${some.join(", ")} & ${more} more` : some.length > 2 ? `${some.slice(0, -1).join(", ")} & ${some.at(-1)}` : some.join(" & ");
};

function Icon({ name, dry }: { name: AwardKey; dry: boolean }) {
  // (nobody drinks at a family's table, or one with its own penalty)
  const Which = name === "p" && dry ? GlassWater : ICONS[name];
  return <Which strokeWidth={2.4} />;
}

/** A title, a letter (or a word's letters) after the other. */
function Letters({ text }: { text: string }) {
  let k = 0;
  return (
    <>
      {text.split(/(\s+)/).map((word, i) =>
        /^\s+$/.test(word) ? (
          " "
        ) : (
          <span key={i} className="tf-word" aria-hidden="true">
            {[...word].map((ch, j) => (
              <i key={j} style={{ "--k": k++ } as CSSProperties}>
                {ch}
              </i>
            ))}
          </span>
        ),
      )}
    </>
  );
}

/** A number running up to what it is. */
function Roll({ to, ms, className }: { to: number; ms: number; className?: string }) {
  const [n, setN] = useState(() => (reduced() ? to : 0));
  useEffect(() => {
    if (reduced()) return;
    let raf = 0;
    const from = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - from) / ms));
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <strong className={`tabular ${className ?? ""}`}>{n}</strong>;
}

/** 结算: everyone, by how often the bottle picked them, with their numbers and their title. */
function Board({ people, scores, sum, been, lang, dry, tv, still }: { people: Guest[]; scores: Score[]; sum: ReturnType<typeof totals>; been: string[]; lang: Lang; dry: boolean; tv: boolean; still: boolean }) {
  const zh = lang === "zh";
  const rows = board(scores);
  const Paid = dry ? GlassWater : Wine;
  // (on a narrow phone the last ones give way: truthFinale.css)
  const facts = [
    [BottleWine, sum.spins, zh ? "次" : sum.spins === 1 ? "spin" : "spins"],
    [MessageCircleQuestionMark, sum.t, zh ? "真心话" : sum.t === 1 ? "truth" : "truths"],
    [Zap, sum.d, zh ? "大冒险" : sum.d === 1 ? "dare" : "dares"],
    [Paid, sum.p, zh ? "认罚" : sum.p === 1 ? "penalty" : "penalties"],
    ...(sum.s ? [[Ear, sum.s, zh ? "悄悄话" : sum.s === 1 ? "whisper" : "whispers"]] : []),
  ] as [LucideIcon, number, string][];
  return (
    <section className="tf-board" data-tv={tv || undefined} data-size={rows.length > 9 ? "s" : rows.length > 6 ? "m" : "l"} data-still={still || undefined} aria-label={zh ? "结算" : "Final tally"}>
      <header className="tf-head">
        <h2>{zh ? "结算" : "Final tally"}</h2>
        <ul className="tf-sum">
          {facts.map(([Which, n, says]) => (
            <li key={says}>
              <Which aria-hidden="true" />
              <strong className="tabular">{n}</strong> {says}
            </li>
          ))}
        </ul>
        <TruthBeen been={been} lang={lang} most={tv ? 24 : 9} />
      </header>
      <ol className="tf-rows">
        {rows.map((r, i) => {
          const p = people.find((x) => x.id === r.id);
          if (!p) return null;
          const facts: [string, LucideIcon, number, string][] = [
            ["picked", BottleWine, r.picked, zh ? "抽中" : "picked"],
            ["t", MessageCircleQuestionMark, r.t, zh ? "真心话" : "truths"],
            ["d", Zap, r.d, zh ? "大冒险" : "dares"],
            ["p", Paid, r.p, zh ? "认罚" : "penalties"],
          ];
          return (
            <li key={r.id} style={{ "--i": i, "--dp": p.color } as CSSProperties} data-won={r.won || undefined} data-me={p.me || undefined}>
              <span className="tf-face" data-face={r.won ? "laugh" : "idle"} aria-hidden="true">
                {p.face}
              </span>
              <span className="tf-name">{p.name}</span>
              <span className="tf-facts">
                {facts.map(([key, Which, n, says]) => (
                  <span key={key} data-key={key} data-none={!n || undefined} role="img" aria-label={`${says} ${n}`}>
                    <Which aria-hidden="true" />
                    <b className="tabular">{n}</b>
                  </span>
                ))}
              </span>
              <span className="tf-pills">
                {r.titles.slice(0, 2).map((t) => (
                  <em key={t.zh}>{t[lang]}</em>
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      {tv && <p className="tf-next">{zh ? "桌主在手机上选：接着玩，再来一局，或者换个游戏" : "The host's phone has what's next: keep playing, start again or change games"}</p>}
    </section>
  );
}
