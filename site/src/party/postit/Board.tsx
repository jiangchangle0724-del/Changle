import { Bell, Ellipsis, RotateCw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { QUESTION, type Question } from "../../data/postitQuestions";
import type { T } from "../../i18n";
import { play, reduced } from "../../lib/motion";
import { afterTap, Tick } from "../../lib/tick";
import { useBackCloses } from "../../router";
import { paperHex, paperRgb, type PaperColor } from "./art";
import { covered, other, type Duel, type Said, type Side } from "./duel";
import { BUZZ, buzz, paper as sound, tick } from "./feel";
import { NoteCard, NoteSays, Who } from "./notes";
import { Mats } from "./paper/mats";
import "./board.css";

export type Seat = { name: string; color: number; paper: PaperColor };

/** What the asked one can say, each on paper of its own. */
const SAYS = { yes: { paper: "lime", t: { zh: "是", en: "Yes" } }, no: { paper: "peach", t: { zh: "不是", en: "No" } } } as const satisfies Record<string, { paper: PaperColor; t: T }>;
/** how long an answer lies in front of whoever asked, before it's their turn to answer */
const LIES_MS = 820;
const FLIES_MS = 460;
/** a finger that comes down twice: nothing that has only just turned up is pressed */
const FRESH_MS = 320;

/** Something on its way across the table: an answer, or a question card. */
type Flight = { yes?: boolean; card?: Question; from: Spot; to: Spot };
/** a middle on the table, how wide, and which way up it is */
type Spot = { x: number; y: number; w: number; turn: number };

/** The phone lies between two people: a half each, turned to them. Whoever is asked taps the answer, and hands it across. */
export function Board({
  d,
  seats,
  range,
  offered,
  zh,
  facing,
  paused,
  onPush,
  onAside,
  onAnswer,
  onGot,
  onMend,
  onMenu,
}: {
  d: Duel;
  seats: [Seat, Seat];
  /** what kind of thing the two words are (the deck's name) */
  range: string;
  /** a question for whoever is asking */
  offered?: Question;
  zh: boolean;
  /** the far half is turned to the one across; or both to whoever holds the phone */
  facing: boolean;
  /** the round button's sheet is up */
  paused: boolean;
  onPush: (q: string) => void;
  onAside: (q: string) => void;
  onAnswer: (yes: boolean) => void;
  onGot: () => void;
  onMend: (s: Side) => void;
  onMenu: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const halves = useRef<[HTMLElement | null, HTMLElement | null]>([null, null]);
  const mats = useRef<Mats | null>(null);
  const [live, setLive] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  // a phone lying on its side between them: the same table, turned with it
  const lying = facing && box.w > box.h;
  const [w, h] = lying ? [box.h, box.w] : [box.w, box.h];
  const beside = !facing && box.w > box.h;
  useBackCloses(!paused, onMenu);
  // two sheets laid down, one after the other
  useEffect(() => {
    sound.slide(1);
    const id = window.setTimeout(() => (sound.slide(-1), sound.stick(), buzz(BUZZ.tick)), 260);
    return () => window.clearTimeout(id);
  }, []);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [near, far] = [seats[0].paper, seats[1].paper];
  useLayoutEffect(() => {
    const at = holder.current;
    if (!at || /[?&]paper=flat\b/.test(location.href)) return;
    const canvas = document.createElement("canvas");
    at.append(canvas);
    const m = Mats.on(canvas, [paperRgb(near), paperRgb(far)], reduced());
    if (!m) {
      canvas.remove();
      return;
    }
    mats.current = m;
    m.come();
    setLive(true);
    return () => {
      mats.current = null;
      m.end();
      canvas.remove();
    };
  }, [near, far]);
  useLayoutEffect(() => {
    if (w) mats.current?.lay({ w, h, band: table.current?.querySelector<HTMLElement>(".pi-band")?.[beside ? "offsetWidth" : "offsetHeight"] ?? 0, beside, facing });
  }, [w, h, beside, facing, live]);

  // ---- things that go across the table
  const [flight, setFlight] = useState<Flight | null>(null);
  const flying = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const since = useRef(performance.now());
  /** Where something on a half is, on the table. */
  const spot = useCallback(
    (el: HTMLElement, side: Side): Spot => {
      const half = halves.current[side]!;
      let [x, y] = [el.offsetWidth / 2, el.offsetHeight / 2];
      for (let at: HTMLElement | null = el; at && at !== half; at = at.offsetParent as HTMLElement | null) [x, y] = [x + at.offsetLeft, y + at.offsetTop];
      const turn = side === 1 && facing ? 180 : 0;
      return turn ? { x: half.offsetLeft + half.offsetWidth - x, y: half.offsetTop + half.offsetHeight - y, w: el.offsetWidth, turn } : { x: half.offsetLeft + x, y: half.offsetTop + y, w: el.offsetWidth, turn };
    },
    [facing],
  );
  /** The middle of a half, for what lands on it. */
  const middle = (side: Side): Spot => {
    const half = halves.current[side]!;
    return { x: half.offsetLeft + half.offsetWidth / 2, y: half.offsetTop + half.offsetHeight / 2, w: Math.min(half.offsetWidth * 0.52, half.offsetHeight * 0.66, 210), turn: side === 1 && facing ? 180 : 0 };
  };
  const send = (f: Flight, landed: () => void, then: () => void, lies: number) => {
    setFlight(f);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        landed();
        timer.current = window.setTimeout(() => {
          setFlight(null);
          since.current = performance.now();
          then();
        }, lies);
      },
      reduced() ? 60 : FLIES_MS,
    );
  };
  useLayoutEffect(() => () => window.clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    const el = flying.current;
    if (!flight || !el) return;
    const { from, to } = flight;
    // the long way round is the way a hand turns it
    const at = (x: number, y: number, turn: number, k: number, tilt = 0) => `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${turn + tilt}deg) scale(${k})`;
    const [mx, my] = [(from.x + to.x) / 2 + (facing ? Math.min(46, w * 0.12) : 0), (from.y + to.y) / 2];
    el.style.transform = at(to.x, to.y, to.turn, 1, -4);
    play(
      el,
      [
        { transform: at(from.x, from.y, from.turn, from.w / to.w), easing: "cubic-bezier(0.3, 0, 0.5, 1)" },
        { transform: at(mx, my, from.turn + (facing ? 96 : 0), 1.22, 6), offset: 0.52, easing: "cubic-bezier(0.5, 0, 0.8, 0.6)" },
        { transform: at(to.x, to.y, from.turn + (facing ? 180 : 0), 1.06, -4), offset: 0.88, easing: "ease-out" },
        { transform: at(to.x, to.y, from.turn + (facing ? 180 : 0), 1, -4) },
      ],
      { duration: FLIES_MS + 70 },
    );
  }, [flight, facing, w]);

  const busy = !!flight;
  /** may this be pressed? */
  const now = () => !busy && performance.now() - since.current > FRESH_MS;
  const asked = other(d.asks);
  const say = (yes: boolean, el: HTMLElement) => {
    if (!now()) return;
    tick();
    sound.slide(1);
    send(
      { yes, from: spot(el, asked), to: middle(d.asks) },
      () => {
        mats.current?.slap(d.asks);
        (yes ? sound.yes : sound.no)();
        buzz(yes ? BUZZ.ok : BUZZ.no);
      },
      () => onAnswer(yes),
      LIES_MS,
    );
  };
  const push = (q: Question, el: HTMLElement) => {
    if (!now()) return;
    tick();
    sound.slide(-1);
    send(
      { card: q, from: spot(el, d.asks), to: { ...middle(asked), w: Math.min(w * 0.7, 260) } },
      () => {
        mats.current?.slap(asked);
        sound.stick();
        buzz(BUZZ.tick);
      },
      () => onPush(q.id),
      120,
    );
  };

  const half = (side: Side) => {
    const s = seats[side];
    const asks = d.asks === side;
    const common = { zh, busy };
    return (
      <section key={side} className={`pi-half ${side ? "is-far" : "is-near"} ${asks ? "is-asking" : "is-asked"}`} style={{ "--paper": paperHex(s.paper) } as CSSProperties} aria-label={s.name} ref={(el) => void (halves.current[side] = el)}>
        <header className="pi-half-top">
          <strong>{s.name}</strong>
          <span className="pi-half-range">{range}</span>
          {d.wins[0] + d.wins[1] > 0 && (
            <span className="pi-half-wins tabular" aria-label={zh ? `${d.wins[side]} 分` : `${d.wins[side]} points`}>
              {d.wins[side]}
            </span>
          )}
        </header>
        {asks ? (
          <Asking
            {...common}
            seat={s}
            said={d.said[side]}
            hint={covered(d.words[side], zh, d.hints)}
            offered={d.card ? undefined : offered}
            pushed={d.card ? QUESTION.get(d.card) : undefined}
            onPush={push}
            onAside={(q) => {
              if (!now()) return;
              tick();
              sound.flip();
              onAside(q.id);
            }}
          />
        ) : (
          <Asked {...common} by={seats[other(side)].name} card={d.card ? QUESTION.get(d.card) : undefined} said={d.said[side]} onSay={say} onGot={() => {
            if (!now()) return;
            sound.got(3);
            buzz(BUZZ.ok);
            onGot();
          }} onMend={() => (tick(), sound.flip(), onMend(side))} />
        )}
      </section>
    );
  };

  const flies = flight && (flight.card ? { paper: "lemon" as PaperColor, t: flight.card.t } : SAYS[flight.yes ? "yes" : "no"]);
  return (
    <div className={`pi-board ${live ? "is-live" : ""} ${facing ? "is-facing" : ""} ${beside ? "is-beside" : ""} ${busy ? "is-busy" : ""}`} ref={root}>
      <div className={`pi-board-table ${lying ? "is-lying" : ""}`} style={{ width: w || undefined, height: h || undefined }} ref={table}>
        <div className="pi-board-mats" ref={holder} aria-hidden="true" />
        {half(1)}
        <div className="pi-band">
          <button type="button" className="pi-band-more" aria-haspopup="dialog" aria-label={zh ? "停一下" : "Pause"} onClick={() => (tick(), afterTap(onMenu))}>
            <Ellipsis aria-hidden="true" />
            <Tick />
          </button>
        </div>
        {half(0)}
        {flies && (
          <span className={`pi-fly ${flight.card ? "is-card" : ""}`} style={{ width: flight.to.w }} ref={flying} aria-hidden="true">
            {flight.card ? (
              <span className="pi-offer-paper">{zh ? flies.t.zh : flies.t.en}</span>
            ) : (
              <NoteCard paper={flies.paper}>
                <NoteSays note={flies.t} zh={zh} />
              </NoteCard>
            )}
          </span>
        )}
        <p className="ui-visually-hidden" role="status">
          {flight && flight.card === undefined ? `${seats[d.asks].name}: ${zh ? (flight.yes ? "是" : "不是") : flight.yes ? "yes" : "no"}` : ""}
        </p>
      </div>
    </div>
  );
}

/** Their turn to ask: out loud, or with the card they are offered. */
function Asking({ seat, said, hint, offered, pushed, zh, busy, onPush, onAside }: { seat: Seat; said: Said[]; hint: string; offered?: Question; pushed?: Question; zh: boolean; busy: boolean; onPush: (q: Question, el: HTMLElement) => void; onAside: (q: Question) => void }) {
  const card = useRef<HTMLButtonElement>(null);
  return (
    <>
      <div className="pi-ask">
        <Who color={seat.color} paper={seat.paper} className="pi-ask-who">
          <NoteSays note={null} zh={zh} />
        </Who>
        <div className="pi-ask-says">
          <p className="pi-ask-you">{zh ? "你来问" : "You ask"}</p>
          {hint ? <Covered says={hint} /> : <small>{pushed ? (zh ? "等对面回答" : "Wait for the answer") : zh ? "问一个是非题" : "A yes or no question"}</small>}
        </div>
      </div>
      {offered && (
        <div className="pi-offer">
          <button type="button" className="pi-offer-card" ref={card} disabled={busy} onClick={(e) => onPush(offered, e.currentTarget)}>
            <span className="pi-offer-paper" key={offered.id}>
              {zh ? offered.t.zh : offered.t.en}
            </span>
            <Tick />
          </button>
          <button type="button" className="pi-offer-other" aria-label={zh ? "换一个问题" : "Another question"} disabled={busy} onClick={() => onAside(offered)}>
            <RotateCw aria-hidden="true" />
            <Tick />
          </button>
        </div>
      )}
      <Trail said={said} zh={zh} />
    </>
  );
}

/** The other one is asking: they know the word, and tap what it is. */
function Asked({ by, card, said, zh, onSay, onGot, onMend }: { by: string; card?: Question; said: Said[]; zh: boolean; busy: boolean; onSay: (yes: boolean, el: HTMLElement) => void; onGot: () => void; onMend: () => void }) {
  return (
    <>
      {card ? (
        <p className="pi-asked-card">{zh ? card.t.zh : card.t.en}</p>
      ) : (
        <p className="pi-asked-by">
          {zh ? `${by}${/[a-z0-9]$/i.test(by) ? " " : ""}问你，点一个` : `${by} asks. Tap one`}
        </p>
      )}
      <div className="pi-says">
        {([true, false] as const).map((yes) => {
          const x = SAYS[yes ? "yes" : "no"];
          return (
            <button key={String(yes)} type="button" className={`pi-say ${yes ? "is-yes" : "is-no"}`} onClick={(e) => onSay(yes, e.currentTarget)}>
              <NoteCard paper={x.paper}>
                <NoteSays note={x.t} zh={zh} />
              </NoteCard>
              <Tick />
            </button>
          );
        })}
      </div>
      <div className="pi-asked-foot">
        <button type="button" className="pi-got" onClick={onGot}>
          <Bell size={20} strokeWidth={2.6} aria-hidden="true" />
          {zh ? "猜中了！" : "Got it right!"}
          <Tick />
        </button>
        {said.length > 0 && <Trail said={said.slice(-1)} zh={zh} onMend={onMend} />}
      </div>
    </>
  );
}

/** What they have been told so far. The last one can be turned round, if it was tapped by mistake. */
function Trail({ said, zh, onMend }: { said: Said[]; zh: boolean; onMend?: () => void }) {
  if (!said.length) return <span className="pi-trail" />;
  const row = said.map((x, i) => {
    const q = x.q ? QUESTION.get(x.q) : undefined;
    const t = q ? (x.yes ? q.yes : q.no) : undefined;
    return { i, yes: x.yes, says: t ? (zh ? t.zh : t.en) : "" };
  });
  return (
    <ul className="pi-trail" aria-label={zh ? "问到的" : "Known so far"}>
      {row.reverse().map((x) => {
        const inside = x.says || (x.yes ? "✓" : "×");
        const name = x.says || (x.yes ? (zh ? "是" : "Yes") : zh ? "不是" : "No");
        return (
          <li key={x.i} className={`${x.yes ? "is-yes" : "is-no"} ${x.says ? "" : "is-mark"}`} style={{ "--paper": paperHex(SAYS[x.yes ? "yes" : "no"].paper) } as CSSProperties}>
            {onMend ? (
              <button type="button" aria-label={zh ? `刚才的回答：${name}。点错了就点一下改过来` : `Last answer: ${name}. Tap to change it`} onClick={onMend}>
                {inside}
                <Tick />
              </button>
            ) : (
              <span aria-label={name}>{inside}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A word with its letters covered: as many little squares. */
function Covered({ says }: { says: string }) {
  const parts = says.split(" ");
  return (
    // (the longest of them has to fit across)
    <span className="pi-covered" style={{ "--n": Math.max(4, ...parts.map((x) => [...x].length)) } as CSSProperties}>
      {parts.map((part, i) => (
        <span key={i}>{[...part].map((c, k) => (c === "□" ? <i key={k} /> : <b key={k}>{c}</b>))}</span>
      ))}
    </span>
  );
}
