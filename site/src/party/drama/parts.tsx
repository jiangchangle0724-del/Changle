import { DramaAction, useSettle } from "./ShellActions";
import { Clapperboard, Drama as DramaIcon, ExternalLink, Eye, Feather, Film, Mic, Sparkles, Star, Undo2, VenetianMask } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GROUPS, KINDS, PK_DEMO, pkSeeUrl, pkStyle, type DramaKind, type PkStyle } from "../../data/dramaKit";
import { DRAWN_ART } from "../../data/dramaArt";
import { CLASSIC_TIPS, CSET_NAME } from "../../data/dramaClassicSets";
import { READ_DRESS, READ_KINDS, READ_PASS, READ_TIPS, readKind, RSET_NAME, type ReadKind } from "../../data/dramaReadingKinds";
import { FIRST_TIME_TIPS, STARTER_TIP } from "../../data/dramaTips";
import type { RoleScript } from "../../data/dramaScripts";
import { dressRole, isDress } from "../../data/dramaSets";
import type { T } from "../../i18n";
import { confetti } from "../../lib/confetti";
import { gsap, reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import type { DramaCard, DramaView, SeatView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Both } from "../common";
import { Pill } from "../../ui/Pill";
import { openEar } from "./along";
import { roleGuide } from "./book";
import { beatsOf } from "./cues";
import { FamousRow } from "./film";
import { ngTime } from "../../data/dramaNg";
import { NgBoard, ngHeadline } from "./NgBoard";
import { Living } from "./living";
import { useWhole } from "./oneLook";
import { ReadSetup } from "./Reader";
import { Words } from "./Words";
import { ActorFigure } from "./Puppet";
import { revealMoods } from "./moods";
import type { Look } from "./scape";
import type { Mood } from "./puppetArt";
import { dramaSfx } from "./sound";
import "../../styles/party.css";
import "../../styles/drama.css";

/** The artwork lives in public/drama; until a picture loads, the stage paints itself. */
export const art = (name: string) => `/drama/${name}.webp`;

export type Face = (pid: string, size: number) => ReactNode;

export const isKind = (k: string | undefined): k is DramaKind => !!k && KINDS.some((x) => x.key === k);

/**
 * The set a reading stands in: a love letter, a breakup or a confession at the candlelit table, a memorial in the
 * palace hall, a broadcast or a sales pitch in the studio, a meltdown at the office, a dubbed voice
 * on the film set; a straight face on the empty stage.
 */
const READ_STAGE: Record<ReadKind, DramaKind | "classic" | null> = {
  cry: "love",
  breakup: "love",
  deep: "love",
  melodrama: "love",
  court: "palace",
  anchor: "show",
  sell: "show",
  sorry: "show",
  rant: "office",
  voice: "classic",
  deadpan: null,
};

/** Where an act is set: a scene of its own, one of its kind, a community's, the duel's stage or a film set. */
export type Set = { scene?: string; kind?: string; pk?: boolean; classic?: boolean; /** which famous scene */ famous?: string; group?: string };

/** What the stage shows for the act on now: a scene's own picture, kind and group, the duel, a famous scene, a reading's set. */
export function stageOf(v: Pick<DramaView, "mode" | "scene" | "read" | "classic">): Set {
  if (v.mode === "read" && v.read) {
    const at = READ_STAGE[v.read.kind];
    const kind = at === "classic" ? undefined : (at ?? undefined);
    // its own set (data/dramaReadSets.ts), or its kind's; the kind still says what the reader wears
    const [, of, id] = /^(scene|classic|kind)-(.+)$/.exec(v.read.art ?? "") ?? [];
    if (of === "classic") return { classic: true, famous: id, kind };
    if (of === "scene") return { scene: id, kind };
    if (of === "kind") return { kind: id };
    if (v.read.art === "stage") return {};
    return at === "classic" ? { classic: true } : { kind };
  }
  // (one written at the table borrows a built-in scene's picture)
  return { scene: v.mode === "show" ? (v.scene?.art ?? v.scene?.id) : undefined, kind: v.scene?.kind, pk: v.mode === "pk", classic: v.mode === "classic", famous: v.classic?.id, group: v.scene?.group };
}

/* ------------------------------------------------------------------ the stage */

/** The pictures a set could have, best first (what Backdrop says below). */
export const setsOf = ({ scene, kind, pk, classic, famous, group }: Set): string[] =>
  (pk ? ["pk"] : classic ? [`classic-${famous}`, "classic", "stage"] : [`scene-${scene}`, `group-${group}`, ...(isKind(kind) ? [`kind-${kind}`] : []), "stage"]).filter(
    (n) => !(n.startsWith("classic") || n.startsWith("group-") || n.startsWith("scene-")) || DRAWN_ART.has(n),
  );

/**
 * The set: the scene's backdrop (a family dining room, a palace hall...), slowly drifting while a
 * scene plays, with the cast standing along the front and the curtain in front of it all.
 *
 * A built-in scene has a picture of its own (`scene-<id>`), a scene set in one community's everyday
 * life one for that community (`group-cn`...), and a famous scene its own (`classic-<id>`), or the film
 * set (`classic`), each once drawn (`DRAWN_ART`); until then, or if one won't load, the next: the
 * community's, the scene's kind, the empty stage.
 */
export function Backdrop({ scene, kind, pk, classic, famous, group, live, children, tall, twist, late, look }: Set & { live?: boolean; children?: ReactNode; tall?: boolean; twist?: boolean; late?: boolean; /** 活的布景: how the step on now is lit, while it plays (living.tsx) */ look?: Look | null }) {
  const names = setsOf({ scene, kind, pk, classic, famous, group });
  const key = names.join("|");
  const [tries, setTries] = useState(0);
  useEffect(() => setTries(0), [key]);
  const src = tries < names.length ? art(names[tries]) : null;
  const near = useRef<HTMLCanvasElement>(null);
  const lit = live && look ? look : null;
  return (
    <div className={`dm-backdrop ${live ? "is-live" : ""} ${tall ? "is-tall" : ""} ${lit ? "has-look" : ""}`} data-kind={pk ? "pk" : classic ? "classic" : kind ?? "stage"} data-lit={lit?.light} data-set={lit ? names[0] : undefined}>
      {src && (
        <div className="dm-shake">
          <div className="dm-cam" data-step={lit ? lit.step : undefined}>
            <img className="dm-backdrop-img" src={src} alt="" draggable={false} onError={() => setTries((n) => n + 1)} />
          </div>
        </div>
      )}
      <div className="dm-backdrop-light" aria-hidden="true" />
      <div className="dm-backdrop-shade" aria-hidden="true" />
      {lit && <Living look={lit} near={near} />}
      {/* 舞台灯光: the twist turns the set's light cold (with a flash as it lands); the last half minute pulses red */}
      {twist && !lit && <div className="dm-cue-tint" aria-hidden="true" />}
      {twist && <div className="dm-cue-flash" aria-hidden="true" />}
      {late && <div className="dm-cue-late" aria-hidden="true" />}
      {children}
      {lit && <canvas ref={near} className="dm-sky is-near" aria-hidden="true" />}
    </div>
  );
}

/**
 * Red velvet that sweeps open when the scene starts and closes when it ends. Open, it hangs at
 * the sides, tied back with gold rope (the picture), framing the set. `rise`: open it to the eye
 * even though this stage has only just come up.
 */
export function Curtain({ open, sound = true, rise = false }: { open: boolean; sound?: boolean; rise?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const [img, setImg] = useState(true);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const l = el.querySelector(".dm-curtain-l");
    const r = el.querySelector(".dm-curtain-r");
    const drapes = Array.from(el.querySelectorAll(".dm-drape"));
    // (a stage that turns up open is just open, unless this is the moment it opens: `rise`)
    const instant = (first.current && !rise) || reduced();
    first.current = false;
    gsap.killTweensOf([l, r, ...drapes]);
    if (open) {
      gsap.to(l, { xPercent: -100, scaleX: 0.5, duration: instant ? 0 : 1.25, ease: "power3.inOut" });
      gsap.to(r, { xPercent: 100, scaleX: 0.5, duration: instant ? 0 : 1.25, ease: "power3.inOut" });
      if (drapes.length && instant) gsap.set(drapes, { opacity: 1, scaleX: 1 });
      else if (drapes.length) {
        gsap.set(drapes, { opacity: 0, scaleX: 1.6 });
        gsap.to(drapes, { opacity: 1, scaleX: 1, duration: 0.8, delay: 0.55, ease: "power2.out" });
      }
    } else {
      if (drapes.length) gsap.to(drapes, { opacity: 0, duration: instant ? 0 : 0.2 });
      gsap.to([l, r], { xPercent: 0, scaleX: 1, duration: instant ? 0 : 1.05, ease: "power2.inOut" });
    }
    if (!instant && sound) dramaSfx.curtain(open);
    // (`rise` only says how the first one goes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sound, img]);
  return (
    <div className="dm-curtain" ref={root} aria-hidden="true">
      {img && (
        <>
          <span className="dm-drape dm-drape-l">
            <img src={art("curtain")} alt="" draggable={false} onError={() => setImg(false)} />
          </span>
          <span className="dm-drape dm-drape-r">
            <img src={art("curtain")} alt="" draggable={false} />
          </span>
        </>
      )}
      <div className="dm-curtain-l" />
      <div className="dm-curtain-r" />
      <div className="dm-curtain-valance" />
    </div>
  );
}

/**
 * One actor on stage: a paper puppet in the role's costume (their own drawn figure if they have
 * one, Puppet.tsx), with a brass plaque for the role. `face` is their round face at any size.
 */
/** Someone on stage. `dress`: what they wear, as a role's name, when their own role's name doesn't say. */
export type Actor = { pid: string; role: T; name: string; face: (size: number) => ReactNode; seat: SeatView; dress?: T; palace?: boolean };

/** Who wrote the scene on now: someone at the table, a name from the public library, or the AI and whose ideas it had (`everyone`: people with their own phones). */
export function creditOf(v: Pick<DramaView, "credit">, nameOf: (pid: string) => string, zh: boolean, everyone: boolean): string | null {
  const c = v.credit;
  if (!c) return null;
  if (c.pid) return nameOf(c.pid);
  if (c.name !== "AI") return c.name;
  // (whoever threw in an idea wrote it too)
  const from = everyone ? (c.ideas ?? []).map(nameOf) : [];
  if (!from.length) return zh ? "AI，刚写的" : "AI, just now";
  return from.length > 3 ? (zh ? "AI 和大家" : "AI and all of you") : zh ? `AI 和${from.join("、")}` : `AI with ${from.join(", ")}`;
}

/** A role's costume, when its scene says (现编一出: the AI picks one for each; a reading has its own). */
export const dressIn = (c: DramaView["cast"][number]): { dress?: T } => (isDress(c.dress) ? { dress: dressRole(c.dress) } : {});

/** Who the puppets dress as, where the plaque isn't a role: a reading says itself, or goes by its kind. */
export function dressOf(v: Pick<DramaView, "mode" | "read"> & { cast?: { dress?: string }[] }): T | undefined {
  if (v.mode !== "read" || !v.read) return undefined;
  const own = v.cast?.[0]?.dress;
  return isDress(own) ? dressRole(own) : READ_DRESS[v.read.kind];
}

/** True for a moment after the twist lands: everyone on stage jumps. */
export function useStartle(twist: T | null | undefined, ms = 2600): boolean {
  const [on, setOn] = useState(false);
  const last = useRef(twist?.zh);
  useEffect(() => {
    if (last.current === twist?.zh) return;
    last.current = twist?.zh;
    if (!twist) return;
    setOn(true);
    const id = window.setTimeout(() => setOn(false), ms);
    return () => window.clearTimeout(id);
  }, [twist?.zh]); // eslint-disable-line react-hooks/exhaustive-deps
  return on;
}

/**
 * The cast, along the front of the stage. `moods` puts a feeling on a face; `speaking` is whoever has
 * the line now: they step forward into the light and talk (until `talking` says they've finished),
 * and the rest of the stage goes dark.
 * `onPick`: each can be tapped (someone watching throws at them); `aimed` has the ring at their feet.
 * `prize`: what the best are given, when it isn't the trophy (the night's awards, Gala.tsx).
 * `waiting`: not on yet (the lots are still being drawn): their place is kept.
 */
export function Cast({ actors, culprit, best, prize, tags, moods, speaking, talking = true, dress, palace, startled, onPick, aimed, waiting }: { actors: Actor[]; culprit?: string | null; best?: string[]; prize?: ReactNode; tags?: Record<string, ReactNode>; moods?: Record<string, Mood>; speaking?: string | null; talking?: boolean; dress?: T; palace?: boolean; startled?: boolean; onPick?: (pid: string) => void; aimed?: string | null; waiting?: string[] }) {
  const { lang } = useStore();
  return (
    <div className={`dm-cast n${actors.length} ${speaking ? "has-speaker" : ""}`}>
      {actors.map((a, i) => {
        const isCulprit = culprit === a.pid;
        const isBest = best?.includes(a.pid);
        const talks = speaking === a.pid;
        const mood: Mood = startled ? "scared" : (moods?.[a.pid] ?? (isBest ? "proud" : "calm"));
        return (
          <div key={a.pid} className={`dm-actor ${isCulprit ? "is-culprit" : ""} ${isBest ? "is-best" : ""} ${talks ? "is-speaking" : ""} ${aimed === a.pid ? "is-aimed" : ""} ${waiting?.includes(a.pid) ? "is-waiting" : ""}`} style={{ ["--i" as string]: i }} data-pid={a.pid}>
            <span className="dm-actor-spot" aria-hidden="true" />
            <span className="dm-actor-figure">
              <ActorFigure seat={a.seat} role={dress ?? a.dress ?? a.role} palace={palace ?? a.palace} mood={mood} talking={talks && talking} />
              {tags?.[a.pid] && (
                <span className="dm-actor-tag" key={String(tags[a.pid])}>
                  {tags[a.pid]}
                </span>
              )}
              {isCulprit && (
                <span className="dm-actor-mask" aria-hidden="true">
                  <MaskArt culprit />
                </span>
              )}
              {isBest && (
                <span className="dm-actor-trophy" aria-hidden="true">
                  {prize ?? <TrophyArt />}
                </span>
              )}
            </span>
            <span className="dm-plaque">
              <strong>{lang === "zh" ? a.role.zh : a.role.en}</strong>
              <small>{a.name}</small>
            </span>
            {onPick && <button type="button" className="dm-actor-pick" onClick={() => onPick(a.pid)} aria-label={lang === "zh" ? `扔给 ${a.name}` : `Throw at ${a.name}`} />}
          </div>
        );
      })}
    </div>
  );
}

/** The masks: red and black for the culprit, laughing gold for everyone innocent. */
export function MaskArt({ culprit, size }: { culprit: boolean; size?: number }) {
  const [ok, setOk] = useState(true);
  return ok ? (
    <img src={art(culprit ? "mask-culprit" : "mask-innocent")} alt="" draggable={false} style={size ? { width: size, height: size } : undefined} onError={() => setOk(false)} />
  ) : culprit ? (
    <VenetianMask size={size ?? 34} strokeWidth={2.2} />
  ) : (
    <DramaIcon size={size ?? 34} strokeWidth={2.2} />
  );
}

/** A small mask next to a label. */
export function MiniMask({ culprit = true }: { culprit?: boolean }) {
  return (
    <span className="dm-minimask" aria-hidden="true">
      <MaskArt culprit={culprit} size={20} />
    </span>
  );
}

export function TrophyArt() {
  const [ok, setOk] = useState(true);
  return ok ? <img src={art("trophy")} alt="" draggable={false} onError={() => setOk(false)} /> : <Sparkles size={30} strokeWidth={2.2} />;
}

/* ------------------------------------------------------------------ the playbill */

export function Tags({ v }: { v: Pick<DramaView, "mode" | "level" | "diff" | "scene" | "cset" | "read"> }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const kind = KINDS.find((k) => k.key === v.scene?.kind);
  const group = GROUPS.find((x) => x.key === v.scene?.group);
  const classic = v.mode === "classic";
  const read = v.mode === "read" ? v.read : null;
  return (
    <div className="dm-tags">
      {v.mode === "pk" ? (
        <span className="dm-tag">{zh ? "演技 PK" : "Acting duel"}</span>
      ) : classic ? (
        <span className="dm-tag">{zh ? "名场面" : "Famous scenes"}</span>
      ) : v.mode === "read" ? (
        <span className="dm-tag">{zh ? "朗读" : "Read aloud"}</span>
      ) : (
        kind && <span className="dm-tag">{zh ? kind.name.zh : kind.name.en}</span>
      )}
      {classic && <span className="dm-tag">{zh ? CSET_NAME[v.cset ?? "zh"].zh : CSET_NAME[v.cset ?? "zh"].en}</span>}
      {read && <span className="dm-tag">{zh ? RSET_NAME[read.set].zh : RSET_NAME[read.set].en}</span>}
      {group && <span className="dm-tag">{zh ? group.name.zh : group.name.en}</span>}
      <span className="dm-tag">{v.level === "spicy" ? (zh ? "辣" : "Spicy") : zh ? "全年龄" : "All ages"}</span>
      {/* a famous scene is as hard as the original makes it, a reading as its words */}
      {v.mode === "show" && <span className="dm-tag">{diffName(v.diff, zh)}</span>}
    </div>
  );
}

/** The scene's title, who wrote it (a player's scene), its set-up and what the audience is hunting for. */
export function Playbill({ v, credit }: { v: DramaView; credit?: string | null }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const ref = useRef<HTMLDivElement>(null);
  const key = v.scene?.id ?? v.classic?.id ?? v.read?.id ?? v.pk?.line.zh ?? "";
  useEffect(() => {
    if (reduced() || !ref.current) return;
    gsap.fromTo(ref.current.children, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, clearProps: "transform,opacity" });
  }, [key]);
  return (
    <div className="dm-playbill" ref={ref}>
      <p className="dm-act tabular">{zh ? `第 ${v.round} 幕 · 共 ${v.total} 幕` : `Act ${v.round} of ${v.total}`}</p>
      {v.scene && (
        <>
          <h2 className="dm-title">
            <Both t={v.scene.title} />
          </h2>
          {credit && (
            <p className="dm-credit">
              <Feather size={14} strokeWidth={2.4} />
              {zh ? `编剧：${credit}` : `Written by ${credit}`}
            </p>
          )}
          <p className="dm-premise">{zh ? v.scene.setup.zh : v.scene.setup.en}</p>
          {v.options ? (
            <Secrets v={v} />
          ) : (
            <p className="dm-hunt">
              <MiniMask />
              {zh ? `台上有一个人是「${v.scene.culprit.zh}」` : `One of them is secretly ${v.scene.culprit.en.replace(/^The /, "the ")}`}
            </p>
          )}
          <Beats beats={beatsOf(v)} />
          {v.peer && v.phase !== "reveal" && (
            <p className="dm-peer-note">{zh ? "这一幕没人当观众：演完以后，演员互相猜、互相打星，不能投自己。" : "Nobody's watching this one: when it's over, the actors guess and rate each other (never themselves)."}</p>
          )}
        </>
      )}
      {v.pk && (
        <>
          <h2 className="dm-title">
            <Both t={{ zh: `「${v.pk.line.zh}」`, en: `"${v.pk.line.en}"` }} />
          </h2>
          <p className="dm-premise">{zh ? "同一句台词，两种演法。观众打分，分低的受罚。" : "Same line, two ways. The audience scores; the lower score pays."}</p>
        </>
      )}
      {v.classic && (
        <>
          <p className="dm-classic-show">
            <Film size={14} strokeWidth={2.4} aria-hidden="true" />
            <span>{`${zh ? v.classic.show.zh : v.classic.show.en} · ${v.classic.year}`}</span>
          </p>
          <h2 className="dm-title">
            <Both t={v.classic.title} />
          </h2>
          <p className="dm-premise">{zh ? v.classic.setup.zh : v.classic.setup.en}</p>
          <FamousRow c={v.classic} />
          <Beats beats={v.classic.beats} />
          {v.peer && v.phase !== "reveal" && (
            <p className="dm-peer-note">{zh ? "这一幕没人当观众：演完以后，演员互相打星，不能投自己。" : "Nobody's watching this one: when it's over, the actors rate each other (never themselves)."}</p>
          )}
        </>
      )}
      {v.read && (
        <>
          <ReadKindLine k={v.read.kind} />
          <h2 className="dm-title">
            <Both t={v.read.title} />
          </h2>
          <ReadHow r={v.read} />
        </>
      )}
      <Tags v={v} />
    </div>
  );
}

/**
 * What's on, before the curtain opens: the title, what happened, and what to watch for. Nothing else
 * (Dec 21: it was two screens of steps, roles and tips): the narrator reads it, the actors have
 * their cards, and the whole playbill is a tap away on the stage (Act.tsx, `StageBill`).
 */
export function StoryCard({ v, credit }: { v: DramaView; credit?: string | null }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  const title = v.scene?.title ?? v.classic?.title ?? v.read?.title;
  const kind = v.read ? readKind(v.read.kind) : undefined;
  return (
    <section className="dm-story">
      <p className="dm-act tabular">
        {zh ? `第 ${v.round} 幕 / 共 ${v.total} 幕` : `Act ${v.round} of ${v.total}`}
        {v.classic && ` · ${tx(v.classic.show)}`}
        {kind && ` · ${tx(kind.name)}`}
      </p>
      <h2>
        <Words text={title ? tx(title) : v.pk ? (zh ? `「${v.pk.line.zh}」` : `“${v.pk.line.en}”`) : ""} />
      </h2>
      {credit && (
        <p className="dm-credit">
          <Feather size={14} strokeWidth={2.4} aria-hidden="true" />
          {zh ? `编剧：${credit}` : `Written by ${credit}`}
        </p>
      )}
      {v.classic && <FamousRow c={v.classic} />}
      <p className="dm-story-text">
        <Words text={v.scene ? tx(v.scene.setup) : v.classic ? tx(v.classic.setup) : v.read ? tx(v.read.how) : zh ? "同一句台词，两种演法。谁演得更像？" : "Same line, two ways. Who sells it?"} />
      </p>
      {v.scene && !v.options && (
        <p className="dm-hunt">
          <MiniMask />
          {zh ? `台上有一个人是「${v.scene.culprit.zh}」` : `One of them is secretly ${v.scene.culprit.en.replace(/^The /, "the ")}`}
        </p>
      )}
      {v.options && <Secrets v={v} />}
      {v.peer && <p className="dm-peer-note">{zh ? "没人当观众：演完互相指认，不能指自己。" : "Nobody's watching: afterwards you'll judge each other, never yourself."}</p>}
    </section>
  );
}

/* ------------------------------------------------------------------ 朗读 */

/** A reading's kind, as the line over its title. */
function ReadKindLine({ k }: { k: ReadKind }) {
  const { lang } = useStore();
  const kind = readKind(k);
  if (!kind) return null;
  return (
    <p className="dm-classic-show dm-read-kind">
      <Mic size={14} strokeWidth={2.4} aria-hidden="true" />
      <span>{lang === "zh" ? kind.name.zh : kind.name.en}</span>
    </p>
  );
}

/** How to read it: the kind's way, then this piece's own direction. */
export function ReadHow({ r }: { r: NonNullable<DramaView["read"]> }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const kind = readKind(r.kind);
  return (
    <div className="dm-read-how">
      <p className="dm-beats-title">{zh ? "怎么读" : "How to read it"}</p>
      {kind && <p>{zh ? kind.how.zh : kind.how.en}</p>}
      <p>{zh ? r.how.zh : r.how.en}</p>
    </div>
  );
}

/** The words, one breath to a line, to read over first (on stage: CueCard.tsx). */
function ReadingText({ r }: { r: NonNullable<DramaView["read"]> }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  if (!r.lines.length) return null;
  return (
    <div className="dm-reading" lang={zh ? "zh" : "en"}>
      {r.lines.map((l, i) => (
        <p key={i}>{zh ? l.zh : l.en}</p>
      ))}
    </div>
  );
}

/**
 * The reader's own card while they read it over: the title, how to read it and the words, then
 * the button that says they're ready.
 */
export function ReadingCard({ r, onDone, doneLabel, inShell, scape = true, onScape }: { r: NonNullable<DramaView["read"]>; onDone?: () => void; doneLabel?: string; inShell?: boolean; /** the music and effects, and how to switch them */ scape?: boolean; onScape?: (on: boolean) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="dm-readcard">
      <p className="dm-card-label">{zh ? "你要读的" : "Your reading"}</p>
      <ReadKindLine k={r.kind} />
      <h3 className="dm-title">{zh ? r.title.zh : r.title.en}</h3>
      <ReadHow r={r} />
      {/* (above the words: they should have seen it before the phone asks about its microphone) */}
      {onDone && <ReadSetup scape={scape} onScape={onScape} />}
      <ReadingText r={r} />
      {onDone && (
        <DramaAction inShell={inShell}>
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => {
              openEar(zh);
              onDone();
            }}
          >
            {doneLabel ?? (zh ? "准备好了" : "Ready")}
          </button>
        </DramaAction>
      )}
    </div>
  );
}

/** A monologue: the actor is hiding one of these three; the audience watches for which. */
function Secrets({ v }: { v: DramaView }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="dm-hunt-secrets">
      <p>
        <MiniMask />
        {zh ? "台上的人藏着一个秘密，是下面哪一个？" : "The actor is hiding one of these. Which?"}
      </p>
      <ol>
        {(v.options ?? []).map((o, i) => (
          <li key={i}>
            <span className="dm-secret-mark" aria-hidden="true">
              {String.fromCharCode(65 + i)}
            </span>
            {zh ? o.zh : o.en}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * What happens, step by step. People who have never acted need a path to follow; the playbill
 * keeps it on screen through the scene.
 */
function Beats({ beats }: { beats: T[] }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="dm-beats">
      <p className="dm-beats-title">{zh ? "剧情怎么走" : "How the scene goes"}</p>
      <ol>
        {beats.map((b, i) => (
          <li key={i}>{zh ? b.zh : b.en}</li>
        ))}
      </ol>
    </div>
  );
}

/** For someone who has never acted: five things that make any scene (or famous scene) work, folded until asked for. */
export function FirstTimeTips({ classic, read, starter }: { classic?: boolean; read?: boolean; starter?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <details className="dm-tips">
      <summary>
        {read
          ? zh
            ? "第一次上台朗读？看这五句"
            : "First time reading aloud? Read these five"
          : classic
            ? zh
              ? "第一次演名场面？看这五句"
              : "First famous scene? Read these five"
            : zh
              ? "第一次演戏？看这五句"
              : "Never acted before? Read these five"}
      </summary>
      <ol>
        {(read ? READ_TIPS : classic ? CLASSIC_TIPS : starter ? [STARTER_TIP, ...FIRST_TIME_TIPS.slice(1)] : FIRST_TIME_TIPS).map((x, i) => (
          <li key={i}>{zh ? x.zh : x.en}</li>
        ))}
      </ol>
    </details>
  );
}

/** Who plays whom, with each role's public description. */
export function Roster({ v, nameOf, face }: { v: DramaView; nameOf: (pid: string) => string; face: Face }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <ul className="dm-roster">
      {v.cast.map((c) => {
        // a role's public line; in a duel, what the actor's style looks like, so the audience knows what to watch for
        // (a reading's direction is on the playbill)
        const about = v.mode === "pk" ? pkStyle(c.role)?.how : v.mode === "classic" || v.mode === "read" ? undefined : c.brief;
        const line = about ? (zh ? about.zh : about.en) : "";
        // and in a scene, how the role comes across, for actors and audience alike (a famous scene: its line too)
        const play = v.mode === "show" ? roleGuide(v.scene?.id, c.role)?.play : v.mode === "classic" ? c.brief : undefined;
        const first = v.mode === "classic" ? c.first : undefined;
        return (
          <li key={c.pid} className={v.ready.includes(c.pid) ? "is-ready" : ""}>
            <span className="dm-roster-face">{face(c.pid, 40)}</span>
            <span className="dm-roster-main">
              <strong>
                {zh ? c.role.zh : c.role.en}
                <small>{nameOf(c.pid)}</small>
              </strong>
              {line && <span>{line}</span>}
              {play && <span className="dm-roster-play">{zh ? `怎么演：${play.zh}` : `How to play it: ${play.en}`}</span>}
              {first && <span className="dm-roster-play">{zh ? `第一句：${first.zh}` : `Opens with: ${first.en}`}</span>}
            </span>
            {v.phase === "brief" && (
              <span className="dm-roster-state">
                {v.ready.includes(c.pid) ? (zh ? (v.mode === "read" ? "准备好了" : "看好了") : "Ready") : v.mode === "read" ? (zh ? "在默读" : "Reading it over") : zh ? "在看牌" : "Reading"}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ the secret card */

/**
 * A duel card under the style's name, for someone who has never acted: what the style is and what
 * to do, the everyday sentence said that way, and the line to say tonight. A style this phone
 * doesn't know yet (an older page at a newer table) gets the plain line.
 */
function StyleHelp({ st, line }: { st: PkStyle | undefined; line?: T | null }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const tx = (x: T) => (zh ? x.zh : x.en);
  return (
    <>
      <p className="dm-card-brief">{st ? tx(st.how) : zh ? "用这种状态说出台词，演得越像分越高。" : "Say the line in this state. The more convincing, the more stars."}</p>
      {st && (
        <div className="dm-card-task dm-card-demo">
          <p className="dm-card-label">{zh ? `比如把「${PK_DEMO.zh}」说成` : `For example, “${PK_DEMO.en}” becomes`}</p>
          <p>{tx(st.demo)}</p>
        </div>
      )}
      {line && tx(line) && (
        <div className="dm-card-secret dm-card-line">
          <p className="dm-card-label">{zh ? "你要说的台词" : "The line you say"}</p>
          <p>{zh ? `「${line.zh}」` : `“${line.en}”`}</p>
        </div>
      )}
    </>
  );
}

/**
 * An actor's private card: dealt face down, turned over with a tap. Every card looks and sounds the
 * same as it turns (the phone goes round the table, and the person next to you sees the colours and
 * hears the sound): only the words say who the culprit is. One screen of it (Dec 21): you, in
 * costume; who you are; your secret, and what it means for you; how you carry on. The lines aren't
 * here: they come up on stage, one at a time. In a duel it explains the style instead (`line` is
 * what both actors say); in a famous scene (`first`, its opening line, and `see`, the original)
 * there's nothing secret. `extras`: what else to slip in, for a phone that will lie on the table
 * where everyone can read it. `holder`: on one phone, whom to hand it to, on the back of the card.
 * There the paper has two sides (Dec 22), everybody's alike: who you are and what you're hiding, big;
 * turned over, how to play it. One long side ended under the button on most phones, for most roles.
 */
export function RoleCard({ role, brief, card, culprit, pk, onDone, doneLabel, inShell, line, sceneId, first, see, script, figure, solo, extras, holder }: { role: T; brief: T; card: DramaCard; culprit: T | null; pk: boolean; onDone?: () => void; doneLabel?: string; inShell?: boolean; line?: T | null; sceneId?: string | null; first?: T | null; see?: NonNullable<DramaView["classic"]> | null; script?: RoleScript; figure?: ReactNode; solo?: boolean; extras?: T[]; holder?: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const classic = !!first;
  const st = pk ? pkStyle(card.secret) : undefined;
  const guide = pk || classic || script ? undefined : roleGuide(sceneId, role);
  const play = classic ? brief : script ? script.trait : guide?.play;
  const opens = classic ? first! : guide?.first;
  const title = pk ? card.secret : role;
  const [flipped, setFlipped] = useState(false);
  // the side that's towards you; the other isn't there at all, whatever the browser makes of
  // backface-visibility (WebKit showed the secret, mirrored, before anyone had turned the card)
  const [front, setFront] = useState(false);
  const [backOk, setBackOk] = useState(true);
  const inner = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const tx = (x: T) => (zh ? x.zh : x.en);
  // (on their own phone one side holds it all, but for the longest in English on the smallest phones)
  const [long, setLong] = useState(false);
  const two = (!!holder || long) && !pk && !classic && !!(play || opens || extras?.length || tx(card.task));
  const [side, setSide] = useState<0 | 1>(0);
  const turning = useRef(false);
  const settle = useSettle(String(side));
  useWhole(paper, `${lang}|${side}|${tx(title)}|${two}`, two ? undefined : () => setLong(true));
  const flip = () => {
    if (flipped) return;
    setFlipped(true);
    sfx.flip();
    haptic(12);
    const el = inner.current;
    if (!el || reduced()) return setFront(true);
    gsap.fromTo(el, { rotateY: 0 }, { rotateY: 180, duration: 0.7, ease: "back.out(1.4)", onUpdate: () => setFront(Number(gsap.getProperty(el, "rotateY")) > 90), onComplete: () => setFront(true) });
  };
  /** The paper over, to its other side: edge on, the words change. */
  const turnOver = (to: 0 | 1) => {
    if (turning.current) return;
    sfx.flip();
    haptic(12);
    const el = inner.current;
    if (!el || reduced()) return setSide(to);
    const way = to ? 90 : -90;
    turning.current = true;
    gsap
      .timeline({ onComplete: () => void (turning.current = false) })
      .fromTo(el, { rotateY: 180 }, { rotateY: 180 + way, duration: 0.2, ease: "power2.in", overwrite: true, onComplete: () => setSide(to) })
      .fromTo(el, { rotateY: 180 - way }, { rotateY: 180, duration: 0.45, ease: "back.out(1.4)", immediateRender: false });
  };
  const how = (
    <>
      {play && (
        <p className="dm-card-play">
          {!two && <strong>{zh ? "怎么演" : "How to play it"}</strong>}
          {tx(play)}
        </p>
      )}
      {!!extras?.length && (
        <div className="dm-card-task dm-card-extras">
          <p className="dm-card-label">{zh ? "台上再顺手做两件事" : "Two more things to slip in"}</p>
          {extras.map((x, i) => (
            <p key={i}>
              <b>{zh ? `第 ${i + 2} 步` : `Step ${i + 2}`}</b>
              {tx(x)}
            </p>
          ))}
        </div>
      )}
      {opens && (
        <div className="dm-card-task dm-card-first">
          <p className="dm-card-label">{zh ? "开口第一句" : "Open with"}</p>
          <p>{tx(opens)}</p>
        </div>
      )}
    </>
  );
  const task = tx(card.task) && (
    <div className="dm-card-task">
      <p className="dm-card-label">{zh ? "秘密任务" : "Secret task"}</p>
      <p>{tx(card.task)}</p>
    </div>
  );
  return (
    <div className={`dm-cardwrap ${see ? "has-film" : ""}`}>
      <div className={`dm-card ${flipped ? "is-flipped" : ""}`}>
        <div className={`dm-card-inner ${front ? "is-front" : ""}`} ref={inner} style={reduced() && flipped ? { transform: "rotateY(180deg)" } : undefined}>
          <button type="button" className={`dm-card-back ${holder ? "is-handed" : ""}`} onClick={flip}>
            {backOk ? <img src={art("card-back")} alt="" onError={() => setBackOk(false)} /> : <DramaIcon size={64} strokeWidth={1.6} />}
            {holder && (
              <span className="dm-card-holder">
                <small>{zh ? "把手机给" : "Hand it to"}</small>
                <strong>{holder}</strong>
              </span>
            )}
            <span className="dm-card-tap">{holder ? (zh ? "拿到了？点一下，偷偷看" : "Got it? Tap to peek") : zh ? "点一下，偷偷看" : "Tap to peek"}</span>
          </button>
          <div className={`dm-card-front ${two ? `is-side${side}` : ""}`} ref={paper}>
            <header className="dm-card-who">
              {figure && (
                <span className="dm-card-figure" aria-hidden="true">
                  {figure}
                </span>
              )}
              <span>
                <small>{two && side ? (zh ? "怎么演" : "How to play it") : pk ? (zh ? "你要演成" : "Play it") : zh ? "你演" : "You play"}</small>
                <h3 className={`dm-card-role ${(zh ? title.zh.length > 6 : title.en.length > 14) ? "is-long" : ""}`}>{tx(title)}</h3>
                {!pk && !classic && tx(brief) && !(two && side) && <span className="dm-card-brief">{tx(brief)}</span>}
              </span>
            </header>
            {!pk && !classic && !(two && side) && (
              <div className="dm-card-secret">
                <p className="dm-card-label">
                  <MiniMask culprit={false} />
                  {solo
                    ? zh ? "你藏着的秘密" : "What you're hiding"
                    : card.culprit
                      ? zh ? `你就是「${culprit ? culprit.zh : ""}」` : `You are ${culprit ? culprit.en.replace(/^The /, "the ") : ""}`
                      : zh ? "你是好人，但有个小秘密" : "Innocent, with a secret"}
                </p>
                <p>
                  <Words text={tx(card.secret)} />
                </p>
                <p className="dm-card-aim">
                  {solo
                    ? zh ? "别直说，让大家猜。" : "Never say it. Let them guess."
                    : card.culprit
                      ? zh ? "别露馅：被认出来，罚的是你。" : "Don't get caught: if they spot you, you pay."
                      : zh ? "别让人误会你，把坏人揪出来。" : "Don't let it look bad on you, and find the culprit."}
                </p>
              </div>
            )}
            {(!two || side === 1) && how}
            {pk && <StyleHelp st={st} line={line} />}
            {(!two || side === 1) && task}
            {two && side === 1 && (
              <button type="button" className="dm-card-over" onClick={settle(() => turnOver(0))}>
                <Undo2 size={16} strokeWidth={2.4} aria-hidden="true" />
                {zh ? "翻回去，看我的秘密" : "Back to my secret"}
              </button>
            )}
          </div>
        </div>
      </div>
      {st && flipped && (
        <a
          className="dm-card-see"
          href={pkSeeUrl(zh ? "zh" : "en", tx(st.see))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={zh ? "看看别人怎么演（在新页面打开视频搜索）" : "Watch how others play it (opens a video search in a new page)"}
        >
          {zh ? "看看别人怎么演" : "Watch how others play it"}
          <ExternalLink size={16} strokeWidth={2.4} aria-hidden="true" />
        </a>
      )}
      {see && flipped && <FamousRow c={see} />}
      {onDone && (
        <DramaAction inShell={inShell}>
          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!flipped} onClick={two ? settle(side ? onDone : () => turnOver(1)) : onDone}>
            {two && !flipped ? (zh ? "先点开牌，偷偷看" : "Tap the card first") : two && !side ? (zh ? "翻过来，看怎么演" : "Turn over: how to play it") : (doneLabel ?? (zh ? "记住了" : "Got it"))}
          </button>
        </DramaAction>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ during the scene */

/** "剧情反转": slams in when the twist lands. */
export function TwistBanner({ twist, sound = true }: { twist: T | null; sound?: boolean }) {
  const { lang } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null);
  // once it's been read, it moves up out of the actors' faces (on the big screen, where it lies over the set)
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!twist) return;
    setSettled(false);
    const id = window.setTimeout(() => setSettled(true), 9000);
    return () => window.clearTimeout(id);
  }, [twist?.zh]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!twist || shown.current === twist.zh) return;
    shown.current = twist.zh;
    if (sound) {
      dramaSfx.sting();
      window.setTimeout(() => dramaSfx.gasp(), 900);
      haptic([30, 60, 30]);
    }
    if (!ref.current || reduced()) return;
    gsap.fromTo(ref.current, { scale: 1.6, rotate: -6, opacity: 0 }, { scale: 1, rotate: -1.5, opacity: 1, duration: 0.55, ease: "back.out(2)" });
    const el = ref.current;
    // once it's down, it hands its look back to the style sheet (where it later settles)
    gsap.fromTo(el, { x: -8 }, { x: 0, duration: 0.6, ease: "elastic.out(1.4, 0.2)", delay: 0.2, onComplete: () => void gsap.set(el, { clearProps: "all" }) });
  }, [twist, sound]);
  if (!twist) return null;
  return (
    <div className={`dm-twist ${settled ? "is-settled" : ""}`} ref={ref} role="status">
      <span className="dm-twist-label">{lang === "zh" ? "剧情反转！" : "Plot twist!"}</span>
      <p>{lang === "zh" ? twist.zh : twist.en}</p>
    </div>
  );
}

/** Seconds left, as a big ring; the last ten tick (and the heart beats). */
/**
 * The act's penalty stamp is still on its way (it lands once the reveal has played): the host's
 * buttons wait for it, as the game turns an earlier tap away, so it never lands on the next act.
 */
export function useStampDue(stampAt: number | undefined, now: () => number): boolean {
  const [due, setDue] = useState(false);
  useEffect(() => {
    const left = stampAt ? stampAt - now() : 0;
    if (left <= 0) {
      setDue(false);
      return;
    }
    setDue(true);
    const timer = window.setTimeout(() => setDue(false), left + 150);
    return () => window.clearTimeout(timer);
  }, [stampAt, now]);
  return due;
}

/** A clock's time left: minutes and seconds (5:00) while there's a minute or more, then seconds. */
/** 当场识破 at the reveal: who locked in the right guess while the scene played, and when. */
export function eagleLine(early: { pid: string; at: number }[], nameOf: (pid: string) => string, zh: boolean): string {
  const when = (ms: number) => {
    const s = Math.round(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  const who = early.map((e) => (zh ? `${nameOf(e.pid)}（开演 ${when(e.at)}）` : `${nameOf(e.pid)} (${when(e.at)} in)`)).join(zh ? "、" : ", ");
  const each = early.length > 1;
  return zh ? `火眼金睛：${who}当场识破，${each ? "每人" : ""}再 +1` : `Eagle eyes: ${who} called it early, +1 more${each ? " each" : ""}`;
}

export function clockText(secs: number): string {
  return secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : String(secs);
}

export function SceneClock({ endsAt, total, now, sound = true }: { endsAt: number; total: number; now: () => number; sound?: boolean }) {
  const [, bump] = useState(0);
  const lastTick = useRef(-1);
  useEffect(() => {
    const id = window.setInterval(() => bump((n) => n + 1), 200);
    return () => window.clearInterval(id);
  }, []);
  const left = Math.max(0, endsAt - now());
  const secs = Math.ceil(left / 1000);
  useEffect(() => {
    if (!sound || secs > 10 || secs <= 0 || secs === lastTick.current) return;
    lastTick.current = secs;
    dramaSfx.tick(secs <= 3);
  }, [secs, sound]);
  const frac = total > 0 ? Math.min(1, left / total) : 0;
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className={`dm-clock ${secs <= 10 ? "is-late" : ""} ${secs >= 60 ? "is-long" : ""}`} role="timer" aria-live="off">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} className="dm-clock-track" />
        <circle cx="32" cy="32" r={r} className="dm-clock-arc" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
      </svg>
      <span className="tabular">{clockText(secs)}</span>
    </div>
  );
}

/** The slate that opens every scene. */
export function Slate({ onDone }: { onDone?: () => void }) {
  const { lang } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dramaSfx.clapper();
    const t1 = window.setTimeout(() => sfx.showtime(0.8), 260);
    if (!ref.current || reduced()) {
      const t2 = window.setTimeout(() => onDone?.(), 600);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    const tl = gsap.timeline({ onComplete: () => onDone?.() });
    tl.fromTo(ref.current, { scale: 0.6, opacity: 0, rotate: -8 }, { scale: 1, opacity: 1, rotate: -3, duration: 0.35, ease: "back.out(2)" })
      .fromTo(ref.current.querySelector(".dm-slate-top"), { rotate: -28 }, { rotate: 0, duration: 0.16, ease: "power4.in" }, 0.1)
      .to(ref.current, { scale: 1.2, opacity: 0, duration: 0.4, ease: "power2.in" }, 1.1);
    return () => {
      window.clearTimeout(t1);
      tl.kill();
    };
    // once per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="dm-slate" ref={ref} aria-hidden="true">
      <div className="dm-slate-top">
        <Clapperboard size={26} strokeWidth={2.2} />
      </div>
      <strong>{lang === "zh" ? "开拍！" : "Action!"}</strong>
    </div>
  );
}

/* ------------------------------------------------------------------ the reveal */

/** A reading's verdict: five stars from everyone, a pass, or not this time (no stars: nobody voted). */
export function readHeadline(stars: number, zh: boolean): string {
  if (!stars) return zh ? "这一段没人打星" : "No stars this time";
  if (stars >= 5) return zh ? "全场五星！" : "Five stars all round!";
  if (stars >= READ_PASS) return zh ? "过关！" : "Passed!";
  return zh ? "没过关……" : "Not this time…";
}

/** A reading nobody here could rate (one person at the table): the applause is the verdict. */
export function quietRead(zh: boolean): string {
  return zh ? "读完了，掌声送给你！" : "That's the reading. Take a bow!";
}

/**
 * Why a reveal counts nothing. `left`: an actor left the table mid-act. `crowd`: one person at the
 * table, so nobody could vote (a monologue the room guessed out loud, or a reading); otherwise
 * nobody voted or gave stars in time.
 */
export function quietNote(mode: DramaView["mode"], crowd: boolean, zh: boolean, left = false): string {
  if (left) return zh ? "有演员离开了，这一幕不计分" : "An actor left the table: no points this act";
  if (mode === "read") return crowd ? (zh ? "一个人读，不打星也不计分" : "Reading on your own: no stars, no points") : zh ? "没人打星，这一幕不计分" : "Nobody gave stars: no points this act";
  if (crowd) return zh ? "大家是喊着猜的，这一幕不计分" : "The room guessed out loud: no points this act";
  return zh ? "没人投票，这一幕不计分" : "Nobody voted: no points this act";
}

/** The bar a reading had to clear. */
export function readBar(stars: number, zh: boolean): string {
  return zh ? `平均 ${stars.toFixed(1)} 星，${READ_PASS} 星过关` : `${stars.toFixed(1)} stars on average; ${READ_PASS} to pass`;
}

/** A scene's name in the marks a name wears; one that's a famous line comes in its own. */
export const billed = (t: T, zh: boolean) => (zh ? (t.zh.startsWith("「") ? t.zh : `《${t.zh}》`) : t.en.startsWith("“") ? t.en : `“${t.en}”`);

/** The verdict, in one line, on a phone and on the big screen: a duel's or a famous scene's winner once the stars are counted. */
export function headlineOf(v: DramaView, actors: Actor[], step: number, zh: boolean): string {
  const r = v.result!;
  const best = step >= 3 && r.best.length === 1 ? actors.find((a) => a.pid === r.best[0])?.name : undefined;
  if (v.mode === "pk") return best ? (zh ? `${best} 演得更像！` : `${best} sold it!`) : zh ? "谁演得更像？" : "Who sold it?";
  if (r.ng) return ngHeadline(r.ng, zh);
  if (v.mode === "classic") return best ? (zh ? `${best} 最像原版！` : `${best} nailed it!`) : zh ? "谁最像原版？" : "Who nailed it?";
  if (v.mode === "read") {
    if (r.quiet) return r.left ? (zh ? "读到一半，人走了" : "The reader left mid-piece") : quietRead(zh);
    return readHeadline(r.stars[v.cast[0]?.pid ?? ""] ?? 0, zh);
  }
  const name = actors.find((a) => a.pid === r.culprit)?.name;
  if (r.quiet && v.options) return zh ? "猜对了吗？" : "Did you get it right?";
  if (r.caught || r.quiet) return v.options ? (zh ? "秘密被猜中了！" : "Busted! The secret's out.") : zh ? `「${v.scene?.culprit.zh}」就是 ${name ?? "TA"}！` : `${name ?? "They"} did it!`;
  return r.right.length ? (zh ? `${name ?? "TA"} 骗过了大多数人！` : `${name ?? "They"} fooled most of you!`) : zh ? `${name ?? "TA"} 骗过了所有人！` : `${name ?? "They"} fooled everyone!`;
}

/** 不 NG 挑战: what the time was worth. */
export function ngPoints(r: NonNullable<DramaView["result"]>, zh: boolean): string {
  const win = r.ng?.rows.find((x) => x.team === r.ng!.win);
  if (!win) return zh ? "谁都没演到最后，一起受罚，没有分" : "Nobody got to the end: everybody pays, and no points";
  const others = r.ng!.rows.some((x) => !x.out && x.team !== win.team);
  return zh ? `${ngTime(win.ms, true)}，每人 +3${others ? "；拍完的，每人 +1" : ""}` : `${ngTime(win.ms, false)}: +3 each${others ? "; +1 each for finishing" : ""}`;
}

/** The spotlight running along the cast while the drum rolls, slower and slower: whoever it's on. */
export function useSweep(actors: { pid: string }[], on: boolean, key: string): string | null {
  const [at, setAt] = useState<string | null>(null);
  const n = actors.length;
  useEffect(() => {
    if (!on || n < 2 || reduced()) {
      setAt(null);
      return;
    }
    const beats = [60, 190, 330, 490, 680, 910, 1190];
    // back and forth along the row
    const path = beats.map((_, i) => {
      const k = i % (2 * n - 2);
      return actors[k < n ? k : 2 * n - 2 - k].pid;
    });
    const ids = beats.map((ms, i) => window.setTimeout(() => setAt(path[i]), ms));
    return () => {
      ids.forEach((id) => window.clearTimeout(id));
      setAt(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, key, n]);
  return at;
}

/**
 * The truth, in four beats: a drum roll, the light running along the cast; the culprit's mask comes down (or they get away with it);
 * every card turns over; the stars count up and the best actor takes the trophy. `quick`: a thumb held
 * for it already had the drum. `children`: what comes after (who's on next), once it's all out.
 */
export function Reveal({ v, actors, me, face, nameOf, quick, paper, children }: { v: DramaView; actors: Actor[]; me?: string; face: Face; nameOf?: (pid: string) => string; quick?: boolean; paper?: ReactNode; children?: ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const r = v.result!;
  const [step, setStep] = useState(reduced() ? 3 : 0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = `${v.round}-${v.scene?.id ?? v.classic?.id ?? v.read?.id ?? v.pk?.line.zh}`;
  const drum = quick ? 120 : 1600;
  useEffect(() => {
    if (reduced()) {
      setStep(3);
      return;
    }
    setStep(0);
    if (!quick) sfx.reveal(0.9);
    const timers = [
      window.setTimeout(() => {
        setStep(1);
        dramaSfx.spotlight();
        // (no votes to count: nobody was caught or fooled, the truth just comes out)
        if (v.mode === "show" && !r.quiet) dramaSfx.culprit(r.caught);
        else sfx.versus();
      }, drum),
      window.setTimeout(() => {
        setStep(2);
        sfx.flip();
      }, drum + 1300),
      window.setTimeout(() => {
        setStep(3);
        if (r.best.length) {
          sfx.crown();
          sfx.applause(2.4, 0.9);
          confetti(canvas.current, { y: 0.35, count: 180, colors: ["#ffcf6b", "#fff1c9", "#ff9cc5", "#f5f4fd"] });
        }
      }, drum + 2300),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
    // once per reveal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const swept = useSweep(actors, step === 0 && !quick && v.mode !== "read", key);
  const tx = (x: T) => (zh ? x.zh : x.en);
  // a monologue: the answer is one of the three secrets, not a person
  const options = v.mode === "show" ? v.options ?? null : null;
  const readStars = v.mode === "read" ? (r.stars[v.cast[0]?.pid ?? ""] ?? 0) : 0;
  const headline = headlineOf(v, actors, step, zh);
  return (
    <div className="dm-reveal">
      <canvas className="dm-confetti" ref={canvas} aria-hidden="true" />
      <div className="dm-stagebox">
        <Backdrop {...stageOf(v)} live>
          <div className={`dm-spot-culprit ${step >= 1 && v.mode === "show" && !options ? "is-on" : ""}`} aria-hidden="true" />
          <Cast actors={actors} culprit={step >= 1 && v.mode === "show" && !options ? r.culprit : null} best={step >= 3 ? r.best : []} moods={revealMoods(v, step)} speaking={swept} talking={false} dress={dressOf(v)} palace={stageOf(v).kind === "palace"} />
        </Backdrop>
        {paper}
      </div>
      <div className="dm-verdict" data-step={step}>
        {step === 0 && !(r.quiet && v.mode === "read") ? (
          <p className="dm-drum">{r.ng ? (zh ? "最快的一队是……" : "And the fastest team is…") : v.mode === "read" ? (zh ? "评委打分中……" : "The judges are scoring…") : zh ? "真相是……" : "And the truth is…"}</p>
        ) : (
          <h2 className={`dm-headline ${r.caught || (v.mode === "read" && readStars >= READ_PASS) ? "is-caught" : ""}`}>{headline}</h2>
        )}
        {step >= 1 && options && (
          <ol className="dm-secret-results">
            {options.map((o, i) => (
              <li key={i} className={r.answer === i ? "is-true" : ""}>
                <span className="dm-secret-mark" aria-hidden="true">
                  {String.fromCharCode(65 + i)}
                </span>
                <span>
                  {tx(o)}
                  {r.answer === i && <strong>{zh ? "（真的）" : " (the real one)"}</strong>}
                </span>
                {!r.quiet && <small className="tabular">{zh ? `${r.counts[String(i)] ?? 0} 票` : `${r.counts[String(i)] ?? 0} ${r.counts[String(i)] === 1 ? "vote" : "votes"}`}</small>}
              </li>
            ))}
          </ol>
        )}
        {step >= 1 && v.mode === "show" && !options && !r.quiet && (
          <p className="hint dm-count">
            {actors.map((a) => `${a.name} ${r.counts[a.pid] ?? 0}${zh ? " 票" : ""}`).join(zh ? "，" : " · ")}
            {!zh && " votes"}
          </p>
        )}
      </div>
      {step >= 2 && r.ng && <NgBoard end={r.ng} losers={step >= 3 ? r.losers : []} nameOf={nameOf ?? ((pid) => actors.find((a) => a.pid === pid)?.name ?? "")} me={me} />}
      {step >= 2 && !r.ng && (
        <ul className="dm-truths">
          {actors.map((a, i) => {
            const c = r.cards[a.pid];
            const st = r.stars[a.pid] ?? 0;
            return (
              <li key={a.pid} className={`${c?.culprit ? "is-culprit" : ""} ${r.best.includes(a.pid) && step >= 3 ? "is-best" : ""}`} style={{ ["--i" as string]: i }}>
                <span className="dm-truth-face">{face(a.pid, 44)}</span>
                <span className="dm-truth-main">
                  <strong>
                    {zh ? a.role.zh : a.role.en}
                    <small>{a.name}{a.pid === me ? (zh ? "（你）" : " (you)") : ""}</small>
                  </strong>
                  {c && v.mode === "show" && (
                    <span className="dm-truth-secret">
                      {c.culprit && <MiniMask />}
                      {tx(c.secret)}
                    </span>
                  )}
                  {c && tx(c.task) && (
                    <span className="dm-truth-task">
                      <Eye size={13} strokeWidth={2.4} />
                      {tx(c.task)}
                    </span>
                  )}
                </span>
                {!r.quiet && (
                  <span className="dm-truth-stars tabular" aria-label={zh ? `平均 ${st} 星` : `${st} stars on average`}>
                    <Star size={16} strokeWidth={2.4} />
                    {step >= 3 ? st.toFixed(1) : "?"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {step >= 3 && (
        <div className="dm-outcome">
          {r.ng && <p className="hint">{ngPoints(r, zh)}</p>}
          {r.best.length > 0 && !r.ng && (
            <p className="dm-best">
              <Sparkles size={16} strokeWidth={2.4} />
              {zh ? `本幕${r.best.length > 1 ? "影帝影后" : "最佳演员"}：` : "Best actor: "}
              <strong>{actors.filter((a) => r.best.includes(a.pid)).map((a) => a.name).join(zh ? "、" : ", ")}</strong>
            </p>
          )}
          {r.quiet && <p className="hint">{quietNote(v.mode, !!v.crowd, zh, r.left)}</p>}
          {v.mode === "show" && !r.quiet && (
            <p className="hint">
              {r.right.length
                ? zh
                  ? `猜对的：${r.right.length} 人，每人 +1`
                  : `${r.right.length} guessed right: +1 each`
                : zh
                  ? "没有人猜对"
                  : "Nobody guessed right"}
              {!r.caught && (options ? (zh ? "；秘密没被猜中，演员 +3" : "; the secret stayed hidden: +3 to the actor") : zh ? "；坏人逍遥法外 +3" : "; the culprit walks free: +3")}
            </p>
          )}
          {v.mode === "show" && !r.quiet && !!r.early?.length && nameOf && <p className="dm-eagle">{eagleLine(r.early, nameOf, zh)}</p>}
          {v.mode === "read" && readStars > 0 && <p className="hint">{readBar(readStars, zh)}</p>}
          {r.losers.length > 0 && r.penalty && (
            <p className="dm-penalty-line">
              {zh ? "受罚：" : "Penalty: "}
              <strong>{tx(r.penalty)}</strong>
            </p>
          )}
        </div>
      )}
      {step >= 3 && children}
    </div>
  );
}

/* ------------------------------------------------------------------ setup */

export type Config = Pick<DramaView, "mode" | "level" | "diff" | "pen" | "total" | "cset" | "groups" | "rset" | "rkinds" | "voice" | "steps" | "scape" | "own" | "way">;

/** What each level means, under the picker. */
export function diffNote(diff: DramaView["diff"], zh: boolean): string {
  if (diff === "starter") return zh ? "像唱 KTV：轮到谁，谁的手机就亮出那句词，照着念就行。" : "Like karaoke: when it's your turn, your line lights up. Just read it out.";
  if (diff === "easy") return zh ? "给剧情的四步和怎么演的提示，台词用自己的话说。" : "The story's four steps and tips on playing your part; the words are your own.";
  return zh ? "只给身份和秘密，全靠临场发挥，剧本也更难。" : "Just a role and a secret, and harder scenes. The rest is up to you.";
}

/** A level's short name, for the tags on the playbill and the big screen. */
export function diffName(diff: DramaView["diff"], zh: boolean): string {
  return diff === "starter" ? (zh ? "新手" : "Beginner") : diff === "hard" ? (zh ? "高手" : "Expert") : zh ? "进阶" : "Regular";
}

/** 改今晚怎么演: everything that can be set, in the sheet behind tonight's line (Setup.tsx). The poster chooses the mode. */
export function SetupPanel({ cfg, onChange }: { cfg: Config; onChange: (c: Partial<Config>) => void }) {
  const { lang, family } = useStore();
  // the first choice is the table's own penalty: drinking, or whatever the host set instead
  const pen = usePenaltyText();
  const zh = lang === "zh";
  const seg = <K extends keyof Config>(key: K, label: string, options: { value: Config[K]; label: string }[]) => (
    <>
      <span className="field-label">{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" aria-pressed={cfg[key] === o.value} onClick={() => onChange({ [key]: o.value } as Partial<Config>)}>
            {o.label}
          </button>
        ))}
      </div>
    </>
  );
  return (
    <div className="dm-setup">
      {/* (现编一出 always comes with its lines) */}
      {cfg.mode === "show" && !cfg.own && (
        <>
          {seg("diff", zh ? "台词" : "The words", [
            { value: "starter", label: zh ? "照着念" : "Read them" },
            { value: "easy", label: zh ? "自己编" : "Your own" },
            { value: "hard", label: zh ? "全靠即兴" : "All improv" },
          ])}
          <p className="dm-diff-note">{diffNote(cfg.diff, zh)}</p>
        </>
      )}
      {cfg.mode === "classic" &&
        seg("cset", zh ? "演哪边的片子" : "Which films", [
          { value: "zh", label: zh ? CSET_NAME.zh.zh : CSET_NAME.zh.en },
          { value: "en", label: zh ? CSET_NAME.en.zh : CSET_NAME.en.en },
        ])}
      {cfg.mode === "read" &&
        seg("rset", zh ? "读哪一套" : "Which set", [
          { value: "zh", label: zh ? RSET_NAME.zh.zh : RSET_NAME.zh.en },
          { value: "en", label: zh ? RSET_NAME.en.zh : RSET_NAME.en.en },
          { value: "both", label: zh ? RSET_NAME.both.zh : RSET_NAME.both.en },
        ])}
      {/* 全家模式: there are children about, so there's no asking */}
      {!family && (
        <>
          {seg("level", zh ? "口味" : "Spice", [
            { value: "all", label: zh ? "全年龄" : "All ages" },
            { value: "spicy", label: zh ? "辣" : "Spicy" },
          ])}
          {cfg.level === "spicy" && (
            <p className="dm-diff-note">
              {zh
                ? "辣：出轨、前任、暧昧和豪门狗血，玩笑带点颜色，只给成年人。有小孩在场就选全年龄。"
                : "Spicy: affairs, exes, flirting and soap-opera scandal, with jokes that go there. Grown-ups only. Kids around? Pick All ages."}
            </p>
          )}
        </>
      )}
      {seg("total", zh ? "演几幕" : "How many acts", [
        { value: 3, label: "3" },
        { value: 5, label: "5" },
        { value: 8, label: "8" },
      ])}
      {seg("pen", zh ? "输了怎么罚" : "Losers", [
        { value: "drink", label: pen.isCustom ? pen.text : zh ? "喝酒" : "Drink" },
        { value: "move", label: zh ? "运动" : "Exercise" },
        { value: "prank", label: zh ? "整蛊" : "Forfeit" },
      ])}
      {seg("voice", zh ? "旁白念剧情和颁奖" : "A narrator for the story and the awards", [
        { value: true, label: zh ? "要" : "On" },
        { value: false, label: zh ? "不要" : "Off" },
      ])}
      {seg("scape", zh ? "现场声：环境音、音效和配乐" : "Live sound: the place, effects and music", [
        { value: true, label: zh ? "要" : "On" },
        { value: false, label: zh ? "不要" : "Off" },
      ])}
      {cfg.mode === "classic" &&
        cfg.way !== "ng" &&
        seg("steps", zh ? "每一步的提示念出来" : "Read each step out loud", [
          { value: true, label: zh ? "要" : "On" },
          { value: false, label: zh ? "不要" : "Off" },
        ])}
      {cfg.mode === "show" && !cfg.own && GROUPS.length > 0 && <GroupPicker picked={cfg.groups ?? []} onChange={(groups) => onChange({ groups })} />}
      {cfg.mode === "read" && <KindPicker picked={cfg.rkinds ?? []} onChange={(rkinds) => onChange({ rkinds })} />}
    </div>
  );
}

/** Which kinds of reading: any of the ten. None picked, all of them take turns; some picked, only those. */
function KindPicker({ picked, onChange }: { picked: string[]; onChange: (kinds: NonNullable<Config["rkinds"]>) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const name = (x: (typeof READ_KINDS)[number]) => (zh ? x.name.zh : x.name.en);
  return (
    <>
      <span className="field-label" id="dm-kinds-label">
        {zh ? "读哪几类" : "Which kinds"}
      </span>
      <div className="dm-groups dm-kinds" role="group" aria-labelledby="dm-kinds-label">
        {READ_KINDS.map((x) => (
          <Pill
            key={x.key}
            kind="toggle"
            tone="accent"
            selected={picked.includes(x.key)}
            onToggle={(sel) => onChange(READ_KINDS.map((y) => y.key).filter((k) => (k === x.key ? sel : picked.includes(k))))}
          >
            {name(x)}
          </Pill>
        ))}
      </div>
      <p className="dm-groups-hint">{zh ? "不选就是全部，每一类轮流来。选了的就只读这几类。" : "Pick none and they all take turns. Pick some and only those come up."}</p>
    </>
  );
}

/**
 * Whose stories come first: any of the groups with scenes of their own. None picked, everyone's
 * scenes only; some picked, theirs first and everyone's fill in.
 */
function GroupPicker({ picked, onChange }: { picked: string[]; onChange: (groups: NonNullable<Config["groups"]>) => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const name = (x: (typeof GROUPS)[number]) => (zh ? x.name.zh : x.name.en);
  return (
    <>
      <span className="field-label" id="dm-groups-label">
        {zh ? "剧本背景" : "Whose stories"}
      </span>
      <div className="dm-groups" role="group" aria-labelledby="dm-groups-label">
        {GROUPS.map((x) => (
          <Pill
            key={x.key}
            kind="toggle"
            tone="accent"
            selected={picked.includes(x.key)}
            onToggle={(sel) => onChange(GROUPS.map((y) => y.key).filter((k) => (k === x.key ? sel : picked.includes(k))))}
          >
            {name(x)}
          </Pill>
        ))}
      </div>
      <p className="dm-groups-hint">
        {zh ? "不选就是通用的剧本。选了的先演，不够的时候用通用的补。" : "Pick none for everyone's stories. Pick some and theirs come first, with everyone's filling in."}
      </p>
    </>
  );
}
