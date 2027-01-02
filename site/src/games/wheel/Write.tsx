import { Dices, Pencil, Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cutLabel, IDEAS, labelRoom, ours, playSlice, sliceLabel, type Slice } from "../../data/wheel";
import { PLAYS } from "../../data/wheelPlays";
import { haptic } from "../../lib/sfx";
import { useStore } from "../../store";
import { toyFor, toyOf } from "./looks";
import { toyPic } from "./pictures";
import { ownSlice } from "./presets";
import { wheelSfx } from "./sound";
import "./write.css";

/*
 * 大家来写 · the table's own wheel. Everyone puts in a slice or more: a line of their own, or a tap on
 * something ready-made. Online each on their own phone, on one phone it goes round. Meanwhile the disc
 * shows everyone's name, and whoever is done is cheering on it.
 */

/** What a tap can put in besides the games and the things to do: the wheel's own slices that fall on somebody else. */
const OURS = ["all", "neighbors", "pick", "fate", "truth", "dare"].map(ours);
const shuffled = <X,>(list: readonly X[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const pool = (): Slice[] => shuffled([...IDEAS.map((x) => ownSlice(x.toy, x.label)), ...PLAYS.map(playSlice), ...OURS]);

/**
 * One person's slices: `mine` are in already, `each` is how many there are to put in. Each one goes on
 * its way as soon as it is written; a tap takes it back to change it.
 */
export function PutIn({ mine, taken = [], each, dry, onPut, sound, children }: { mine: readonly Slice[]; /** what is on the wheel already, or in from somebody else: not offered again */ taken?: readonly string[]; each: number; /** the table plays for a penalty of its own */ dry: boolean; onPut: (list: Slice[]) => void; sound: boolean; /** under them, once they are all in */ children?: ReactNode }) {
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  // (what this phone has sent, until the table says it back)
  const [own, setOwn] = useState<readonly Slice[]>(mine);
  const heard = JSON.stringify(mine);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setOwn(mine), [heard]);
  const [text, setText] = useState("");
  const [ideas, setIdeas] = useState(pool);
  const [flying, setFlying] = useState<{ k: number; text: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const label = (s: Slice) => tr(sliceLabel(s, dry));
  const full = own.length >= each;
  // (looked at when this phone puts one in or asks for others: nothing moves under a finger because of somebody else)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fresh = useMemo(() => ideas.filter((x) => !taken.includes(x.label.zh)), [ideas, own.length]);
  const offered = useMemo(() => fresh.filter((x) => !own.some((y) => y.label.zh === x.label.zh)).slice(0, 8), [fresh, own]);

  const add = (s: Slice) => {
    if (full) return;
    const next = [...own, s];
    setOwn(next);
    setText("");
    setFlying({ k: Date.now(), text: label(s) });
    haptic(10);
    if (sound) wheelSfx.pop();
    onPut(next);
  };
  const back = (i: number) => {
    const s = own[i];
    const next = own.filter((_, k) => k !== i);
    setOwn(next);
    onPut(next);
    // their own words come back into the field; a ready-made one is a tap away anyway
    if (s.kind === "custom" && !IDEAS.some((x) => x.label.zh === s.label.zh)) setText(s.label.zh);
    window.setTimeout(() => field.current?.focus(), 30);
  };
  const words = cutLabel(text.replace(/\s+/g, " ").trim());

  return (
    <div className="wheel-put">
      <AnimatePresence>
        {flying && (
          <motion.span
            key={flying.k}
            className="wheel-put-fly"
            aria-hidden="true"
            initial={{ opacity: 1, y: 0, scale: 1 }}
            animate={{ opacity: [1, 1, 0], y: -190, scale: 0.35 }}
            transition={{ duration: 0.5, ease: [0.3, 0, 0.6, 1] }}
            onAnimationComplete={() => setFlying(null)}
          >
            {flying.text}
          </motion.span>
        )}
      </AnimatePresence>
      {own.length > 0 && (
        <ul className="wheel-put-mine" aria-label={zh ? "你塞的" : "Yours"}>
          {own.map((s, i) => (
            <li key={`${i}-${s.label.zh}`}>
              <button type="button" onClick={() => back(i)} aria-label={zh ? `改掉：${label(s)}` : `Change: ${label(s)}`}>
                <img src={toyPic(toyOf(s, dry))} alt="" width={26} height={26} />
                <span>{label(s)}</span>
                <Pencil size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {full ? (
        children
      ) : (
        <>
          <form
            className="wheel-put-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (words) add(ownSlice(toyFor(words), { zh: words, en: words }));
            }}
          >
            <input
              ref={field}
              value={text}
              maxLength={labelRoom(text)}
              enterKeyHint="send"
              autoComplete="off"
              autoCapitalize="sentences"
              onChange={(e) => setText(e.target.value)}
              aria-label={zh ? "写一件事，谁转到谁做" : "Something to do, for whoever lands on it"}
              placeholder={own.length ? (zh ? "再写一件" : "And another one") : zh ? "写一件事，谁转到谁做" : "Whoever lands on it has to…"}
            />
            <button type="submit" disabled={!words} aria-label={zh ? "塞进转盘" : "Put it on the wheel"}>
              <Plus size={26} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </form>
          <div className="wheel-put-ideas" role="group" aria-label={zh ? "现成的，点一下就塞进去" : "Ready-made: tap to put one in"}>
            <button type="button" className="wheel-put-dice" aria-label={zh ? "换一批" : "Others"} onClick={() => setIdeas(pool())}>
              <Dices size={22} aria-hidden="true" />
            </button>
            {offered.map((s) => (
              <button key={s.id + s.label.zh} type="button" onClick={() => add({ ...s, label: { ...s.label } })}>
                <img src={toyPic(toyOf(s, dry))} alt="" width={26} height={26} loading="lazy" />
                {label(s)}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The one line that says what is going on, over the slices to put in. */
export function PutInHead({ title, line, small = false }: { title: string; line: string; small?: boolean }) {
  return (
    <div className={`wheel-put-head ${small ? "is-small" : ""}`}>
      <h2>{title}</h2>
      <p>{line}</p>
    </div>
  );
}

/** Whose slice it landed on: they are only told now. */
export function WhoseSlice({ face, children }: { face?: ReactNode; children: ReactNode }) {
  return (
    <motion.p className="wheel-by" role="status" initial={{ opacity: 0, y: 26, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: "spring", stiffness: 420, damping: 20, delay: 0.35 }}>
      {face && <span aria-hidden="true">{face}</span>}
      <strong>{children}</strong>
    </motion.p>
  );
}

/** In place of the wheel's name for a turn or two: this phone may put a new slice in. */
export function PutInAsk({ children, go, onYes, onNo }: { children: ReactNode; /** what the tap does */ go: string; onYes: () => void; onNo: () => void }) {
  const { lang } = useStore();
  return (
    <div className="wheel-pick wheel-put-ask">
      <button type="button" className="game-setup" aria-haspopup="dialog" onClick={onYes}>
        <Plus aria-hidden="true" />
        <span className="game-setup-says">{children}</span>
        <span className="game-setup-change">{go}</span>
      </button>
      <button type="button" className="wheel-put-no" aria-label={lang === "zh" ? "不用了" : "No thanks"} onClick={onNo}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
