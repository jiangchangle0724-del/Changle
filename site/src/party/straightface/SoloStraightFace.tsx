/**
 * 一个人当裁判 · Be the judge: 一本正经 for one. A word goes up; three people who swear they know it each say what it
 * is, and only one of them has it in the dictionary. Tap the one you believe, bring the gavel down, and the books open
 * as they do at a table. Five words, about two minutes; the first five of a day are the same for everyone
 * (soloDeal.ts), and a friend can be sent them, with how many you got to beat. At the end, the dictionary has an entry on you.
 */
import { Check, Gavel, Users, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { GameShell } from "../../games/GameShell";
import { GAME_BY_ID } from "../../games/registry";
import { reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { track } from "../../lib/track";
import type { Lang } from "../../i18n";
import { fetchFaces, Guest } from "../../online/table/Guest";
import { RoundFace } from "../../online/table/RoundFace";
import { SEAT_COLORS, type Hat } from "../../shared/looks";
import { mulberry32 } from "../../shared/straightface/rng";
import { useStore } from "../../store";
import { Entry, headword } from "./Entry";
import { markSeen, seenCards } from "./feedback";
import { inTwo } from "./fit";
import { useConfetti } from "./parts";
import { useSay } from "./say";
import { DictionaryPicture, warmPicture } from "./share";
import { BookShow } from "./Show";
import { fiveMore, printOf, soloCards, todays } from "./soloDeal";
import { SoloHello, THREE } from "./SoloHello";
import { addressFor, askedFor, dayOf, runAfter, runDue, SELVES, WORDS, type Dare, type DayPack, type Hearing, type Run } from "./soloRules";
import { cue } from "./sounds";
import { GavelDown, OverAll } from "./Stage";
import { S } from "./text";
import { CAST, THING, warmSolo, warmVerdict } from "./things";
import { tonight } from "./tonight";
import { useFromTheTop } from "./fromTheTop";
import { Worn, type Who } from "./who";
import { Words } from "./Words";
import "../../styles/party.css";
import "./straightface.css";
import "./night.css";
import "./short.css";
import "./solo.css";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

const YOU = 7;

/** Somebody made of 骰子团子, for the pieces that take a person: their face in a round of their own colour. */
const person = (id: string, name: string, c: number, hat?: Hat): Who => ({
  id,
  name,
  color: SEAT_COLORS[c],
  face: (size, bare) => (
    <RoundFace c={c} size={size}>
      <Guest c={c} hat={bare ? undefined : hat} />
    </RoundFace>
  ),
});

/** where a phone keeps how the day's five went: those, and a pack's */
const keptAs = (pack?: DayPack) => `changle.sf.day${pack ? `.${pack}` : ""}`;
type Kept = { day: number; lang: string; right: number };
/** How today's five went on this phone, if they have been played. */
function playedToday(lang: string, pack?: DayPack): number | null {
  try {
    const k = JSON.parse(localStorage.getItem(keptAs(pack)) ?? "null") as Kept | null;
    return k?.day === dayOf(new Date()) && k.lang === lang && typeof k.right === "number" ? k.right : null;
  } catch {
    return null;
  }
}
function keepToday(day: number, lang: string, right: number, pack?: DayPack) {
  try {
    // (a friend's five may be older than the last ones played here)
    if (((JSON.parse(localStorage.getItem(keptAs(pack)) ?? "null") as Kept | null)?.day ?? 0) > day) return;
    localStorage.setItem(keptAs(pack), JSON.stringify({ day, lang, right } satisfies Kept));
  } catch {
    /* private mode: tomorrow's are new anyway */
  }
}

/** where it keeps the days in a row */
const RUN = "changle.sf.run";
function theRun(): Run | null {
  try {
    const r = JSON.parse(localStorage.getItem(RUN) ?? "null") as Run | null;
    return r && Number.isInteger(r.day) && r.days > 0 ? r : null;
  } catch {
    return null;
  }
}
/** Five have been judged today: which day in a row that makes. */
function keepRun(): number {
  const run = runAfter(theRun(), dayOf(new Date()));
  try {
    localStorage.setItem(RUN, JSON.stringify(run));
  } catch {
    /* private mode */
  }
  return run.days;
}

/** Which five it begins with: `daily`, the same for whoever comes by the same link (the day's, or a friend's: `dare`), or five others, when those have been played here (`had`: how many were right) or the link names words of its own. */
type Plan = { had: number | null; dare: Dare | null; daily: boolean };
function plan(first: string, lang: Lang): Plan {
  const { pack, ids, dare: sent } = askedFor(first);
  const had = playedToday(lang, pack);
  // (in the other language they are other words: then it is the day's, and nobody to beat)
  const dare = sent?.lang === lang ? sent : null;
  const played = had !== null && (!dare || dare.day === dayOf(new Date()));
  return { had, dare, daily: !played && !ids.length };
}

/** How long a syllable takes, in ms: a Chinese character is one, an English letter a third of one. */
const PACE = { zh: 58, en: 21 };

type Phase = "hello" | "hear" | "show" | "meaning" | "end";

export function SoloStraightFace({ first = "", onBack, onMore }: { /** what a link asks for, after its ?c=solo_ (soloRules.ts askedFor): words to start with, a pack's (Vancouver's, the New Year's), or a friend's five */ first?: string; onBack: () => void; /** friends have come: the game's own card */ onMore: () => void }) {
  const { lang } = useStore();
  const say = useSay();
  const game = GAME_BY_ID.straightface;
  const { burst, layer } = useConfetti();
  const three = useMemo(() => THREE.map((w, i) => person(`w${i}`, w.name[lang], w.c, w.hat)), [lang]);
  const you = useMemo(() => person("you", say(S.soloMe), YOU), [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const [phase, setPhase] = useState<Phase>("hello");
  const { pack, ids } = useMemo(() => askedFor(first), [first]);
  const [{ had, dare, daily }, setPlan] = useState(() => plan(first, lang));
  /** which day in a row it is: the first page asks for it, the last one counts it */
  const [days, setDays] = useState(() => runDue(theRun(), dayOf(new Date())));
  // (the words come while somebody is reading the first page; whoever is quicker begins as soon as they are here)
  const [five, setFive] = useState<Hearing[]>([]);
  const [eager, setEager] = useState(false);
  const [lost, setLost] = useState(false);
  const dealing = useRef(0);
  /** the day they are the five of: midnight may come while they are being judged, and a friend's may be yesterday's */
  const day = useRef(0);
  const deal = async ({ had, dare, daily }: Plan, ids: string[] = []): Promise<Hearing[] | null> => {
    const mine = ++dealing.current;
    setLost(false);
    try {
      const cards = await soloCards(lang);
      if (dealing.current !== mine) return null;
      const of = (day: number) => todays(cards, lang, day, pack);
      if (daily && dare) {
        const five = of(dare.day);
        day.current = dare.day;
        if (printOf(five) === dare.print) return five;
        // (the cards have changed since it was sent)
        daily = had === null;
        setPlan({ had, dare: null, daily });
      }
      day.current = dayOf(new Date());
      return daily ? of(day.current) : fiveMore(cards, seenCards(), mulberry32((Math.random() * 2 ** 32) >>> 0), ids, tonight());
    } catch {
      if (dealing.current === mine) setLost(true);
      return null;
    }
  };
  const [n, setN] = useState(0);
  const [verdicts, setVerdicts] = useState<boolean[]>([]);
  const [pick, setPick] = useState<number | null>(null);
  const [gavel, setGavel] = useState(false);
  /** who is speaking, and how far they have got; 3: they have all had their say */
  const [at, setAt] = useState({ who: -1, letters: 0 });
  const heard = at.who > 2;
  const now: Hearing | undefined = five[n];
  const claims: readonly { says: string; honest: boolean }[] = now?.claims ?? [];
  const honest = claims.findIndex((c) => c.honest);
  const right = verdicts.filter(Boolean).length;
  /** the friend whose five these are */
  const beat = daily ? dare : null;

  useFromTheTop(`${phase}-${n}`);
  // (after the app has given it the game's: App.tsx)
  const page = say(S.soloPage);
  useEffect(() => {
    let was = "";
    const t = window.setTimeout(() => ((was = document.title), (document.title = page)));
    return () => {
      window.clearTimeout(t);
      if (was && document.title === page) document.title = was;
    };
  }, [page]);
  // (on a slow line the words go first, and the pictures after them)
  const here = five.length > 0;
  useEffect(() => {
    if (!here) return;
    warmSolo();
    fetchFaces();
  }, [here]);
  // (and another language has other words)
  useEffect(() => {
    const begins = plan(first, lang);
    setPlan(begins);
    setFive([]);
    setEager(false);
    void deal(begins, ids).then((dealt) => dealt && setFive(dealt));
    setN(0);
    setVerdicts([]);
    setPick(null);
    setGavel(false);
    setPhase("hello");
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // how many letters go beside somebody before their line is in two (solo.css has the same sums)
  const stand = useRef<HTMLOListElement>(null);
  const [room, setRoom] = useState(12);
  useLayoutEffect(() => {
    const el = stand.current;
    if (!el) return;
    const measure = () => {
      const says = el.querySelector(".solo-says");
      if (says) setRoom((el.clientWidth - (says.previousElementSibling as HTMLElement).offsetWidth - 48) / parseFloat(getComputedStyle(says).fontSize));
    };
    measure();
    const eye = new ResizeObserver(measure);
    eye.observe(el);
    return () => eye.disconnect();
  }, [phase]);

  // a long word with a long meaning on a short phone: all of it closer together, twice if need be, before anybody has to scroll
  const [close, setClose] = useState(0);
  useLayoutEffect(() => setClose(0), [phase, n, lang]);
  useLayoutEffect(() => {
    if ((phase === "hear" || phase === "meaning") && close < 2 && document.documentElement.scrollHeight > window.innerHeight + 1) setClose(close + 1);
  }, [phase, n, lang, close, room]);

  // one after another they say what it is
  const timers = useRef<number[]>([]);
  const hush = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => {
    if (phase !== "hear") return;
    if (reduced()) {
      setAt({ who: 3, letters: 0 });
      return;
    }
    setAt({ who: -1, letters: 0 });
    const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
    // (the word first: it takes a moment to read)
    let t = 900;
    claims.forEach((c, who) => {
      later(t, () => {
        setAt({ who, letters: 0 });
        sfx.pop();
      });
      t += 230;
      const letters = [...c.says];
      letters.forEach((x, i) => {
        later(t + i * PACE[lang], () => {
          setAt({ who, letters: i + 1 });
          if (lang === "zh" ? /[\p{L}\d]/u.test(x) : i % 3 === 0) cue.mumble(who, i);
        });
      });
      t += letters.length * PACE[lang] + 360;
    });
    later(t - 160, () => setAt({ who: 3, letters: 0 }));
    return hush;
  }, [phase, n, five]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = () => {
    if (lost) return location.reload();
    if (!now) return setEager(true);
    setEager(false);
    cue.deal();
    warmVerdict();
    setPhase("hear");
  };
  useEffect(() => {
    if (eager && now) begin();
  }, [eager, now]); // eslint-disable-line react-hooks/exhaustive-deps
  /** A tap on somebody: while they are still talking it only hurries them along. */
  const believe = (who: number) => {
    if (phase !== "hear" || gavel) return;
    if (!heard) {
      hush();
      setAt({ who: 3, letters: 0 });
      return;
    }
    setPick(who);
    sfx.tap();
    haptic(8);
  };
  const verdict = () => {
    if (pick === null || !now) return;
    // (one for each word, however often the gavel says so)
    setVerdicts((v) => (v.length > n ? v : [...v, claims[pick].honest]));
    setPhase("show");
    markSeen(now.card.id);
    if (n === 0) warmPicture([say(S.soloMine)]);
  };
  const next = () => {
    if (n + 1 < WORDS) {
      setN(n + 1);
      setPick(null);
      setPhase("hear");
      cue.deal();
      return;
    }
    if (daily) keepToday(day.current, lang, right, pack);
    setDays(keepRun());
    setPhase("end");
    if (right >= 3 || (beat && right > beat.right)) {
      cue.finale();
      window.setTimeout(() => burst({ y: 0.3, count: 200 }), 300);
    } else cue.points();
  };
  const again = async () => {
    const others: Plan = { had, dare: null, daily: false };
    const dealt = await deal(others);
    if (!dealt) return;
    track("again", "straightface", "one");
    setPlan(others);
    setFive(dealt);
    setN(0);
    setVerdicts([]);
    setPick(null);
    setPhase("hear");
    cue.deal();
  };

  const shell = (body: React.ReactNode, actions: React.ReactNode, round = false) => (
    <GameShell title={game.name} rules={say(S.soloHow)} onBack={onBack} penalty={null} onPenaltyDone={() => {}} roster={{ hidden: true }} status={round ? { kind: "round", current: n + 1, total: WORDS } : undefined} sofar={verdicts.length === WORDS ? say(S.soloScore, { n: WORDS, k: right }) : verdicts.length ? say(S.soloSoFar, { n: verdicts.length, k: right }) : say(S.soloNone)} actions={actions}>
      <div className="sf solo" data-phase={phase} data-close={close || undefined}>
        <div className="sf-phase" key={phase === "show" ? `show-${n}` : phase === "hear" || phase === "meaning" ? `word-${n}` : phase} data-phase={phase}>
          {body}
        </div>
        {gavel && (
          <OverAll>
            <GavelDown onHit={verdict} onDone={() => setGavel(false)} />
          </OverAll>
        )}
        {layer}
      </div>
    </GameShell>
  );
  const main = (text: React.ReactNode, onClick: () => void, disabled = false) => (
    <button type="button" className="btn btn-primary btn-lg" onClick={() => afterTap(onClick)} disabled={disabled}>
      {text}
      {!disabled && <Tick />}
    </button>
  );

  if (phase === "hello") {
    const theirs = beat && say(!beat.right ? S.soloDareNone : beat.right === WORDS ? S.soloDareAll : S.soloDare, { k: beat.right });
    const mine = had === null ? "" : dare ? say(S.soloBoth, { k: had, m: dare.right }) : say(S.soloHad, { k: had });
    return shell(
      <SoloHello lang={lang} note={theirs ?? (!daily ? mine : days > 1 ? say(S.soloRunDue, { n: days }) : say(pack ? { vancouver: S.soloLocal, newyear: S.soloNewYear }[pack] : S.soloToday))} dare={!!theirs} />,
      main(say(lost ? S.soloLost : eager ? S.soloWait : S.soloStart), begin, eager && !lost),
    );
  }
  if (!now) return null;

  if (phase === "show") {
    const accused = three[pick ?? 0];
    return shell(
      <BookShow
        solo
        verdict={{ judge: you, accused, honest: three[honest], speakers: three }}
        onEnd={() => {
          setPhase("meaning");
          cue.wipe();
        }}
        onTruth={(where) => burst({ ...where, count: pick === honest ? 200 : 80 })}
      />,
      null,
      true,
    );
  }

  if (phase === "end") {
    const self = SELVES[right];
    const words = five.map((h) => ({ ...headword(h.card.term, lang), says: h.card.honest, means: h.card.means }));
    const score = say(S.soloScore, { n: WORDS, k: right });
    const run = days > 1 ? say(S.soloRun, { n: days }) : "";
    // (whoever is sent them gets these five, whenever they come, and how many were right here)
    const mine: Dare = { day: day.current, lang, right, print: printOf(five) };
    return shell(
      <div className="solo-end">
        <div className="sf-side side-picture">
          <article className="entry sf-slip" style={{ backgroundImage: `url(${THING.page})` }}>
            <span className="entry-head">
              <span className={beat || (daily && run) ? "entry-pack is-dare" : "entry-pack"}>{beat ? say(right > beat.right ? S.soloWon : right < beat.right ? S.soloBeaten : S.soloDrew, { m: beat.right }) : daily ? run || say(S.soloTomorrow) : say(S.soloEnd)}</span>
              <b className="sf-slip-score tabular">{score}</b>
            </span>
            <span className="sf-slip-who">
              <Worn who={you} as={right === WORDS ? "winner" : "judge"} size={52} />
              <span>
                <strong className="entry-word">{you.name}</strong>
                <i>{self.kind[lang]}</i>
              </span>
            </span>
            <p className="entry-def">
              <Words>{self.means[lang]}</Words>
            </p>
            <p className="sf-slip-use">
              <b>{say(S.nightUse)}</b>
              <Words>{self.use[lang]}</Words>
            </p>
          </article>
        </div>
        <ol className="solo-words" aria-label={say(daily && !dare ? S.soloWords : S.soloWordsMore, { n: WORDS })}>
          {words.map((w, i) => (
            <li key={i} data-right={verdicts[i] ? "" : undefined}>
              {verdicts[i] ? <Check size={18} strokeWidth={3.5} aria-hidden="true" /> : <X size={18} strokeWidth={3.5} aria-hidden="true" />}
              <span>
                <b>{w.main}</b> {w.says}
              </span>
            </li>
          ))}
        </ol>
        <button type="button" className="btn btn-ghost solo-friends" onClick={onMore}>
          <Users size={18} aria-hidden="true" /> {say(S.soloFriends)}
        </button>
      </div>,
      <>
        <DictionaryPicture
          of={`${five.map((h) => h.card.id).join()} ${right} ${run}`}
          label={say(daily ? S.soloQuiz : S.nightShare)}
          title={say(S.soloEnd)}
          link={daily ? { url: addressFor("link", pack, mine), called: say(S.soloCalled, { k: right }), words: say(S.soloMessage, { k: right, squares: verdicts.map((v) => (v ? "🟩" : "⬛")).join(""), run: run && ` · ${run}` }) } : undefined}
          page={() => ({
            run: daily ? run : "",
            people: [{ name: say(S.soloMine), kind: self.kind[lang], means: self.means[lang], use: `${say(S.nightUse)} ${self.use[lang]}`, score, color: you.color, first: right === WORDS }],
            // (they are the same for whoever is sent this: nothing is given away)
            words: words.map(({ main: w, sub, means }, i) => ({ main: w, sub, means, quiz: daily, right: verdicts[i] })),
            wordsHeading: say(!daily ? S.soloWordsMore : pack ? { vancouver: S.soloQuizLocal, newyear: S.soloQuizNewYear }[pack] : S.soloQuizWords, { n: WORDS }),
            scan: say(S.soloScan),
            about: say(S.soloAbout),
            url: daily ? addressFor("picture", pack, mine) : `https://changle.ca/g/${game.slug}/play?c=solo&from=poster`,
          })}
        />
        {main(say(S.soloAgain), () => void again())}
      </>,
    );
  }

  // the word and the three, while they speak; and again when the books have been open, with what they were
  const { card } = now;
  const out = phase === "meaning";
  const got = out && verdicts[n];
  return shell(
    <div className={`solo-word ${out ? "is-out" : ""}`}>
      {out && (
        <h2 className={`sf-title sf-title-art ${got ? "is-right" : "is-fooled"}`} role="status">
          <img src={got ? CAST.right : CAST.fooled} alt="" width={480} height={480} />
          <span>{got ? say(S.soloGot) : say(S.soloFooled, { name: three[pick ?? 0].name })}</span>
        </h2>
      )}
      <div className="sf-side side-picture">
        <Entry term={card.term} pack={card.pack} level={card.level} definition={out ? { zh: card.means, en: card.means } : null} wiping={out} shown={out} className="is-dealt">
          {out && card.fact && (
            <p className="entry-fact">
              <Words>{card.fact}</Words>
            </p>
          )}
        </Entry>
      </div>
      {out ? (
        // what each of them was, now that the books have been open
        <ol className="solo-were">
          {claims.map((c, i) => (
            <li key={i} className={pick === i ? "is-picked" : ""} data-part={c.honest ? "honest" : "bluffer"} style={vars({ "--c": three[i].color })}>
              <span className="solo-fig">
                <Guest c={THREE[i].c} hat={c.honest ? "halo" : THREE[i].hat} mood={c.honest ? "cheer" : "squeeze"} />
                {!c.honest && <img className="solo-tache" src={THING.moustache} alt="" />}
                {pick === i && <img className="solo-gavel" src={THING.gavel} alt={say(S.soloPicked)} />}
              </span>
              <b>{three[i].name}</b>
              <small>{say(c.honest ? S.honestShort : S.blufferShort)}</small>
            </li>
          ))}
        </ol>
      ) : (
        <ol className={`solo-stand ${heard ? "is-heard" : ""}`} ref={stand}>
          {claims.map((c, i) => {
            let left = at.who > i ? Infinity : at.who === i ? at.letters : 0;
            return (
              <li key={i} className={`${at.who >= i ? "is-here" : ""} ${pick === i ? "is-picked" : ""}`} data-now={at.who === i ? "" : undefined} style={vars({ "--c": three[i].color })}>
                <button type="button" onClick={() => believe(i)} aria-pressed={pick === i} aria-label={`${three[i].name} ${c.says}`}>
                  <span className="solo-who">
                    <span className="solo-fig">
                      <Guest c={THREE[i].c} hat={THREE[i].hat} mood={at.who === i ? "happy" : pick === i ? "wow" : "idle"} />
                    </span>
                    <b>{three[i].name}</b>
                  </span>{" "}
                  <span className="solo-says">
                    {inTwo(c.says, room).map((line, k) => {
                      // (its whole size from the start, so that nothing moves while they talk)
                      const letters = [...line];
                      const said = Math.min(letters.length, left);
                      left -= said;
                      return (
                        <span key={k}>
                          {letters.slice(0, said).join("")}
                          <i>{letters.slice(said).join("")}</i>
                        </span>
                      );
                    })}
                    {pick === i && <img className="solo-gavel" src={THING.gavel} alt="" />}
                  </span>
                  <Tick />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>,
    out
      ? main(n + 1 < WORDS ? say(S.soloNext) : say(S.soloSee), next)
      : main(
          pick === null ? (
            say(S.soloTap)
          ) : (
            <>
              <Gavel size={20} aria-hidden="true" /> {say(S.soloGavel, { name: three[pick].name })}
            </>
          ),
          () => !gavel && setGavel(true),
          pick === null,
        ),
    true,
  );
}
