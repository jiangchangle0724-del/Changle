import { Share2, SkipForward } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { sliceLabel, type Slice } from "../../../data/wheel";
import { hitsOf } from "../../../data/wheelNight";
import type { T } from "../../../i18n";
import { oops } from "../../../lib/oops";
import { pageY, scrollPage } from "../../../lib/ownScroll";
import { haptic } from "../../../lib/sfx";
import { track } from "../../../lib/track";
import { reduced } from "../../../lib/motion";
import { useStore } from "../../../store";
import { toyOf } from "../looks";
import { toyPic } from "../pictures";
import { inDepth } from "../Stage";
import { castOf, type Guest } from "./cast";
import { Director } from "./director";
import { awardsOf, nextBeat, planOf, type Beat } from "./plan";
import { playFinale } from "./sound";
import "./finale.css";

/**
 * 命运转盘 · 结束: the show on the wheel (director.ts, drawn by the wheel's own stage) with what is said over it,
 * and then the night's summary under the stage: every title, everybody and how often the wheel picked them and
 * for what, the slice that came up most. A tap on a title or on somebody turns the stage round to them.
 */

export type FinaleProps = {
  /** in the order they sit */
  guests: Guest[];
  /** nobody here drinks: the table has a penalty of its own */
  dry: boolean;
  spins: number;
  /** how long it went on */
  ms?: number;
  /** the slice that came up most, and whose it was */
  most?: { slice: Slice; n: number; by?: string } | null;
  /** seconds since 结束, on the clock every screen has */
  clock: () => number;
  /** how the wheel stands (degrees) */
  from: number;
  /** how loud here, 0 for not at all */
  loud: number;
  /** the stage has the show, and whether the summary is up already */
  onStage: (s: { show: Director; sum: boolean } | null) => void;
  face: (id: string, mood: "idle" | "cheer") => ReactNode;
  me?: string;
  /** on the big screen: no buttons, and the titles go round by themselves */
  tv?: boolean;
  /** at an online table */
  net?: boolean;
  /** under the summary: another game */
  children?: ReactNode;
};

// (this is here long before anybody taps 结束: what draws the show comes along with it)
void import("./plain").catch(() => {});
if (inDepth()) void import("./deep").catch(() => {});

const say = (x: T, zh: boolean) => (zh ? x.zh : x.en);
const names = (list: string[], zh: boolean) => (list.length > 2 ? `${list.slice(0, -1).join(zh ? "、" : ", ")}${zh ? " 和 " : " & "}${list[list.length - 1]}` : list.join(zh ? " 和 " : " & "));

export default function Finale({ guests: now, dry, spins, ms, most, clock, from, loud, onStage, face, me, tv = false, net = false, children }: FinaleProps) {
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  // (whoever comes or goes meanwhile, this is who was here)
  const [guests] = useState(now);
  const awards = useMemo(() => awardsOf(guests, dry), [guests, dry]);
  const [show] = useState(() => {
    const plan = planOf(guests, awards);
    const d = new Director(castOf(guests, [...plan.chosen, ...plan.lucky], plan.chosen), plan, clock, from);
    d.still = reduced();
    // nothing happened yet: nothing to show off
    if (!plan.max) d.skip();
    return d;
  });
  const [beat, setBeat] = useState<Beat>(() => show.beat);
  const sum = beat === "sum";
  const told = useRef(onStage);
  told.current = onStage;
  useEffect(() => told.current({ show, sum }), [show, sum]);
  useEffect(() => () => told.current(null), []);

  // the words change with the show, on its clock
  useEffect(() => {
    let id = 0;
    // (the checks hold the clock at a moment, and move it by hand: director.ts)
    if (import.meta.env.DEV && "__showAt" in window) {
      id = window.setInterval(() => setBeat(show.beat), 40);
      return () => window.clearInterval(id);
    }
    const tick = () => {
      setBeat(show.beat);
      const next = show.beat === "sum" ? null : nextBeat(show.plan, clock());
      if (next !== null) id = window.setTimeout(tick, Math.max(30, (next - clock()) * 1000 + 16));
    };
    tick();
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);
  // (and the picture keeps clear of them)
  const words = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = words.current;
    const stage = el?.parentElement?.querySelector(".wheel-stage");
    if (!el || !stage) return;
    const measure = () => {
      show.words = Math.max(0, el.getBoundingClientRect().bottom - stage.getBoundingClientRect().top);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [show]);
  const hush = useRef(() => {});
  useEffect(() => {
    if (show.beat === "sum") return;
    hush.current = playFinale(show.plan, performance.now() - clock() * 1000, loud);
    return () => hush.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);
  useEffect(() => {
    if (tv) return;
    if (beat === "race") haptic([30, 40, 20]);
    if (beat === "chosen") haptic([20, 50, 20, 50, 60]);
  }, [beat, tv]);
  const skip = () => {
    haptic(10);
    show.skip();
    hush.current();
    setBeat("sum");
  };

  /* ---------- the summary: whom the stage shows ---------- */
  const [at, setAt] = useState<{ award: number | null; who: number } | null>(null);
  const [mine, setMine] = useState(false);
  const look = (next: { award: number | null; who: number } | null) => {
    setAt(next);
    show.show(next?.who ?? null);
  };
  const go = useRef(look);
  go.current = look;
  // the titles go round once by themselves (on the big screen for as long as it is up), till somebody wants to see one
  useEffect(() => {
    if (!sum || mine || !awards.length || (show.still && !tv)) return;
    let k = 0;
    const next = () => {
      if (k >= awards.length && !tv) return (window.clearInterval(id), go.current(null));
      const i = k++ % awards.length;
      go.current({ award: i, who: awards[i].who[0] });
    };
    const id = window.setInterval(next, tv ? 4600 : 3400);
    const first = window.setTimeout(next, 1300);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(first);
    };
  }, [sum, mine, awards, show, tv]);
  const ask = (next: { award: number | null; who: number }) => {
    haptic(8);
    setMine(true);
    const same = at && at.who === next.who && at.award === next.award;
    look(same ? null : next);
    // (the stage is at the top of the page)
    if (!same && pageY() > 40) scrollPage(0);
  };

  // (a title further along the row comes into sight when its turn comes)
  const row = useRef<HTMLUListElement>(null);
  const on = at?.award ?? null;
  useEffect(() => {
    const ul = row.current;
    const li = on === null ? null : (ul?.children[on] as HTMLElement | undefined);
    if (!ul || !li || ul.scrollWidth <= ul.clientWidth) return;
    ul.scrollTo({ left: li.offsetLeft - (ul.clientWidth - li.offsetWidth) / 2, behavior: reduced() ? "auto" : "smooth" });
  }, [on]);

  /* ---------- a picture of it to keep ---------- */
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const share = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { shareRecap } = await import("../../recapPoster");
      if (await shareRecap("wheel", lang, guests.map((g) => ({ name: g.name, count: hitsOf(g.had), c: g.c, h: g.h ?? undefined })), "picked")) track("share", "wheel", net ? "net" : "one");
    } catch (e) {
      setFailed(true);
      oops("error", e);
    } finally {
      setBusy(false);
    }
  };

  const top = Math.max(0, ...guests.map((g) => hitsOf(g.had)));
  const rows = guests.map((g, i) => ({ g, i, n: hitsOf(g.had) })).sort((a, b) => b.n - a.n);
  const place = (n: number) => rows.findIndex((r) => r.n === n) + 1;
  const titleOf = (i: number) => awards.find((a) => a.who.includes(i));
  const min = ms === undefined ? 0 : Math.round(ms / 60_000);
  const numbers = [zh ? `转了 ${spins} 把` : `${spins} ${spins === 1 ? "spin" : "spins"}`, min > 0 && (zh ? `玩了 ${min} 分钟` : `${min} min`), zh ? `${guests.length} 个人` : `${guests.length} ${guests.length === 1 ? "player" : "players"}`].filter(Boolean).join(" · ");

  return (
    <>
      <div ref={words} className="wf-words" data-beat={beat} role="status">
        <AnimatePresence>
          {beat === "spin" ? (
            <Line key="spin">{zh ? "最后一转" : "One last spin"}</Line>
          ) : beat === "race" ? (
            <Line key="race" small={numbers}>
              {zh ? "今晚，转盘点了谁？" : "Who did the wheel pick tonight?"}
            </Line>
          ) : beat === "turn" ? (
            <Line key="turn">{zh ? "被抽中最多的是……" : "Picked the most..."}</Line>
          ) : beat === "chosen" || beat === "lucky" ? (
            <Title key={beat} award={awards.find((a) => a.key === beat)!} guests={guests} zh={zh} />
          ) : beat === "next" ? (
            <Line key="next">{zh ? "转盘最舍不得点的是……" : "And the wheel's soft spot..."}</Line>
          ) : tv && at?.award != null ? (
            <Title key={`sum${at.award}`} award={awards[at.award]} guests={guests} zh={zh} />
          ) : null}
        </AnimatePresence>
      </div>
      {!sum && !tv && (
        <button type="button" className="btn btn-ghost btn-sm wf-skip" data-follow="no" onClick={skip}>
          {zh ? "跳过" : "Skip"} <SkipForward size={15} aria-hidden="true" />
        </button>
      )}
      {sum && (
        // (the page starts at the stage and is theirs to scroll: online/useActionsInView.ts leaves it alone)
        <section className={`wf-sum ${tv ? "is-tv" : ""}`} data-follow="no" aria-label={zh ? "今晚的总结" : "Tonight, summed up"}>
          <header className="wf-head">
            <h2>{zh ? "今晚的总结" : "Tonight, summed up"}</h2>
            <p>{top ? numbers : zh ? "一把都没中，再玩一会儿？" : "Nobody has been picked yet. Play a little longer?"}</p>
          </header>
          {awards.length > 0 && !tv && (
            <ul className="wf-awards" ref={row}>
              {awards.map((a, k) => (
                <li key={a.key} style={{ "--who": guests[a.who[0]].color, "--k": k } as CSSProperties}>
                  <button type="button" className={`wf-award is-${a.key}`} aria-pressed={at?.award === k} onClick={() => ask({ award: k, who: a.who[0] })}>
                    <span className="wf-award-face" data-n={a.who.length} aria-hidden="true">
                      {a.who.map((i) => (
                        <i key={i}>{face(guests[i].id, "cheer")}</i>
                      ))}
                    </span>
                    <strong>{say(a.title, zh)}</strong>
                    <b>{names(a.who.map((i) => guests[i].name), zh)}</b>
                    <small>{say(a.why, zh)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ol className="wf-rank" style={{ "--rows": rows.length } as CSSProperties}>
            {rows.map(({ g, i, n }, k) => {
              const t = titleOf(i);
              return (
                <li key={g.id} style={{ "--who": g.color, "--k": k, "--much": top ? n / top : 0 } as CSSProperties} data-on={at?.who === i || undefined}>
                  <button type="button" className="wf-row" disabled={tv} onClick={() => ask({ award: null, who: i })}>
                    <span className="wf-place tabular">{place(n)}</span>
                    <span className="wf-face" aria-hidden="true">
                      {face(g.id, "idle")}
                    </span>
                    <span className="wf-who">
                      <b>{g.name}</b>
                      {g.id === me && <i className="wf-me">{zh ? "你" : "you"}</i>}
                      {t && <em>{say(t.title, zh)}</em>}
                      <What had={g.had} dry={dry} zh={zh} />
                    </span>
                    <span className="wf-n">
                      <strong className="tabular">{n}</strong>
                      <small>{zh ? "次" : n === 1 ? "time" : "times"}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {most && !tv && (
            <p className="wf-most">
              <img src={toyPic(toyOf(most.slice, dry))} alt="" width={52} height={52} />
              <span>
                <small>{zh ? "转盘最爱停在" : "The wheel's favourite spot"}</small>
                <b>{tr(sliceLabel(most.slice, dry))}</b>
                {most.by && <small>{zh ? `${most.by} 塞的` : `${most.by}'s idea`}</small>}
              </span>
              <strong className="tabular">{zh ? `${most.n} 次` : `×${most.n}`}</strong>
            </p>
          )}
          {!tv && top > 0 && (
            <button type="button" className="btn btn-ghost btn-lg btn-block wf-share" aria-busy={busy} onClick={() => void share()}>
              <Share2 size={18} aria-hidden="true" />
              {failed ? (zh ? "没画成，再点一下" : "That didn't work. Tap again") : busy ? (zh ? "正在画…" : "Drawing it…") : zh ? "把今晚的战报存成图" : "Tonight's recap, as a picture"}
            </button>
          )}
          {children}
        </section>
      )}
    </>
  );
}

/** One line over the stage. */
function Line({ children, small }: { children: ReactNode; small?: string }) {
  return (
    <motion.div className="wf-line" initial={{ opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ type: "spring", stiffness: 260, damping: 24 }}>
      <p>{children}</p>
      {small && <small>{small}</small>}
    </motion.div>
  );
}

/** Somebody's moment: the title comes down letter by letter, then who it is and what for. */
function Title({ award, guests, zh }: { award: { key: string; title: T; who: number[]; why: T }; guests: Guest[]; zh: boolean }) {
  const title = say(award.title, zh);
  // (letters in Chinese, words in English: a word is not to break)
  const parts = zh ? Array.from(title) : title.split(" ");
  return (
    <motion.div className={`wf-title is-${award.key}`} style={{ "--who": guests[award.who[0]].color } as CSSProperties} initial="off" animate="on" exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}>
      <h2 aria-label={title}>
        {parts.map((x, i) => (
          <motion.span key={i} aria-hidden="true" variants={{ off: { opacity: 0, scale: 2.6, y: -30, rotate: i % 2 ? 9 : -9 }, on: { opacity: 1, scale: 1, y: 0, rotate: 0, transition: { type: "spring", stiffness: 520, damping: 23, delay: i * 0.07 } } }}>
            {x}
          </motion.span>
        ))}
      </h2>
      <motion.p variants={{ off: { opacity: 0, y: 16 }, on: { opacity: 1, y: 0, transition: { delay: 0.34, type: "spring", stiffness: 300, damping: 24 } } }}>
        <b>{names(award.who.map((i) => guests[i].name), zh)}</b>
        <span>{say(award.why, zh)}</span>
      </motion.p>
    </motion.div>
  );
}

/** What it was that came down on them, each thing with its toy. */
function What({ had, dry, zh }: { had: Guest["had"]; dry: boolean; zh: boolean }) {
  const list = [
    { n: had.drink, toy: dry ? "me" : "sip", says: dry ? (zh ? "受罚" : "penalties") : zh ? "喝" : "drinks" },
    { n: had.truth, toy: "truth", says: zh ? "真心话" : "truths" },
    { n: had.dare, toy: "dare", says: zh ? "大冒险" : "dares" },
    { n: had.did, toy: "star", says: zh ? "节目" : "things to do" },
    { n: had.safe, toy: "safe", says: zh ? "免罪" : "safe" },
  ].filter((x) => x.n);
  if (!list.length) return null;
  return (
    <span className="wf-what">
      {list.map((x) => (
        <span key={x.toy} aria-label={`${x.says} ${x.n}`} role="img">
          <img src={toyPic(x.toy)} alt="" width={20} height={20} loading="lazy" />
          {x.n}
        </span>
      ))}
    </span>
  );
}
