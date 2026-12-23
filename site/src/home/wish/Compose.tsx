import { ChevronDown, Send } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Sheet } from "../../components/Sheet";
import type { Lang } from "../../i18n";
import { haptic, homeSfx as sfx } from "../../lib/homeAudio";
import { reduced } from "../../lib/motion";
import { Tick } from "../../lib/tick";
import { savedName, saveName } from "../../online/config";
import { cut, likely, long, tidyLine, tidyLines, WISH_LONG, WISH_MORE, WISH_NAME, wishProblem, type Wish } from "../../shared/wish";
import { Art } from "../../ui/Art";
import { Button } from "../../ui/Button";
import { Clauses } from "./Clauses";
import { already } from "./have";
import { PAPERS } from "./jar/papers";
import { sendWish, sorry } from "./send";
import { unfold, WantButton, writing } from "./Slip";
import { fill, paper as paperOfWish, said, STARTS, W } from "./words";

// a wish half written stays put while you look round
type Draft = { text: string; desc: string; paper: number };
const DRAFT = "changle.wish";
function loadDraft(): Draft {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null") as Partial<Draft> | null;
    if (d && typeof d === "object") return { text: String(d.text ?? ""), desc: String(d.desc ?? ""), paper: Number(d.paper) in PAPERS ? Number(d.paper) : anyPaper() };
  } catch {
    /* none */
  }
  return { text: "", desc: "", paper: anyPaper() };
}
const anyPaper = () => Math.floor(Math.random() * PAPERS.length);
function keepDraft(d: Draft | null) {
  try {
    if (d && (d.text || d.desc)) sessionStorage.setItem(DRAFT, JSON.stringify(d));
    else sessionStorage.removeItem(DRAFT);
  } catch {
    /* fine */
  }
}

const FOLDS = 6;

/**
 * Writing a wish: one strip of paper in the colour you like, one line on it. What the site has already,
 * and what someone wished for before, shows up as you write; sent, the paper folds itself into a star.
 */
export function Compose({ open, onClose, lang, wishes, onWant, onSent }: { open: boolean; onClose: () => void; lang: Lang; wishes: Wish[]; onWant: (w: Wish) => void; onSent: (r: { wish: Wish; same?: boolean }, from: { x: number; y: number }) => void }) {
  const [draft, setDraft] = useState(loadDraft);
  const { text, desc, paper } = draft;
  const [name, setName] = useState(() => cut(savedName(), WISH_NAME));
  const [more, setMore] = useState(!!desc);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [folding, setFolding] = useState<{ wish: Wish; same?: boolean } | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const folds = useRef<HTMLDivElement>(null);
  const extra = useRef<HTMLDivElement>(null);
  const zh = lang === "zh";

  useEffect(() => keepDraft(draft), [draft]);
  const edit = (d: Partial<Draft>) => {
    setDraft((x) => ({ ...x, ...d }));
    setError("");
  };

  // with a mouse and keys at hand, straight to writing; on a phone the paper waits for a finger
  useEffect(() => {
    if (open && window.matchMedia("(hover: hover) and (pointer: fine)").matches) window.setTimeout(() => field.current?.focus({ preventScroll: true }), 60);
  }, [open]);

  // on a short phone the keyboard leaves room for little: what is being written in stays clear of the button
  const clear = () => {
    const body = strip.current?.closest(".sheet-body");
    const button = body?.querySelector(".write-send button");
    const at = document.activeElement;
    if (!button || !body!.contains(at) || !at!.matches("textarea, input")) return;
    const over = (at === field.current ? strip.current! : at!).getBoundingClientRect().bottom + 16 - button.getBoundingClientRect().top;
    if (over > 0) body!.scrollBy({ top: over });
  };
  useEffect(() => {
    const vv = window.visualViewport;
    if (!open || !vv) return;
    const later = () => requestAnimationFrame(clear);
    vv.addEventListener("resize", later);
    return () => vv.removeEventListener("resize", later);
  }, [open]);

  // the box is as tall as what's in it
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "0";
    el.style.height = `${el.scrollHeight}px`;
    clear();
  }, [text, open, lang]);

  const have = useMemo(() => already(text), [text]);
  const near = useMemo(() => likely(text, wishes.filter((w) => w.status !== "done" && !w.hidden), 2), [text, wishes]);
  const left = WISH_LONG[1] - long(tidyLine(text));

  const send = async () => {
    if (busy || folding) return;
    // (a start with nothing after it is a wish too, without its colon)
    const t = tidyLine(text).replace(/[\s:：,，、]+$/, "");
    const d = tidyLines(desc);
    const wrong = wishProblem(t, d);
    if (wrong) {
      setError(sorry(wrong, lang));
      if (wrong !== "links") field.current?.focus();
      strip.current?.animate?.(reduced() ? [] : [{ transform: "none" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "none" }], { duration: 260 });
      return;
    }
    setBusy(true);
    setError("");
    try {
      // (the name they play under goes with it only if they've seen it standing there)
      const by = more ? tidyLine(name) : "";
      const r = await sendWish({ text: t, desc: d, name: by, paper });
      if (by) saveName(by);
      field.current?.blur();
      setFolding(r);
    } catch (e) {
      setError(sorry(e, lang));
      haptic(20);
    } finally {
      setBusy(false);
    }
  };

  // sent: the paper folds itself up, and what's left is a star
  useLayoutEffect(() => {
    if (!folding) return;
    const at = () => {
      const r = strip.current!.getBoundingClientRect();
      // (closed while it was being sent: up from the bottom of the screen, where the sheet was)
      return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight * 0.8 };
    };
    const done = () => {
      const from = at();
      setDraft({ text: "", desc: "", paper: anyPaper() });
      setMore(false);
      setFolding(null);
      onSent(folding, from);
    };
    if (reduced() || !folds.current) return done();
    const strips = folds.current;
    const runs = unfold(Array.from(strips.children) as HTMLElement[], strip.current!.offsetWidth, 340, true);
    runs[0].onfinish = () => {
      // (the sheet shows it until it is gone itself: the folded paper goes as the star comes out of it, and what has finished stays as it is)
      strips.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" });
      done();
    };
    return () => runs.forEach((r) => r.playState !== "finished" && r.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folding]);

  const shownText = tidyLine(text);
  return (
    <Sheet open={open} onClose={onClose} title={W.wish[lang]} gel={PAPERS[paper]}>
      <form
        className="write"
        style={{ ["--paper" as string]: PAPERS[paper] } as CSSProperties}
        onFocus={() => window.setTimeout(clear, 80)}
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="write-papers" role="radiogroup" aria-label={zh ? "挑一张纸" : "Pick a paper"}>
          {PAPERS.map((c, i) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={i === paper}
              aria-label={(zh ? ["柠檬黄", "琥珀黄", "粉色", "水蓝", "青柠绿", "紫色", "珊瑚红"] : ["lemon", "amber", "pink", "aqua", "lime", "violet", "coral"])[i]}
              onClick={() => {
                sfx.tap();
                haptic(4);
                edit({ paper: i });
              }}
            >
              <span className="star-pic" style={{ ["--n" as string]: i } as CSSProperties} aria-hidden="true" />
              <Tick />
            </button>
          ))}
        </div>

        <div className="write-strip" ref={strip} data-folding={folding ? "" : undefined}>
          <label className="write-ask" htmlFor="wish-text">
            {W.ask[lang]}
          </label>
          <textarea
            id="wish-text"
            ref={field}
            rows={2}
            value={text}
            data-size={writing(shownText || W.placeholder[lang], lang)}
            placeholder={W.placeholder[lang]}
            aria-invalid={!!error || undefined}
            aria-describedby="wish-note"
            enterKeyHint="send"
            autoCapitalize="sentences"
            onChange={(e) => edit({ text: e.target.value.replace(/\n/g, " ") })}
            onKeyDown={(e) => {
              // (Enter picks a word while a Chinese keyboard is still spelling it)
              if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                e.preventDefault();
                void send();
              }
            }}
          />
          {folding && (
            <div className="slip-folds" ref={folds} aria-hidden="true">
              {Array.from({ length: FOLDS }, (_, i) => (
                <span className="slip-fold" key={i} style={{ width: `${100 / FOLDS}%` }}>
                  <span className="slip-face" style={{ width: `${FOLDS * 100}%`, left: `${-i * 100}%` }}>
                    <span className="slip-text" data-size={writing(said(folding.wish, lang), lang)}>
                      <Clauses>{said(folding.wish, lang)}</Clauses>
                    </span>
                  </span>
                  <i />
                </span>
              ))}
            </div>
          )}
        </div>
        <p id="wish-note" className={error ? "write-note is-wrong" : "write-note"} role={error ? "alert" : undefined}>
          {error || (left < 20 ? fill(W.left[lang], { n: left }) : "")}
        </p>

        {!shownText && (
          <div className="write-starts">
            <p className="hint">{W.stuck[lang]}</p>
            <div>
              {STARTS.map(({ say, put }) => (
                <button
                  key={say.en}
                  type="button"
                  className="chip"
                  onClick={() => {
                    sfx.tap();
                    edit({ text: zh ? `${put.zh}：` : `${put.en}: ` });
                    field.current?.focus();
                  }}
                >
                  {say[lang]}
                </button>
              ))}
            </div>
          </div>
        )}

        {have && (
          <a className="write-have" href={have.href}>
            <Art name={have.art} eager />
            <span>
              <small>{(have.game ? W.exists : W.existsTool)[lang]}</small>
              <strong>{have.name[lang]}</strong>
            </span>
            <b>{(have.game ? W.play : W.open)[lang]}</b>
          </a>
        )}
        {near.length > 0 && (
          <div className="write-near">
            <p className="hint">{W.similar[lang]}</p>
            {near.map((w) => (
              <div className="wish-row" key={w.id}>
                <span className="star-pic" style={{ ["--n" as string]: paperOfWish(w) } as CSSProperties} aria-hidden="true" />
                <span className="wish-row-text" data-copy-off>
                  {said(w, lang)}
                </span>
                <WantButton small wish={w} lang={lang} onWant={onWant} />
              </div>
            ))}
          </div>
        )}

        {shownText && !more && (
          <button
            type="button"
            className="write-more"
            aria-expanded={false}
            onClick={() => {
              setMore(true);
              // (on a short phone the boxes would open under the button)
              window.setTimeout(() => extra.current?.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" }), 30);
            }}
          >
            {W.detail[lang]}
            <ChevronDown aria-hidden="true" />
          </button>
        )}
        {more && (
          <div className="write-extra" ref={extra}>
            <label className="field-label" htmlFor="wish-more">
              {W.detail[lang]}
            </label>
            <div className="field">
              <textarea id="wish-more" rows={3} value={desc} maxLength={WISH_MORE * 2} placeholder={W.detailHint[lang]} onChange={(e) => edit({ desc: cut(e.target.value, WISH_MORE) })} />
            </div>
            <label className="field-label" htmlFor="wish-name">
              {W.name[lang]}
            </label>
            <div className="field">
              <input id="wish-name" value={name} maxLength={WISH_NAME} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
            </div>
          </div>
        )}
        <div className="write-send">
          <Button type="submit" size="lg" block icon={Send} busy={busy || !!folding}>
            {W.send[lang]}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
