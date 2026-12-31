import { Dices, ImageDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fill } from "../i18n";
import { handOut } from "../lib/handOut";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sfx";
import { rattle, toot } from "../online/fire/sound";
import { nyeNow } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { prop } from "../ui/props";
import { newYear } from "./NyeClock";
import { nye } from "./nyeText";
import { draw, SIGNS } from "./signs";

/** the jar is shaken this long, ms; and the stick is this long on its way out */
const SHAKE = 1100;
const OUT = 520;

/**
 * 抽一支新年签: a jar of sticks; shaken, one of them comes out with something to say about the year (signs.ts). As many times
 * as they like, and a picture of it for whoever wants to send it to somebody.
 */
export function NyeSign() {
  const { tr, lang, sound } = useStore();
  const [step, setStep] = useState<"jar" | "shake" | "out">("jar");
  const [n, setN] = useState<number | null>(null);
  const [busy, setBusy] = useState<"" | "busy" | "failed">("");
  const jar = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const y = String(newYear(nyeNow()).year);

  const shake = () => {
    if (step === "shake") return;
    const next = draw(n);
    const calm = reduced();
    setBusy("");
    setStep("shake");
    haptic([14, 60, 14, 60, 14, 60, 14, 60, 22]);
    if (sound) for (let i = 0; i < 6; i++) timers.current.push(window.setTimeout(() => rattle(), (i * SHAKE) / 6));
    if (!calm)
      jar.current?.querySelector(".nye-jar")?.animate(
        Array.from({ length: 13 }, (_, i) => ({ transform: i % 12 ? `translate(${(i % 2 ? 1 : -1) * (3 + (i % 3) * 2)}px, ${-(i % 4) * 3}px) rotate(${(i % 2 ? 1 : -1) * (5 + (i % 3) * 3)}deg)` : "none" })),
        { duration: SHAKE, easing: "linear" },
      );
    timers.current.push(
      window.setTimeout(() => {
        setN(next);
        setStep("out");
        haptic([24, 30, 40]);
        if (sound) toot(next);
      }, calm ? 200 : SHAKE),
    );
  };
  const keep = async () => {
    if (n === null || busy === "busy") return;
    setBusy("busy");
    try {
      const { signPicture } = await import("./signPicture");
      await handOut(await signPicture(lang, n, y), { lang });
      setBusy("");
    } catch {
      setBusy("failed");
    }
  };
  const sign = n === null ? null : SIGNS[n];
  return (
    <section className="nye-sign" data-step={step}>
      <h2>{fill(tr(nye.sign), { year: y })}</h2>
      <button type="button" ref={jar} className="nye-jar-key" onClick={shake} aria-label={tr(nye.signGo)}>
        <span className="nye-jar" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <img key={i} className="nye-stick" src={prop("stick")} alt="" width={512} height={512} loading="lazy" draggable={false} style={{ ["--i" as string]: i }} />
          ))}
          {step === "out" && <img key={n} className="nye-stick is-out" src={prop("stick")} alt="" width={512} height={512} draggable={false} style={{ ["--out" as string]: `${OUT}ms` }} />}
          <img className="nye-cup" src={prop("cup")} alt="" width={512} height={512} loading="lazy" draggable={false} />
        </span>
      </button>
      {sign && step === "out" ? (
        <div className="nye-slip" role="status" key={n}>
          <small>{lang === "zh" ? `第 ${n! + 1} 签` : `No. ${n! + 1}`}</small>
          <strong>{sign.name[lang]}</strong>
          <p>{sign.q[lang]}</p>
          <dl>
            <div>
              <dt>{tr(nye.signDo)}</dt>
              <dd>{sign.do[lang]}</dd>
            </div>
            <div>
              <dt>{tr(nye.signDont)}</dt>
              <dd>{sign.dont[lang]}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <p className="nye-sign-how">{tr(nye.signHow)}</p>
      )}
      <div className="nye-sign-keys">
        <Button tone={step === "out" ? "quiet" : "primary"} icon={Dices} onClick={shake} disabled={step === "shake"}>
          {tr(step === "out" ? nye.signAgain : nye.signGo)}
        </Button>
        {step === "out" && (
          <Button tone="primary" icon={ImageDown} onClick={() => void keep()} busy={busy === "busy"}>
            {tr(busy === "failed" ? nye.failed : nye.signKeep)}
          </Button>
        )}
      </div>
    </section>
  );
}
