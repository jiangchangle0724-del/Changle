import { useEffect, useRef, useState, type ReactNode } from "react";
import { EXTRA, PAPER } from "../../data/dramaPaper";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { haptic } from "../../lib/sfx";
import { useRoomEvent } from "../../online/RoomContext";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { frontPage, storyOf } from "./frontPage";
import { speak } from "./narrator";
import { Backdrop, dressOf, stageOf, type Actor } from "./parts";
import { ActorFigure } from "./Puppet";
import { dramaSfx } from "./sound";
import { Words } from "./Words";
import "./paper.css";

/*
 * 客厅日报 (Dec 22): the act is hardly over and it's on the front page. The paper spins in over the stage as
 * papers did in old films, with the headline, a photograph (the culprit, or whoever was wrongly accused, or
 * the best of the act, in costume) and what the critic thought. Loaded when the first one comes out.
 *
 * On a phone it stays until it's tapped: it folds up into the corner of the stage, and comes back from there.
 * The big screen has the stage back after a while, or as soon as somebody throws something at it.
 */

/** On the big screen: how long it's up (ms), and the least it's up when roses and tomatoes come flying. */
const UP_MS = 8400;
const READ_MS = 2600;

/**
 * `table`: who's at it (each table's paper has its own run of jokes); `sound`: this screen plays the show;
 * `voice`: and reads it out, like a newsboy; `big`: on the big screen.
 */
export default function Paper({ v, table, actors, nameOf, sound, voice, big = false }: { v: DramaView; table: string; actors: Actor[]; nameOf: (pid: string) => string; sound: boolean; voice: boolean; big?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  // (as it was when it went to press: what's thrown at the bows is tomorrow's news)
  const [page] = useState(() => {
    const s = storyOf(v);
    return s && frontPage(s, table, nameOf);
  });
  const [away, setAway] = useState(false);
  const tx = (x: T) => (zh ? x.zh : x.en);
  useEffect(() => {
    if (!page) return;
    if (sound && !reduced()) dramaSfx.paper();
    const slap = big ? 0 : window.setTimeout(() => haptic(18), reduced() ? 0 : 560);
    // (after whatever the narrator is still saying)
    const id = voice ? window.setTimeout(() => speak(`${tx(EXTRA)} ${tx(page.head)}`, lang, true), reduced() ? 0 : 700) : 0;
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(slap);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!page) return null;
  const fold = () => {
    if (big) return;
    dramaSfx.fold();
    setAway(!away);
  };
  const who = actors.find((a) => a.pid === page.pid);
  const full = Math.round(page.stars);
  const head = tx(page.head);
  // (as much as two lines hold: Chinese by the character, English by about half of one)
  const long = zh ? Array.from(head).length : head.length / 2;
  const paper = (
    <article className={`dm-paper ${big ? "is-big" : ""} ${away ? "is-away" : ""}`} aria-label={tx(PAPER)} aria-hidden={away} onClick={fold}>
      <header>
        <strong>{tx(PAPER)}</strong>
        <span>{zh ? `第 ${v.round} 幕 · 号外` : `Act ${v.round} · Extra`}</span>
      </header>
      <h3 data-size={long <= 11 ? "lg" : long <= 20 ? "md" : "sm"}>
        <span>
          <Words text={head} />
        </span>
      </h3>
      <div className="dm-paper-main">
        <figure>
          <div className="dm-paper-photo">
            <Backdrop {...stageOf(v)}>
              {who && (
                <span className="dm-paper-who">
                  <ActorFigure seat={who.seat} role={dressOf(v) ?? who.dress ?? who.role} palace={who.palace ?? stageOf(v).kind === "palace"} mood={page.mood} />
                  {/* (as papers do with a suspect, whose name is in the headline) */}
                  {page.barred && <i aria-hidden="true" />}
                </span>
              )}
            </Backdrop>
          </div>
          <figcaption>{tx(page.caption)}</figcaption>
        </figure>
        <div className="dm-paper-says">
          <blockquote>
            <Words text={tx(page.quote)} />
          </blockquote>
          <p>
            <span>
              {zh && <span className="dm-paper-by">影评人 </span>}
              {tx(page.critic)}
            </span>
            {page.stars > 0 && (
              <span className="dm-paper-stars" role="img" aria-label={zh ? `${page.stars} 星` : `${page.stars} stars`}>
                {"★".repeat(full)}
                {"☆".repeat(5 - full)}
              </span>
            )}
          </p>
        </div>
      </div>
      <footer>{tx(page.filler)}</footer>
      {!big && <button type="button" className="dm-paper-ear" tabIndex={away ? -1 : 0} aria-label={zh ? "收起报纸" : "Fold the paper away"} />}
    </article>
  );
  if (big) return <OnTheBigScreen done={away} onDone={() => setAway(true)}>{paper}</OnTheBigScreen>;
  return (
    <>
      {paper}
      <button type="button" className={`dm-paper-back ${away ? "is-on" : ""}`} onClick={fold} tabIndex={away ? 0 : -1} aria-hidden={!away} aria-label={zh ? "再看看报纸" : "See the paper again"}>
        <i aria-hidden="true" />
      </button>
    </>
  );
}

/** Up long enough to be read, then off it goes: by itself, or with the first rose or tomato of the bows. */
function OnTheBigScreen({ done, onDone, children }: { done: boolean; onDone: () => void; children: ReactNode }) {
  const since = useRef(performance.now());
  const soon = useRef(0);
  const leave = useRef(onDone);
  leave.current = onDone;
  useEffect(() => {
    const id = window.setTimeout(() => leave.current(), UP_MS);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(soon.current);
    };
  }, []);
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "toss" || done || soon.current) return;
    soon.current = window.setTimeout(() => leave.current(), Math.max(60, READ_MS - (performance.now() - since.current)));
  });
  return children;
}
