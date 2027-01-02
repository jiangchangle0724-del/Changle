import { Check, ChevronRight, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { art } from "../lib/art";
import { useStore } from "../store";
import { Switch } from "../ui/Switch";
import "./Setup.css";

/*
 * What a game can be set to, in the sheet behind the line above its buttons (GameShell `setup`): one
 * look for every game. Everything already has a good default; each choice says what it does only when
 * its name doesn't.
 */

/** One question and its answers. Few and short: side by side. More, or longer: chips. */
export function Choice<V extends string | number | boolean>({
  label,
  note,
  value,
  options,
  onPick,
}: {
  label: string;
  note?: ReactNode;
  value: V;
  options: { value: V; label: ReactNode; off?: boolean }[];
  onPick: (v: V) => void;
}) {
  const wide = options.length > 4;
  return (
    <section className="set-item">
      <h3 className="set-label">{label}</h3>
      <div className={wide ? "picker" : "seg"} role="group" aria-label={label}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" className={wide ? "chip" : undefined} aria-pressed={value === o.value} disabled={o.off} onClick={() => onPick(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {note && <p className="set-note">{note}</p>}
    </section>
  );
}

/** Any number of answers at once. */
export function Several<V extends string>({ label, note, picked, options, onToggle, aside }: { label: string; note?: ReactNode; picked: V[]; options: { value: V; label: ReactNode }[]; onToggle: (v: V) => void; aside?: ReactNode }) {
  return (
    <section className="set-item">
      <div className="set-head">
        <h3 className="set-label">{label}</h3>
        {aside}
      </div>
      <div className="picker" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" className="chip" aria-pressed={picked.includes(o.value)} onClick={() => onToggle(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {note && <p className="set-note">{note}</p>}
    </section>
  );
}

/** On or off, with what it does under its name. */
export function Toggle({ label, note, on, onChange, disabled, icon }: { label: string; note?: ReactNode; on: boolean; onChange: (on: boolean) => void; disabled?: boolean; icon?: ReactNode }) {
  return (
    <div className="set-item set-toggle">
      <Switch block on={on} onChange={onChange} disabled={disabled}>
        <span className="set-toggle-name">
          {icon}
          <span>
            {label}
            {note && <small>{note}</small>}
          </span>
        </span>
      </Switch>
    </div>
  );
}

/** How many. */
export function Stepper({ label, note, value, min, max, onChange }: { label: string; note?: ReactNode; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const zh = useStore().lang === "zh";
  return (
    <div className="set-item">
      <div className="set-head set-step">
        <h3 className="set-label">{label}</h3>
        <div className="set-count">
          <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={zh ? `${label}：少一个` : `${label}: one fewer`}>
            <Minus size={18} aria-hidden="true" />
          </button>
          <output className="tabular">{value}</output>
          <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={zh ? `${label}：多一个` : `${label}: one more`}>
            <Plus size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {note && <p className="set-note">{note}</p>}
    </div>
  );
}

/** Ways to play that need a line each to tell apart: one per row (`toy`: with a picture of its own in front). */
export function Ways<V extends string>({ label, value, options, onPick }: { label: string; value: V; options: { value: V; label: string; note?: ReactNode; toy?: string; off?: boolean }[]; onPick: (v: V) => void }) {
  return (
    <section className="set-item">
      <h3 className="set-label">{label}</h3>
      <div className="set-ways" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" className="set-way" aria-pressed={value === o.value} disabled={o.off} onClick={() => onPick(o.value)}>
            {o.toy && <img src={art("thumb", o.toy)} alt="" width={288} height={288} decoding="async" draggable={false} />}
            <span>
              <strong>{o.label}</strong>
              {o.note && <small>{o.note}</small>}
            </span>
            <Check size={20} strokeWidth={3} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}

/** The way to a screen of its own (自己出题, 每人底线): its name, what it is, how many so far. */
export function More({ icon, label, note, count, onOpen }: { icon: ReactNode; label: string; note?: ReactNode; count?: number; /** missing: not just now (the note says when) */ onOpen?: () => void }) {
  return (
    <button type="button" className="set-more" onClick={onOpen} disabled={!onOpen}>
      {icon}
      <span>
        <strong>{label}</strong>
        {note && <small>{note}</small>}
      </span>
      {!!count && <em className="tabular">{count}</em>}
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  );
}
