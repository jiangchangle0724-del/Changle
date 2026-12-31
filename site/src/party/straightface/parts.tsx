/** 一本正经's smaller pieces: what a game can be set to, "something off with this card?", and the confetti. */
import { Check } from "lucide-react";
import { useRef, useState } from "react";
import { Sheet } from "../../components/Sheet";
import { PACK_AUDIENCE, PACK_NAMES, PACKS, type Audience, type Pack } from "../../data/straightfacePacks";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { Choice, Toggle } from "../../games/Setup";
import { confetti, type ConfettiOpts } from "../../lib/confetti";
import { sfx } from "../../lib/sfx";
import type { Level } from "../../shared/straightface/types";
import { useStore } from "../../store";
import { PACK_ART } from "./art";
import { REASONS, sendReport, type Reason } from "./feedback";
import { useSay, type Say } from "./say";
import { S } from "./text";
import { tonight } from "./tonight";

/** A layer over the whole screen for a burst of confetti; nothing with reduced motion. */
export function useConfetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  const burst = (opts: ConfettiOpts = {}) => {
    if (!reduced()) confetti(ref.current, { x: 0.5, y: 0.5, count: 170, spread: 110, power: 19, ...opts });
  };
  return { burst, layer: <canvas ref={ref} className="sf-confetti" aria-hidden="true" /> };
}

const LEVELS: Level[] = [1, 2, 3];
export const levelName = (say: Say, l: Level) => say(l === 1 ? S.level1 : l === 2 ? S.level2 : S.level3);

/** How hard the words are. */
export function LevelChoice({ level, onPick }: { level: Level; onPick: (l: Level) => void }) {
  const say = useSay();
  return <Choice label={say(S.level)} value={level} onPick={onPick} options={LEVELS.map((l) => ({ value: l, label: levelName(say, l) }))} />;
}

/** Everyone judging is most of an hour at a big table, so that starts on five rounds. 0 = everyone judges once. */
export const usualRounds = (people: number) => (people > 6 ? 5 : 0);
/** Roughly how long: everyone looks (one after another on one phone), everyone talks, and the verdict. */
export const aboutMinutes = (people: number, rounds: number, online = false) => Math.max(5, Math.round((rounds * ((people - 1) * (online ? 0.6 : 0.75) + 0.9)) / 5) * 5);

/** What the host chooses before the first round. `vote`: after the explanations everyone says who they think is honest (out loud, or on their phones). */
export type Choices = { level: Level; rounds: number; vote: boolean; seeds: boolean; own: boolean; packs: Pack[] };

/** The choices, in the sheet behind the line above the start button. Everything has a good default; nobody has to come here. */
export function Options({ value, onChange, people, online = false }: { value: Choices; onChange: (next: Partial<Choices>) => void; people: number; online?: boolean }) {
  const say = useSay();
  return (
    <>
      <LevelChoice level={value.level} onPick={(level) => onChange({ level })} />
      {people > 3 && <Choice label={say(S.howLong)} value={value.rounds} onPick={(rounds) => onChange({ rounds })} options={[3, 5].filter((k) => k < people).map((k) => ({ value: k, label: say(S.longN, { n: k }) })).concat({ value: 0, label: say(S.longAll) })} />}
      {people > 3 && <Toggle label={say(online ? S.betsOn : S.pointOn)} note={say(online ? S.betsHint : S.pointHint)} on={value.vote} onChange={(vote) => onChange({ vote })} />}
      <Toggle label={say(S.seedsOn)} note={say(S.seedsHint)} on={value.seeds} onChange={(seeds) => onChange({ seeds })} />
      <Toggle label={say(S.ownOn)} note={say(S.ownHint)} on={value.own} onChange={(own) => onChange({ own })} />
      <section className="set-item">
        <h3 className="set-label">
          {say(S.packs)} <small className="sf-sub-inline">{say(S.packsPicked, { n: value.packs.length })}</small>
        </h3>
        <PackPicker picked={value.packs} onChange={(packs) => onChange({ packs })} />
      </section>
    </>
  );
}

/**
 * The packs, as pictures, in three groups: the table's own language first, then the ones any table can
 * play, then the other language. A group's header picks all of it or none; at least one pack stays on.
 */
function PackPicker({ picked, onChange }: { picked: Pack[]; onChange: (next: Pack[]) => void }) {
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
/** Before the first round, on New Year's nights: the pack of those nights is in (unless the host took it out). */
export function InSeason({ packs }: { packs: readonly string[] | null }) {
  const say = useSay();
  const night = tonight();
  if ((night !== "nye" && night !== "cny") || !packs?.includes("newyear")) return null;
  return (
    <span className="sf-season">
      <img src={PACK_ART.newyear} alt="" width={28} height={28} />
      {say(night === "nye" ? S.nyeIn : S.cnyIn)}
    </span>
  );
}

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
