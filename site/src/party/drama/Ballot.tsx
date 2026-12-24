import { Lock, Star } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { readKind } from "../../data/dramaReadingKinds";
import type { T } from "../../i18n";
import { haptic, sfx } from "../../lib/sfx";
import type { DramaView } from "../../shared/protocol";
import { useStore } from "../../store";
import { HoldButton } from "./Act";
import { PuppetFace } from "./CueCard";
import { Words } from "./Words";
import { dressOf, MaskArt, MiniMask, stageOf, type Actor } from "./parts";
import { ActorFigure } from "./Puppet";
import type { Mood } from "./puppetArt";
import { DramaAction, useSettle } from "./ShellActions";
import { dramaSfx } from "./sound";

/*
 * Who did it, and how well they acted (Dec 21). The suspects stand against the wall, as they were on
 * stage: a tap puts the mask on one. Stars are for whoever has an opinion: nobody has to rate
 * everyone, and whoever isn't rated has three. On one phone nobody passes it round: three, two, one,
 * and the room points (`Hands`).
 */

export type Ballot = { guess: string | null; stars: Record<string, number> };

/** What someone who isn't rated gets. */
const PAR = 3;
/** Everyone's stars, par for those not rated. */
const filled = (actors: Actor[], stars: Record<string, number>) => Object.fromEntries(actors.map((a) => [a.pid, stars[a.pid] ?? PAR]));

/** The suspects, against the wall. `only`: a guess locked in during the act, which stays. */
export function Lineup({ v, actors, pick, onPick, label, only, mask = true }: { v: DramaView; actors: Actor[]; pick: string | null; onPick?: (pid: string) => void; label: string; only?: string | null; mask?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const palace = stageOf(v).kind === "palace";
  const dress = dressOf(v);
  return (
    <div className={`dm-lineup n${actors.length} ${pick ? "has-pick" : ""}`} role={onPick ? "radiogroup" : "group"} aria-label={label}>
      {actors.map((a, i) => {
        const on = pick === a.pid;
        const inside = (
          <>
            <span className="dm-lineup-figure" style={{ ["--i" as string]: i }}>
              <ActorFigure seat={a.seat} role={dress ?? a.dress ?? a.role} palace={palace} mood={on ? (mask ? "scared" : "proud") : "calm"} />
              {on && mask && (
                <span className="dm-lineup-mask" aria-hidden="true">
                  <MaskArt culprit />
                </span>
              )}
            </span>
            <strong>{a.name}</strong>
            <small>{zh ? a.role.zh : a.role.en}</small>
          </>
        );
        return onPick ? (
          <button
            key={a.pid}
            type="button"
            role="radio"
            aria-checked={on}
            className={`dm-suspect ${on ? "is-on" : ""}`}
            disabled={!!only && only !== a.pid}
            onClick={() => {
              onPick(a.pid);
              sfx.tap();
              haptic(8);
            }}
          >
            {inside}
          </button>
        ) : (
          <span key={a.pid} className={`dm-suspect ${on ? "is-on" : ""}`}>
            {inside}
          </span>
        );
      })}
    </div>
  );
}

/** A monologue's three secrets, to pick the real one from. */
function SecretPicks({ v, pick, onPick, label, only }: { v: DramaView; pick: string | null; onPick?: (i: string) => void; label: string; only?: string | null }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="dm-secrets" role={onPick ? "radiogroup" : "group"} aria-label={label}>
      {(v.options ?? []).map((o, i) => {
        const on = pick === String(i);
        const inside = (
          <>
            <span className="dm-secret-mark" aria-hidden="true">
              {String.fromCharCode(65 + i)}
            </span>
            {zh ? o.zh : o.en}
          </>
        );
        return onPick ? (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!!only && only !== String(i)}
            className={`dm-secret ${on ? "is-on" : ""}`}
            onClick={() => {
              onPick(String(i));
              sfx.tap();
              haptic(8);
            }}
          >
            {inside}
          </button>
        ) : (
          <p key={i} className="dm-secret">
            {inside}
          </p>
        );
      })}
    </div>
  );
}

/** Five stars for one actor: tap one, or run a finger along them. */
function Stars({ n, onChange, name }: { n: number; onChange: (n: number) => void; name: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const row = useRef<HTMLSpanElement>(null);
  const last = useRef(n);
  last.current = n;
  const at = (x: number) => {
    const r = row.current!.getBoundingClientRect();
    return Math.max(1, Math.min(5, Math.ceil(((x - r.left) / r.width) * 5)));
  };
  const set = (k: number) => {
    if (k === last.current) return;
    last.current = k;
    onChange(k);
    dramaSfx.star(k);
    haptic(6);
  };
  const move = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse" && !(e.buttons & 1)) return;
    set(at(e.clientX));
  };
  // (the row has the finger from the moment it comes down, so a tap's click is the row's too; a click
  // with no finger behind it is a keyboard's, on one star)
  return (
    <span className="dm-stars" ref={row} role="radiogroup" aria-label={zh ? `${name}的演技` : `${name}'s acting`} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={move} onClick={(e) => e.detail > 0 && set(at(e.clientX))}>
      {[1, 2, 3, 4, 5].map((k) => (
        <button key={k} type="button" role="radio" aria-checked={n === k} aria-label={`${k}`} className={`dm-star ${n >= k ? "is-on" : ""}`} onClick={(e) => e.detail === 0 && set(k)}>
          <Star size={28} strokeWidth={2} />
        </button>
      ))}
    </span>
  );
}

/** How an actor takes their stars, and what the house is saying with them. */
const TAKES: { mood: Mood; say: T }[] = [
  { mood: "calm", say: { zh: "点星星，或者用手指划", en: "Tap a star, or slide along them" } },
  { mood: "cry", say: { zh: "退票！", en: "Refund!" } },
  { mood: "sad", say: { zh: "有点出戏", en: "I could see the acting" } },
  { mood: "calm", say: { zh: "还行", en: "Not bad" } },
  { mood: "laugh", say: { zh: "有戏！", en: "Now that's acting" } },
  { mood: "proud", say: { zh: "演神了！", en: "Give them an Oscar!" } },
];

/**
 * Stars for each actor, whose puppet takes them to heart. Under the line-up (a scene) they're rows;
 * with nobody to find (a duel, a famous scene, a reading) the puppets stand beside their own.
 */
function Rates({ v, actors, stars, onStars }: { v: DramaView; actors: Actor[]; stars: Record<string, number>; onStars: (s: Record<string, number>) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const palace = stageOf(v).kind === "palace";
  const dress = dressOf(v);
  const shape = v.mode === "show" || actors.length > 3 ? "is-rows" : actors.length === 1 ? "is-solo" : "is-tall";
  return (
    <ul className={`dm-rates ${shape}`}>
      {actors.map((a, i) => {
        const n = stars[a.pid] ?? 0;
        const take = TAKES[n];
        return (
          <li key={a.pid} data-stars={n}>
            {shape === "is-rows" ? (
              <PuppetFace actor={a} dress={dress} palace={palace} size={40} mood={take.mood} />
            ) : (
              <span className="dm-rate-figure">
                <ActorFigure seat={a.seat} role={dress ?? a.dress ?? a.role} palace={palace} mood={take.mood} />
              </span>
            )}
            <span className="dm-rate-who">
              <strong>{a.name}</strong>
              <small>{v.mode === "read" ? "" : zh ? a.role.zh : a.role.en}</small>
            </span>
            <Stars n={n} name={a.name} onChange={(k) => onStars({ ...stars, [a.pid]: k })} />
            {shape !== "is-rows" && (
              <em key={n} className={`dm-rate-say ${n ? "is-on" : ""}`}>
                {n || !i ? (zh ? take.say.zh : take.say.en) : ""}
              </em>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** What the stars are for, in each mode. */
function starAsk(v: DramaView): T {
  if (v.mode === "read" && v.read) return readKind(v.read.kind)?.ask ?? { zh: "读得怎么样？", en: "How was that?" };
  if (v.mode === "classic") return { zh: "像不像原片？", en: "How close to the original?" };
  if (v.mode === "pk") return { zh: "谁演得更像？", en: "Who sold it?" };
  return { zh: "谁演得好？", en: "Who can act?" };
}

/**
 * Someone's own ballot, on their phone: pick the culprit (in a scene; in a monologue, one of the
 * three secrets), then stars for whoever they like. With nobody watching, an actor votes too, on
 * everyone but themselves (`me`).
 */
export function BallotForm({ v, actors: all, onSubmit, submitted, inShell, me }: { v: DramaView; actors: Actor[]; onSubmit: (b: Ballot) => void; submitted?: Ballot | null; inShell?: boolean; me?: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const actors = me ? all.filter((a) => a.pid !== me) : all;
  const tx = (x: T) => (zh ? x.zh : x.en);
  const show = v.mode === "show";
  // 当场识破: a guess locked in while the scene played is the guess, for good
  const held = show ? (v.myLock ?? null) : null;
  const [guess, setGuess] = useState<string | null>(held ?? submitted?.guess ?? null);
  const [stars, setStars] = useState<Record<string, number>>(submitted?.stars ?? {});
  const ready = show ? !!guess : actors.some((a) => stars[a.pid]);
  const ask = v.scene ? tx(v.scene.ask) : "";
  return (
    <div className="dm-ballot">
      {show && v.scene && (
        <section>
          <h2 className="dm-ask">
            <MiniMask />
            <span>
              <Words text={ask} />
            </span>
          </h2>
          {v.options ? <SecretPicks v={v} pick={guess} onPick={setGuess} label={ask} only={held} /> : <Lineup v={v} actors={actors} pick={guess} onPick={setGuess} label={ask} only={held} />}
          {held && (
            <p className="dm-house-locked">
              <Lock size={15} aria-hidden="true" />
              <span>{zh ? "这是你开演时锁定的，不能改了" : "You locked this in during the scene: it stays"}</span>
            </p>
          )}
        </section>
      )}
      <section>
        <h2 className="dm-ask">
          <Star size={18} strokeWidth={2.4} aria-hidden="true" />
          {tx(starAsk(v))}
          {actors.length > 1 && <small>{zh ? "没打的算 3 星" : "not rated: 3 stars"}</small>}
        </h2>
        <Rates v={v} actors={actors} stars={stars} onStars={setStars} />
      </section>
      <DramaAction inShell={inShell}>
        <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!ready} onClick={() => onSubmit({ guess, stars: filled(actors, stars) })}>
          {ready ? (submitted ? (zh ? "改好了，再交一次" : "Send my changes") : zh ? "交卷" : "Send my vote") : show ? (zh ? "先选一个" : "Pick one first") : zh ? "先打几颗星" : "Some stars first"}
        </button>
      </DramaAction>
    </div>
  );
}

/* ------------------------------------------------------------------ 三二一，一起指 */

type Step = "ready" | "count" | "pick" | "stars";

/** Three, two, one: a beat each, then the word. */
const BEAT = 780;

/**
 * One phone, one vote: everyone points at once, and the phone is told who got the most fingers. (It
 * used to go round everyone for a secret ballot; that's still there, `onSecret`.) The room's pick
 * is every voter's guess, so a wrong one costs them all.
 */
export function Hands({ v, actors, voters, onVote, onSecret }: { v: DramaView; actors: Actor[]; voters: string[]; onVote: (ballots: Record<string, Ballot>) => void; onSecret: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  const show = v.mode === "show";
  // two to choose between and no culprit: point at the better one, and that's the stars too
  const best = !show && actors.length === 2;
  const points = show || best;
  const [step, setStep] = useState<Step>("ready");
  const [n, setN] = useState(3);
  const [pick, setPick] = useState<string | null>(null);
  const [stars, setStars] = useState<Record<string, number>>({});
  // (a double tap's second tap lands on the next step's button)
  const settle = useSettle(step);
  const ask = show && v.scene ? tx(v.scene.ask) : tx(starAsk(v));

  useEffect(() => {
    if (step !== "count") return;
    setN(3);
    const beat = (k: number) => {
      if (k) sfx.countdown(k);
      else sfx.versus();
      haptic(k ? 16 : [30, 40, 60]);
    };
    beat(3);
    const ids = [1, 2, 3].map((i) =>
      window.setTimeout(() => {
        setN(3 - i);
        beat(3 - i);
      }, i * BEAT),
    );
    ids.push(window.setTimeout(() => setStep(points ? "pick" : "stars"), 3 * BEAT + 1500));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [step, points]);

  const send = () => {
    const s = best && pick ? Object.fromEntries(actors.map((a) => [a.pid, a.pid === pick ? 5 : PAR])) : filled(actors, stars);
    const other = (me: string) => actors.find((a) => a.pid !== me)?.pid ?? null;
    onVote(Object.fromEntries(voters.map((p) => [p, { guess: show ? (pick === p ? other(p) : pick) : null, stars: s }])));
  };

  if (step === "count")
    return (
      <div className="dm-count3" role="status">
        <strong key={n} className={n ? undefined : "is-word"}>{n || (points ? (v.options ? (zh ? "喊！" : "Shout!") : zh ? "指！" : "Point!") : zh ? "亮！" : "Show!")}</strong>
        <DramaAction inShell>
          <button type="button" className="btn btn-ghost btn-lg" onClick={settle(() => setStep("ready"))}>
            {zh ? "等一下" : "Hold on"}
          </button>
        </DramaAction>
      </div>
    );

  if (step === "ready")
    return (
      <div className="dm-ballot is-hands">
        <section>
          <h2 className="dm-ask is-big">{ask}</h2>
          {v.options ? <SecretPicks v={v} pick={null} label={ask} /> : <Lineup v={v} actors={actors} pick={null} label={ask} />}
        </section>
        <p className="dm-hands-how">
          {v.options
            ? zh ? "数到三，大家一起喊 A、B 还是 C" : "On three, everyone shouts A, B or C"
            : points
              ? zh
                ? `想好了吗？数到三，大家一起伸手指${show ? "坏人" : "演得更像的"}`
                : `Made up your minds? On three, everyone points${show ? " at the culprit" : " at the better one"}`
              : zh ? "数到三，大家一起伸出手指：1 到 5 颗星" : "On three, everyone holds up fingers: one to five stars"}
        </p>
        <button type="button" className="dm-act-link" onClick={onSecret}>
          {zh ? "想偷偷投？传手机一个一个来" : "Rather keep it secret? Pass the phone round"}
        </button>
        <DramaAction inShell>
          <button type="button" className="btn btn-primary btn-lg dm-main" onClick={settle(() => setStep("count"))}>
            {zh ? "三、二、一！" : "Three, two, one!"}
          </button>
        </DramaAction>
      </div>
    );

  if (step === "pick")
    return (
      <div className="dm-ballot is-hands">
        <section>
          <h2 className="dm-ask is-big">{v.options ? (zh ? "哪个喊得最多？" : "Which was the loudest?") : zh ? "谁被指得最多？" : "Who got the most fingers?"}</h2>
          {v.options ? <SecretPicks v={v} pick={pick} onPick={setPick} label={ask} /> : <Lineup v={v} actors={actors} pick={pick} onPick={setPick} label={ask} mask={show} />}
        </section>
        <button type="button" className="dm-act-link" onClick={() => setStep("ready")}>
          {zh ? "一样多，或者没看清？再来一次" : "A tie, or a blur? Once more"}
        </button>
        <DramaAction inShell>
          <button type="button" className="btn btn-primary btn-lg dm-main" disabled={!pick} onClick={settle(() => (best ? send() : setStep("stars")))}>
            {pick ? (v.options ? (zh ? `大家选 ${String.fromCharCode(65 + Number(pick))}` : `The room says ${String.fromCharCode(65 + Number(pick))}`) : zh ? `就是 ${actors.find((a) => a.pid === pick)?.name}` : `It's ${actors.find((a) => a.pid === pick)?.name}`) : zh ? "点一个" : "Tap one"}
          </button>
        </DramaAction>
      </div>
    );

  return (
    <div className="dm-ballot is-hands">
      <section>
        <h2 className="dm-ask is-big">
          {tx(starAsk(v))}
          <small>{actors.length > 1 ? (zh ? "没打的算 3 星" : "not rated: 3 stars") : zh ? "看大家的手指，取个大概" : "Go by the fingers, more or less"}</small>
        </h2>
        <Rates v={v} actors={actors} stars={stars} onStars={setStars} />
      </section>
      <DramaAction inShell>
        {show ? (
          <HoldButton label={zh ? "按住，揭开面具" : "Hold to take the mask off"} onDone={send} />
        ) : (
          <button type="button" className="btn btn-primary btn-lg dm-main" disabled={!actors.some((a) => stars[a.pid])} onClick={settle(send)}>
            {zh ? "看结果" : "And the result is…"}
          </button>
        )}
      </DramaAction>
    </div>
  );
}
