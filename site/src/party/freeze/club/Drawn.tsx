/**
 * 木头人蹦迪 · the club, drawn (Dec 21): for a phone or TV with no graphics chip (and the checks'
 * browsers). The same floor, the same people in the same places and the same change to wood, in
 * plain shapes the page's own animations can move.
 */
import { useEffect, useLayoutEffect, useMemo, useState, type CSSProperties, type RefObject } from "react";
import { DumplingArt } from "../../dj/crowd/Dumpling";
import { PosePic } from "../poses";
import type { Guest, Show, Tag } from "./club";
import { insetsOf } from "./insets";
import { bonesOf, crownRig, rigOf, seedOf, THICK, type At, type Limb } from "./statue";
import type { Sign } from "./screen";
import { viewOf, type Box, type On } from "./view";

/** The grain over a 团子's body, its blank face (or a glad one), or two crosses once it's been pushed over. */
function Wood({ down, glad }: { down: boolean; glad: boolean }) {
  return (
    <svg className="fzd-wood" viewBox="0 -16 120 152" aria-hidden="true">
      <g fill="none" stroke="#6a3712" strokeLinecap="round">
        <path d="M24 46c-5 20-6 46 1 66M35 38c-7 22-8 56 0 84M85 38c7 22 8 56 0 84M96 46c5 20 6 46-1 66" strokeWidth="1.7" opacity=".5" />
        <path d="M47 125c-6-22-6-40 1-52 7-11 17-11 24 0 7 12 7 30 1 52M56 125c-3-15-3-28 0-36 2-6 6-6 8 0 3 8 3 21 0 36" strokeWidth="1.7" opacity=".42" />
      </g>
      {down ? (
        <path d="M37 71l10 10M47 71l-10 10M73 71l10 10M83 71l-10 10" stroke="#2a130a" strokeWidth="4" strokeLinecap="round" />
      ) : (
        <g fill="#2a130a">
          <ellipse cx="42" cy="77" rx="6.6" ry="8" />
          <ellipse cx="78" cy="77" rx="6.6" ry="8" />
        </g>
      )}
      <path d={glad && !down ? "M50 88q10 10 20 0" : "M54 92h12"} fill="none" stroke="#2a130a" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

/** one 团子 in the drawing's own units, and where its feet are */
const UNIT = 100;
const FLOOR = 134;
const put = ([x, y]: At): [number, number] => [60 + x * UNIT, FLOOR - y * UNIT];

/** An arm or a leg of a statue, bone by bone (statue.ts), growing out of where it's fixed. */
function Stick({ limb, arm, right, phone }: { limb: Limb; arm: boolean; right: boolean; phone?: boolean }) {
  const [a, b, c] = limb.map(put);
  const n = (v: number) => v.toFixed(1);
  const fat = THICK * UNIT;
  // the shoe turns with a leg that's off the floor
  const up = arm ? 0 : Math.min(1, Math.max(0, (FLOOR - c[1] - 9) / 11));
  const tip = up * ((Math.atan2(c[0] - b[0], c[1] - b[1]) * -180) / Math.PI) * 0.8;
  const line = `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}L${n(c[0])} ${n(c[1])}`;
  return (
    <g className="fzd-stick" style={{ transformOrigin: `${n(a[0])}px ${n(a[1])}px` }}>
      {/* (an edge, so an arm in front of its own body still shows) */}
      <g className="fzd-edge">
        <path d={line} style={{ strokeWidth: fat * 2 + 4 }} />
        {arm && <circle cx={n(c[0])} cy={n(c[1])} r="9.4" />}
      </g>
      <path d={line} fill="none" stroke="var(--tc)" strokeWidth={n(fat * 2)} strokeLinecap="round" strokeLinejoin="round" />
      <g className="fzd-joint">
        <circle cx={n(a[0])} cy={n(a[1])} r={n(fat * 1.3)} />
        <circle cx={n(b[0])} cy={n(b[1])} r={n(fat * 1.2)} />
      </g>
      {arm ? (
        <>
          {phone && <rect x={n(c[0] - 5)} y={n(c[1] - 25)} width="15" height="26" rx="3" fill="#1b1024" />}
          <circle cx={n(c[0] + (right ? -7 : 7))} cy={n(c[1] - 4)} r="4.4" fill="var(--tc)" />
          <circle cx={n(c[0])} cy={n(c[1])} r="9.4" fill="var(--tc)" />
        </>
      ) : (
        <ellipse className="fzd-shoe" cx={n(c[0])} cy={n(c[1] + 1.4)} rx="13" ry="7.6" transform={`rotate(${n(tip)} ${n(c[0])} ${n(c[1])})`} />
      )}
    </g>
  );
}

export function Drawn({
  guests,
  show,
  lit,
  cut,
  wide,
  view,
  box,
  onTags,
}: {
  guests: Guest[];
  show: Show;
  lit: Sign | null;
  cut: Sign | null;
  wide: boolean;
  view?: RefObject<HTMLElement | null>;
  box: RefObject<HTMLDivElement | null>;
  onTags: (t: Tag[]) => void;
}) {
  const [size, setSize] = useState<Box>({ w: 0, h: 0, top: 0, bottom: 0, side: 12, right: 0 });
  // (an effect, not a layout effect: the club's box and the page's free part come after this one, so
  // their refs aren't set yet when a layout effect here runs)
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const next: Box = { w: el.clientWidth, h: el.clientHeight, ...insetsOf(el, view?.current, wide) };
      setSize((was) => (Object.entries(next).every(([key, v]) => Math.abs(was[key as keyof Box] - v) < 1) ? was : next));
    };
    fit();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    ro?.observe(el);
    if (view?.current) ro?.observe(view.current);
    window.addEventListener("resize", fit);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [box, view, wide]);

  const winner = show.kind === "end" ? show.winner : null;
  // whoever fell stays on the floor until the music starts again, as in the 3D
  const onBench = (g: Guest) => (winner ? g.id !== winner : show.kind === "freeze" ? !!g.out && !g.moved : !!g.out);
  const floor = guests.filter((g) => !onBench(g));
  const mine = wide ? undefined : floor.find((g) => g.me);
  const line = mine ? [mine, ...floor.filter((g) => g !== mine)] : floor;
  const bench = guests.filter(onBench);
  const at = useMemo(() => (size.w ? viewOf(line.length, bench.length, size, wide, !!mine && line.length > 1) : null), [size, line.length, bench.length, wide, !!mine]); // eslint-disable-line react-hooks/exhaustive-deps
  const places: { g: Guest; on: On; bench: boolean }[] = at ? [...line.map((g, i) => ({ g, on: at.floor[i], bench: false })), ...bench.map((g, i) => ({ g, on: at.bench[i], bench: true }))].filter((p) => p.on) : [];
  useLayoutEffect(() => {
    onTags(places.map((p) => ({ id: p.g.id, x: p.on.x, y: p.on.y, head: p.on.head, px: p.on.px, bench: p.bench })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, places.map((p) => p.g.id).join()]);

  const wood = show.kind === "freeze";
  const tempo = show.kind === "dance" ? show.tempo : null;
  // the page's animations start on the music's own beat, part-way through if it has begun
  const mount = useMemo(() => performance.now(), [tempo?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  const beat = 60 / (tempo?.bpm ?? 100);
  const style = { ["--beat" as string]: `${beat}s`, ["--beat-delay" as string]: `${tempo ? Math.round(tempo.start - mount) : 0}ms`, ["--line" as string]: `${at?.line ?? 0}px` } as CSSProperties;
  const sign = wood ? cut : lit;
  return (
    <div className={`fzd is-${show.kind} ${wood ? "is-wood" : ""}`} style={style} aria-hidden="true">
      <span className="fzd-wall" />
      <span className="fzd-ball" />
      <span className="fzd-floor">
        <i />
      </span>
      {sign && size.w > 0 && (
        <span className="fzd-sign" style={{ left: (size.w - size.right) / 2, top: size.top, height: Math.max(80, (places.length ? Math.min(...places.map((p) => p.on.head)) : size.h / 2) - size.top - 26) }}>
          {sign.pose != null && sign.pose >= 0 && <PosePic pose={sign.pose} />}
          {sign.word && <b>{sign.word}</b>}
          {sign.sub && <small>{sign.sub}</small>}
        </span>
      )}
      {places
        .slice()
        .sort((a, b) => a.on.y - b.on.y)
        .map(({ g, on, bench: back }) => {
          const h = on.px * 1.36;
          const down = !!g.moved;
          const gold = winner === g.id;
          const rig = back ? null : gold ? crownRig() : show.kind === "freeze" ? rigOf(show.pose, seedOf(g.id), show.round) : null;
          const bones = rig && bonesOf(rig, 1);
          return (
            <span
              key={g.id}
              className={`fzd-one ${bones ? "is-statue" : ""} ${down ? "is-down" : ""} ${back ? "is-bench" : ""} ${g.asleep ? "is-asleep" : ""} ${gold ? "is-gold" : ""}`}
              style={
                {
                  left: on.x,
                  top: on.y,
                  height: h,
                  width: h * (120 / 152),
                  ["--tc" as string]: g.color,
                  ["--tilt" as string]: `${(((rig?.lean ?? 0) * 180) / Math.PI).toFixed(1)}deg`,
                  ["--up" as string]: `${((-(bones?.lift ?? 0) * UNIT * 100) / 152).toFixed(1)}%`,
                  ["--big" as string]: bones?.body ?? 1,
                } as CSSProperties
              }
            >
              <span className="fzd-toy">
                {bones && (
                  <svg className="fzd-limbs" viewBox="0 -16 120 152" aria-hidden="true">
                    {bones.legs.map((l, i) => (
                      <Stick key={i} limb={l} arm={false} right={i > 0} />
                    ))}
                  </svg>
                )}
                <span className="fzd-body">
                  <DumplingArt prop={g.prop} awake={!g.asleep} />
                  {rig && <Wood down={down} glad={rig.open > 0.4} />}
                </span>
                {bones && (
                  <svg className="fzd-limbs" viewBox="0 -16 120 152" aria-hidden="true">
                    {bones.arms.map((l, i) => (
                      <Stick key={i} limb={l} arm right={i > 0} phone={i > 0 && rig?.phone} />
                    ))}
                  </svg>
                )}
              </span>
            </span>
          );
        })}
    </div>
  );
}
