import { Check } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Figure } from "../components/Figure";
import { Glass } from "../components/Glass";
import { Drinkers } from "../games/rogueDrinkers";
import { tableColors } from "../online/games/rogueColors";
import { playersOf } from "../online/players";
import { t } from "../i18n";
import { gsap, reduced } from "../lib/anim";
import { sfx } from "../lib/sfx";
import { SeatFace } from "../online/People";
import { useRoom, useRoomEvent } from "../online/RoomContext";
import { useStampOf } from "../online/ownStamp";
import { TvLady } from "./TvLady";
import { timesOf, type PenaltyEvent, type RoomView, type SeatView } from "../shared/protocol";
import { useStore } from "../store";

/** How long a penalty has the whole screen, by what there is to read on it (`scene`: 七八九 drinks it, for as long as its glass takes: TvDice.tsx says so, ownStamp.ts). */
const SPLASH = { drink: 2500, custom: 3600, safe: 1900, scene: 4300 };
/** But no longer than this. */
const SCENE_MOST = 40_000;
/** Then who still owes it stays in the corner: this long, or until everyone has. */
const OWED_MS = 9000;

/** What a penalty says: the word, the line under it. A game's own forfeit (Drama's) comes first, as on the phones; then the host's own penalty. */
function usePenaltyWords(p: PenaltyEvent | null, room: RoomView) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const custom = p ? (p.say ? t(lang, p.say) : room.penalty.trim()) : "";
  const safe = p?.kind === "safe";
  // done once, twice for two sips, or as many times as the game says (7-8-9's pot); a named forfeit once
  const n = p ? timesOf(p) : 1;
  return {
    zh,
    safe,
    custom: safe ? "" : custom,
    big: safe ? ui("safe") : custom || (zh ? "喝" : "Drink"),
    second: !p ? "" : safe ? (zh ? "Safe" : "免罪") : custom ? (n > 1 ? `×${n}` : "") : p.much ? t(lang, p.much) : p.kind === "full" ? ui("finish") : p.kind === "everyone" ? ui("everyoneDrinks") : p.kind === "two" ? ui("twoSips") : ui("sip"),
    mark: custom ? ui("doneMark") : ui("drankMark"),
  };
}

/**
 * The penalty as every phone at the table shows it (components/PenaltyStamp): the room flashes, whoever
 * it landed on jumps in, one huge word slammed down beside them, the glass sliding in with its level
 * dropping; the table's own penalty (or a game's forfeit) in words instead of the glass, 免罪 in green.
 * It has the screen for a breath only (the result it came from is under it), then goes down into a corner:
 * who owes what, ticked off as each one taps "I drank" on their phone.
 * `sound`: this screen sounds it too (a watching phone already does, with every phone at the table).
 */
export function TvPenalties({ room, sound }: { room: RoomView; sound: boolean }) {
  const { drank } = useRoom();
  const { ui, lang } = useStore();
  const [queue, setQueue] = useState<PenaltyEvent[]>([]);
  const [owed, setOwed] = useState<PenaltyEvent[]>([]);
  useRoomEvent((e) => {
    // (a quiet one is told by the game itself, on its own screen)
    if (e.k === "penalty" && !e.quiet) setQueue((q) => [...q, e].slice(-4));
  });
  // 流氓十三张: the next player draws without waiting, and the new card takes the screen
  const deal = room.game?.id === "rogue" ? room.game.left : null;
  useEffect(() => {
    if (deal === null) return;
    setQueue([]);
    setOwed([]);
  }, [deal]);
  const cur = queue[0] ?? null;
  const ref = useRef<HTMLDivElement>(null);
  // the dark behind the words, by itself: they go down into the corner, and it goes out where it is
  const dark = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState(1);
  const { safe, custom, big, second } = usePenaltyWords(cur, room);
  // 七八九 shows it itself, behind the words
  const scene = !!(cur?.glass || cur?.times) && room.playing === "dice";
  const glass = !!cur && !safe && !custom && !scene;
  // it is still going down behind the words: they stay until it says it is done
  const held = !!useStampOf(scene ? cur?.id : undefined);
  const holding = useRef(held);
  const leave = useRef<(() => void) | null>(null);
  useEffect(() => {
    const was = holding.current;
    holding.current = held;
    if (was && !held) leave.current?.();
  }, [held]);
  useLayoutEffect(() => {
    if (!cur) return;
    const kind = cur.kind;
    const [from, to] = cur.glass ?? [1, kind === "safe" ? 1 : kind === "full" ? 0.02 : kind === "two" ? 0.5 : 0.72];
    setLevel(from);
    const timers: number[] = [];
    if (sound) {
      if (kind === "safe") timers.push(window.setTimeout(() => sfx.safe(), 120));
      else {
        timers.push(window.setTimeout(() => sfx.stamp(0.7), 90));
        if (kind === "everyone") timers.push(window.setTimeout(() => sfx.clink(0.6), 560));
        if (!custom && !scene) timers.push(window.setTimeout(() => sfx.pour(kind === "full" ? 1.2 : kind === "two" ? 0.8 : 0.55, 0.6), 760));
      }
    }
    timers.push(window.setTimeout(() => setLevel(to), 700));
    const el = ref.current;
    const still = reduced();
    const tl = gsap.timeline();
    if (el && !still) {
      const q = gsap.utils.selector(el);
      tl.fromTo(dark.current ? [dark.current, el] : el, { opacity: 0 }, { opacity: 1, duration: 0.18 })
        .fromTo(q(".tv-stamp-flash"), { opacity: safe ? 0.55 : 0.9 }, { opacity: 0, duration: 0.7, ease: "power2.out" }, 0.06)
        .fromTo(q(".tv-stamp-who li"), { y: 260, scale: 0.7, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.7)", stagger: 0.06 }, 0.04)
        .fromTo(q(".tv-stamp-seal"), { scale: 2.6, rotate: -16, opacity: 0 }, { scale: 1, rotate: -5, opacity: 1, duration: 0.42, ease: "back.out(2.2)" }, 0.1)
        .to(q(".tv-stamp-seal"), { rotate: -3, duration: 0.6, ease: "elastic.out(1.2, 0.35)" }, ">")
        .fromTo(q(".tv-stamp-second"), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35 }, 0.36)
        .fromTo(q(".tv-stamp-glass"), { x: 260, rotate: 10, opacity: 0 }, { x: 0, rotate: 0, opacity: 1, duration: 0.7, ease: "back.out(1.3)" }, 0.32)
        .fromTo(q(".tv-stamp-note"), { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.5);
      if (!safe) tl.fromTo(q(".tv-stamp-row"), { x: -16 }, { x: 0, duration: 0.55, ease: "elastic.out(1.6, 0.18)" }, 0.14);
    }
    const life = safe ? SPLASH.safe : scene ? SPLASH.scene : custom || cur.note ? SPLASH.custom : SPLASH.drink;
    const next = () => {
      setQueue((q) => q.slice(1));
      // (流氓十三张 at a big table waits for them, and says so itself: TvRogue.tsx)
      if (!safe && !(room.game?.id === "rogue" && room.game.slow)) setOwed((o) => [...o.filter((x) => x.id !== cur.id), cur].slice(-3));
    };
    leave.current = () => {
      leave.current = null;
      // down into the corner it waits in (a game with something there says where else: --owed-x, --owed-y); 免罪 just goes
      const at = el && getComputedStyle(el);
      const to = (name: string, or: number) => (safe ? 0 : parseFloat(at?.getPropertyValue(name) ?? "") || or);
      if (dark.current && !still) gsap.to(dark.current, { opacity: 0, duration: 0.34, ease: "power1.in" });
      if (el && !still) gsap.to(el, { opacity: 0, scale: safe ? 1 : 0.3, x: to("--owed-x", -560), y: to("--owed-y", 330), duration: 0.34, ease: "power2.in", onComplete: next });
      else next();
    };
    timers.push(
      window.setTimeout(() => {
        if (!holding.current) leave.current?.();
      }, life - (still ? 0 : 340)),
    );
    if (scene) timers.push(window.setTimeout(() => leave.current?.(), SCENE_MOST));
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      leave.current = null;
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur?.id]);
  const seats = (cur?.who ?? []).map((pid) => room.seats.find((s) => s.id === pid)).filter(Boolean) as SeatView[];
  // 流氓十三张 and 真心话大冒险 show whoever it landed on, drinking, in place of the glass (as on the phones)
  const colors = cur && (room.playing === "rogue" || room.playing === "superlatives" || room.playing === "truth" || room.playing === "king") && !safe ? tableColors(playersOf(room.seats)) : null;
  const before = level === (cur?.glass?.[0] ?? 1);
  // (more than eight would stand too small to tell apart: the count says the rest)
  const shown = seats.slice(0, seats.length > 8 ? 7 : 8);
  // one stands beside the word; two or more in a row over it, each over their own name
  const many = shown.length > 1;
  const gulp = custom ? "wow" : cur?.kind === "full" && room.game?.id === "rogue" && room.game.house?.K === "cup" ? "cup" : "drink";
  // (their hats stay on where they do on the phones: Overlays.tsx)
  const drinking = (who: SeatView[], from = 0) => <Drinkers colors={who.map((s) => colors?.[s.id] ?? 0)} mood={gulp} hats={room.playing === "superlatives" ? who.map((s) => s.h) : undefined} from={from} />;
  return (
    <>
      <div className="tv-owed" role="status">
        {owed.map((p) => (
          <Owed key={p.id} p={p} room={room} done={drank[p.id] ?? []} onGone={() => setOwed((o) => o.filter((x) => x.id !== p.id))} />
        ))}
      </div>
      {cur && (
        <Fragment key={cur.id}>
          {!scene && <div className={`tv-stamp-dark ${safe ? "is-safe" : ""}`} ref={dark} aria-hidden="true" />}
          <div className={`tv-stamp ${safe ? "is-safe" : ""} ${custom ? "is-custom" : ""} ${scene ? "is-scene" : ""} ${many ? "is-many" : ""}`} ref={ref} role="status">
            <i className="tv-stamp-flash" aria-hidden="true" />
            <div className="tv-stamp-in">
              <div className="tv-stamp-row">
                <ul className={`tv-stamp-who n${shown.length}`}>
                  {shown.map((s, i) => (
                    <li key={s.id}>
                      {!colors ? (
                        <span className="tv-stamp-fig">
                          <Figure seat={s} mood={safe ? "cheer" : before ? "wow" : cur.kind === "full" ? "dizzy" : "squeeze"} />
                        </span>
                      ) : (
                        many && drinking([s], i)
                      )}
                      <b>{s.name}</b>
                    </li>
                  ))}
                  {seats.length > shown.length && <li className="tv-stamp-more">{lang === "zh" ? `还有 ${seats.length - shown.length} 人` : `and ${seats.length - shown.length} more`}</li>}
                  {!seats.length && cur.kind === "everyone" && <li className="tv-stamp-more">{ui("everyone")}</li>}
                </ul>
                <div className="tv-stamp-seal">
                  <span className={`tv-stamp-big ${lang === "zh" && !custom ? "zh-display" : "en-display"}`}>{big}</span>
                  {second && <span className="tv-stamp-second">{second}</span>}
                </div>
                {colors
                  ? !many && <div className="tv-stamp-glass">{drinking(shown)}</div>
                  : glass && (
                      <div className="tv-stamp-glass">
                        <Glass level={level} size={180} />
                      </div>
                    )}
              </div>
              {/* what brought it on (the award, the slice of the wheel), as under the phones' stamp */}
              {cur.note && <p className="tv-stamp-note">{t(lang, cur.note)}</p>}
            </div>
          </div>
        </Fragment>
      )}
      <TvLady room={room} sound={sound} />
    </>
  );
}

/** Who owes what, small in the corner, until they have (or it has waited long enough). */
function Owed({ p, room, done, onGone }: { p: PenaltyEvent; room: RoomView; done: string[]; onGone: () => void }) {
  const { zh, custom, second, mark } = usePenaltyWords(p, room);
  const all = p.who.length > 0 && p.who.every((id) => done.includes(id));
  const [leaving, setLeaving] = useState(false);
  const gone = useRef(onGone);
  gone.current = onGone;
  useEffect(() => {
    const id = window.setTimeout(() => setLeaving(true), all ? 1500 : OWED_MS);
    return () => window.clearTimeout(id);
  }, [all]);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => gone.current(), 400);
    return () => window.clearTimeout(id);
  }, [leaving]);
  const seats = p.who.map((pid) => room.seats.find((s) => s.id === pid)).filter(Boolean) as SeatView[];
  const few = seats.length <= 3;
  return (
    <div className={`tv-owes ${all ? "is-done" : ""} ${leaving ? "is-leaving" : ""}`}>
      <span className="tv-owes-who">
        {seats.slice(0, 6).map((s) => (
          <span key={s.id} className={done.includes(s.id) ? "is-done" : ""}>
            <SeatFace seat={s} size={64} />
            {done.includes(s.id) && <Check size={26} strokeWidth={3.6} aria-label={mark} />}
          </span>
        ))}
      </span>
      <span className="tv-owes-words">
        <b>{few ? seats.map((s) => s.name).join(zh ? "、" : ", ") : zh ? `${seats.length} 人` : `${seats.length} people`}</b>
        <small>{all ? mark : custom || second}</small>
      </span>
    </div>
  );
}
