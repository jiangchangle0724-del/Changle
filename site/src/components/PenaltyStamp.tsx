import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { gsap, reduced } from "../lib/anim";
import { haptic, sfx } from "../lib/sfx";
import { timesOf } from "../shared/protocol";
import { usePenaltyText, useStore } from "../store";
import { Glass } from "./Glass";

export type PenaltyKind = "sip" | "full" | "everyone" | "safe" | "two";

export type PenaltyCall = {
  /** Who it lands on. Empty for the whole table. */
  who: string[];
  kind: PenaltyKind;
  /** Optional line under the names, e.g. the rule that caused it. */
  note?: string;
  /** The penalty itself when the game names it ("15 push-ups"): shown instead of the drink. */
  say?: string;
  /** With a penalty of the table's own: how many times (7-8-9's pot). Two sips is twice anyway. */
  times?: number;
  /** How much of it, in the game's own words (七八九: 喝一半，约 2 口), under the big word. */
  much?: string;
  /** The glass it's drunk from, before and after (0 to 1), when the game knows. */
  glass?: [number, number];
};

/**
 * Somebody who can be asked over while they drink (流氓十三张's 小姐, games/rogueLady.tsx): the button that
 * asks, beside Continue, and she herself once she is here. She has the stage then; the words make room, and
 * the line under them may be another one (`note`).
 */
export type Company = { button: ReactNode; stage: ReactNode | null; note?: string };

/** "Everyone but Mia": how a long list of names is said when only one or two of the table are spared (null: say the names). */
export function allBut(who: string[], table: string[], zh: boolean): string | null {
  const spared = table.filter((n) => !who.includes(n));
  if (who.length < 4 || !spared.length || spared.length > 2) return null;
  return zh ? `除了 ${spared.join(" 和 ")}，所有人` : `Everyone but ${spared.join(" and ")}`;
}

/** What makes room when company comes; the big words get smaller on their way. */
const SHRINKS = [".stamp-big", ".stamp-second"];
const MOVES = [".stamp-figure", ".stamp-names", ...SHRINKS, ".stamp-note", ".stamp-foot"];
/** Where each of them is on the screen; given `each`, what it makes of each. */
function places(root: HTMLElement | null): Map<string, DOMRect>;
function places<T>(root: HTMLElement | null, each: (el: HTMLElement, at: DOMRect, sel: string) => T): T[];
function places<T>(root: HTMLElement | null, each?: (el: HTMLElement, at: DOMRect, sel: string) => T) {
  const found = MOVES.flatMap((sel) => {
    const el = root?.querySelector<HTMLElement>(sel);
    return el ? [{ sel, el, at: el.getBoundingClientRect() }] : [];
  });
  return each ? found.map(({ sel, el, at }) => each(el, at, sel)) : new Map(found.map(({ sel, at }) => [sel, at]));
}

/**
 * The moment every turn ends on: the room flashes, one huge word slams down, the glass slides
 * in and its level drops. Poster scale on purpose.
 */
export function PenaltyStamp({
  call,
  onDone,
  customText,
  names: nameNode,
  actions,
  volume = 1,
  emptied = false,
  figure,
  scene = false,
  company,
  watch = null,
  doneWord,
}: {
  call: PenaltyCall | null;
  onDone: () => void;
  /** Online: the table's own penalty (set by the host) instead of this phone's setting. */
  customText?: string;
  /** The names in other words: online, with a mark for each one who has already drunk; or everyone but one (`allBut`). */
  names?: ReactNode;
  /** Online: what this phone can do about it (I drank / call the buddy) instead of Continue. */
  actions?: ReactNode;
  /** Quieter for a phone that is only watching. */
  volume?: number;
  /** Online: this phone said it drank; the glass goes down to the last drop. */
  emptied?: boolean;
  /** The game's own picture over the names, in place of the glass (流氓十三张: whoever it landed on, drinking). */
  figure?: ReactNode;
  /** The game shows the drinking itself, on the whole screen behind these words (七八九: the phone is the glass). */
  scene?: boolean;
  /** Who can be asked over, with `figure` (online, `actions` holds the button). */
  company?: Company;
  /**
   * Online, and it is somebody else's: who drinks, quietly, over the game alone (the element given here), so that the one
   * phone that slams and turns red is theirs (流氓十三张; with a dozen people nobody could tell whose it was). A tap puts it away.
   */
  watch?: Element | null;
  /** What its button says, where there is more to say than Continue (流氓十三张: whose turn it is then). */
  doneWord?: string;
}) {
  const { ui, lang, sound } = useStore();
  const local = usePenaltyText();
  const custom = customText === undefined ? null : customText.trim();
  const base = custom === null ? local : { sip: custom || ui("sip"), full: custom || ui("finish"), isCustom: !!custom };
  const penalty = call?.say ? { sip: call.say, full: call.say, isCustom: true } : base;
  const [level, setLevel] = useState(1);
  const layer = useRef<HTMLDivElement>(null);
  const sceneNow = useRef(scene);
  sceneNow.current = scene;
  const entrance = useRef<gsap.core.Timeline | null>(null);

  // Company has come: the words shrink and step aside for her from where they stood, so they are measured
  // while the old picture is still up.
  const joined = !!company?.stage;
  const was = useRef({ joined, at: new Map<string, DOMRect>() });
  if (joined !== was.current.joined) was.current = { joined, at: joined ? places(layer.current) : new Map() };
  useLayoutEffect(() => {
    const root = layer.current;
    const { at } = was.current;
    if (!joined || !root || !at.size || reduced()) return;
    // (asked for before the stamp has finished coming down: it is down now)
    entrance.current?.progress(1);
    const tweens = places(root, (el, now, sel) => {
      const old = at.get(sel);
      if (!old || !now.height) return null;
      const x = old.left + old.width / 2 - (now.left + now.width / 2);
      const y = old.top + old.height / 2 - (now.top + now.height / 2);
      return gsap.fromTo(el, { x, y, scale: SHRINKS.includes(sel) ? old.height / now.height : 1 }, { x: 0, y: 0, scale: 1, duration: 0.5, ease: "power3.out" });
    });
    return () => tweens.forEach((t) => t?.progress(1).kill());
  }, [joined]);

  useEffect(() => {
    if (!call || watch) return;
    const [from, to] = call.glass ?? [1, call.kind === "safe" ? 1 : call.kind === "full" ? 0.02 : call.kind === "two" ? 0.5 : 0.72];
    setLevel(from);
    haptic([20, 40, 30]);
    const timers: number[] = [];
    if (sound) {
      if (call.kind === "safe") timers.push(window.setTimeout(() => sfx.safe(), 120));
      else {
        timers.push(window.setTimeout(() => sfx.stamp(volume), 90));
        if (call.kind === "everyone") timers.push(window.setTimeout(() => sfx.clink(volume), 560));
        // (online the game says so only once it has drawn it: asked when the time comes)
        timers.push(window.setTimeout(() => !sceneNow.current && sfx.pour(call.kind === "full" ? 1.2 : call.kind === "two" ? 0.8 : 0.55, volume), 760));
      }
    }
    timers.push(window.setTimeout(() => setLevel(to), 700));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // volume is fixed for a given call
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call, sound]);

  useEffect(() => {
    if (emptied) setLevel(0.02);
  }, [emptied]);

  // with a keyboard or a screen reader: the stamp covers the whole screen, so focus moves onto its
  // first button, Tab stays on the stamp's buttons, and Esc lets it go like its own button does
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const root = layer.current;
    if (!call || !root || watch) return;
    const before = document.activeElement as HTMLElement | null;
    (root.querySelector<HTMLElement>(".stamp-foot .stamp-done") ?? root.querySelector<HTMLElement>(".stamp-foot button"))?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        doneRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const list = Array.from(root.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]"));
      if (!list.length) return;
      const i = list.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus();
    };
    // (capture: Esc closes the stamp, not a sheet under it)
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      if (before?.isConnected && (document.activeElement === document.body || root.contains(document.activeElement))) before.focus({ preventScroll: true });
    };
  }, [call, watch]);

  useLayoutEffect(() => {
    if (!call || !layer.current) return;
    const q = gsap.utils.selector(layer);
    if (reduced()) return;
    const safe = call.kind === "safe";
    const tl = gsap.timeline();
    if (watch) {
      tl.fromTo(layer.current, { opacity: 0 }, { opacity: 1, duration: 0.24 })
        .fromTo(q(".stamp-figure"), { y: 40, scale: 0.7, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.5)" }, 0.06)
        .fromTo([...q(".stamp-names"), ...q(".stamp-does"), ...q(".stamp-note"), ...q(".stamp-foot")], { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.34, stagger: 0.06 }, 0.14);
      entrance.current = tl;
      return () => {
        tl.kill();
        entrance.current = null;
      };
    }
    tl.fromTo(layer.current, { opacity: 0 }, { opacity: 1, duration: 0.18 })
      .fromTo(q(".stamp-flash"), { opacity: safe ? 0.55 : 0.9 }, { opacity: 0, duration: 0.7, ease: "power2.out" }, 0.06)
      .fromTo(q(".stamp-names"), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35 }, 0.05)
      .fromTo(q(".stamp-seal"), { scale: 2.6, rotate: -16, opacity: 0 }, { scale: 1, rotate: -5, opacity: 1, duration: 0.42, ease: "back.out(2.2)" }, 0.08)
      .to(q(".stamp-seal"), { rotate: -3, duration: 0.6, ease: "elastic.out(1.2, 0.35)" }, ">")
      .fromTo(q(".stamp-second"), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35 }, 0.36)
      .fromTo(q(".stamp-glass"), { x: 170, rotate: 10, opacity: 0 }, { x: 0, rotate: 0, opacity: 1, duration: 0.7, ease: "back.out(1.3)" }, 0.32)
      .fromTo(q(".stamp-figure"), { y: 90, scale: 0.4, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.55, ease: "back.out(1.7)" }, 0.12)
      .fromTo(q(".stamp-note"), { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.5)
      .fromTo(q(".stamp-foot"), { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, 0.7);
    if (!safe) tl.fromTo(q(".stamp-stage"), { x: -10 }, { x: 0, duration: 0.55, ease: "elastic.out(1.6, 0.18)" }, 0.14);
    entrance.current = tl;
    return () => {
      tl.kill();
      entrance.current = null;
    };
  }, [call, watch]);

  // Upright, the glass stands at the stage's right edge beside the stamp. It goes as high as it can
  // without covering a word of the stamp, and whatever comes next (the note, the buttons) moves down
  // until it is clear of the glass. Held sideways the stamp is laid out in columns instead (see
  // landscape.css) and none of this applies.
  const glassShown = !!call && call.kind !== "safe" && !penalty.isCustom && !figure && !scene;
  useLayoutEffect(() => {
    const root = layer.current;
    if (!glassShown || !root) return;
    const stage = root.querySelector<HTMLElement>(".stamp-stage");
    const seal = root.querySelector<HTMLElement>(".stamp-seal");
    const glass = root.querySelector<HTMLElement>(".stamp-glass");
    if (!stage || !seal || !glass) return;
    const words = Array.from(seal.children) as HTMLElement[];
    let last = "";
    const fit = () => {
      let top = "";
      let room = "";
      if (getComputedStyle(glass).position === "absolute") {
        // layout boxes, so the seal's slam (scale, rotation) doesn't move the measurements
        const sealTop = seal.offsetTop;
        const sealBottom = sealTop + seal.offsetHeight;
        const height = glass.offsetHeight;
        // the drawn glass starts a little inside its box
        const glassLeft = stage.clientWidth + 2 - glass.offsetWidth + 10;
        let t = sealBottom - height;
        for (const w of words) {
          if (seal.offsetLeft + w.offsetLeft + w.offsetWidth > glassLeft) t = Math.max(t, sealTop + w.offsetTop + w.offsetHeight);
        }
        t = Math.max(t, sealTop);
        // what follows the seal starts a gap below it; it must start 8px below the glass instead
        const gap = parseFloat(getComputedStyle(stage).rowGap) || 0;
        top = `${Math.round(t)}px`;
        room = `${Math.max(0, Math.round(t + height + 8 - sealBottom - gap))}px`;
      }
      if (top + room === last) return;
      last = top + room;
      stage.style.setProperty("--glass-top", top);
      stage.style.setProperty("--glass-room", room);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    words.forEach((w) => ro.observe(w));
    return () => ro.disconnect();
  }, [call, glassShown, lang]);

  if (!call) return null;

  const safe = call.kind === "safe";
  const big = safe ? ui("safe") : penalty.isCustom ? penalty.sip : lang === "zh" ? "喝" : "Drink";
  const second = safe
    ? lang === "zh"
      ? "Safe"
      : "免罪"
    : penalty.isCustom
      ? // a penalty of the table's own is done once, twice for two sips, or as many times as the game says
        timesOf(call) > 1
        ? `×${timesOf(call)}`
        : ""
      : call.much
        ? call.much
        : call.kind === "full"
        ? ui("finish")
        : call.kind === "everyone"
          ? ui("everyoneDrinks")
          : call.kind === "two"
            ? ui("twoSips")
            : ui("sip");

  const names = call.who.length ? call.who.join(lang === "zh" ? "、" : ", ") : penalty.isCustom ? ui("everyone") : ui("everyoneDrinks");
  const cast =
    figure &&
    !safe &&
    (company ? (
      <div className="stamp-cast">
        {company.stage}
        <div className="stamp-figure">{figure}</div>
      </div>
    ) : (
      <div className="stamp-figure">{figure}</div>
    ));

  if (watch)
    return createPortal(
      <div className="stamp-layer is-watch" ref={layer} role="status" onClick={onDone}>
        <div className={`stamp-stage ${joined && !safe ? "has-company" : ""}`}>
          {cast}
          <div className="stamp-names">{nameNode ?? names}</div>
          <p className="stamp-does">{penalty.isCustom && !safe ? [big, second].filter(Boolean).join(" ") : second}</p>
          {(company?.note ?? call.note) && <p className="stamp-note">{company?.note ?? call.note}</p>}
          {actions && (
            <div className="stamp-foot" onClick={(e) => e.stopPropagation()}>
              <div className="stamp-actions">{actions}</div>
            </div>
          )}
        </div>
      </div>,
      watch,
    );

  return createPortal(
    <div className={`stamp-layer ${safe ? "is-safe" : ""} ${scene ? "is-scene" : ""}`} ref={layer} role="alertdialog" aria-live="assertive" aria-label={[names, second || big].join(lang === "zh" ? "，" : ": ")}>
      <div className="stamp-flash" aria-hidden="true" />
      <div className={`stamp-stage ${joined && !safe ? "has-company" : ""}`}>
        {cast}
        <div className="stamp-names">{nameNode ?? names}</div>
        <div className={`stamp-seal ${safe ? "stamp-safe" : ""} ${penalty.isCustom && !safe ? "stamp-custom" : ""}`}>
          <span className={`stamp-big ${lang === "zh" && !penalty.isCustom ? "zh-display" : "en-display"}`}>{big}</span>
          {second && <span className="stamp-second">{second}</span>}
        </div>
        {glassShown && (
          <div className="stamp-glass">
            <Glass level={level} size={84} />
          </div>
        )}
        {(company?.note ?? call.note) && <p className="stamp-note">{company?.note ?? call.note}</p>}
        <div className="stamp-foot">
          {actions ? (
            <div className="stamp-actions">{actions}</div>
          ) : (
            <>
              {!safe && company?.button}
              <button className="btn btn-moon btn-lg stamp-done" onClick={onDone}>
                {doneWord ?? ui("continue")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
