import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GAME_BY_ID, type GameId } from "../../games/registry";
import { art } from "../../lib/art";
import { EASE, play, reduced } from "../../lib/motion";
import type { RoomView } from "../../shared/protocol";
import { useStore } from "../../store";
import { pageAgain } from "../../ui/footEdge";
import { Sitter } from "./Sitter";
import "./serve.css";

/** The lobby as it looked when it went, and where its front dish was: the serving starts from there. */
let last: { at: number; dish: DOMRect; page: HTMLElement; box: DOMRect } | null = null;

/** For the lobby (`selector`: its whole page; none: nothing to leave): leaves its picture behind as it goes. */
export function useLastLook(selector: string) {
  useLayoutEffect(
    () => () => {
      const page = selector ? document.querySelector<HTMLElement>(selector) : null;
      const dish = page?.querySelector(".susan-dish[data-front]");
      last = page && dish && !reduced() ? { at: Date.now(), dish: dish.getBoundingClientRect(), page: page.cloneNode(true) as HTMLElement, box: page.getBoundingClientRect() } : null;
    },
    [selector],
  );
}

/**
 * Whether the game's own screen may mount yet: the curtain gets two frames to itself first. A game with a 3D
 * stage keeps a slower phone busy for most of a second as it mounts, and until it had, nothing moved after
 * 开始 was pressed; once under way, the curtain's movements go on by themselves.
 */
export function useCurtainFirst(game: GameId | null): boolean {
  const [on, setOn] = useState(game);
  useEffect(() => {
    if (on === game) return;
    if (!game || on) return setOn(game);
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setOn(game));
    });
    return () => cancelAnimationFrame(id);
  }, [game, on]);
  return on === game;
}

const UP = 340;
const LIFT = 930;
const OFF = 370;
/** a game whose file is slow in coming: after so long the curtain says so, and after so long it goes up all the same (the game says how far it is) */
const HOLD = 2200;
const MOST = 9000;

/**
 * 上菜: the host starts a game, and on every screen at the table its dish jumps off the lazy Susan and
 * everyone cheers, before the game is there. The game itself is up almost from the first moment, underneath, so
 * nothing in it waits for this. Only for whoever was looking at the table; never with reduced motion.
 * `ready`: when the game's own files are here, if the caller knows.
 */
export function Serve({ room, ready }: { room: RoomView; ready?: (id: GameId) => Promise<unknown> }) {
  const { lang } = useStore();
  const game = room.playing;
  const was = useRef(game);
  const from = useRef<typeof last>(null);
  const [up, setUp] = useState<GameId | null>(null);
  const [late, setLate] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLDivElement>(null);
  const lid = useRef<HTMLDivElement>(null);
  const dish = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    const idle = !was.current;
    was.current = game;
    const seen = last;
    last = null;
    if (!idle || !game || !seen || Date.now() - seen.at > 1000) return setUp(null);
    from.current = seen;
    setLate(false);
    setUp(game);
  }, [game]);
  // (the cover has gone: an iPhone's strip behind Safari's bar still has the lobby's dark, which the cover had kept)
  useEffect(() => (up ? pageAgain : undefined), [up]);

  useLayoutEffect(() => {
    const el = root.current;
    const start = from.current;
    if (!up || !el || !start || !before.current || !dish.current) return;
    const box = el.getBoundingClientRect();
    // (the TV's stage is drawn at 1600x900 and scaled to the screen)
    const k = box.width / el.offsetWidth || 1;
    // (where it stood, as wide as it was: its own margins may come from what it stood in)
    Object.assign(start.page.style, { position: "relative", margin: "0", left: `${(start.box.left - box.left) / k}px`, top: `${(start.box.top - box.top) / k}px`, width: `${start.box.width / k}px`, height: `${start.box.height / k}px` });
    before.current.replaceChildren(start.page);
    const d = dish.current;
    const x = (start.dish.left + start.dish.width / 2 - box.left) / k - (d.offsetLeft + d.offsetWidth / 2);
    const y = (start.dish.top + start.dish.height / 2 - box.top) / k - (d.offsetTop + d.offsetHeight / 2);
    const s = start.dish.width / k / d.offsetWidth;
    play(
      d,
      [
        { transform: `translate(${x}px, ${y}px) scale(${s})`, easing: "ease-out" },
        { transform: `translate(${x}px, ${y + 14}px) scale(${s * 1.12}, ${s * 0.86})`, offset: 0.14, easing: EASE.settle },
        { transform: "translate(0, -7%) scale(1.07, 1.05)", offset: 0.68, easing: "ease-in-out" },
        { transform: "none" },
      ],
      { duration: 620 },
    );
    // (gone behind the cloth without asking this page's program, which the game underneath may be keeping busy)
    play(before.current, [{ opacity: 1 }, { opacity: 1, offset: 0.98 }, { opacity: 0 }], { duration: UP + 20, fill: "forwards" });
    // the curtain never goes up on an empty stage: it is this program that lifts it, once the game has had its turn
    let live = true;
    const gone = () => live && setUp(null);
    const lift = () => {
      if (!live) return;
      const off = play(lid.current, [{ transform: "none", easing: EASE.leave }, { transform: "translateY(-125%)" }], { duration: OFF, fill: "forwards" });
      if (off) off.onfinish = gone;
      else gone();
    };
    const waits = [
      window.setTimeout(() => {
        before.current?.replaceChildren();
        void Promise.race([ready?.(up), new Promise((ok) => waits.push(window.setTimeout(ok, MOST - LIFT)))]).then(lift, lift);
      }, LIFT),
      window.setTimeout(() => live && setLate(true), HOLD),
    ];
    return () => {
      live = false;
      waits.forEach((id) => window.clearTimeout(id));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [up]);

  if (!up) return null;
  const meta = GAME_BY_ID[up];
  const here = room.seats.filter((s) => s.on).slice(0, 15);
  return (
    <div className="serve" ref={root} aria-hidden="true" style={{ ["--gel" as string]: meta.gel }}>
      <div className="serve-before" ref={before} />
      <div className="serve-lid" ref={lid}>
        <div className="serve-cloth" />
        <img className="serve-dish" ref={dish} src={art("dish", up)} alt="" decoding="sync" draggable={false} />
        <strong className="serve-name">
          {meta.name[lang]}
          {late && <small>{lang === "zh" ? "网有点慢，马上就好" : "Slow connection, nearly there"}</small>}
        </strong>
        <div className="serve-crowd" style={{ ["--n" as string]: here.length }}>
          {here.map((s, i) => (
            <span key={s.id} style={{ ["--i" as string]: i }}>
              <Sitter seat={s} crown={s.id === room.host} mood="cheer" />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
