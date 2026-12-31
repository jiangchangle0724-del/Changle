/**
 * A film in the making, and then the film: its pictures go by as they are drawn, the button under them
 * fills up, and when it's done it plays, and goes to friends or into the album. It stays on the phone it
 * was made on until somebody sends it. (What limbo's Keepsake.tsx does for its replay, for any game.)
 */
import { Clapperboard, Download, Share, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/anim";
import { oops } from "../lib/oops";
import { haptic, sfx } from "../lib/sfx";
import { useWakeLock } from "../lib/wakeLock";
import { canShareFile, saveFile, shareFile } from "../split/share";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import type { Shooting } from "./filming";
import "./film.css";

type Made = { file: File; url: string };
/** "failed": this time; "never": this browser writes no films. A number: how much of it is made, in hundredths. */
type State = Made | number | "failed" | "never" | null;

const two = (n: number) => String(n).padStart(2, "0");
/** An iPhone's share sheet puts a film in the album itself; its downloads go somewhere nobody looks. */
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function FilmSheet(p: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  gel: string;
  title: string;
  /** the file's name, without the day and the ending (plain letters) */
  name: string;
  /** which film this is: another one is made when it changes */
  of: unknown;
  /** draws it on this canvas, a picture at a time */
  make: (on: HTMLCanvasElement, how: Shooting) => Promise<Blob>;
  /** it went out */
  onSent: () => void;
  /** it's being made: whatever else draws can rest meanwhile */
  onBusy?: (on: boolean) => void;
}) {
  const { open, lang } = p;
  const zh = lang === "zh";
  const latest = useRef(p);
  latest.current = p;
  const [film, setFilm] = useState<State>(null);
  const [unshared, setUnshared] = useState(false);
  const [silent, setSilent] = useState(false);
  const screen = useRef<HTMLCanvasElement>(null);
  const work = useRef<AbortController | null>(null);
  const url = useRef("");
  /** what went wrong, for whoever looks into it */
  const why = useRef("");
  const drop = useCallback(() => {
    work.current?.abort();
    work.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = "";
    setFilm(null);
    setUnshared(false);
    setSilent(false);
  }, []);
  useEffect(() => drop, [drop]);

  const roll = useCallback(async () => {
    drop();
    const c = new AbortController();
    work.current = c;
    setFilm(0);
    try {
      // (the sheet is up, and its canvas is there, by the next picture)
      await new Promise((r) => window.setTimeout(r, 60));
      if (c.signal.aborted) return;
      if (!screen.current) throw new Error("nothing to draw on");
      const blob = await latest.current.make(screen.current, { signal: c.signal, progress: (k) => !c.signal.aborted && setFilm(Math.floor(k * 100)), silent: () => !c.signal.aborted && setSilent(true) });
      if (c.signal.aborted) return;
      const d = new Date();
      url.current = URL.createObjectURL(blob);
      setFilm({ file: new File([blob], `${latest.current.name}-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.mp4`, { type: "video/mp4" }), url: url.current });
      sfx.pluck(9, 0.6);
      haptic([12, 40, 12]);
    } catch (e) {
      if (c.signal.aborted) return;
      const never = e instanceof Error && e.name === "NoFilms";
      // (what it was goes to the site's own list, the back office's 出错: about this browser, nothing about anybody who played)
      if (!never) oops("error", e);
      why.current = never ? "" : String(e);
      setFilm(never ? "never" : "failed");
    }
  }, [drop]);

  // made when it's asked for, and kept for as long as it's the same one
  const which = useRef<unknown>(undefined);
  useEffect(() => {
    if (open) {
      if (which.current !== p.of || film === null || film === "failed") {
        which.current = p.of;
        void roll();
      }
    } else if (typeof film === "number") drop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, p.of]);

  const busy = typeof film === "number";
  useWakeLock(busy);
  useEffect(() => {
    latest.current.onBusy?.(busy);
    return () => {
      if (busy) latest.current.onBusy?.(false);
    };
  }, [busy]);

  const made = film && typeof film === "object" ? film : null;
  const none = film === "failed" || film === "never";
  const shareable = !!made && !unshared && canShareFile(made.file);
  const send = async () => {
    if (!made) return;
    if (!shareable) return save();
    const how = await shareFile(made.file);
    if (how === "sent") p.onSent();
    // (it said it would take it, and then it wouldn't: a download is left)
    if (how === "refused") setUnshared(true);
  };
  const save = () => {
    if (!made) return;
    saveFile(made.file);
    p.onSent();
  };
  const done = busy ? film : 0;
  const foot = none ? undefined : made ? (
    <div className="film-foot">
      {shareable && !iphone() && (
        <Button tone="quiet" size="lg" icon={Download} onClick={save}>
          {zh ? "保存" : "Save"}
        </Button>
      )}
      <Button size="lg" block icon={shareable ? Share : Download} onClick={() => void send()}>
        {shareable ? (iphone() ? (zh ? "发给朋友，或存到相册" : "Send it, or save it") : zh ? "发给朋友" : "Send it") : zh ? "保存视频" : "Save the video"}
      </Button>
    </div>
  ) : (
    // (where the finger is going to be: it fills up, and then it's the button)
    <div className="film-wait" role="progressbar" aria-label={zh ? "正在做视频" : "Making the video"} aria-valuenow={done} aria-valuemin={0} aria-valuemax={100} style={{ ["--done" as string]: done / 100 }}>
      <span className="tabular">{zh ? `正在做视频 ${done}%` : `Making the video ${done}%`}</span>
    </div>
  );
  return (
    <Sheet open={open} onClose={p.onClose} lang={lang} gel={p.gel} title={p.title} footer={foot}>
      <Screen film={film} made={made} none={none} silent={silent} on={open} zh={zh} screen={screen} why={why.current} onAgain={() => void roll()} />
    </Sheet>
  );
}

/** The film's place: what it shows as it is being made, going by at whatever speed this phone draws it; then the film. */
function Screen({ film, made, none, silent, on, zh, screen, why, onAgain }: { film: State; made: Made | null; none: boolean; /** nothing here writes sound */ silent: boolean; on: boolean; zh: boolean; screen: React.RefObject<HTMLCanvasElement | null>; why: string; onAgain: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  // (at a table with a big screen nothing on a phone sounds by itself, this neither; its own button still turns it on)
  const { tvSound } = useStore();
  const [asked, setQuiet] = useState<boolean | null>(null);
  const quiet = asked ?? tvSound;
  const [blank, setBlank] = useState(false);
  /** the film itself can be seen: what was under it can go */
  const [seen, setSeen] = useState(false);
  const still = reduced();
  useEffect(() => {
    setBlank(false);
    setSeen(false);
  }, [made]);
  // it plays while it can be seen, with its sound if the browser lets it start that way (an iPhone wants a tap for the sound)
  useEffect(() => {
    const v = video.current;
    if (!v || !made) return;
    if (!on) {
      v.pause();
      return;
    }
    if (still) return;
    v.muted = quiet;
    v.play().catch(() => {
      if (v.muted) return;
      v.muted = true;
      setQuiet(true);
      void v.play().catch(() => undefined);
    });
    // (the button changes the sound by itself)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [made, on, still]);
  return (
    <div className="film">
      {none && (
        <div className="film-none" data-why={why || undefined}>
          <p>
            {film === "never"
              ? zh
                ? "这台手机的浏览器做不了视频。换 Safari 或者 Chrome 打开试试。"
                : "This phone's browser can't make videos. Try Safari or Chrome."
              : zh
                ? "这次没做成，可能是手机中途去忙别的了。"
                : "That didn't work: the phone may have been busy with something else."}
          </p>
          {film === "failed" && (
            <Button size="lg" onClick={onAgain}>
              {zh ? "再试一次" : "Try again"}
            </Button>
          )}
        </div>
      )}
      <div className={`film-frame ${made ? "is-made" : ""}`} hidden={none}>
        {/* (always here: the film is drawn on it, and its last picture stays under the film itself, which on an iPhone takes
            a moment to show one, or a tap, and in a browser that won't play it never does) */}
        <canvas ref={screen} className={seen && !blank ? "is-under" : ""} hidden={!film || (still && !made)} aria-hidden="true" />
        {!made && (still || !film) && <Clapperboard className="film-soon" size={44} aria-hidden="true" />}
        {made && !blank && (
          <>
            <video ref={video} src={made.url} width={1080} height={1920} loop playsInline preload="auto" controls={still} onError={() => setBlank(true)} onTimeUpdate={() => setSeen(true)} aria-label={zh ? "这一局的小视频" : "The film of this game"} />
            {!still && !silent && (
              <button
                type="button"
                className="film-sound"
                aria-pressed={!quiet}
                aria-label={zh ? "声音" : "Sound"}
                onClick={() => {
                  const v = video.current;
                  if (!v) return;
                  v.muted = !quiet;
                  setQuiet(!quiet);
                  if (v.paused) void v.play().catch(() => undefined);
                }}
              >
                {quiet ? <VolumeX size={22} aria-hidden="true" /> : <Volume2 size={22} aria-hidden="true" />}
              </button>
            )}
          </>
        )}
      </div>
      {!none && silent && <p className="hint">{zh ? "这个浏览器写不了声音，视频是静音的" : "This browser can't write sound, so the video is silent"}</p>}
      {!none && <p className="hint">{zh ? "只存在这部手机上，你不发谁也看不到" : "It stays on this phone until you send it"}</p>}
      <span className="ui-visually-hidden" role="status">
        {made ? (zh ? "视频做好了" : "The video is ready") : none ? "" : film !== null ? (zh ? "正在做视频" : "Making the video") : ""}
      </span>
    </div>
  );
}
