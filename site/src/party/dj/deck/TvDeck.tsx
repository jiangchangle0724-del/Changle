import { ListMusic, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRoom, useRoomEvent, useTicker } from "../../../online/RoomContext";
import { countdown } from "../../../shared/dj/deck";
import { MIX_FX, PAD_IDS, type PadId } from "../../../shared/dj/types";
import type { DjView } from "../../../shared/protocol";
import { confetti } from "../../../lib/confetti";
import { useStore } from "../../../store";
import { STYLE_NAMES } from "../parts";
import { MIX_EFFECTS, mixSaid, PADS } from "./words";
// the design tokens (docs/DESIGN.md) aren't loaded site-wide yet: the deck brings them (same values as global.css)
import "../../../styles/tokens.css";
import "../../../styles/dj-deck.css";
import { useDjNames } from "../names";
import { SFX, type SfxCat } from "../../../shared/dj/sfx";
import { SFX_ICON } from "../sfx/look";

const L = (x: { zh: string; en: string }, zh: boolean) => (zh ? x.zh : x.en);

/**
 * (the look, Dec 2) A song asked for coming on the air: a band of the room's light sweeps across
 * the screen, the video too. Not for the one already on when the screen opened.
 */
export function SongSweep({ v }: { v: DjView }) {
  const id = v.deck.now?.id ?? null;
  const seen = useRef(id);
  const [on, setOn] = useState<string | null>(null);
  useEffect(() => {
    if (!id || id === seen.current) return;
    seen.current = id;
    setOn(id);
    const t = window.setTimeout(() => setOn((x) => (x === id ? null : x)), 1400);
    return () => window.clearTimeout(t);
  }, [id]);
  return on ? <div key={on} className="dk-sweep" aria-hidden="true" /> : null;
}

/** The countdown to the drop, big, on the beat. */
export function Countdown({ v }: { v: DjView }) {
  const { now } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const d = v.deck;
  useTicker(!!d.drop, 40);
  const c = countdown(d.drop, d.grid, now());
  // (点歌模式's switch into the next song: nothing to count down to, nothing to press)
  if (!d.drop || d.drop.quiet || !c) return null;
  return (
    <div className={`dk-count is-${c}`} role="status" aria-live="assertive">
      <span key={c} className="dk-count-n">
        {c === "drop" ? "DROP" : c}
      </span>
      <span className="dk-count-line">{c === "drop" ? (zh ? "现在按" : "Press it now") : zh ? "手机上准备按 DROP" : "Get ready to press DROP"}</span>
    </div>
  );
}

/** A drop landed: who pressed, and a perfect one gets the confetti. */
export function DropParty({ v }: { v: DjView }) {
  const { nameOf } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const last = v.deck.last;
  const seen = useRef(last?.at ?? 0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [show, setShow] = useState<typeof last>(null);
  // (on the drop's time, not the view's object: every view brings a new one, and the moment's
  // timer must outlive them, or the celebration stays up until the next drop)
  const at = last?.at ?? 0;
  useEffect(() => {
    if (!last || at === seen.current) return;
    seen.current = at;
    // (点歌模式's switch into the next song: no party)
    if (last.quiet) return;
    setShow(last);
    const id = window.setTimeout(() => setShow(null), 3200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
  useEffect(() => {
    // from both sides of the floor, clear of the names
    if (show?.hits.some((h) => h.grade === "perfect")) {
      confetti(canvas.current, { x: 0.12, y: 0.62, count: 140, angle: -60, spread: 40, power: 18 });
      confetti(canvas.current, { x: 0.88, y: 0.62, count: 140, angle: -120, spread: 40, power: 18 });
    }
  }, [show]);
  if (!show) return <canvas ref={canvas} className="dk-confetti" aria-hidden="true" />;
  const perfect = show.hits.filter((h) => h.grade === "perfect").map((h) => nameOf(h.pid));
  const all = show.hits.map((h) => nameOf(h.pid));
  // a drop into a whole song from YouTube: up top, clear of the song's player (which starts on it),
  // and no style named (the song plays, not the deck)
  const song = !!v.deck.song;
  return (
    <div className={`dk-dropped ${perfect.length ? "is-perfect" : ""} ${song ? "is-song" : ""}`} role="status">
      <canvas ref={canvas} className="dk-confetti" aria-hidden="true" />
      <span className="dk-dropped-word">{perfect.length ? (zh ? "完美 Drop" : "Perfect drop") : "DROP"}</span>
      <span className="dk-dropped-who">
        {show.auto ? (zh ? "DJ 帮大家按了" : "The DJ pressed it for you") : (perfect.length ? perfect : all).slice(0, 5).join(zh ? "、" : ", ")}
        {!song && <span className="dk-dropped-style"> · {L(STYLE_NAMES[show.style], zh)}</span>}
      </span>
    </div>
  );
}

/** `what`: without the name, for over its own head (Floor3D.tsx) */
type Chip = { id: number; pid: string; text: string; what: string; kind: PadId | "req" | "mix" | `sfx-${SfxCat}`; icon: LucideIcon };

/** Who pressed which pad or sound (played on the speaker, `play` and `playSfx`) or asked for a song, for a moment. */
export function usePadEvents(play: (pad: PadId) => void, playSfx?: (i: number) => void) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const nameOf = useDjNames(zh);
  const [chips, setChips] = useState<Chip[]>([]);
  const seq = useRef(0);
  useRoomEvent((e) => {
    if (e.k !== "fx" || !e.pid || (e.fx !== "pad" && e.fx !== "req" && e.fx !== "plan" && e.fx !== "mix" && e.fx !== "sfx")) return;
    let chip: Omit<Chip, "id" | "pid">;
    if (e.fx === "req") chip = { text: zh ? `${nameOf(e.pid)} 点了一首歌` : `${nameOf(e.pid)} asked for a song`, what: zh ? "点了一首" : "Picked one", kind: "req", icon: ListMusic };
    else if (e.fx === "plan") chip = { text: zh ? `${nameOf(e.pid)} 让 DJ 配了一份歌单` : `${nameOf(e.pid)} had the DJ pick a list`, what: zh ? "配了歌单" : "Had a list picked", kind: "req", icon: ListMusic };
    else if (e.fx === "sfx") {
      // the sound board (Steve's own sounds, Nov 13)
      const i = e.data?.[0] ?? -1;
      const x = SFX[i];
      if (!x) return;
      playSfx?.(i);
      chip = { text: `${nameOf(e.pid)} · ${L(x, zh)}`, what: L(x, zh), kind: `sfx-${x.cat}`, icon: SFX_ICON[x.cat] };
    }
    else if (e.fx === "mix") {
      const f = MIX_FX[e.data?.[0] ?? -1];
      const said = mixSaid(nameOf(e.pid), e.data, zh);
      chip = { text: said, what: said, kind: "mix", icon: f ? MIX_EFFECTS[f].icon : SlidersHorizontal };
    } else {
      const pad = PAD_IDS[e.data?.[0] ?? -1];
      if (!pad) return;
      play(pad);
      chip = { text: `${nameOf(e.pid)} · ${L(PADS[pad].name, zh)}`, what: L(PADS[pad].name, zh), kind: pad, icon: PADS[pad].icon };
    }
    const id = ++seq.current;
    const pid = e.pid;
    setChips((l) => [...l.slice(-9), { id, pid, ...chip }]);
    window.setTimeout(() => setChips((l) => l.filter((c) => c.id !== id)), chip.kind === "req" ? 3200 : 2200);
  });
  return chips;
}

/** Who did what, for a moment, up top: the floor (each one's own says it over its head) out of sight. */
export function PadChips({ chips }: { chips: Chip[] }) {
  return (
    <div className="dk-chips" aria-live="polite">
      {chips.slice(-4).map((c) => {
        const Icon = c.icon;
        return (
          <span key={c.id} className={`dk-chip is-${c.kind}`}>
            <Icon size={24} aria-hidden="true" />
            {c.text}
          </span>
        );
      })}
    </div>
  );
}

