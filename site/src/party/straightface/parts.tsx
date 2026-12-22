/** 一本正经's smaller pieces: the packs, "something off with this card?", and the confetti. */
import { Check } from "lucide-react";
import { useRef, useState } from "react";
import { Sheet } from "../../components/Sheet";
import { PACK_AUDIENCE, PACK_NAMES, PACKS, type Audience, type Pack } from "../../data/straightfacePacks";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { confetti, type ConfettiOpts } from "../../lib/confetti";
import { sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { PACK_ART } from "./art";
import { REASONS, sendReport, type Reason } from "./feedback";
import { useSay } from "./say";
import { S } from "./text";

/** A layer over the whole screen for a burst of confetti; nothing with reduced motion. */
export function useConfetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  const burst = (opts: ConfettiOpts = {}) => {
    if (!reduced()) confetti(ref.current, { x: 0.5, y: 0.5, count: 170, spread: 110, power: 19, ...opts });
  };
  return { burst, layer: <canvas ref={ref} className="sf-confetti" aria-hidden="true" /> };
}

/**
 * The packs, as pictures, in three groups: the table's own language first, then the ones any table can
 * play, then the other language. A group's header picks all of it or none; at least one pack stays on.
 */
export function PackPicker({ picked, onChange }: { picked: Pack[]; onChange: (next: Pack[]) => void }) {
  const say = useSay();
  const { lang } = useStore();
  const order: Audience[] = lang === "zh" ? ["zh", "both", "en"] : ["en", "both", "zh"];
  const label: Record<Audience, T> = { zh: S.packsZh, en: S.packsEn, both: S.packsBoth };
  const toggle = (p: Pack) => {
    const on = picked.includes(p);
    if (on && picked.length === 1) return;
    sfx.tap();
    onChange(on ? picked.filter((x) => x !== p) : [...picked, p]);
  };
  const toggleGroup = (group: Pack[]) => {
    const allOn = group.every((p) => picked.includes(p));
    const next = allOn ? picked.filter((p) => !group.includes(p)) : [...new Set([...picked, ...group])];
    if (!next.length) return;
    sfx.tap();
    onChange(next);
  };
  return (
    <div className="sf-pack-groups">
      {order.map((a) => {
        const group = PACKS.filter((p) => PACK_AUDIENCE[p] === a);
        const allOn = group.every((p) => picked.includes(p));
        return (
          <section key={a} className="sf-pack-group">
            <div className="sf-pack-group-head">
              <span className="field-label">{say(label[a])}</span>
              <button type="button" className="link-btn" onClick={() => toggleGroup(group)}>
                {say(allOn ? S.groupNone : S.groupAll)}
              </button>
            </div>
            <div className="sf-pack-grid" role="group" aria-label={say(label[a])}>
              {group.map((p) => {
                const on = picked.includes(p);
                return (
                  <button key={p} type="button" className={`sf-pack ${on ? "is-on" : ""}`} aria-pressed={on} onClick={() => toggle(p)}>
                    <img src={PACK_ART[p]} alt="" width={48} height={48} loading="lazy" />
                    <span>{lang === "zh" ? PACK_NAMES[p].zh : PACK_NAMES[p].en}</span>
                    {on && (
                      <span className="sf-pack-check" aria-hidden="true">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const REASON_TEXT: Record<Reason, T> = { wrong: S.reasonWrong, easy: S.reasonEasy, unfit: S.reasonUnfit, other: S.reasonOther };

/** "Something off with this card?": a reason, a note if they like, sent to the owner's desk; then thanks. */
export function ReportCard({ card, term }: { card: string; term: T }) {
  const say = useSay();
  const { lang } = useStore();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const word = term.zh.trim() !== "" && term.en.startsWith(term.zh) ? term.zh : lang === "zh" ? term.zh : term.en;
  const close = () => setOpen(false);
  const send = async () => {
    if (!reason || state === "sending") return;
    setState("sending");
    setState((await sendReport(card, reason, note.trim(), lang)) ? "sent" : "failed");
  };
  return (
    <>
      <button type="button" className="link-btn sf-report-link" onClick={() => setOpen(true)} disabled={state === "sent"}>
        {say(state === "sent" ? S.reportThanks : S.reportLink)}
      </button>
      <Sheet open={open} onClose={close} title={say(S.reportTitle)}>
        {state === "sent" ? (
          <div className="stack sf-report">
            <p>{say(S.reportThanks)}</p>
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={close}>
              {say(S.reportClose)}
            </button>
          </div>
        ) : (
          <div className="stack sf-report">
            <p className="hint">{say(S.reportFor, { term: word })}</p>
            <div className="sf-reasons" role="radiogroup" aria-label={say(S.reportTitle)}>
              {REASONS.map((r) => (
                <button key={r} type="button" role="radio" aria-checked={reason === r} className={`sf-reason ${reason === r ? "is-on" : ""}`} onClick={() => setReason(r)}>
                  {say(REASON_TEXT[r])}
                </button>
              ))}
            </div>
            <label className="sf-report-note">
              <span className="field-label">{say(S.reportNote)}</span>
              <span className="field">
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={3} placeholder={say(S.reportNoteHint)} />
              </span>
            </label>
            {state === "failed" && (
              <p className="hint sf-report-fail" role="alert">
                {say(S.reportFailed)}
              </p>
            )}
            <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!reason || state === "sending"} onClick={send}>
              {say(S.reportSend)}
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}
