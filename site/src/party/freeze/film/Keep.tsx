/**
 * 木头人蹦迪 · 存小视频 (Dec 24): the button under the four photos, and the sheet the film is made in. The
 * sheet belongs to the page, not to the end screen: at a table the host can start the next game while
 * somebody is still sending the last one's film.
 */
import { Clapperboard } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { canFilm } from "../../../film/can";
import { FilmSheet } from "../../../film/FilmSheet";
import { GAME_BY_ID } from "../../../games/registry";
import { track } from "../../../lib/track";
import { useStore } from "../../../store";
import { Button } from "../../../ui/Button";
import { resting, wants3d } from "../club/gl";
import type { Reel } from "./film";

/** (The checks' browsers draw in software, so they play in the drawn club; they ask for a film all the same: a small one, party_test.py.) */
const asked = () => import.meta.env.DEV && !!(window as unknown as { __fzFilm?: unknown }).__fzFilm;
let can: boolean | null = null;
/** A film of the 团子 is drawn in 3D, as the floor is: a phone that shows the drawn club makes none. (Looked into once a page.) */
const able = () => (can ??= canFilm() && (asked() || wants3d()));
/** One of real people only needs what the camera kept, and something to write it with. */
const makes = (r: Omit<Reel, "lang" | "gel"> | null) => !!r && (able() || (!!r.clips?.size && canFilm()));

/** `reel`: what the film would be of, once the game is over (null: nothing to show). */
export function useFreezeFilm({ ended, reel, net = false }: { ended: boolean; reel: () => Omit<Reel, "lang" | "gel"> | null; net?: boolean }): { button: ReactNode; sheet: ReactNode } {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  /** what the sheet was opened for: the page behind it may be at the next game by now */
  const [of, setOf] = useState<Reel | null>(null);
  const latest = useRef(reel);
  latest.current = reel;
  const [some, setSome] = useState(false);
  useEffect(() => setSome(ended && makes(latest.current())), [ended]);
  // (the site can be updated while a game goes on, and then the code it would ask for at the end is gone: these few KB
  // come early, once the floor has all it needs)
  useEffect(() => {
    const id = window.setTimeout(() => canFilm() && void Promise.all([import("./film"), import("./footage")]).catch(() => undefined), 6000);
    return () => window.clearTimeout(id);
  }, []);
  /** the game the last film was made of: asked for again, it's the same one */
  const last = useRef<{ ended: boolean; of: Reel } | null>(null);
  useEffect(() => {
    last.current = null;
  }, [ended]);
  const ask = () => {
    if (!last.current) {
      const r = latest.current();
      if (!r) return;
      last.current = { ended, of: { ...r, lang, gel: GAME_BY_ID.freeze.gel } };
    }
    setOf(last.current.of);
    setOpen(true);
  };
  return {
    button: some && (
      <Button tone="quiet" icon={Clapperboard} onClick={ask}>
        {zh ? "存成小视频" : "Make a video"}
      </Button>
    ),
    sheet: (
      <FilmSheet
        open={open}
        onClose={() => setOpen(false)}
        lang={lang}
        gel={GAME_BY_ID.freeze.gel}
        title={zh ? "变木头小视频" : "Your night in wood"}
        name="changle-freeze-dance"
        of={of}
        make={async (on, how) => {
          if (!of) throw new Error("nothing to film");
          return (await import("./film")).makeFreezeFilm(of, on, how);
        }}
        onSent={() => track("share", "freeze", net ? "net" : "one")}
        onBusy={(busy) => (resting.on = busy)}
      />
    ),
  };
}
