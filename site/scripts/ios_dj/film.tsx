// The big screen's dancer as her film, in the iPhone's Safari (run.sh, WALK=film; an iPhone is the speaker often enough):
// DancerFilm itself on a page of its own, five seconds of each look's films, and how it went as lines in the log: which
// film, how many of its frames were shown a second, how many late, how often the page drew; then the page says it's done.
import { createRoot } from "react-dom/client";
import { DancerFilm } from "../../src/party/dj/DancerFilm";
import { FILMS } from "../../src/party/dj/film/films";

type Film = { is: string; film?: string; frame?: number; late?: number; step?: number };
const w = window as unknown as { __djAnyGl: boolean; __djFilm?: string; __film?: Film };
w.__djAnyGl = true;
const say = (what: object) => navigator.sendBeacon("/__said", JSON.stringify({ step: "film", ...what }));
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
document.documentElement.style.background = "#0b0714";
document.body.style.cssText = "margin:0;overflow:hidden";
document.body.innerHTML = '<div class="dj-stage" style="--gel:rgb(176,114,255);--beam-k:.9;--flash-k:.7"><div class="dj-coach" style="position:absolute;left:50%;top:40px;width:293px;height:600px;margin-left:-146px"><div id="at" style="position:relative;width:100%;height:100%"></div></div><p id="say" style="position:absolute;left:12px;bottom:12px;margin:0;color:#cbb8ff;font:14px system-ui"></p></div><style>.is-film{position:absolute;inset:0 -84px -140px}.is-film canvas{width:100%;height:100%;display:block}</style>';
const bpm = 104;
const start = performance.now();
const clock = { beat: () => ((performance.now() - start) / 60_000) * bpm, energy: () => 1, bpm: () => bpm };
let failed = "";
createRoot(document.getElementById("at")!).render(<DancerFilm clock={clock} look={() => "sweet"} outfit={() => "cloud"} onReady={() => say({ ready: Math.round(performance.now() - start) })} onFail={() => (failed = w.__film?.is ?? "failed")} />);
const run = async () => {
  for (const f of FILMS) {
    if (failed) break;
    w.__djFilm = f.id;
    const t0 = performance.now();
    while (w.__film?.film !== f.id && !failed && performance.now() - t0 < 15_000) await wait(50);
    await wait(800);
    let drawn = 0, late = 0, shown = new Set<number>(), on = true;
    const look = () => {
      if (!on) return;
      drawn++;
      if ((w.__film?.late ?? 0) > 1) late++;
      if (w.__film?.frame !== undefined) shown.add(w.__film.frame);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    await wait(2500);
    document.getElementById("say")!.textContent = f.id;
    await fetch("/__look", { method: "POST", body: JSON.stringify({ name: `F ${f.id}` }) });
    await wait(1500);
    on = false;
    say({ film: f.id, came: Math.round(performance.now() - t0), shown: Math.round(shown.size / 4), drawn: Math.round(drawn / 4), late: `${late} of ${drawn}`, every: w.__film?.step });
  }
  say(failed ? { error: `her film: ${failed}` } : { through: FILMS.length });
};
void run();
