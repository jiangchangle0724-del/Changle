// 空投 on the screen (红包雨 around Chinese New Year): a plane comes over, and then the whole screen is for catching what
// falls. A finger down on a parcel has it; the big one takes three. What it's worth flies to the count at the top, and
// along the bottom every team has a column that grows as it catches: who's ahead, without a word to read. When it's all
// down the columns come to the middle, the highest has its crown and the bonus, and the money goes to the teams.
//
// The parcels are the 3D layer's (world3d/rain.ts) where there is one, pictures here where there isn't (scripts/toys/drop.cjs).
// Either way where they are is worked out by the same sums (world3d/fall.ts), so a finger finds what the eye sees.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BIG, DROP, DROP_ALL, dropLook, worthOf } from "../../room/drop";
import type { RoomView } from "../../room/protocol";
import { file } from "../base";
import { BUZZ, buzz } from "../controls";
import { money, t } from "../i18n";
import { reducedMotion } from "../motion";
import { sfx } from "../sound";
import { serverNow } from "../store";
import { HALF, RAIN, ROOM, spotOf, under, type RainIn } from "../world3d/fall";
import { TEAM_COLORS, seatName, teamOf } from "./common";
import { PAYS, caughtHere, dropTime, onDrop, report, sumOf, type Drop as DropNow } from "./falling";
import { FaceRing } from "./Hud";
import { CrownIcon } from "./icons";
import { stage } from "./stage3d";

/** Two catches this close together (ms) are one run: each a note higher than the last. */
const RUN = 1100;
/** The best team's bonus goes on this long after it's all in (ms). */
const BONUS_AT = 900;
/** The 3D layer hasn't drawn it for this long (ms): the pictures do. */
const NO_LAYER = 450;

/** Something has been caught on this page before. */
let caughtBefore = false;

const pic = (name: string) => file(`flat/${name}.webp`);
const nearly = (k: number) => 1 - (1 - k) ** 3;

/** Fetch the pictures of what falls at this time of year ahead of the first drop, on a screen that will need them: once the
 * game is a couple of turns old, when the page has nothing else to fetch. */
export function useDropPictures(v: RoomView) {
  const soon = v.settings.drops !== false && !!v.game && !v.game.s.over && v.game.s.turns >= 3;
  useEffect(() => {
    if (!soon || (stage.room !== null && !reducedMotion())) return;
    const look = v.game?.drop?.look ?? dropLook(serverNow());
    const each = [0, 1, 2, 3];
    for (const name of [`plane-${look}`, "clouds", ...(look === "air" ? [...each.map((i) => `parcel-${i}`), "crate-0", "crate-1", "crate-2"] : each.map((i) => `envelope-${i}`))]) new Image().src = pic(name);
  }, [soon]);
}

export function Drop({ v, d, big }: { v: RoomView; d: DropNow; big?: boolean }) {
  const seats = v.you.seats;
  const plays = !big && seats.length > 0;
  // (who has caught something before knows how)
  const [met] = useState(() => caughtBefore);
  const box = useRef<HTMLDivElement>(null);
  const pops = useRef<HTMLDivElement>(null);
  const still = reducedMotion();
  const at = dropTime(d);
  const phase = d.end ? (performance.now() >= d.end.at + PAYS * d.pace ? "gone" : "end") : at < -40 ? "call" : "fall";
  const live = useRef({ v, d });
  live.current = { v, d };
  // (the pictures, only where the 3D layer isn't drawing it)
  const [flat, setFlat] = useState(() => still || stage.room === null);

  /** Where the coins of a catch go: this phone's count, or the column of whoever caught it (px of the layer). */
  const goal = (seat: number | null) => {
    const b = box.current!.getBoundingClientRect();
    const r = box.current!.querySelector(seat === null ? ".drop-purse i" : `.drop-bars [data-seat="${seat}"] .face-ring`)?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top } : { x: b.width / 2, y: 40 };
  };

  // What the layer draws, and its bursts as they come.
  useLayoutEffect(() => {
    const bursts: RainIn["bursts"][number][] = [];
    stage.rain = { d, bursts };
    let [n, m] = [d.got.length, d.theirs.length];
    const more = () => {
      for (; n < d.got.length; n++) bursts.push({ ...d.got[n], to: goal(null) });
      // (on a screen that doesn't catch, everybody's catches are seen: each in its team's colour)
      if (m > d.theirs.length) m = 0;
      for (; m < d.theirs.length; m++) {
        const x = d.theirs[m];
        if (!plays) bursts.push({ i: x.i, t: x.t, to: goal(x.seat), stays: true, color: TEAM_COLORS[teamOf(live.current.v, x.seat)?.color ?? 0] });
      }
    };
    // (what it had already when this page was loaded again)
    for (const x of d.got) bursts.push({ ...x, to: { x: 0, y: 0 } });
    const off = onDrop(more);
    return () => {
      off();
      stage.rain = null;
    };
  }, [d.id]);

  useSounds(v, d, plays);

  // (tests: where number `i` is on the screen now, or null)
  useEffect(() => {
    const w = window as unknown as { __w3dDebug?: boolean; __dropAt?: (i: number) => { x: number; y: number } | null };
    if (!w.__w3dDebug) return;
    w.__dropAt = (i) => {
      const { d } = live.current;
      const b = box.current?.getBoundingClientRect();
      const p = b && !d.end && !d.got.some((g) => g.i === i) ? spotOf(d.fall, i, dropTime(d), b.width, b.height, d.look, still) : null;
      return p && { x: b!.left + p.x, y: b!.top + p.y };
    };
    return () => delete w.__dropAt;
  }, [d.id]);

  // Every frame: the count, the columns, the line that says how long it still goes on, the pictures, and the room's last word.
  useEffect(() => {
    const el = box.current!;
    const purse = el.querySelector<HTMLElement>(".drop-purse b");
    const clock = el.querySelector<HTMLElement>(".drop-clock i");
    const hint = el.querySelector<HTMLElement>(".drop-hint");
    let hinted = -1;
    const bars = [...el.querySelectorAll<HTMLElement>(".drop-bars li")].map((li) => ({ li, seat: Number(li.dataset.seat), b: li.querySelector("b")!, was: -1 }));
    let had = -1;
    let raf = 0;
    const began = performance.now();
    const step = () => {
      raf = requestAnimationFrame(step);
      const { d, v } = live.current;
      const now = performance.now();
      const t = dropTime(d);
      if (purse) {
        // (each coin counts as it gets there)
        let sum = 0;
        for (const x of d.got) {
          const there = (t - x.t - RAIN.air * 0.94) / (RAIN.bigCoins * RAIN.each);
          if (there >= 0) sum += x.i === BIG ? Math.round(DROP.big * Math.min(1, there + 0.06)) : DROP.each;
        }
        if (d.end) sum = worthOf(d.got.map((x) => x.i));
        if (sum !== had) {
          purse.textContent = money(sum);
          if (had >= 0 && !still) purse.parentElement!.animate([{ transform: "scale(1.16)" }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.2)" });
          had = sum;
        }
      }
      if (clock) clock.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - t / DROP.fall)).toFixed(4)})`;
      const extra = d.end && now >= d.end.at + BONUS_AT * d.pace ? d.end.more : 0;
      for (const x of bars) {
        const sum = sumOf(d, x.seat, v.you.seats.includes(x.seat)) + (d.end?.best.includes(x.seat) ? extra : 0);
        if (sum === x.was) continue;
        x.was = sum;
        x.b.textContent = money(sum);
        x.li.style.setProperty("--k", (0.06 + 0.94 * Math.min(1, sum / (DROP_ALL + DROP.most))).toFixed(3));
      }
      if (hint) {
        // (nobody has caught one on this phone yet: one of them has a ring round it, till it's gone or caught)
        const { width: w, height: h } = el.getBoundingClientRect();
        const on = !d.end && !d.got.length && !d.knocks.n && t > 700 && t < 6000;
        const at = (i: number) => (i < 0 ? null : spotOf(d.fall, i, t, w, h, d.look, still));
        let p = on ? at(hinted) : null;
        if (on && (!p || p.y > h * 0.8)) {
          hinted = d.fall.findIndex((_, i) => i !== BIG && (at(i)?.y ?? 0) > h * 0.2 && at(i)!.y < h * 0.5);
          p = at(hinted);
        }
        hint.style.visibility = p ? "visible" : "hidden";
        if (p) hint.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${p.s.toFixed(2)})`;
      }
      const drawn = !still && stage.rained !== undefined && now - stage.rained < NO_LAYER;
      if (drawn ? flat : !flat && now - began > NO_LAYER) setFlat(!drawn);
      if (plays && !d.end && d.stopped === null && t >= DROP.fall) report(d, true);
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [d.id, flat]);

  // (the last word again, by the clock: a phone that's held up, or put away, may not draw a frame in time for it)
  useEffect(() => {
    if (!plays) return;
    const id = window.setInterval(() => {
      const { d } = live.current;
      if (!d.end && d.stopped === null && dropTime(d) >= DROP.fall) report(d, true);
    }, 250);
    return () => clearInterval(id);
  }, [d.id, plays]);

  /** A sum floats up from where it was caught. */
  const pop = (x: number, y: number, text: string, cls = "") => {
    const el = document.createElement("b");
    el.className = `num ${cls}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    pops.current!.appendChild(el);
    const go = still
      ? [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }]
      : [
          { transform: "translate(-50%, -50%) scale(0.5)", opacity: 1 },
          { transform: "translate(-50%, -90%) scale(1.15)", opacity: 1, offset: 0.18 },
          { transform: "translate(-50%, -130%) scale(1)", opacity: 1, offset: 0.65 },
          { transform: "translate(-50%, -190%) scale(0.9)", opacity: 0 },
        ];
    el.animate(go, { duration: 760, easing: "ease-out" }).finished.then(
      () => el.remove(),
      () => el.remove(),
    );
  };

  const run = useRef({ n: 0, at: -Infinity });
  const down = (e: PointerEvent) => {
    e.preventDefault();
    const { d } = live.current;
    const t = dropTime(d);
    if (!plays || d.end || d.stopped !== null || t < 0 || t > DROP.fall) return;
    const b = box.current!.getBoundingClientRect();
    const [x, y, w, h] = [e.clientX - b.left, e.clientY - b.top, b.width, b.height];
    const i = under(d.fall, x, y, t, w, h, d.look, (i) => d.got.some((g) => g.i === i), still);
    if (i < 0) return;
    const spot = spotOf(d.fall, i, t, w, h, d.look, still)!;
    const now = performance.now();
    run.current = { n: now - run.current.at < RUN ? run.current.n + 1 : 0, at: now };
    if (i === BIG && d.knocks.n + 1 < DROP.knocks) {
      d.knocks = { n: d.knocks.n + 1, t };
      sfx.knock(d.knocks.n);
      buzz(BUZZ.land);
      return;
    }
    if (i === BIG) {
      d.knocks = { n: DROP.knocks, t };
      sfx.jackpot();
      buzz(BUZZ.buy);
      pop(spot.x, spot.y, `+${money(DROP.big)}`, "big");
    } else {
      sfx.caught(run.current.n);
      buzz(BUZZ.tap);
      pop(spot.x, spot.y, `+${money(DROP.each)}`);
    }
    caughtBefore = true;
    caughtHere(d, i, t);
  };

  const shared = plays && seats.length > 1;
  const alive = v.game!.s.ps.flatMap((p, seat) => (p.out ? [] : [seat]));
  const best = d.end?.best ?? [];
  const line = !d.end
    ? ""
    : !best.length
      ? t("dropNone")
      : best.length > 1
        ? t("dropDraw", { amount: money(d.end.more) })
        : seats.includes(best[0]) && !big && !shared
          ? t("dropYou", { amount: money(d.end.more) })
          : t("dropMost", { team: seatName(v, best[0]), amount: money(d.end.more) });
  return (
    <div class={`drop ${d.look} ${phase}${big ? " tv" : ""}${plays ? " plays" : ""}${flat ? " flat" : ""}${still ? " still" : ""}${d.stopped !== null ? " stopped" : ""}`} ref={box} onPointerDown={down} style={{ "--pace": d.pace }}>
      {flat && <Pictures key={d.id} d={d} still={still} goal={goal} plays={plays} />}
      {phase === "call" && (
        <div class="drop-call" role="status">
          <b>{t(`drop_${d.look}`)}</b>
          <span>{plays ? (shared ? t("dropAll") : t(`dropHow_${d.look}`)) : t(big ? "dropTv" : "dropWatch")}</span>
        </div>
      )}
      <div class="drop-top" aria-hidden="true">
        {plays ? (
          <p class="drop-purse">
            <i />
            <b class="num">{money(0)}</b>
          </p>
        ) : (
          <p class="drop-say">{t(big ? "dropTv" : "dropWatch")}</p>
        )}
        <p class="drop-clock">
          <i />
        </p>
      </div>
      <div class="drop-race">
        {d.end && (
          <p class="drop-line" role="status">
            {line}
          </p>
        )}
        <ol class="drop-bars" style={{ "--n": alive.length }}>
          {alive.map((seat) => {
            const color = teamOf(v, seat)?.color ?? 0;
            return (
              <li key={seat} data-seat={seat} class={`${seats.includes(seat) && !big ? "mine" : ""}${best.includes(seat) ? " best" : ""}`} style={{ "--team": TEAM_COLORS[color] }}>
                <i class="pole" aria-hidden="true">
                  <i />
                </i>
                <div class="head">
                  {best.includes(seat) && (
                    <i class="crown" aria-hidden="true">
                      <CrownIcon size={big ? 52 : 26} />
                    </i>
                  )}
                  <FaceRing color={color} size={big ? 84 : 42} p={null} mood={!d.end ? "idle" : best.includes(seat) ? "happy" : "curious"} />
                  <b class="num">{money(0)}</b>
                </div>
                <small>{seatName(v, seat)}</small>
              </li>
            );
          })}
        </ol>
      </div>
      {plays && !met && (
        <i class="drop-hint" aria-hidden="true">
          <i />
          <i />
        </i>
      )}
      <div class="drop-pops" ref={pops} aria-hidden="true" />
    </div>
  );
}

/** The fall in pictures, for a screen without the 3D layer: what the plane brings, each in its place frame by frame. */
function Pictures({ d, still, goal, plays }: { d: DropNow; still: boolean; goal: (seat: number | null) => { x: number; y: number }; plays: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const things = [...el.querySelectorAll<HTMLElement>(".fp")];
    const plane = el.querySelector<HTMLElement>(".fly")!;
    let n = d.got.length;
    let m = d.theirs.length;
    const coins = (i: number, t: number, seat: number | null) => {
      if (still) return;
      const b = el.getBoundingClientRect();
      const from = spotOf(d.fall, i, t, b.width, b.height, d.look);
      if (!from) return;
      const to = goal(seat);
      const count = seat !== null ? 2 : i === BIG ? 12 : RAIN.coins;
      for (let k = 0; k < count; k++) {
        const c = document.createElement("i");
        c.className = "fc";
        el.appendChild(c);
        const a = k * 2.4 + i;
        const r = (i === BIG ? 120 : 52) * from.s;
        const put = (x: number, y: number, s: number) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s})`;
        c.animate(
          [
            { transform: put(from.x, from.y, 0.4), easing: "ease-out" },
            { transform: put(from.x + r * Math.cos(a), from.y + r * Math.sin(a) * 0.8, 1), offset: 0.32, easing: "ease-in" },
            { transform: put(to.x, to.y, 0.7) },
          ],
          { duration: RAIN.air * d.pace, delay: k * RAIN.each, fill: "backwards" },
        ).finished.then(
          () => c.remove(),
          () => c.remove(),
        );
      }
    };
    const caught = () => {
      for (; n < d.got.length; n++) coins(d.got[n].i, d.got[n].t, null);
      for (; m < d.theirs.length; m++) if (!plays) coins(d.theirs[m].i, d.theirs[m].t, d.theirs[m].seat);
    };
    const off = onDrop(caught);
    let open = -1;
    let raf = 0;
    const step = () => {
      raf = requestAnimationFrame(step);
      const t = dropTime(d);
      const { width: w, height: h } = el.getBoundingClientRect();
      const [from, to] = RAIN.plane;
      const k = (t + from) / (from - to);
      plane.style.visibility = k > 0 && k < 1 && !still ? "visible" : "hidden";
      if (k > 0 && k < 1) plane.style.transform = `translate(${((k + 0.055 * Math.sin(2 * Math.PI * k)) * 1.7 - 0.35) * w}px, ${h * 0.27 - 16 * Math.sin(Math.PI * k)}px) translate(-50%, -50%)`;
      things.forEach((x, i) => {
        const has = d.got.find((g) => g.i === i);
        const since = has ? t - has.t : -1;
        const p = since > RAIN.pop ? null : spotOf(d.fall, i, has ? has.t : t, w, h, d.look, still);
        x.style.visibility = p ? "visible" : "hidden";
        if (!p) return;
        const u = since < 0 ? 0 : since / RAIN.pop;
        const shook = i === BIG && d.knocks.n ? t - d.knocks.t : 1e9;
        const wob = shook < RAIN.shake ? 11 * Math.exp(-shook / 130) * Math.sin(shook / 21) : 0;
        x.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) rotate(${(p.lean + wob).toFixed(1)}deg) scale(${(p.s * (1 + 0.24 * Math.sin(Math.PI * Math.min(1, u * 1.4))) * (u ? 1 - nearly(Math.max(0, u - 0.3) / 0.7) : 1)).toFixed(3)})`;
        // (with less motion: there, and gone again)
        x.style.opacity = still ? Math.min(1, 6 * Math.min(p.k, 1 - p.k)).toFixed(2) : "";
        if (i === BIG && d.look === "air" && open !== d.knocks.n && d.knocks.n < DROP.knocks) x.style.backgroundImage = `url(${pic(`crate-${(open = d.knocks.n)}`)})`;
      });
    };
    step();
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, []);
  const [hw, hh] = HALF[d.look];
  return (
    <div class="drop-pics" ref={box} aria-hidden="true">
      <i class="clouds" style={{ backgroundImage: `url(${pic("clouds")})` }} />
      <img class="fly" src={pic(`plane-${d.look}`)} alt="" />
      {d.fall.map((f, i) => (
        <i
          key={i}
          class={`fp${i === BIG ? " big" : ""}`}
          style={{
            width: `${2 * ROOM * hw}px`,
            height: `${2 * ROOM * hh}px`,
            zIndex: i === BIG ? 40 : 1 + Math.round(30 * f.near),
            backgroundImage: i === BIG && d.look === "air" ? undefined : `url(${pic(d.look === "air" ? `parcel-${f.look}` : `envelope-${i === BIG ? 0 : f.look}`)})`,
          }}
        />
      ))}
    </div>
  );
}

/** Its sounds: where they're made (this phone, or the big screen when there is one: sound.ts). */
function useSounds(v: RoomView, d: DropNow, plays: boolean) {
  useEffect(() => {
    const late = dropTime(d);
    // (a page that came in the middle of it)
    if (late < -DROP.fly + 900) {
      sfx.dropIn();
      if (plays) buzz(BUZZ.turn);
    }
    if (plays) return;
    // (a big screen: a coin in a column for every catch it's told of, never more than a few a second)
    let last = 0;
    return onDrop(() => {
      const now = performance.now();
      if (now - last < 130) return;
      last = now;
      sfx.caught(Math.floor((d.theirs.length * 7) / 60), true);
    });
  }, [d.id]);
  useEffect(() => {
    if (!d.end) return;
    const won = d.end.best.some((x) => v.you.seats.includes(x));
    sfx.dropOut(Math.max(...d.end.got) > 0, plays ? won : true, BONUS_AT / 1000);
    const id = window.setTimeout(() => plays && won && buzz(BUZZ.buy), BONUS_AT);
    return () => clearTimeout(id);
  }, [!!d.end]);
}
