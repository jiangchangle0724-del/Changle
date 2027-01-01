import { useEffect, useRef, type ReactNode } from "react";
import { reduced } from "../../lib/motion";
import { openSky, type Launch, type Sky } from "../../online/fire/sky";
import type { Team } from "../../shared/passphrase/rules";
import { newYear } from "./eve";
import * as sound from "./sound";
import type { Show } from "./useShow";

/** how high the water ends above the street (scene.css, the city's picture). The canvas is half as large as what it covers, and is shown twice as large: a quarter of the work, and light is soft anyway */
const SHORE = 93 / 2;
const COLORS = { red: "#ff6b5e", blue: "#31b7ff" } as const;
const ANY = ["#ffd36b", "#ff7ac8", "#8f7bff", "#5fe0c0", "#ffb347", "#7fd0ff"];
const some = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/**
 * The night the year turns, on the big screen: fireworks over the city, beside the building. A few by themselves for as long
 * as somebody is thinking; one in the team's colour for every agent who is in the van, more of them for a streak; and all of it
 * when a team has won. The site's own sky (online/fire/sky.ts) draws them, and again in the water.
 */
export default function Fireworks({ busy, home, won, sound: on }: { /** somebody is deciding: fewer of them */ busy: boolean; home: Show["home"]; won: Team | null; sound: boolean }): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<Sky | null>(null);
  const now = useRef({ busy, on });
  now.current = { busy, on };
  const timers = useRef(new Set<number>());
  const quiet = useRef(0);
  const dark = useRef(0);
  /** this machine can't keep up while one of them is open: it gets a third of them */
  const weak = useRef({ is: false, asked: false });

  /* how many pictures a second it manages in the second after one has gone up */
  const ask = () => {
    if (weak.current.asked) return;
    weak.current.asked = true;
    let n = 0;
    const from = performance.now();
    const step = (t: number) => {
      n++;
      if (t - from < 1600) return requestAnimationFrame(step);
      weak.current = { is: n / ((t - from) / 1000) < 26, asked: true };
      // (it may have had something else to do just then)
      later(20_000, () => (weak.current.asked = false));
    };
    requestAnimationFrame(step);
  };

  /* (it draws only while there is something in it: a television has enough to do) */
  const close = () => {
    window.clearTimeout(dark.current);
    sky.current?.stop();
    sky.current = null;
  };
  const send = (more: Partial<Launch> & { high?: number } = {}) => {
    const el = canvas.current;
    if (!el || document.hidden || reduced()) return;
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    sky.current ??= openSky(el, {
      water: 1 - SHORE / Math.max(1, h),
      // (the stage is 1600 wide on a phone that is cast to the television too: enough of it for any screen, and it costs little)
      light: true,
      onOpen: ({ size }) => {
        if (now.current.on && performance.now() > quiet.current) sound.pop(size > 1.2 ? 0.8 : 0);
        quiet.current = performance.now() + 90;
      },
    });
    window.clearTimeout(dark.current);
    dark.current = window.setTimeout(close, 4400);
    ask();
    const x = (0.12 + Math.random() * 0.76) * w;
    sky.current.launch({ from: [x + (Math.random() - 0.5) * 30, h - SHORE - 4], to: [x, h * (more.high ?? 0.1 + Math.random() * 0.4)], color: some(ANY), size: 0.75 + Math.random() * 0.35, ...more });
  };
  const later = (ms: number, f: () => void) => {
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      f();
    }, ms);
    timers.current.add(t);
  };

  useEffect(() => {
    const all = timers.current;
    let t = 0;
    const next = () => {
      t = window.setTimeout(
        () => {
          send();
          if (!now.current.busy && !weak.current.is && Math.random() < 0.5) later(260, send);
          next();
        },
        (now.current.busy ? 8000 + Math.random() * 7000 : 4600 + Math.random() * 4400) * (weak.current.is ? 3 : 1),
      );
    };
    // (the year itself, to begin with)
    later(700, () => send({ shape: "text", text: String(newYear()), color: "#ffd36b", size: 0.86, high: 0.3 }));
    next();
    const size = new ResizeObserver(() => sky.current?.resize());
    size.observe(canvas.current!);
    return () => {
      window.clearTimeout(t);
      all.forEach((x) => window.clearTimeout(x));
      all.clear();
      size.disconnect();
      close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* one for each of them who is in the van */
  const last = home?.key;
  useEffect(() => {
    if (!home) return;
    const color = COLORS[home.team];
    for (let k = 0; k < (weak.current.is ? 1 : Math.max(1, Math.min(home.n, 5))); k++) later(k * 240, () => send({ color, size: 1.3, shape: k % 2 ? "ring" : "ball" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last]);

  /* and the whole sky for a team that has won */
  useEffect(() => {
    if (!won) return;
    const all = weak.current.is ? 6 : 16;
    for (let k = 0; k < all; k++) later(500 + k * (5300 / all) + Math.random() * 160, () => send({ color: k % 3 === 2 ? "#ffd36b" : COLORS[won], size: 0.95 + Math.random() * 0.4, shape: k % 5 === 4 ? "heart" : k % 4 === 3 ? "star" : undefined }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [won]);

  return <canvas ref={canvas} className="psp-fireworks" aria-hidden="true" />;
}
