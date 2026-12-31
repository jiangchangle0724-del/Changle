/**
 * 国王游戏 · 一起跳: when the order's a dance, 一起跳's own stage comes up over the court, on the TV or on the phone the
 * king holds up. The coach shows the ones called two moves, the song plays, they dance it, and the court is back
 * where it was, with the king to say whether they did it. The stage is a page of changle.ca/party in a frame
 * (/party/act: games/party-server/src/client/act.tsx); the two are the same site, so they talk directly:
 * `window.partyAct` here, `window.partyActPage` in there (the shapes are games/party-server/src/client/act-link.ts's).
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Lang } from "../../i18n";
import { reduced } from "../../lib/anim";
import { audioRunning, bus } from "../../lib/audio/core";
import { holdBackground } from "../../lib/music";
import { useBackCloses } from "../../router";
import type { Guest } from "./Court";

export type ActStep = "wait" | "title" | "learn" | "cue" | "dance" | "over" | "gone";
export type ActWho = { id: string; name: string; n?: number; color: string; hat?: string };
type ActAsk = { dance: string; who: ActWho[]; lang: Lang; sound: boolean; quick?: boolean; by?: string };
type ActHost = { ask(): ActAsk; on(): boolean; audio(): { ctx: AudioContext; clock: () => number } | null; at(step: ActStep): void };
type ActPage = { go(): void; skip(): void; stop(): void; speak(lang: Lang): void };
type Linked = Window & { partyAct?: ActHost; partyActPage?: ActPage };

/** The page has said nothing for this long since it was wanted: it isn't coming (no network), and they dance it without. */
const LOST_MS = 14_000;
/** The way in and out (king.css has it too: kg-act). */
const SWEEP_MS = 560;

/** Who goes on: the ones called who haven't got out of it, in their own colours and hats; the king wears the crown, and when it's everyone he's at the front. */
export function castOf(called: readonly { n: number; id: string }[], o: { all?: boolean; king: string | null; guests: readonly Guest[]; name: (id: string) => string; out?: readonly string[] }): ActWho[] {
  const ids = [...new Set(called.map((c) => c.id))].filter((id) => !o.out?.includes(id));
  if (o.all) ids.sort((a, b) => Number(b === o.king) - Number(a === o.king));
  return ids.flatMap((id) => {
    const g = o.guests.find((x) => x.id === id);
    return g ? [{ id, name: o.name(id), color: g.color, hat: id === o.king ? "crown" : g.wear, ...(o.all ? {} : { n: called.find((c) => c.id === id)!.n }) }] : [];
  });
}

export function DanceAct({
  dance,
  who,
  lang,
  sound,
  by,
  tv = false,
  box,
  open,
  quick = false,
  skip = false,
  onStep,
  onClose,
}: {
  dance: string;
  who: ActWho[];
  lang: Lang;
  sound: boolean;
  /** the line over its title: whose order it is */
  by?: string;
  /** laid out for a big screen */
  tv?: boolean;
  /** goes in here instead of over the whole page (a phone that lies on its side as the big screen: Watch.tsx) */
  box?: Element | null;
  /** on the screen now. Before that it gets ready out of sight, so it starts at once; taken back, it goes away */
  open: boolean;
  /** no teaching: straight to the music */
  quick?: boolean;
  /** they've had enough teaching: on with the music (a TV's, from the king's phone) */
  skip?: boolean;
  onStep?: (step: ActStep) => void;
  /** it has gone from the screen; `lost`: it never came */
  onClose: (how: "done" | "lost") => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [leaving, setLeaving] = useState(false);
  const live = useRef({ dance, who, lang, sound, quick, by, open, onStep, onClose });
  live.current = { dance, who, lang, sound, quick, by, open, onStep, onClose };
  const page = () => (frame.current?.contentWindow as Linked | null)?.partyActPage;
  const heard = useRef<ActStep>("wait");
  const closing = useRef(0);
  const close = (how: "done" | "lost") => {
    if (closing.current) return;
    setLeaving(true);
    closing.current = window.setTimeout(() => live.current.onClose(how), reduced() ? 180 : SWEEP_MS);
  };
  useEffect(() => () => window.clearTimeout(closing.current), []);

  // what the page in there asks of this one: there before its script runs (the frame's own page comes later than this)
  useLayoutEffect(() => {
    const here = window as Linked;
    const host: ActHost = {
      ask: () => ({ dance: live.current.dance, who: live.current.who, lang: live.current.lang, sound: live.current.sound, quick: live.current.quick, by: live.current.by }),
      on: () => live.current.open,
      // (this page has had its tap: the coach's voice and the beat come out of the sound it already has)
      audio: () => {
        const b = audioRunning() ? bus() : null;
        return b && { ctx: b.c, clock: () => performance.now() };
      },
      at: (step) => {
        heard.current = step;
        live.current.onStep?.(step);
        if (step === "gone") close("done");
      },
    };
    here.partyAct = host;
    return () => {
      if (here.partyAct === host) delete here.partyAct;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const was = useRef(false);
  useEffect(() => {
    if (!open) {
      if (was.current) {
        page()?.stop();
        close("done");
      }
      return;
    }
    was.current = true;
    const music = holdBackground();
    page()?.go();
    const id = window.setTimeout(() => heard.current === "wait" && close("lost"), LOST_MS);
    // (whoever plays with a keyboard is in there with everyone else, and back at their button after)
    const from = document.activeElement as HTMLElement | null;
    if (!tv && !box) frame.current?.focus({ preventScroll: true });
    return () => {
      window.clearTimeout(id);
      music();
      if (!tv && !box && from?.isConnected) from.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (open && skip) page()?.skip();
  }, [open, skip]);
  useEffect(() => page()?.speak(lang), [lang]);
  // the phone's own back button leaves the dance, not the game
  useBackCloses(open && !tv && !box && !leaving, () => (page() ? page()!.stop() : close("done")));

  return createPortal(
    <div className={`kg-act${open || leaving ? " is-open" : ""}${leaving ? " is-leaving" : ""}${box ? " is-in" : ""}`} inert={!open} aria-hidden={!open || undefined}>
      <iframe ref={frame} src={`/party/act${tv ? "?tv" : ""}`} title={lang === "zh" ? "一起跳" : "Dance Along"} allow="autoplay; screen-wake-lock; encrypted-media" />
    </div>,
    box ?? document.body,
  );
}
