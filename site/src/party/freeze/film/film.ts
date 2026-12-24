/**
 * 木头人蹦迪 · 变木头小视频 (Dec 24): the night's best two freezes as a film to send to the group or to 小红书,
 * upright, twenty seconds, with the song, the crack of the wood and 「木头人！」, and at the end the winner's
 * name with changle.ca under it. Danced by everyone's 团子 on the same floor as the game's, a picture at a
 * time; or, where this phone was the judge, by the people themselves, as its camera had them. Made on this
 * phone, and it goes nowhere until its owner sends it. Loaded when somebody asks for one.
 */
import type { Lang } from "../../../i18n";
import { makeFilm, soon, typefaces, type Shooting, type Way } from "../../../film/filming";
import { recapDate } from "../../../games/recapPoster";
import { wants3d } from "../club/gl";
import { poseName } from "../poses";
import { songName } from "../songs";
import { makePainter, W, type Words } from "./paint";
import { filmScript, partAt, type Take } from "./script";
import type { Clip } from "./shoot";
import { filmSound, songsOf } from "./sound";
import { makeStage, type Cast, type Heard } from "./stage";

export type Reel = { lang: Lang; cast: Cast[]; takes: Take[]; /** whose night it was (null: nobody's, they all kept dancing) */ winner: string | null; /** who kept stillest, then */ stillest: string[]; rounds: number; gel: string; /** the rounds this phone's camera had, as the judge (by their number) */ clips?: Map<number, Promise<Clip | null>> };

const FPS = 30;
const BIG = { wide: W, bits: 8_000_000 };
const SMALL = { wide: 720, bits: 4_000_000 };

/** The checks make a small film with fewer pictures in it (they draw without a graphics chip). */
type Dev = { __fzFilm?: { wide?: number; fps?: number; /** false: a phone that doesn't draw the floor in 3D */ floor?: boolean } };
const dev = () => (import.meta.env.DEV ? (window as unknown as Dev).__fzFilm : undefined);
/** The best first; and one that takes a while is better than none. */
const ways = (): Way[] => {
  const small = dev()?.wide;
  // (18 by 32: whole, even numbers of pixels either way)
  if (small) return [{ wide: 18 * Math.round(small / 18), bits: small > 400 ? 6_000_000 : 1_500_000, within: Infinity }];
  return [
    { ...BIG, within: 26 },
    { ...SMALL, within: 60 },
    { ...SMALL, within: Infinity, plain: true },
  ];
};

/** The phone took the 3D's graphics away half way (it went off to do something else, or it needed them). */
class Interrupted extends Error {
  name = "Interrupted";
}

function wordsOf(r: Reel): Words {
  const zh = r.lang === "zh";
  const name = r.cast.find((p) => p.id === r.winner)?.name;
  const rounds = `${zh ? `跳了 ${r.rounds} 轮` : `${r.rounds} round${r.rounds === 1 ? "" : "s"}`} · ${recapDate(Date.now())}`;
  if (name) return { zh, over: zh ? "最后的木头人" : "Last one standing", big: [name], under: rounds };
  if (r.stillest.length) return { zh, over: zh ? "今晚最稳的木头" : "Stillest of the night", big: r.stillest, under: rounds };
  return { zh, over: zh ? "今晚这一桌" : "This table", big: [zh ? "都是好木头" : "All good wood"], under: rounds };
}

/** The film, drawn on `on` as it is made (it's worth watching, faster or slower than life). */
export async function makeFreezeFilm(reel: Reel, on: HTMLCanvasElement, how: Shooting): Promise<Blob> {
  const clips = new Map<number, Clip>();
  for (const [round, c] of reel.clips ?? []) {
    const clip = await c.catch(() => null);
    if (clip) clips.set(round, clip);
  }
  /** real people, then; and the winner on the floor at the end, where this phone draws that */
  const real = clips.size > 0;
  const floor = !real || (dev() ? dev()!.floor !== false : wants3d());
  const script = filmScript(reel.takes, clips);
  const words = wordsOf(reel);
  const { zh } = words;
  const css = getComputedStyle(on);
  const v = (name: string, or: string) => css.getPropertyValue(name).trim() || or;
  const gels = { own: reel.gel, list: [reel.gel, v("--gel-pink", "#ff5fa2"), v("--gel-amber", "#ffb82e"), v("--gel-violet", "#b072ff")] as [string, string, string, string], cold: [v("--gel-violet", "#b072ff"), v("--gel-blue", "#5b9bff")] as [string, string] };
  const said = [...reel.cast.map((p) => p.name), ...script.parts.flatMap((p) => ("take" in p ? [songName(p.take.song)?.[reel.lang] ?? "", p.take.pose >= 0 ? poseName(p.take.pose, zh) : ""] : [])), words.over, ...words.big, words.under].join("");
  const type = await typefaces(`${said}木头人蹦迪！动了有人没人动，全是好木头第轮，摆「」、等人扫码，你也来当木头人♪Freeze Dance! Moved Nobody Somebody moved. Good wood Round Scan it. Your turn to be wood changle.ca`);
  // (they were played tonight: here at once, or on their way while the pictures are drawn)
  const songs = songsOf(script);
  const fps = dev()?.fps ?? FPS;
  return makeFilm(
    "freeze",
    on,
    ways(),
    async (way) => {
      const heard: Heard[] = [];
      let lost = false;
      const look = { ...type, night: v("--color-bg", "#0e0c22"), text: v("--color-text", "#f5f4fd"), danger: v("--color-danger", "#ff5d73"), onDanger: v("--color-on-danger", "#0e0c22") };
      const stage = floor ? await makeStage(reel.cast, script, reel.winner, { zh, gels, font: type.display, wide: way.wide, plain: !!way.plain, ending: real, heard: (h) => heard.push(h), lost: () => (lost = true) }) : null;
      const footage = real ? await (await import("./footage")).openFootage(script, clips, on, fps, { ...type, red: look.danger, ink: look.onDanger, night: look.night, word: zh ? "动了" : "Moved" }) : null;
      const painter = await makePainter(on, script, reel.cast, words, look, real ? new Set([...clips].filter(([, c]) => c.movers.length).map(([round]) => round)) : null);
      const dance = (t: number) => {
        const tags = stage!.show(t);
        if (lost) throw new Interrupted();
        painter.floor(t, partAt(script, t), stage!.canvas, tags);
      };
      return {
        secs: script.secs,
        fps,
        async draw(t) {
          if (footage) await footage.show(painter.ctx, partAt(script, t), t, stage && (() => dance(t)));
          else dance(t);
          painter.words(t, partAt(script, t));
        },
        mix: async () => filmSound(script, { heard, clips, songs: await soon(songs), lang: reel.lang, won: !!reel.winner }),
        done() {
          stage?.dispose();
          painter.dispose();
          void footage?.dispose();
        },
      };
    },
    how,
  );
}
