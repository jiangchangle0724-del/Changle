/**
 * changle.ca/split/guide: 怎么用 (Steve, 2026-12-25: 做一个 user manual 来给新用户引导该怎么用这个软件，介绍每个功能的用法、目的).
 * Three steps to begin with, then everything 两清 does, by what one wants to do: its name and what it is for are there to
 * read down, and a tap opens how it is done, step by step, with a picture of the very screen and a ring where to tap. Then
 * what people ask.
 *
 * Each of them has an address (/split/guide#cover), so one can be sent to a friend who asks. What it says is manualWords.ts,
 * the pictures scripts/split_manual_shots.ts; both come only with this page.
 */
import { BellRing, BookDown, CalendarClock, Camera, ChevronDown, CircleCheck, CircleHelp, Coins, CopyPlus, Eye, HandCoins, HandHeart, HeartHandshake, History, ImageUp, Lightbulb, MailCheck, MessageSquareText, MessagesSquare, Orbit, PencilLine, PieChart, Plus, QrCode, ReceiptText, Repeat, Search, Settings2, Share2, Sparkles, Undo2, UserPen, UserPlus, Users, UtensilsCrossed, Wallet, Waypoints, type LucideIcon } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Lang, T } from "../i18n";
import { reduced } from "../lib/motion";
import { pageY, scrollPage } from "../lib/ownScroll";
import { haptic } from "../lib/sound";
import { go } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";
import { SHOTS } from "./manualShots";
import { ASKS, CAST, GUIDE, LEAD, type Part, type Topic } from "./manualWords";
import { Bar, copyText, Tick } from "./parts";
import { markOf } from "./people";
import { SAMPLE } from "./sample";
import { byFinger } from "./share";
import { useStartLedger } from "./Start";
import { turn } from "./turns";
import { say } from "./words";
import { WorldPicture } from "./World";
import { small } from "./worldart";
import "./manual.css";

const ICONS: Record<string, LucideIcon> = {
  start: Plus,
  invite: UserPlus,
  people: UserPen,
  again: History,
  add: PencilLine,
  receipt: Camera,
  say: MessageSquareText,
  split: PieChart,
  items: UtensilsCrossed,
  payers: Users,
  abroad: Coins,
  refund: Undo2,
  fix: CopyPlus,
  monthly: Repeat,
  search: Search,
  plan: Waypoints,
  why: CircleHelp,
  paid: CircleCheck,
  hub: HandCoins,
  adjust: Settings2,
  cover: HeartHandshake,
  pay: QrCode,
  poster: ImageUp,
  look: Eye,
  import: BookDown,
  part: Wallet,
  nudge: MessagesSquare,
  everyone: BellRing,
  auto: CalendarClock,
  thanks: HandHeart,
  late: ReceiptText,
  world: Orbit,
  recap: Sparkles,
  menu: MailCheck,
};
/** the topic that says more about each of the three steps */
const QUICK = ["start", "add", "plan"];
const ASKED = "asks";
const ART = "/art/split-manual/";

/** How wide a few words are, in half characters. */
const wide = (s: string) => [...s].reduce((n, c) => n + (c > "\u2e80" ? 2 : 1), 0);
/** What is on a button, in the pieces a line may end between: all of it stays together, and a long one breaks after its comma or between its words. (A browser left to itself ends a line after the first quotation mark.) */
const pieces = (s: string) => (wide(s) > 24 ? (s.match(/[^，\s]+，?|\s+/g) ?? [s]) : [s]);
/** A line of it: what is on a button stands out. */
function Said({ text }: { text: string }) {
  return (
    <>
      {text.split(/(「[^」]+」|“[^”]+”)/).map((part, i) =>
        i % 2 ? (
          <b key={i}>
            {pieces(part).map((x, k) =>
              x.trim() ? (
                <Fragment key={k}>
                  <wbr />
                  <span>{x}</span>
                </Fragment>
              ) : (
                " "
              ),
            )}
          </b>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** A piece of a real screen, with a ring round what to tap (`marks`, in hundredths of it). It says nothing the steps don't, so it isn't read out. */
function Picture({ name, lang }: { name: string; lang: Lang }) {
  const shot = SHOTS[name]?.[lang];
  if (!shot) return null;
  const { w, h, marks } = shot;
  return (
    <figure className="split-manual-shot" aria-hidden="true">
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h}>
        <image href={ART + shot.file} width={w} height={h} />
        {marks.map(([x, y, wide, high], i) => {
          // (a little outside what is to be tapped, and as round as it is)
          const box = { x: (x * w) / 100 - 3, y: (y * h) / 100 - 3, width: (wide * w) / 100 + 6, height: (high * h) / 100 + 6 };
          const rx = Math.min(box.height / 2, 18);
          return (
            <g key={i}>
              <rect {...box} rx={rx} />
              <rect {...box} rx={rx} className="is-wave" />
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/**
 * One of the three steps in little, out of 两清's own pieces: a ledger's small world and who is in it, one who pays for all
 * three, who pays whom. Drawn, not taken from a screen: at this size a screen is only grey lines.
 */
function Little({ step, lang }: { step: number; lang: Lang }) {
  const face = (who: number, x: number, y: number, r: number) => (
    <g key={who} className={`split-manual-face is-tone-${who}`}>
      <circle cx={x} cy={y} r={r} />
      <text x={x} y={y} dy=".36em">
        {markOf(CAST[who][lang])}
      </text>
    </g>
  );
  const line = (who: number, d: string) => <path key={`line${who}`} className={`split-manual-line is-tone-${who}`} d={d} />;
  return (
    <svg className="split-manual-little" viewBox="0 0 100 116" aria-hidden="true">
      {step === 0 && (
        <>
          <image href={small("dinner")} x="8" y="-2" width="84" height="84" />
          {CAST.map((_, who) => face(who, 20 + who * 20, 94, 11))}
          <g className="split-manual-more">
            <circle cx="80" cy="94" r="10" />
            <path d="M75.5 94h9M80 89.5v9" />
          </g>
        </>
      )}
      {step === 1 && (
        <>
          <text className="split-manual-sum" x="50" y="27">
            $180
          </text>
          {[18, 50, 82].map((x) => (
            <path key={x} className="split-manual-line is-tone-0" d={`M50 50C50 76 ${x} 66 ${x} 92`} />
          ))}
          {face(0, 50, 50, 14)}
          {CAST.map((_, who) => face(who, 18 + who * 32, 94, 11))}
        </>
      )}
      {step === 2 && (
        <>
          {[1, 2].map((who) => {
            const y = who === 1 ? 32 : 92;
            const to = who === 1 ? 54 : 70;
            return (
              <g key={who} className={`is-tone-${who}`}>
                {line(who, `M18 ${y}C46 ${y} 36 ${to} 61 ${to}`)}
                <path className="split-manual-tip" d={`M59 ${to - 4}L67 ${to}L59 ${to + 4}Z`} />
              </g>
            );
          })}
          {face(1, 18, 32, 12)}
          {face(2, 18, 92, 12)}
          {face(0, 82, 62, 15)}
          {["32", "92"].map((y) => (
            <text key={y} className="split-manual-each" x="52" y={y} dy=".36em">
              $60
            </text>
          ))}
        </>
      )}
    </svg>
  );
}

/** One line that opens: what is in it is there from the first time it does, and slides shut again. */
function Fold({ id, open, onTap, head, children }: { id: string; open: boolean; onTap: () => void; head: ReactNode; children: ReactNode }) {
  const [met, setMet] = useState(open);
  useEffect(() => {
    if (open) setMet(true);
  }, [open]);
  return (
    <li id={id} className={`split-manual-fold${open ? " is-open" : ""}`}>
      <button type="button" aria-expanded={open} aria-controls={`${id}-how`} onClick={onTap}>
        {head}
        <ChevronDown aria-hidden="true" />
        <Tick />
      </button>
      <div id={`${id}-how`} className="split-manual-how" inert={!open}>
        <div>{(met || open) && children}</div>
      </div>
    </li>
  );
}

export function Manual({ onBack }: { onBack: () => void }) {
  const { lang } = useStore();
  const l = (x: T) => x[lang];
  const toast = useToast();
  const { start, sheet } = useStartLedger(lang);
  const parts: { id: string; name: T }[] = [...GUIDE, { id: ASKED, name: LEAD.asks }];
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set([asked()].filter((x) => x !== null)));
  /** the part that is read now: its chip is lit */
  const [at, setAt] = useState(GUIDE[0].id);
  const page = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLElement>(null);

  const spot = (id: string) => page.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
  /** `id` comes to rest under the chips: the first of its part with the part's name over it */
  const goTo = (id: string, smooth = true) => {
    const at = spot(id);
    const el = at?.matches("li:first-child") ? at.closest("section") : at;
    if (!el || !chips.current) return;
    const y = pageY() + el.getBoundingClientRect().top - chips.current.offsetHeight - parseFloat(getComputedStyle(chips.current).top || "0") - 8;
    scrollPage(y, smooth && !reduced());
  };
  // (its address names a topic: open, and in sight. The pictures say how large they are before they come; the letters don't,
  // and what stands over it is another height once they are there: so once more then, unless somebody has the page already)
  useLayoutEffect(() => {
    const id = asked();
    if (!id) {
      scrollPage(0);
      return;
    }
    goTo(id, false);
    let theirs = false;
    const taken = () => (theirs = true);
    const how = ["touchstart", "wheel", "keydown"];
    for (const x of how) window.addEventListener(x, taken, { passive: true });
    void document.fonts.ready.then(() => theirs || goTo(id, false));
    return () => {
      theirs = true;
      for (const x of how) window.removeEventListener(x, taken);
    };
  }, []);
  useEffect(() => {
    const onHash = () => {
      const id = asked();
      if (!id) return;
      setOpen((was) => new Set([...was, id]));
      requestAnimationFrame(() => goTo(id));
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  // whichever part has its head above the middle of the screen, the last of them, is the one being read
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const middle = window.innerHeight * 0.4;
      const now = parts.filter((p) => (spot(p.id)?.getBoundingClientRect().top ?? Infinity) < middle).at(-1);
      setAt(now?.id ?? parts[0].id);
    };
    const soon = () => void (frame ||= requestAnimationFrame(look));
    // (an address that names a topic has moved the page before anybody listened)
    soon();
    window.addEventListener("scroll", soon, { passive: true });
    return () => {
      window.removeEventListener("scroll", soon);
      cancelAnimationFrame(frame);
    };
  }, []);
  // (and its chip is in sight, however many there are before it)
  useEffect(() => {
    const row = chips.current?.firstElementChild;
    const chip = row?.querySelector<HTMLElement>('[aria-current="true"]');
    if (row && chip) row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: reduced() ? "auto" : "smooth" });
  }, [at]);

  const tap = (id: string) => {
    const opens = !open.has(id);
    haptic(6);
    setOpen((was) => new Set(opens ? [...was, id] : [...was].filter((x) => x !== id)));
    // (the address goes along, for whoever sends it on)
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search + (opens ? `#${id}` : ""));
  };
  const show = (id: string) => {
    setOpen((was) => new Set([...was, id]));
    requestAnimationFrame(() => goTo(id));
  };
  const send = async () => {
    // (with the topic that was opened last, if it still is: whoever gets it is taken there)
    const url = `${window.location.origin}/split/guide?from=friend${window.location.hash}`;
    if (byFinger() && navigator.share) {
      try {
        await navigator.share({ title: l(LEAD.title), url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    toast(l((await copyText(url)) ? LEAD.sent : LEAD.notSent));
  };

  const topic = (t: Topic) => {
    const Icon = ICONS[t.id] ?? Lightbulb;
    return (
      <Fold
        key={t.id}
        id={t.id}
        open={open.has(t.id)}
        onTap={() => tap(t.id)}
        head={
          <>
            <span className="split-manual-icon" aria-hidden="true">
              <Icon />
            </span>
            <span className="split-manual-name">
              <strong>{l(t.name)}</strong>
              <small>{l(t.why)}</small>
            </span>
          </>
        }
      >
        <ol className="split-manual-steps" aria-label={l(LEAD.how)}>
          {t.how.map((x, i) => (
            <li key={i}>
              <span>
                <Said text={l(x)} />
              </span>
            </li>
          ))}
        </ol>
        {t.shots?.map((name) => <Picture key={name} name={name} lang={lang} />)}
        {t.note && (
          <p className="split-manual-note">
            <Lightbulb aria-hidden="true" />
            <span>
              <Said text={l(t.note)} />
            </span>
          </p>
        )}
      </Fold>
    );
  };
  const part = (p: Part) => (
    <section key={p.id} id={p.id} className="split-manual-part" aria-labelledby={`${p.id}-name`}>
      <h2 id={`${p.id}-name`}>{l(p.name)}</h2>
      <ul>{p.topics.map(topic)}</ul>
    </section>
  );
  return (
    <div className="split-page split-manual" ref={page}>
      <Bar lang={lang} onBack={onBack} title={say(lang, "guide")} right={<Button tone="icon" icon={Share2} label={l(LEAD.send)} onClick={() => void send()} />} />
      <header className="split-manual-lead">
        <WorldPicture world="table" />
        <div>
          <h2>{l(LEAD.title)}</h2>
          <p>{l(LEAD.body)}</p>
        </div>
      </header>
      <section className="split-manual-quick" aria-labelledby="split-manual-quick">
        <h2 id="split-manual-quick">{l(LEAD.quick)}</h2>
        <ol>
          {QUICK.map((id, i) => (
            <li key={id}>
              <button type="button" onClick={() => show(id)}>
                <Little step={i} lang={lang} />
                {/* (a line ends between its two halves: 谁付了， / 记一笔) */}
                <span className="split-manual-step-words">{lang === "zh" ? LEAD.steps[i].zh.match(/[^，]+，?/g)!.map((x) => <span key={x}>{x}</span>) : LEAD.steps[i].en}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <nav className="split-manual-chips" aria-label={l(LEAD.what)} ref={chips}>
        <div>
          {parts.map((p) => (
            <button key={p.id} type="button" aria-current={at === p.id} onClick={() => goTo(p.id)}>
              {l(p.name)}
            </button>
          ))}
        </div>
      </nav>
      {GUIDE.map(part)}
      <section id={ASKED} className="split-manual-part" aria-labelledby="split-manual-asks">
        <h2 id="split-manual-asks">{l(LEAD.asks)}</h2>
        <ul>
          {ASKS.map((a, i) => {
            const id = `ask${i + 1}`;
            return (
              <Fold key={id} id={id} open={open.has(id)} onTap={() => tap(id)} head={<strong className="split-manual-name">{l(a.q)}</strong>}>
                <p className="split-manual-answer">{l(a.a)}</p>
              </Fold>
            );
          })}
        </ul>
      </section>
      <div className="split-manual-end">
        <Button size="lg" block icon={Plus} onClick={start}>
          {l(LEAD.try)}
        </Button>
        <Button tone="quiet" block onClick={() => turn("next", () => go({ kind: "split", id: SAMPLE }), true)}>
          {say(lang, "trySample")}
        </Button>
      </div>
      {sheet}
    </div>
  );
}

/** What the address names: a topic, or a question. */
function asked(): string | null {
  const id = decodeURIComponent(window.location.hash.slice(1));
  return GUIDE.some((p) => p.topics.some((t) => t.id === id)) || ASKS.some((_, i) => id === `ask${i + 1}`) ? id : null;
}
