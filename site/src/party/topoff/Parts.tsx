import { ImageDown, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Choice, Toggle } from "../../games/Setup";
import { Clauses } from "../../home/wish/Clauses";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { GLASS_IDS, GLASSES, LIMITS, type Awards, type Glass, type Pose } from "../../shared/topoff/rules";
import { GLASS, mlSay, POSE, safety, steps } from "./say";
import { sharePoster, type Poster } from "./poster";
import "../spill/spill.css";
import "./topoff.css";

export function Safety({ zh, pose, pillow = false }: { zh: boolean; pose: Pose; pillow?: boolean }) {
  return (
    <section className="sp-safe" aria-label={zh ? "安全" : "Safety"}>
      <ShieldCheck aria-hidden="true" />
      <ul>
        {safety(pose, pillow).map((s) => (
          <li key={s.en}>
            <Clauses>{s[zh ? "zh" : "en"]}</Clauses>
          </li>
        ))}
      </ul>
    </section>
  );
}
export function Steps({ zh, pose }: { zh: boolean; pose: Pose }) {
  return (
    <ol className="tio-steps">
      {steps(pose, zh).map((s) => (
        <li key={s}>
          <span>
            <Clauses>{s}</Clauses>
          </span>
        </li>
      ))}
    </ol>
  );
}

export type Settings = { glass: Glass; pose: Pose; limit: number };
export const settingsSay = (s: Settings, zh: boolean) => [GLASS[s.glass][zh ? "zh" : "en"], POSE[s.pose][zh ? "zh" : "en"], zh ? `每趟 ${s.limit} 秒` : `${s.limit}s a trip`];
export function SettingsRows({ zh, value, onChange }: { zh: boolean; value: Settings; onChange: (s: Partial<Settings>) => void }) {
  const l = zh ? "zh" : "en";
  return (
    <>
      <Choice label={zh ? "杯子" : "Glass"} note={zh ? "越满越多，也越容易洒" : "More in it, and quicker to spill"} value={value.glass} options={GLASS_IDS.map((g) => ({ value: g, label: `${GLASS[g][l]} ${GLASSES[g].ml}` }))} onPick={(glass) => onChange({ glass })} />
      <Choice label={zh ? "怎么起" : "Starting from"} note={value.pose === "sit" ? (zh ? "坐着仰头，站直，原地转一圈再倒。腰不好、场地小选这个" : "Head back in a chair, stand, turn once, pour. For bad backs and small rooms") : zh ? "躺在垫子上起来，走大约 3 米" : "Off a mat, then about ten feet to the table"} value={value.pose} options={(["lie", "sit"] as const).map((p) => ({ value: p, label: POSE[p][l] }))} onPick={(pose) => onChange({ pose })} />
      <Choice label={zh ? "每趟限时" : "Time for a trip"} value={value.limit} options={LIMITS.map((n) => ({ value: n as number, label: zh ? `${n} 秒` : `${n}s` }))} onPick={(limit) => onChange({ limit })} />
    </>
  );
}
export function PillowRow({ zh, on, onChange }: { zh: boolean; on: boolean; onChange: (on: boolean) => void }) {
  return <Toggle label={zh ? "抱枕模式" : "Pillow"} note={zh ? "怀里抱个枕头走：手机掉了有东西接，手也没空扶" : "Hug one all the way: it catches the phone and keeps hands busy"} on={on} onChange={onChange} />;
}

/** 铁头, 洒水车 and the quickest, as lines for the list and the picture. */
export function awardLines(a: Awards, name: (pid: string | null) => string, zh: boolean): { label: string; who: string; say: string }[] {
  return [
    a.iron && { label: zh ? "铁头" : "Iron Forehead", who: name(a.iron.pid), say: mlSay(a.iron.ml) },
    a.sprinkler && { label: zh ? "洒水车" : "The Sprinkler", who: name(a.sprinkler.trip.pid), say: zh ? `洒了 ${a.sprinkler.lost} ml` : `lost ${a.sprinkler.lost} ml` },
    a.quick && { label: zh ? "走得最快" : "Quickest", who: name(a.quick.pid), say: zh ? `${(a.quick.ms / 1000).toFixed(1)} 秒` : `${(a.quick.ms / 1000).toFixed(1)}s` },
  ].filter((x) => !!x);
}
export function AwardList({ lines }: { lines: ReturnType<typeof awardLines> }) {
  return (
    <dl className="sp-awards">
      {lines.map((l) => (
        <div key={l.label}>
          <dt>{l.label}</dt>
          <dd>
            {l.who} <b className="tabular">{l.say}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SharePoster({ make, zh }: { make: () => Poster; zh: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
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
            if (out) trackShare("topoff");
            setState("idle");
          })
          .catch(() => setState("failed"));
      }}
    >
      <ImageDown size={18} aria-hidden="true" />
      {state === "failed" ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : state === "busy" ? (zh ? "正在画…" : "Drawing it…") : zh ? "存下这两桶" : "Save the picture"}
    </button>
  );
}
