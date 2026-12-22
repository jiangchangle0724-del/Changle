/**
 * A ledger's little world (worlds.ts), as a picture: a small scene on the site's turntable. They were
 * built and lit in Blender, with the site's own colours (tools/split/worlds has what makes them), and
 * each comes on a clear background, its light with it. Only ever a picture: what it is of is said by
 * the ledger's name beside it, so it is never read out.
 */
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { setLight } from "../lib/motion";
import { haptic } from "../lib/sound";
import { Sheet } from "../ui/Sheet";
import type { Ledger } from "./core";
import { WORLD_WORD } from "./lines";
import { record } from "./syncing";
import { say } from "./words";
import { worldFor, worldOf } from "./worldname";
import { WORLDS, type World } from "./worlds";

const small = (world: World) => new URL(`./worlds/${world}.webp`, import.meta.url).href;
const tiny = (world: World) => new URL(`./worlds/${world}-sm.webp`, import.meta.url).href;
const large = (world: World) => new URL(`./worlds/${world}-lg.webp`, import.meta.url).href;

/** `large`: for a picture wider than half a phone. `lazy`: one further down a list, fetched as it nears. */
export function WorldPicture({ world, big, lazy }: { world: World; big?: boolean; lazy?: boolean }) {
  // (each comes up as it arrives, instead of appearing a piece at a time)
  const [here, setHere] = useState<World | null>(null);
  return (
    <img
      className={`split-world${here === world ? " is-here" : ""}`}
      src={big ? large(world) : small(world)}
      alt=""
      draggable={false}
      decoding="async"
      loading={lazy ? "lazy" : undefined}
      // (one the phone already has can be in before React listens)
      ref={(el) => {
        if (el?.complete && el.naturalWidth && here !== world) setHere(world);
      }}
      onLoad={() => setHere(world)}
    />
  );
}

const lit = (from: Element, token: string) => {
  const light = getComputedStyle(from).getPropertyValue(token).trim();
  if (light) setLight(light);
};
/** The room in a tool's own light, amber. */
export const toolLight = () => lit(document.documentElement, "--type-tool");

/**
 * The room takes the light of the ledger's world while its page is open (its turntable's rim: split.css,
 * .is-world-…); with no ledger to show, a tool's. Put the ref, and the class, on the page.
 */
export function useWorldLight(world: World | undefined) {
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (world && page.current) lit(page.current, "--world");
    else toolLight();
  }, [world]);
  return page;
}

/** Every world, a picture and a word each, the one on show marked. */
function Every({ now, lang, onPick }: { now: World; lang: Lang; onPick: (world: World) => void }) {
  return WORLDS.map((w) => (
    <li key={w} className={`is-world-${w}`}>
      <button
        type="button"
        className="split-worlds-one"
        aria-pressed={w === now}
        onClick={() => {
          haptic(8);
          onPick(w);
        }}
      >
        <img src={tiny(w)} alt="" draggable={false} decoding="async" />
        <span>{say(lang, WORLD_WORD[w])}</span>
      </button>
    </li>
  ));
}

/** The worlds in one row that slides sideways, while a ledger is being started (Start.tsx). */
export function WorldStrip({ now, lang, onPick }: { now: World; lang: Lang; onPick: (world: World) => void }) {
  return (
    <ul className="split-worlds is-strip" aria-label={say(lang, "worldPick")}>
      <Every now={now} lang={lang} onPick={onPick} />
    </ul>
  );
}

/** 换小世界: another world for this ledger, for everyone in it. One tap and it is on the turntable. */
export function WorldSheet({ open, onClose, ledger, lang }: { open: boolean; onClose: () => void; ledger: Ledger; lang: Lang }) {
  return (
    <Sheet open={open} onClose={onClose} lang={lang} category="tool" title={say(lang, "worldPick")}>
      <ul className="split-worlds">
        <Every
          now={worldOf(ledger)}
          lang={lang}
          onPick={(world) => {
            // (the one its name asks for anyway: nothing to keep, and it goes on following the name)
            record(ledger.id, { do: "world", world: world === worldFor(ledger.name) ? null : world });
            onClose();
          }}
        />
      </ul>
      <p className="split-note">{say(lang, "worldPickNote")}</p>
    </Sheet>
  );
}
