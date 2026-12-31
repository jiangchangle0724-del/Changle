import { useEffect, useRef, useState, type ReactNode } from "react";
import { oops } from "../../lib/oops";
import type { StrikeSide } from "../../shared/strike/rules";
import { useStore } from "../../store";
import { Scene, type Ears, type Hud } from "./scene";
import { TIPS } from "./say";
import { fetchVoice, forgeSounds } from "./sound";
import "./type/brush.css";
import "./strike.css";

/** What the brush font can write (scripts/strike_font.py): asked for before the first words are cast. */
const BRUSH = "趁热打铁天地金木水火土开炉好烫赢了再来青过年归位成";
const FONT_MS = 1500;

/**
 * The picture over the whole screen, one for the menu, the match and the result: `box` is where it goes, `scene` runs it
 * (null until it can be drawn), `hud` is what is to be read on it. `calm`: fewer flashes; `ears`: what this device lets be
 * heard. The canvas is made here and not by React, which would hand a used one to the next table.
 */
export function useTable(calm: boolean, ears: Ears) {
  const { lang } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const now = useRef({ lang, calm, ears });
  now.current = { lang, calm, ears };
  const [scene, setScene] = useState<Scene | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [blind, setBlind] = useState(false);
  useEffect(() => {
    const canvas = document.createElement("canvas");
    box.current!.prepend(canvas);
    let gone = false;
    const s = new Scene(canvas, {
      lang: () => now.current.lang,
      calm: () => now.current.calm,
      ears: () => now.current.ears,
      onHud: () => !gone && setHud(s.hud),
      roof: () => document.querySelector(".ui-game-header")?.getBoundingClientRect().bottom ?? 0,
      onBlind: () => !gone && setBlind(true),
    });
    const fonts = Promise.all([document.fonts.load('100px "Strike Brush"', BRUSH), document.fonts.load('800 100px "Unbounded Variable"', "HOT!")]).catch(() => {});
    void Promise.race([fonts, new Promise((r) => window.setTimeout(r, FONT_MS))]).then(() => {
      if (gone) return;
      try {
        if (!s.open()) return;
        s.resize();
        setHud(s.hud);
        setScene(s);
      } catch (e) {
        oops("screen", e, "strike");
      }
    });
    forgeSounds();
    return () => {
      gone = true;
      setScene(null);
      s.free();
      canvas.remove();
    };
  }, []);
  // the recordings, once there is something to look at
  useEffect(() => {
    if (!scene || !ears.hall) return;
    void fetchVoice(lang);
    void fetchVoice("crowd");
  }, [scene, lang, ears.hall]);
  if (import.meta.env.DEV) (window as unknown as { __strike?: Scene | null }).__strike = scene;
  return { box, scene, hud, blind };
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const FIVE = ["金", "木", "水", "火", "土"];
const FIVE_EN = ["Metal", "Wood", "Water", "Fire", "Earth"];

/** What stands at the top while they play: goals as beads or numbers, lanterns and the clock, the Nian's strength, the five stones. */
export function Plate({ hud, names, mine }: { hud: Hud; names: [string, string]; /** the end this phone is at, marked */ mine?: StrikeSide }) {
  const zh = useStore().lang === "zh";
  const { mode, score, win } = hud;
  if (mode === 3)
    return (
      <div className="sk-plate" role="img" aria-label={zh ? `年兽还剩 ${hud.hp}%，火还有 ${hud.lives} 处` : `The Nian has ${hud.hp}% left, ${hud.lives} fires burning`}>
        <span className="sk-hp">
          <i style={{ ["--hp" as string]: hud.hp / 100 }} />
        </span>
        <span className="sk-lives">
          {[0, 1, 2].map((i) => (
            <i key={i} data-on={i < hud.lives || undefined} />
          ))}
        </span>
      </div>
    );
  if (mode === 4)
    return (
      <div className="sk-plate">
        <span className="sk-five" role="img" aria-label={(zh ? FIVE : FIVE_EN).filter((_, i) => hud.five[i]).join(zh ? "、" : ", ") || (zh ? "一块都没归位" : "none home yet")}>
          {FIVE.map((x, i) => (
            <i key={x} data-on={hud.five[i] || undefined} data-k={i}>
              {x}
            </i>
          ))}
        </span>
        <b className="tabular" data-hurry={(hud.clock ?? 99) <= 10 || undefined}>
          {clock(hud.clock ?? 0)}
        </b>
      </div>
    );
  const dots = mode < 2 && win <= 3;
  const side = (i: 0 | 1) => (
    <>
      <span className="sk-name" data-mine={mine === (i ? "jade" : "gold") || undefined}>
        {names[i]}
      </span>
      {dots ? (
        <span className="sk-dots" role="img" aria-label={String(score[i])}>
          {Array.from({ length: win }, (_, j) => (
            <i key={j} data-on={j < score[i] || undefined} />
          ))}
        </span>
      ) : (
        <b className="tabular">{score[i]}</b>
      )}
    </>
  );
  return (
    <div className="sk-plate" data-vs="">
      <span className="sk-end-of" data-side="gold">
        {side(0)}
      </span>
      {hud.clock === null ? (
        <span className="sk-mid" aria-hidden="true">
          {dots ? "" : ":"}
        </span>
      ) : (
        <b className="sk-mid tabular" data-hurry={hud.clock <= 10 || undefined}>
          {clock(hud.clock)}
        </b>
      )}
      <span className="sk-end-of" data-side="jade">
        {side(1)}
      </span>
    </div>
  );
}

const HEAT: Record<string, string> = { w: "white", h: "hot", m: "warm", c: "cold" };

/** What the smith says, a word of advice, the beads in this phone's spout and which spout that is. */
export function Said({ hud, duo = false, hold }: { hud: Hud; duo?: boolean; /** how many beads a spout holds */ hold: number }) {
  const zh = useStore().lang === "zh";
  const live = hud.phase === "ready" || hud.phase === "play";
  // (the last tip stays in its place while it fades)
  const [tip, setTip] = useState(hud.tip);
  useEffect(() => {
    if (hud.tip) setTip(hud.tip);
  }, [hud.tip]);
  const words = tip ? TIPS[tip][zh ? "zh" : "en"] : "";
  return (
    <>
      <p className="sk-line" role="status" data-on={!!hud.line || undefined}>
        {hud.line}
      </p>
      {duo && (
        <p className="sk-tip is-far" data-on={!!hud.tip || undefined} aria-hidden="true">
          {words}
        </p>
      )}
      <p className="sk-tip" data-on={!!hud.tip || undefined}>
        {words}
      </p>
      {live && !duo && hud.load !== undefined && (
        <div className="sk-load" aria-hidden="true">
          {Array.from({ length: hold }, (_, i) => (
            <i key={i} data-heat={HEAT[hud.load[i]]} />
          ))}
        </div>
      )}
      {hud.mine && (
        <b className="sk-mine" style={{ left: `${hud.mine.x}%`, top: `${hud.mine.y}%` }} aria-hidden="true">
          {zh ? "你" : "You"}
        </b>
      )}
    </>
  );
}

/** The phone can't draw it: said plainly, with a way out. */
export function Blind({ children }: { children?: ReactNode }) {
  const zh = useStore().lang === "zh";
  return (
    <div className="sk-blind">
      <img src="/art/v1/hero/strike.webp" alt="" width={640} height={640} draggable={false} />
      <p>{zh ? "这个浏览器画不出这个画面。换一台手机，或者把浏览器更新一下再来。" : "This browser can't draw the game. Try another phone, or update the browser and come back."}</p>
      {children}
    </div>
  );
}
