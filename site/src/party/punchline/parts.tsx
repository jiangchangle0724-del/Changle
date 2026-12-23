import { ArrowUp, Check, Pencil } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { PUNCH_SAFETY } from "../../data/punchline";
import type { T } from "../../i18n";
import { gsap, reduced } from "../../lib/anim";
import { art } from "../../lib/art";
import { shuffle } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import { IDEAS } from "../../shared/punchline";
import { useStore } from "../../store";
import { prop, warm } from "../../ui/props";
import { Line } from "./show/pieces";

/** What someone has written so far: the words, and which stock answer they came from, if any (it scores half). */
export type Draft = { text: string; idea?: number };
export type Ask = { k: number; prompt: T };

const stock = (i: number, zh: boolean) => (zh ? PUNCH_SAFETY[i]?.zh : PUNCH_SAFETY[i]?.en) ?? "";
/** Still the stock answer, with or without a word added. */
export const isHalf = (d: Draft | undefined, zh: boolean) => d?.idea !== undefined && d.text.includes(stock(d.idea, zh));

/** Stock answers in an order of this phone's own, three at a time: no throw brings back one from the throws before. */
export function useIdeas(kept?: number[]) {
  const pile = useRef<number[]>(kept ?? []);
  return {
    roll: () => {
      if (pile.current.length < IDEAS) pile.current = [...shuffle(PUNCH_SAFETY.map((_, i) => i)), ...pile.current];
      return pile.current.splice(-IDEAS);
    },
    keep: () => pile.current,
  };
}

/** Bigger while there is less to say. */
const sizeOf = (text: string) => {
  const han = (text.match(/[\u3000-\u9fff\uff00-\uffef]/g) ?? []).length;
  const long = han + (text.length - han) * 0.55;
  return long <= 8 ? "xl" : long <= 18 ? "lg" : long <= 34 ? "md" : "sm";
};

/**
 * Writing, as a chat: the prompt comes in as a message, and what you type is the reply, in the size it
 * will be read in. One prompt at a time, in the same box, so the keyboard stays up between them. With
 * nothing written yet the button is a die: it throws three stock answers to pick from.
 */
export function Chat({
  asks,
  sent,
  drafts,
  onDraft,
  onSend,
  roll,
  color,
  left,
  box,
}: {
  asks: Ask[];
  sent: Record<number, boolean>;
  drafts: Record<number, Draft>;
  onDraft: (k: number, d: Draft) => void;
  /** the reply to prompt `k`, trimmed */
  onSend: (k: number, d: Draft) => void;
  roll: () => number[];
  color: string;
  /** seconds left, where there is a clock */
  left?: number;
  box?: Ref<HTMLTextAreaElement>;
}) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [editing, setEditing] = useState<number | null>(null);
  const cur = asks.find((a) => a.k === editing) ?? asks.find((a) => !sent[a.k]) ?? asks[asks.length - 1];
  const k = cur.k;
  const draft = drafts[k] ?? { text: "" };
  const half = isHalf(draft, zh);
  const empty = !draft.text.trim();
  const [ideas, setIdeas] = useState<Record<number, number[]>>({});
  const [rolling, setRolling] = useState(false);
  const root = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => warm(["tumble", "die-5", "die-3"]), []);

  // the box is as tall as what is in it
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft.text, k, lang]);

  // the next prompt comes in from their side, the empty reply from yours
  const first = useRef(true);
  useLayoutEffect(() => {
    if (reduced() || !root.current) return;
    const q = gsap.utils.selector(root.current);
    const tl = gsap.timeline();
    tl.fromTo(q(".pn-in"), { x: -60, scale: 0.7, opacity: 0 }, { x: 0, scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.6)", clearProps: "transform,opacity" }, first.current ? 0.15 : 0);
    tl.fromTo(q(".pn-out"), { y: 24, scale: 0.85, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.4, ease: "back.out(1.5)", clearProps: "transform,opacity" }, "<0.12");
    first.current = false;
    return () => {
      tl.progress(1);
      tl.kill();
    };
  }, [k]);

  const send = () => {
    if (empty) return;
    const text = draft.text.replace(/\s+/g, " ").trim();
    setEditing(null);
    sfx.whoosh(0.22);
    haptic(10);
    onSend(k, half ? { text, idea: draft.idea } : { text });
  };
  const throwDie = () => {
    if (rolling) return;
    // (the keyboard makes room for the three)
    field.current?.blur();
    sfx.dice(0.5, 0.8);
    haptic(12);
    setRolling(true);
    window.setTimeout(
      () => {
        setRolling(false);
        setIdeas((x) => ({ ...x, [k]: roll() }));
        sfx.pop();
      },
      reduced() ? 60 : 520,
    );
  };
  const main = zh ? cur.prompt.zh : cur.prompt.en;
  const other = zh ? cur.prompt.en : cur.prompt.zh;
  const three = ideas[k];

  return (
    <form
      ref={root}
      className="pn-chat"
      style={{ ["--c" as string]: color } as React.CSSProperties}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="pn-in">
        <img src={art("mascot", "idle")} alt="" width={52} height={52} draggable={false} />
        <div className="pn-in-bubble">
          <span className="pn-in-top">
            {asks.length > 1 ? (
              <span className="pn-steps">
                {asks.map((a, i) => (
                  <button key={a.k} type="button" aria-current={a.k === k ? "step" : undefined} disabled={a.k === k || (!sent[a.k] && !drafts[a.k]?.text)} aria-label={zh ? `第 ${i + 1} 题` : `Prompt ${i + 1}`} onClick={() => setEditing(a.k)}>
                    <span>{sent[a.k] && a.k !== k ? <Check size={13} strokeWidth={3.6} aria-hidden="true" /> : i + 1}</span>
                  </button>
                ))}
              </span>
            ) : (
              <span className="pn-in-all">{zh ? "所有人写同一题" : "Everyone answers this one"}</span>
            )}
            {left !== undefined && left > 0 && (
              <span className={`pn-in-clock tabular ${left <= 10 ? "is-late" : ""}`} role="timer" aria-label={zh ? `还剩 ${left} 秒` : `${left} seconds left`}>
                {left}
              </span>
            )}
          </span>
          <Line id="pn-ask" text={main} />
          {other !== main && <span className="pn-in-other">{other}</span>}
        </div>
      </div>

      <div className="pn-out" onClick={() => field.current?.focus()}>
        <textarea
          ref={(el) => {
            field.current = el;
            if (typeof box === "function") box(el);
            else if (box) box.current = el;
          }}
          rows={1}
          maxLength={80}
          data-size={sizeOf(draft.text)}
          value={draft.text}
          enterKeyHint="send"
          autoCorrect="off"
          spellCheck={false}
          placeholder={zh ? "你的神回复" : "Your punchline"}
          aria-labelledby="pn-ask"
          onChange={(e) => {
            const text = e.target.value.replace(/\n/g, " ");
            onDraft(k, isHalf({ text, idea: draft.idea }, zh) ? { text, idea: draft.idea } : { text });
          }}
          onKeyDown={(e) => {
            // Enter sends (not the one that picks a word from the Chinese keyboard)
            if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            send();
          }}
        />
        <span className="pn-out-foot">
          <span className="pn-out-note tabular">{half ? (zh ? "现成的，分数减半" : "Stock answer: half points") : draft.text.length > 60 ? `${draft.text.length}/80` : ""}</span>
          {empty ? (
            <button
              type="button"
              className={`pn-send is-die ${rolling ? "is-rolling" : ""}`}
              aria-label={zh ? "掷骰子，给我三句现成的（分数减半）" : "Throw the die for three stock answers (half points)"}
              onClick={(e) => {
                e.stopPropagation();
                throwDie();
              }}
            >
              <img src={prop("die-5")} alt="" width={48} height={48} draggable={false} />
              <i style={{ backgroundImage: `url(${prop("tumble")})` }} aria-hidden="true" />
            </button>
          ) : (
            <button type="submit" className="pn-send" aria-label={zh ? "发出去" : "Send"} onClick={(e) => e.stopPropagation()}>
              <ArrowUp size={26} strokeWidth={3.2} aria-hidden="true" />
            </button>
          )}
        </span>
      </div>

      {three && !rolling ? (
        <div className="pn-ideas" role="group" aria-label={zh ? "现成的答案，分数减半" : "Stock answers, half points"}>
          {three.map((i, n) => (
            <Idea key={`${k}-${i}`} delay={n * 0.07} on={draft.idea === i && half} onPick={() => onDraft(k, { text: stock(i, zh), idea: i })}>
              {stock(i, zh)}
            </Idea>
          ))}
          {!empty && (
            <button type="button" className="pn-again" onClick={throwDie}>
              <img src={prop("die-3")} alt="" width={26} height={26} draggable={false} />
              {zh ? "再掷一次" : "Throw again"}
            </button>
          )}
        </div>
      ) : (
        <p className="pn-chat-hint">{empty ? (zh ? "想不出来？点骰子，给你三句现成的" : "Stuck? Tap the die for three stock answers") : zh ? "越短越好笑" : "Shorter is funnier"}</p>
      )}
    </form>
  );
}

function Idea({ children, delay, on, onPick }: { children: ReactNode; delay: number; on: boolean; onPick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (reduced() || !ref.current) return;
    const tw = gsap.fromTo(ref.current, { y: -26, scale: 0.5, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.4, delay, ease: "back.out(1.9)", clearProps: "transform,opacity" });
    return () => {
      tw.kill();
    };
  }, [delay]);
  return (
    <button
      ref={ref}
      type="button"
      className="pn-idea"
      aria-pressed={on}
      onClick={() => {
        sfx.tap();
        haptic(6);
        onPick();
      }}
    >
      {children}
    </button>
  );
}

/** What you sent, as the chat it was: tap one to say it better while the others are still writing. */
export function Sent({ asks, drafts, color, onEdit }: { asks: Ask[]; drafts: Record<number, Draft>; color: string; onEdit: (k: number) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <ul className="pn-sent" style={{ ["--c" as string]: color } as React.CSSProperties}>
      {asks.map((a) => (
        <li key={a.k}>
          <Line as="span" text={zh ? a.prompt.zh : a.prompt.en} />
          <button type="button" onClick={() => onEdit(a.k)} aria-label={zh ? `改：${drafts[a.k]?.text ?? ""}` : `Change: ${drafts[a.k]?.text ?? ""}`}>
            <b>{drafts[a.k]?.text}</b>
            <Pencil size={15} strokeWidth={2.6} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * The curtain between two people sharing a phone: shut while it changes hands, it opens for whoever
 * says it is theirs, and shuts again on what they wrote. `children` stand in front of it while it is shut.
 */
export function Curtain({ shut, children }: { shut: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const [l, r] = [...el.querySelectorAll(".pn-drape")];
    const to = shut ? 0 : 101;
    if (first.current || reduced()) {
      first.current = false;
      gsap.set(l, { xPercent: -to });
      gsap.set(r, { xPercent: to });
      return;
    }
    if (shut) sfx.whoosh(0.4, false);
    else sfx.whoosh(0.45);
    const tl = gsap.timeline({ defaults: { duration: shut ? 0.5 : 0.75, ease: shut ? "power3.out" : "power3.inOut" } });
    tl.to(l, { xPercent: -to, skewX: 0 }, 0).to(r, { xPercent: to, skewX: 0 }, 0);
    return () => {
      tl.kill();
    };
  }, [shut]);
  return (
    <div className={`pn-curtain ${shut ? "is-shut" : ""}`} ref={ref}>
      <span className="pn-drape" />
      <span className="pn-drape is-right" />
      {shut && <div className="pn-front">{children}</div>}
    </div>
  );
}
