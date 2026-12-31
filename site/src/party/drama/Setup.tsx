import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GROUPS } from "../../data/dramaKit";
import { CSET_NAME } from "../../data/dramaClassicSets";
import { readKind, RSET_NAME } from "../../data/dramaReadingKinds";
import { Clauses } from "../../home/wish/Clauses";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { haptic } from "../../lib/sfx";
import type { DramaView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { art, billed, diffName, MaskArt, SetupPanel, type Config } from "./parts";
import { Puppet } from "./Puppet";
import { lookFor, type Mood } from "./puppetArt";
import { dramaSfx } from "./sound";
import "./setup.css";

/*
 * Before the show (Dec 21: "是否使用简单轻松易懂"). It was a form of nine groups and thirty-four buttons,
 * with 开演 at the end of it. Now it's what a theatre has outside: a few posters to swipe through, one
 * line of how tonight is set (a tap opens the rest), who goes on first, and 开演 always under the
 * thumb. Nothing has to be chosen.
 */

/** What a poster is for: one of the ways to play, or a scene written for the table (现编一出: a `show` with `own` on). */
export type Show = DramaView["mode"] | "own";
export const showOf = (v: Pick<DramaView, "mode" | "own">): Show => (v.own ? "own" : v.mode);
/** What the host's phone sends when that poster is picked. */
export const showConfig = (s: Show) => (s === "own" ? { own: true } : { mode: s, own: false });
type Player = { role: T; color: string; mood?: Mood; palace?: boolean; masked?: boolean; talks?: boolean; bubble?: T };
/** `bg`: the set behind them, whole; a phone's own crop of it is `bill-<mode>.webp`, 900 by 720 */
type Bill = { mode: Show; tab: T; title: T; line: T; bg: string; cast: Player[]; bubble?: T };

const BILLS: Bill[] = [
  {
    mode: "show",
    tab: { zh: "揪坏人", en: "Culprit" },
    title: { zh: "揪出坏人", en: "Find the culprit" },
    line: { zh: "演一出狗血剧，台上有一个人在撒谎", en: "Act out a soap opera. One of you is lying." },
    bg: "kind-family",
    cast: [
      { role: { zh: "奶奶", en: "Grandma" }, color: "#ff9cc5", mood: "angry" },
      { role: { zh: "霸总", en: "The CEO" }, color: "#ffcf6b", masked: true, mood: "sly" },
      { role: { zh: "新娘", en: "Bride" }, color: "#4be38f", mood: "scared" },
    ],
  },
  {
    mode: "own",
    tab: { zh: "现编", en: "Yours" },
    title: { zh: "现编一出", en: "Made to order" },
    line: { zh: "说一句话，AI 马上写成一出戏", en: "Say a sentence. AI writes the play." },
    bg: "scene-show-rehearsal-leak",
    cast: [
      { role: { zh: "吸血鬼", en: "Vampire" }, color: "#ff5577", mood: "shy", bubble: { zh: "谁偷了饺子", en: "Who took it?" } },
      { role: { zh: "编剧", en: "Screenwriter" }, color: "#4be38f", mood: "laugh", talks: true },
      { role: { zh: "圣诞老人", en: "Santa" }, color: "#ff5577", mood: "scared", bubble: { zh: "走错门了", en: "Wrong house" } },
    ],
  },
  {
    mode: "pk",
    tab: { zh: "演技 PK", en: "Duel" },
    title: { zh: "演技 PK", en: "Acting duel" },
    line: { zh: "同一句台词，两个人比谁更会演", en: "Same line, two ways. Who sells it?" },
    bg: "pk",
    cast: [
      { role: { zh: "刚失恋", en: "Heartbroken" }, color: "#31b9ff", mood: "cry", talks: true },
      { role: { zh: "明星", en: "Star" }, color: "#ff8c42", mood: "drunk", talks: true },
    ],
    bubble: { zh: "外面下雨了", en: "It's raining out" },
  },
  {
    mode: "classic",
    tab: { zh: "名场面", en: "Famous" },
    title: { zh: "名场面", en: "Famous scenes" },
    line: { zh: "重演影视经典片段，看谁最像", en: "Redo a famous moment. Who nails it?" },
    bg: "classic",
    cast: [
      { role: { zh: "贵妃", en: "Consort" }, color: "#e765f0", palace: true, mood: "proud" },
      { role: { zh: "皇上", en: "Emperor" }, color: "#ffb82e", palace: true, mood: "love" },
    ],
  },
  {
    mode: "read",
    tab: { zh: "朗读", en: "Reading" },
    title: { zh: "朗读", en: "Read aloud" },
    line: { zh: "哭着读、憋着笑读，看谁撑得住", en: "Read it in tears. Or with a straight face." },
    bg: "stage",
    cast: [{ role: { zh: "主持人", en: "Host" }, color: "#8c86ff", mood: "cry", talks: true }],
  },
];

/** A poster's own people, in costume. */
function PosterCast({ b, on }: { b: Bill; on: boolean }) {
  const { lang } = useStore();
  const looks = useMemo(() => b.cast.map((p, i) => lookFor(p.role, `${b.mode}${i}`, p.color, p.palace)), [b]);
  return (
    <span className={`dm-bill-cast n${b.cast.length}`} aria-hidden="true">
      {b.cast.map((p, i) => (
        <span key={i} className={p.masked ? "is-masked" : ""}>
          <Puppet look={looks[i]} mood={p.mood} talking={on && !!p.talks} seed={`${b.mode}${i}`} />
          {p.masked && (
            <span className="dm-bill-mask">
              <MaskArt culprit />
            </span>
          )}
          {(p.bubble ?? b.bubble) && <span className="dm-bill-bubble">{lang === "zh" ? (p.bubble ?? b.bubble)!.zh : (p.bubble ?? b.bubble)!.en}</span>}
        </span>
      ))}
    </span>
  );
}

/**
 * `lit`: its picture is wanted now (the others wait for the one on show to arrive: `onLit`). A phone gets
 * the middle of the set at its own size (`bill-…`, 40 KB); `big`, the whole of it, for the big screen.
 */
function Poster({ b, on, lit = true, big, line, onLit, onPick }: { b: Bill; on: boolean; lit?: boolean; big?: boolean; line?: T; onLit?: () => void; onPick?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const inside = (
    <>
      {lit && <img className="dm-bill-bg" src={art(big ? b.bg : `bill-${b.mode}`)} alt="" draggable={false} onLoad={onLit} onError={onLit} />}
      <span className="dm-bill-shade" />
      <PosterCast b={b} on={on} />
      <span className="dm-bill-text">
        <strong>{zh ? b.title.zh : b.title.en}</strong>
        <span>
          <Clauses>{zh ? (line ?? b.line).zh : (line ?? b.line).en}</Clauses>
        </span>
      </span>
    </>
  );
  return (
    <div className={`dm-bill is-${b.mode} ${on ? "is-on" : ""}`} data-mode={b.mode} onClick={onPick}>
      {inside}
    </div>
  );
}

/**
 * The posters. The host swipes (or taps a name under them) and the one in the middle is on
 * tonight; everyone else sees the one that is.
 */
export function Posters({ mode, onMode, big, line }: { mode: Show; onMode?: (m: Show) => void; big?: boolean; /** what the one that's on says tonight, when it isn't what it always says */ line?: T }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const row = useRef<HTMLDivElement>(null);
  const now = useRef(mode);
  now.current = mode;
  const pick = useRef(onMode);
  pick.current = onMode;
  // where a tap is taking the row: what it passes on the way isn't chosen
  const going = useRef<Show | null>(null);
  const at = (m: Show) => row.current?.querySelector<HTMLElement>(`[data-mode="${m}"]`);
  const show = (m: Show, smooth: boolean) => {
    const el = at(m);
    const r = row.current;
    if (el && r) r.scrollTo({ left: el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2, behavior: smooth && !reduced() ? "smooth" : "auto" });
  };
  useEffect(() => {
    const r = row.current;
    if (!r) return;
    show(now.current, false);
    let id = 0;
    const settle = () => {
      const mid = r.scrollLeft + r.clientWidth / 2;
      const els = [...r.querySelectorAll<HTMLElement>("[data-mode]")];
      const el = els.reduce((a, b) => (Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) ? b : a));
      const m = el.dataset.mode as Show;
      if (going.current && going.current !== m) return;
      going.current = null;
      if (m === now.current) return;
      haptic(6);
      dramaSfx.swish(0.5);
      pick.current?.(m);
    };
    const on = () => {
      window.clearTimeout(id);
      id = window.setTimeout(settle, 110);
    };
    const touch = () => (going.current = null);
    // (turned sideways, or a window pulled wider: the same poster stays in the middle)
    const sizes = new ResizeObserver(() => show(now.current, false));
    sizes.observe(r);
    r.addEventListener("scroll", on, { passive: true });
    r.addEventListener("pointerdown", touch, { passive: true });
    return () => {
      window.clearTimeout(id);
      sizes.disconnect();
      r.removeEventListener("scroll", on);
      r.removeEventListener("pointerdown", touch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!onMode]);
  // the poster on show gets the line to itself; the others' pictures follow it, or the first touch
  const [all, setAll] = useState(false);
  // chosen some other way (back from an act, another phone of the host's): brought to the middle
  useEffect(() => {
    if (going.current !== mode) show(mode, true);
  }, [mode]);
  if (!onMode) return <Poster b={BILLS.find((b) => b.mode === mode) ?? BILLS[0]} on big={big} line={line} />;
  const to = (m: Show) => {
    going.current = m;
    if (m !== mode) {
      haptic(6);
      onMode(m);
    }
    show(m, true);
  };
  return (
    <div className="dm-bills">
      {/* (the names under the posters are the same choice, for a keyboard or a screen reader) */}
      <div className="dm-bills-row" ref={row} aria-hidden="true" onPointerDown={() => setAll(true)}>
        {BILLS.map((b) => (
          <Poster key={b.mode} b={b} on={b.mode === mode} lit={all || b.mode === mode} onLit={all ? undefined : () => setAll(true)} onPick={() => to(b.mode)} />
        ))}
      </div>
      <div className="dm-bills-tabs" role="radiogroup" aria-label={zh ? "今晚演什么" : "What's on tonight"}>
        {BILLS.map((b) => (
          <button key={b.mode} type="button" role="radio" aria-checked={b.mode === mode} className={b.mode === mode ? "is-on" : ""} onClick={() => to(b.mode)}>
            {zh ? b.tab.zh : b.tab.en}
          </button>
        ))}
      </div>
    </div>
  );
}

/** How tonight is set, in a few words: what the options sheet would say. */
export function summary(cfg: Config, pen: { isCustom: boolean; text: string }, zh: boolean): string[] {
  const out: string[] = [];
  if (cfg.own) out.push(zh ? "台词现写" : "Lines written for you");
  else if (cfg.mode === "show") out.push(cfg.diff === "starter" ? (zh ? "有台词，照着念" : "With lines to read") : cfg.diff === "easy" ? (zh ? "进阶：自己编台词" : "Regular: your own words") : `${diffName(cfg.diff, zh)}${zh ? "：全靠即兴" : ": all improv"}`);
  if (cfg.mode === "classic" && cfg.way === "ng") out.push(zh ? "不 NG 挑战" : "One take");
  if (cfg.mode === "classic") out.push(zh ? CSET_NAME[cfg.cset ?? "zh"].zh : CSET_NAME[cfg.cset ?? "zh"].en);
  if (cfg.mode === "read") {
    const kinds = (cfg.rkinds ?? []).map((k) => readKind(k)).filter((k): k is NonNullable<typeof k> => !!k);
    out.push(kinds.length ? kinds.map((k) => (zh ? k.name.zh : k.name.en)).join(zh ? "、" : ", ") : zh ? RSET_NAME[cfg.rset ?? "zh"].zh : RSET_NAME[cfg.rset ?? "zh"].en);
  }
  if (cfg.level === "spicy") out.push(zh ? "辣" : "Spicy");
  if (cfg.mode === "show" && !cfg.own && (cfg.groups ?? []).length) out.push(GROUPS.filter((x) => cfg.groups!.includes(x.key)).map((x) => (zh ? x.name.zh : x.name.en)).join(zh ? "、" : ", "));
  out.push(zh ? `${cfg.total} 幕` : `${cfg.total} acts`);
  out.push(cfg.pen === "drink" ? (pen.isCustom ? (zh ? `输了${pen.text}` : `Losers: ${pen.text}`) : zh ? "输了喝" : "Losers drink") : cfg.pen === "move" ? (zh ? "输了运动" : "Losers exercise") : zh ? "输了整蛊" : "Losers do a forfeit");
  return out;
}

/** One line of how tonight is set; the host taps it to change any of it. `more`: what else the sheet has (scenes written here). */
export function Tonight({ cfg, onChange, first, more }: { cfg: Config; onChange?: (c: Partial<Config>) => void; first?: T | null; more?: (leave: (then: () => void) => void) => ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const pen = usePenaltyText();
  const [open, setOpen] = useState(false);
  // (a scene somebody here wrote is on next)
  const words = [...(first && !cfg.own ? [zh ? `先演${billed(first, zh)}` : `${billed(first, zh)} first`] : []), ...summary(cfg, pen, zh)].join(" · ");
  // one sheet at a time: another opens once this one has gone down
  const leave = (then: () => void) => {
    setOpen(false);
    window.setTimeout(then, 280);
  };
  if (!onChange) return <p className="dm-tonight is-read">{words}</p>;
  return (
    <>
      <button type="button" className="dm-tonight" onClick={() => setOpen(true)}>
        <SlidersHorizontal size={18} strokeWidth={2.2} aria-hidden="true" />
        <span>{words}</span>
        <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} lang={lang} title={zh ? "今晚怎么演" : "How tonight goes"} gel="var(--gel-honey)">
        <div className="dm-options">
          <SetupPanel cfg={cfg} onChange={onChange} />
          {!cfg.own && more?.(leave)}
        </div>
      </Sheet>
    </>
  );
}
