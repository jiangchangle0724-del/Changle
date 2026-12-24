import { Check, Disc3, ListPlus, Play as PlayIcon, Plus, SkipForward } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { themeBy } from "../../data/ourThemes";
import { REC } from "../../data/records";
import { sfx } from "../../lib/sfx";
import { useFrame } from "../../online/NetFrame";
import { useWatching } from "../../online/players";
import { useRoom } from "../../online/RoomContext";
import { OURS_SONGS } from "../../shared/ours";
import { MAX_SEATS, type SeatView, type TuneView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Buddy } from "./Buzzers";
import { sleeveSlide } from "./deckSound";
import type { Found } from "./find";
import { boxOf, type From } from "./flight";
import { Rules } from "./Gather";
import type { Look } from "./looks";
import { cutsOfTable, OurDisc } from "./OurDisc";
import { Picker } from "./Pick";
import { Question } from "./Question";
import { TuneAction, TuneActionHost } from "./ShellActions";
import { someOf } from "./whose";

/**
 * 一人一首 at a table of phones: everyone finds a song on their own phone and sneaks it in; then the record they're
 * making fills up, a stretch for each, and whoever is still looking can be seen. The host puts it on.
 */
export function NetGather({ v, looks, people, onGone, onPicking }: { v: TuneView; looks: Map<string, Look>; people: SeatView[]; onGone: (from: From) => void; /** finding a song now, or looking on */ onPicking: (on: boolean) => void }) {
  const { me, isHost, g, nameOf, room } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const watching = useWatching();
  const frame = useFrame();
  const o = v.ours!;
  const theme = themeBy(o.theme);
  const inGame = !watching && people.some((s) => s.id === me);
  const given = o.mine.length;
  /** one of theirs to change for another; and whether they've said that's all */
  const [swap, setSwap] = useState<number | null>(null);
  const [enough, setEnough] = useState(false);
  const at = !inGame ? null : (swap ?? (!enough && given < o.each ? given : null));
  const picking = at !== null;
  useEffect(() => onPicking(picking), [picking, onPicking]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [picking]);
  const [foot, setFoot] = useState<HTMLDivElement | null>(null);
  const gel = { ["--gel" as string]: REC.ours.gel } as CSSProperties;

  // the record goes on, on every phone at once: from here over to the player
  const disc = useRef<HTMLDivElement>(null);
  const gone = useRef(onGone);
  gone.current = onGone;
  useLayoutEffect(() => {
    const came = performance.now();
    return () => {
      if (performance.now() - came < 250) return;
      gone.current({ deck: null, disc: boxOf(disc.current) });
      sleeveSlide();
    };
  }, []);

  if (picking) {
    const put = (f: Found) => {
      g("put", f.row ? { i: at, row: f.row } : { i: at, id: f.id });
      sleeveSlide();
      setSwap(null);
    };
    const others = o.mine.filter((_, i) => i !== at).map((s) => s.id);
    return (
      <div className="ng" style={gel}>
        <TuneActionHost.Provider value={foot}>
          <Picker
            key={at}
            ask={
              <>
                {looks.get(me) && <Buddy look={looks.get(me)!} className="pk-me" />}
                <span>
                  <Question theme={theme} of={null} zh={zh} />
                  <em className="tabular">
                    {o.each > 1 && (zh ? `第 ${at + 1} 首，共 ${o.each} 首 · ` : `${at + 1} of ${o.each} · `)}
                    {zh ? "别让旁边的人看见" : "Don't let anyone see"}
                  </em>
                </span>
              </>
            }
            theme={theme}
            taken={swap === null ? others : o.mine.map((s) => s.id)}
            onPut={put}
            Act={TuneAction}
            other={
              <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={() => (swap === null ? setEnough(true) : setSwap(null))}>
                <SkipForward size={18} aria-hidden="true" />
                {swap !== null ? (zh ? "还是原来那首" : "Keep the one I had") : given ? (zh ? "就这些" : "That's all") : zh ? "先不放" : "Not now"}
              </button>
            }
          />
          <div className="nt-acts is-end nt-pick" ref={setFoot} />
        </TuneActionHost.Provider>
      </div>
    );
  }

  const count = (s: SeatView) => o.count[s.id] ?? 0;
  const all = people.reduce((n, s) => n + count(s), 0);
  const missing = people.filter((s) => count(s) < o.each && s.id !== me);
  const waiting = missing.length > 0 || (inGame && given < o.each);
  const can = o.songs >= OURS_SONGS;
  const host = nameOf(room?.host);
  return (
    <div className="ng" style={gel}>
      <div className={`ga is-net ${people.length > 9 ? "is-many" : ""}`}>
        <h2 className="ga-ask">
          <Question theme={theme} of={zh ? undefined : null} zh={zh} />
        </h2>
        <OurDisc cuts={cutsOfTable(people, looks, o)} n={all} of={people.length * o.each} zh={zh} discRef={disc} />
        <ul className="ga-who">
          {people.map((s, i) => {
            const n = count(s);
            const full = n >= o.each;
            return (
              <li key={s.id} className={`${n ? "is-in" : ""} ${s.on ? "" : "is-away"}`} style={{ ["--tc" as string]: looks.get(s.id)?.color } as CSSProperties}>
                <Buddy look={looks.get(s.id)!} mood={n ? "up" : "easy"} i={i} />
                <i className="ga-mark tabular" key={n} aria-hidden="true">
                  {full ? <Check strokeWidth={3.4} /> : n ? `${n}/${o.each}` : <span />}
                </i>
                <small>{s.id === me ? (zh ? "你" : "You") : s.name}</small>
                <span className="ui-visually-hidden">{full ? (zh ? "，放好了" : ", in") : zh ? "，还没放好" : ", still looking"}</span>
              </li>
            );
          })}
          {people.length < MAX_SEATS && (
            <li className="ga-more">
              <button type="button" onClick={frame.openInvite}>
                <i>
                  <Plus aria-hidden="true" />
                </i>
                <small>{zh ? "叫人" : "Invite"}</small>
              </button>
            </li>
          )}
        </ul>
        <p className="ga-lead" role="status" aria-live="polite">
          {!waiting ? (isHost ? (zh ? "都放好了，开始放吧" : "Everyone's in. Put it on") : zh ? `都放好了，等 ${host} 开始放` : `Everyone's in. ${host} puts it on`) : missing.length ? (zh ? `还在挑：${someOf(missing.map((s) => s.name), zh)}` : `Still looking: ${someOf(missing.map((s) => s.name), zh)}`) : zh ? "就差你了" : "Only yours to go"}
        </p>
        {inGame && (
          <div className="ga-mine">
            {o.mine.map((_, i) => (
              // (not which song it is: the phone lies there for anyone to read)
              <button
                key={i}
                type="button"
                className="hw-pill"
                onClick={() => {
                  sfx.tick(0.9);
                  setSwap(i);
                }}
              >
                <Disc3 size={17} aria-hidden="true" />
                <span>{o.each > 1 ? (zh ? `第 ${i + 1} 首` : `No. ${i + 1}`) : zh ? "你的放好了" : "Yours is in"}</span>
                <em>{o.each > 1 && zh ? "换" : zh ? "换一首" : "Change"}</em>
              </button>
            ))}
            {given < o.each && (
              <button type="button" className="hw-pill" onClick={() => setEnough(false)}>
                <ListPlus size={18} aria-hidden="true" />
                <span>{given ? (zh ? "再放一首" : "One more") : zh ? "放一首" : "Put one in"}</span>
              </button>
            )}
          </div>
        )}
        <Rules zh={zh} net race={!v.quiz} />
      </div>
      {isHost && (
        <div className="nt-acts is-end is-host">
          <button type="button" className="btn btn-ghost btn-lg btn-block" onClick={() => g("shelf")}>
            {zh ? "换张唱片" : "Other record"}
          </button>
          <button type="button" className={`btn btn-lg btn-block ${waiting ? "btn-ghost" : "btn-primary"}`} disabled={!can} onClick={() => g("go")}>
            <PlayIcon size={18} aria-hidden="true" />
            {waiting && can ? (zh ? "不等了，开始放" : "Start without them") : zh ? "开始放" : "Play it"}
          </button>
        </div>
      )}
    </div>
  );
}
