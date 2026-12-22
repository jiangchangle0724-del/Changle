import { Check, QrCode } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Figure } from "../components/Figure";
import { Glass } from "../components/Glass";
import { ROGUE_MS } from "../data/rogue13";
import { Drinkers } from "../games/rogueDrinkers";
import { playPower } from "../games/rogueSounds";
import { tableColors } from "../online/games/rogueColors";
import { playersOf } from "../online/players";
import { t } from "../i18n";
import { gsap, reduced } from "../lib/anim";
import { sfx } from "../lib/sfx";
import { inviteLink } from "../online/config";
import { SeatFace } from "../online/People";
import { useRoom, useRoomEvent } from "../online/RoomContext";
import { timesOf, type PenaltyEvent, type RoomView, type SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { siteHost, useQr } from "./parts";

/**
 * The room's moments on a big screen, over any game: the penalty stamped across the screen as on the
 * phones, the table code in a corner (a shout is online/table/Shouts.tsx). The TV shows them, and so
 * does a phone that only watches (the one that may be mirrored to a TV).
 */

/** How long a penalty has the whole screen, by what there is to read on it. */
const SPLASH = { drink: 2500, custom: 3600, safe: 1900 };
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
    second: !p ? "" : safe ? (zh ? "Safe" : "免罪") : custom ? (n > 1 ? `×${n}` : "") : p.kind === "full" ? ui("finish") : p.kind === "everyone" ? ui("everyoneDrinks") : p.kind === "two" ? ui("twoSips") : ui("sip"),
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
    if (e.k === "penalty") setQueue((q) => [...q, e].slice(-4));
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
  const [level, setLevel] = useState(1);
  const { safe, custom, big, second } = usePenaltyWords(cur, room);
  const glass = !!cur && !safe && !custom;
  useLayoutEffect(() => {
    if (!cur) return;
    setLevel(1);
    const kind = cur.kind;
    const timers: number[] = [];
    if (sound) {
      if (kind === "safe") timers.push(window.setTimeout(() => sfx.safe(), 120));
      else {
        timers.push(window.setTimeout(() => sfx.stamp(0.7), 90));
        if (kind === "everyone") timers.push(window.setTimeout(() => sfx.clink(0.6), 560));
        if (!custom) timers.push(window.setTimeout(() => sfx.pour(kind === "full" ? 1.2 : kind === "two" ? 0.8 : 0.55, 0.6), 760));
      }
    }
    timers.push(window.setTimeout(() => setLevel(kind === "safe" ? 1 : kind === "full" ? 0.02 : kind === "two" ? 0.5 : 0.72), 700));
    const el = ref.current;
    const still = reduced();
    const tl = gsap.timeline();
    if (el && !still) {
      const q = gsap.utils.selector(el);
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.18 })
        .fromTo(q(".tv-stamp-flash"), { opacity: safe ? 0.55 : 0.9 }, { opacity: 0, duration: 0.7, ease: "power2.out" }, 0.06)
        .fromTo(q(".tv-stamp-who li"), { y: 260, scale: 0.7, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.5, ease: "back.out(1.7)", stagger: 0.06 }, 0.04)
        .fromTo(q(".tv-stamp-seal"), { scale: 2.6, rotate: -16, opacity: 0 }, { scale: 1, rotate: -5, opacity: 1, duration: 0.42, ease: "back.out(2.2)" }, 0.1)
        .to(q(".tv-stamp-seal"), { rotate: -3, duration: 0.6, ease: "elastic.out(1.2, 0.35)" }, ">")
        .fromTo(q(".tv-stamp-second"), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35 }, 0.36)
        .fromTo(q(".tv-stamp-glass"), { x: 260, rotate: 10, opacity: 0 }, { x: 0, rotate: 0, opacity: 1, duration: 0.7, ease: "back.out(1.3)" }, 0.32)
        .fromTo(q(".tv-stamp-note"), { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.5);
      if (!safe) tl.fromTo(q(".tv-stamp-row"), { x: -16 }, { x: 0, duration: 0.55, ease: "elastic.out(1.6, 0.18)" }, 0.14);
    }
    const life = safe ? SPLASH.safe : custom || cur.note ? SPLASH.custom : SPLASH.drink;
    const next = () => {
      setQueue((q) => q.slice(1));
      if (!safe) setOwed((o) => [...o.filter((x) => x.id !== cur.id), cur].slice(-3));
    };
    timers.push(
      window.setTimeout(() => {
        // down into the corner it waits in; 免罪 just goes
        if (el && !still) gsap.to(el, { opacity: 0, scale: safe ? 1 : 0.3, x: safe ? 0 : -560, y: safe ? 0 : 330, duration: 0.34, ease: "power2.in", onComplete: next });
        else next();
      }, life - (still ? 0 : 340)),
    );
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur?.id]);
  const seats = (cur?.who ?? []).map((pid) => room.seats.find((s) => s.id === pid)).filter(Boolean) as SeatView[];
  // 流氓十三张 and 真心话大冒险 show whoever it landed on, drinking, in place of the glass (as on the phones)
  const colors = cur && (room.playing === "rogue" || room.playing === "truth") && !safe ? tableColors(playersOf(room.seats)) : null;
  // (more than eight would stand too small to tell apart: the count says the rest)
  const shown = seats.slice(0, 8);
  return (
    <>
      <div className="tv-owed" role="status">
        {owed.map((p) => (
          <Owed key={p.id} p={p} room={room} done={drank[p.id] ?? []} onGone={() => setOwed((o) => o.filter((x) => x.id !== p.id))} />
        ))}
      </div>
      {cur && (
        <div className={`tv-stamp ${safe ? "is-safe" : ""} ${custom ? "is-custom" : ""}`} ref={ref} role="status" key={cur.id}>
          <i className="tv-stamp-flash" aria-hidden="true" />
          <div className="tv-stamp-row">
            <ul className={`tv-stamp-who n${shown.length > 4 ? "many" : shown.length}`}>
              {shown.map((s) => (
                <li key={s.id}>
                  {!colors && (
                    <span className="tv-stamp-fig">
                      <Figure seat={s} mood={safe ? "cheer" : level === 1 ? "wow" : cur.kind === "full" ? "dizzy" : "squeeze"} />
                    </span>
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
            {colors ? (
              <div className="tv-stamp-glass">
                <Drinkers colors={cur.who.map((id) => colors[id] ?? 0)} mood={custom ? "wow" : "drink"} />
              </div>
            ) : (
              glass && (
                <div className="tv-stamp-glass">
                  <Glass level={level} size={180} />
                </div>
              )
            )}
          </div>
          {/* what brought it on (the award, the slice of the wheel), as under the phones' stamp */}
          {cur.note && <p className="tv-stamp-note">{t(lang, cur.note)}</p>}
        </div>
      )}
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

/** How long the big code stays up once someone has asked for it. */
const CODE_MS = 20000;

/**
 * During a game: where to sit down, in a corner, for anyone arriving late. In words that can be read from the
 * sofa: a QR code this small could only be scanned with a phone held up to the screen. A click on it (whoever is
 * at the computer, or a remote's OK) puts the code up big enough to scan from where they stand.
 */
export function TvCorner({ code }: { code: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const qr = useQr(inviteLink(code, "qr"));
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => setOpen(false), CODE_MS);
    return () => window.clearTimeout(id);
  }, [open]);
  return (
    <button type="button" className={`tv-corner ${open ? "is-open" : ""}`} aria-expanded={open} aria-label={zh ? `桌号 ${code}，${open ? "收起二维码" : "点开二维码"}` : `Table ${code}: ${open ? "put the QR code away" : "show the QR code"}`} onClick={() => setOpen(!open)}>
      {open ? (
        <span className="tv-corner-qr" dangerouslySetInnerHTML={{ __html: qr }} />
      ) : (
        <span className="tv-corner-more" aria-hidden="true">
          <QrCode size={26} strokeWidth={2.4} />
        </span>
      )}
      <span className="tv-corner-label">{open ? (zh ? "扫码入座，下一局一起玩" : "Scan to sit down for the next game") : siteHost()}</span>
      <span className="tv-corner-code tabular">{code}</span>
    </button>
  );
}

/**
 * The game's moments that every phone at the table sounds (a card dealt, a reveal, a right answer,
 * the win), sounded on the big screen too while it shows a game's own view. A phone that only
 * watches hears them already, as every phone does, so the views themselves never play these.
 */
export function useScreenFx(on: boolean) {
  useRoomEvent((e) => {
    if (!on || e.k !== "fx") return;
    switch (e.fx) {
      case "start":
        sfx.drum(0.8);
        window.setTimeout(() => sfx.gong("small", 0.9), 150);
        return;
      case "card":
        sfx.cardSlide();
        window.setTimeout(() => sfx.flip(), 160);
        return;
      case "reveal":
        sfx.reveal();
        return;
      case "correct":
        sfx.correct();
        return;
      case "wrong":
        sfx.wrong();
        return;
      case "crown":
        sfx.crown();
        return;
      case "win":
        sfx.win();
        return;
      // 流氓十三张's deck and powers, 七八九's dice (as every phone plays them: useTableSounds)
      case "shuffle":
        sfx.shuffle();
        return;
      case "camera":
        // (the shutter goes at the end of the freeze, as on the phones: useTableSounds)
        window.setTimeout(() => playPower("camera"), ROGUE_MS.freeze);
        return;
      case "nose":
        playPower("nose");
        return;
      case "wc":
        playPower("wc");
        return;
      case "trouble":
        playPower("trouble");
        return;
      case "buddy":
        window.setTimeout(() => playPower("buddy"), 1400);
        return;
      case "collide":
        sfx.clash();
        return;
      // 国王游戏: a number steps up for the order
      case "called":
        sfx.woodblock(1.2, 0.8);
        window.setTimeout(() => sfx.pop(), 90);
        return;
      case "grab":
        sfx.pluck(Math.min(10, Math.max(0, (e.data?.[0] ?? 2) - 2)), 0.9);
        return;
      case "dice": {
        sfx.dice(0.95, 0.9);
        const [a, b] = e.data ?? [0, 0];
        window.setTimeout(() => {
          if (a === 1 && b === 1) sfx.gong("small");
          else if (a + b === 7) sfx.pour(0.6);
          else if (a + b === 8 || a + b === 9) sfx.drum();
          else sfx.settle();
        }, 980);
        return;
      }
      // 林波舞: everyone got under the bar
      case "level":
        sfx.lift();
        return;
      // 尤克牌: a card lands on the table, then the trick is swept up
      case "play":
        sfx.cardSlide();
        window.setTimeout(() => sfx.flip(), 110);
        return;
      case "trick":
        sfx.whoosh(0.3, false);
        return;
      default:
        return;
    }
  });
}
