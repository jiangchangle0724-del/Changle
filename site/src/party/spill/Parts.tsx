import { Ellipsis, SlidersHorizontal, Flame, Hand, ImageDown, ShieldCheck, Smartphone } from "lucide-react";
import { useState } from "react";
import { trackShare } from "../../lib/track";
import { Clauses } from "../../home/wish/Clauses";
import { haptic, sfx } from "../../lib/sfx";
import { enableSensors, useSensorStatus } from "../sensors";
import { refreshAudio, unlockAudio } from "../../lib/audio/engine";
import { sharePoster, type Poster } from "./poster";
import { GEARS, SAFE, sensorTrouble, TIPSY } from "./say";
import type { Beat } from "./useGears";
import "./spill.css";

/** Which fire it is on, in a word anyone reads at arm's length. */
export function GearSign({ beat, zh, big }: { beat: Beat; zh: boolean; big?: boolean }) {
  if (beat.count)
    return (
      <p className="sp-gear" data-big={big || undefined} role="status">
        <b className="tabular" key={beat.count}>{beat.count}</b>
        <span>{zh ? "拿平，别动" : "Flat and still"}</span>
      </p>
    );
  if (!beat.gear) return null;
  const to = beat.soon ?? beat.gear;
  return (
    <p className="sp-gear" data-big={big || undefined} data-gear={to} data-soon={!!beat.soon || undefined} role="status">
      <b key={to}>
        <Flame aria-hidden="true" />
        {GEARS[to].name[zh ? "zh" : "en"]}
      </b>
      <span>{GEARS[to].line[zh ? "zh" : "en"]}</span>
    </p>
  );
}

/** Before the first round, in one look: where, how, and what not to do. */
export function Safety({ zh, tipsy = true }: { zh: boolean; tipsy?: boolean }) {
  const l = zh ? "zh" : "en";
  return (
    <section className="sp-safe" aria-label={zh ? "安全" : "Safety"}>
      <ShieldCheck aria-hidden="true" />
      <ul>
        {SAFE.map((s) => (
          <li key={s.en}>
            <Clauses>{s[l]}</Clauses>
          </li>
        ))}
        {tipsy && <li>{TIPSY[l]}</li>}
      </ul>
    </section>
  );
}

/** The top of a phone with the one thing to press lit: WeChat's menu, the site's settings, or iPhone's own question. */
function WhereToPress({ what, zh }: { what: "menu" | "allow" | "site"; zh: boolean }) {
  return (
    <div className="sp-where" data-what={what} aria-hidden="true">
      <div className="sp-where-bar">
        <i data-hot={what === "site" || undefined}>{what !== "menu" && <SlidersHorizontal size={14} />}</i>
        <span>changle.ca</span>
        <i data-hot={what === "menu" || undefined}>
          <Ellipsis size={16} />
        </i>
      </div>
      {what === "allow" && (
        <div className="sp-where-ask">
          <p>{zh ? "“changle.ca”想访问动作与方向" : "“changle.ca” Would Like to Access Motion and Orientation"}</p>
          <span>{zh ? "取消" : "Cancel"}</span>
          <span data-hot>{zh ? "允许" : "Allow"}</span>
        </div>
      )}
    </div>
  );
}

/** Why the sensor doesn't answer, and what to press. */
export function Trouble({ trouble, zh }: { trouble: NonNullable<ReturnType<typeof sensorTrouble>>; zh: boolean }) {
  return (
    <section className="sp-trouble" role="alert">
      <h3>
        <Smartphone size={18} aria-hidden="true" /> {trouble.title}
      </h3>
      {trouble.shows && <WhereToPress what={trouble.shows} zh={zh} />}
      <ol>
        {trouble.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </section>
  );
}

/** 端起来: one tap opens the sound and asks for the motion sensor (an iPhone only asks from a tap). What went wrong, when something did. */
export function PickUp({ zh, onUp, block = true }: { zh: boolean; onUp?: () => void; block?: boolean }) {
  const status = useSensorStatus();
  const trouble = sensorTrouble(status, zh);
  return (
    <>
      {status !== "on" && (
        <button
          type="button"
          className={`btn btn-primary btn-lg ${block ? "btn-block" : ""}`}
          disabled={status === "asking"}
          onClick={() => {
            unlockAudio();
            void refreshAudio();
            haptic(12);
            void enableSensors().then((ok) => {
              if (!ok) return;
              sfx.lift();
              onUp?.();
            });
          }}
        >
          <Hand size={20} aria-hidden="true" />
          {status === "asking" ? (zh ? "等手机点头…" : "Asking the phone…") : trouble ? (zh ? "再试一次" : "Try again") : zh ? "端起来" : "Pick it up"}
        </button>
      )}
      {trouble && <Trouble trouble={trouble} zh={zh} />}
    </>
  );
}

export function SharePoster({ make }: { make: () => Poster }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const zh = make().lang === "zh";
  return (
    <button
      type="button"
      className="btn btn-ghost"
      data-follow="no"
      disabled={state === "busy"}
      onClick={() => {
        setState("busy");
        sfx.shutter();
        haptic(10);
        sharePoster(make())
          .then((out) => {
            if (out) trackShare("spill");
            setState("idle");
          })
          .catch(() => setState("failed"));
      }}
    >
      <ImageDown size={18} aria-hidden="true" />
      {state === "failed" ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : state === "busy" ? (zh ? "正在画…" : "Drawing it…") : zh ? "存下这碗汤" : "Save the picture"}
    </button>
  );
}
