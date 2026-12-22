/**
 * What there is to keep of a game, under the standings: 回放视频, the best of it as a film with the band
 * and the splashes (film/film.ts), and the poster (poster.ts), side by side in one sheet. Each is made
 * when it's asked for, on this phone, and its code comes then. Handing it over works as the site's other
 * pictures do: the phone's own share sheet where it takes a file (iPhone's Safari, Android's Chrome), a
 * download on a computer, and in WeChat's own browser, which does neither and can't keep a film at all,
 * the poster and a long press.
 */
import { Clapperboard, Download, ImageDown, Share, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import { trackShare } from "../../lib/track";
import { useWakeLock } from "../../lib/wakeLock";
import { byFinger, canShareFile, inWeChat, saveFile, shareFile } from "../../split/share";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Tabs } from "../../ui/Tabs";
import { canFilm } from "./film/can";
import type { Reel } from "./film/film";
import type { Poster } from "./poster";

type Made = { file: File; url: string };
type Kind = "film" | "poster";

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

const two = (n: number) => String(n).padStart(2, "0");
const named = (ext: string) => {
  const d = new Date();
  return `changle-limbo-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.${ext}`;
};
/** An iPhone's share sheet puts a film in the album itself; its downloads go somewhere nobody looks. */
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** The champion is back on the stage, with some paper in the air again (the sheet opens over a replay). */
const SETTLE_MS = 480;
const settled = () => new Promise((r) => setTimeout(r, SETTLE_MS));

/** Sending a file from here: whether the phone's share sheet will have it (it can say yes and then not), and doing it. */
type Send = ReturnType<typeof useSend>;
function useSend(made: Made | null | undefined) {
  const [unshared, setUnshared] = useState(false);
  useEffect(() => setUnshared(false), [made]);
  const shareable = !!made && !unshared && canShareFile(made.file);
  return {
    unshared,
    shareable,
    share: async () => {
      if (!made) return;
      const how = await shareFile(made.file);
      if (how === "sent") trackShare("limbo");
      if (how === "refused") setUnshared(true);
    },
    save: () => {
      if (!made) return;
      saveFile(made.file);
      trackShare("limbo");
    },
  };
}

/**
 * `ended`: the end is up (what can be made of the game is looked at then). `poster`, `reel`: what goes on
 * the one and in the other (no reel, no film: nobody leaned, or it was a blind game). `onOpen`: the sheet
 * is up, and the stage behind goes back to the champion. `onFilm`: a film is being made, and the stage
 * behind stands still for it.
 *
 * The button goes under the standings; the sheet stays up by itself, whatever the page behind it goes on
 * to (at a table the host can start the next game while somebody is still sending the last one's film).
 */
export function useKeepsake({ ended, poster, reel, onOpen, onFilm }: { ended: boolean; poster: () => Poster; reel: () => Reel | null; onOpen: (open: boolean) => void; onFilm: (on: boolean) => void }): { button: ReactNode; sheet: ReactNode } {
  const { lang } = useStore();
  const zh = lang === "zh";
  const latest = useRef({ poster, reel });
  latest.current = { poster, reel };
  const films = useMemo(() => ended && canFilm() && latest.current.reel() !== null, [ended]);

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Kind>("film");
  /** What the sheet was opened for (the page behind it may be at the next game by now), and whether there's a film to it. */
  const asked = useRef<{ poster: Poster; reel: Reel | null } | null>(null);
  const [both, setBoth] = useState(false);
  const shown: Kind = both ? tab : "poster";

  // ---- the poster: being made (undefined), couldn't be (null), or made
  const [picture, setPicture] = useState<Made | null | undefined>(undefined);
  const drawing = useRef(0);
  const draw = useCallback(async () => {
    const go = ++drawing.current;
    setPicture(undefined);
    try {
      const [{ paintPoster, pictureOf }] = await Promise.all([import("./poster"), settled()]);
      const blob = await pictureOf(await paintPoster(asked.current!.poster));
      const url = await dataUrlOf(blob);
      if (drawing.current !== go) return;
      setPicture({ file: new File([blob], named("jpg"), { type: "image/jpeg" }), url });
      sfx.pluck(9, 0.6);
      haptic(12);
    } catch {
      if (drawing.current === go) setPicture(null);
    }
  }, []);

  // ---- the film: not asked for (undefined), being made (how much of it is, in hundredths), couldn't be (null), or made
  const [film, setFilm] = useState<Made | number | null | undefined>(undefined);
  const screen = useRef<HTMLCanvasElement>(null);
  const work = useRef<AbortController | null>(null);
  const url = useRef("");
  const drop = useCallback(() => {
    work.current?.abort();
    work.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = "";
  }, []);
  useEffect(() => drop, [drop]);
  const roll = useCallback(async () => {
    drop();
    const c = new AbortController();
    work.current = c;
    setFilm(0);
    try {
      const [{ makeFilm }] = await Promise.all([import("./film/film"), settled()]);
      const r = asked.current?.reel;
      if (c.signal.aborted) return;
      if (!r || !screen.current) throw new Error("nothing to film");
      const blob = await makeFilm(r, screen.current, { signal: c.signal, progress: (p) => !c.signal.aborted && setFilm(Math.floor(p * 100)) });
      if (c.signal.aborted) return;
      url.current = URL.createObjectURL(blob);
      setFilm({ file: new File([blob], named("mp4"), { type: "video/mp4" }), url: url.current });
      sfx.pluck(9, 0.6);
      haptic([12, 40, 12]);
    } catch {
      if (!c.signal.aborted) setFilm(null);
    }
  }, [drop]);
  const filming = typeof film === "number";
  useWakeLock(filming);
  const tell = useRef({ onOpen, onFilm });
  tell.current = { onOpen, onFilm };
  useEffect(() => tell.current.onOpen(open), [open]);
  useEffect(() => tell.current.onFilm(filming), [filming]);
  const sendPicture = useSend(picture);
  const sendFilm = useSend(typeof film === "object" ? film : undefined);
  // (another game is over: what was made of the last one is out of date)
  const up = useRef(open);
  up.current = open;
  useEffect(() => {
    if (!ended || up.current) return;
    drop();
    setFilm(undefined);
    setPicture(undefined);
  }, [ended, drop]);

  const show = (kind: Kind) => {
    setTab(kind);
    if (kind === "poster" && !picture) void draw();
  };
  const openUp = () => {
    asked.current = { poster: poster(), reel: films ? reel() : null };
    setOpen(true);
    setBoth(films);
    // (a film that's made is kept as long as this end is up)
    if (films && (film === undefined || film === null)) {
      setTab("film");
      void roll();
    }
    // (the picture is of the stage as it is now: a new one every time)
    if (!films || tab === "poster") void draw();
  };
  const shut = () => {
    setOpen(false);
    if (!filming) return;
    drop();
    setFilm(undefined);
  };

  const Icon = films ? Clapperboard : ImageDown;
  return {
    button: (
      <button type="button" className="btn btn-lg lb-quiet lb-keep" onClick={openUp}>
        <Icon size={20} aria-hidden="true" />
        {films ? (
          // (as much of it as leaves the other button's words on one line)
          <span>
            {zh ? "视频" : "Video"}
            <span className={`lb-keep-also ${zh ? "" : "is-long"}`}>{zh ? " / 海报" : " / poster"}</span>
          </span>
        ) : zh ? (
          "存海报"
        ) : (
          "Poster"
        )}
      </button>
    ),
    sheet: (
      <Sheet open={open} onClose={shut} lang={lang} gel={GAME_BY_ID.limbo.gel} title={both ? (zh ? "存下这一局" : "Keep this game") : zh ? "今晚的海报" : "Tonight's poster"} footer={shown === "film" ? <FilmFoot film={film} send={sendFilm} zh={zh} /> : <PosterFoot made={picture} send={sendPicture} zh={zh} />}>
        <div className="lb-keeps">
          {both && (
            <Tabs
              variant="segmented"
              label={zh ? "存哪一种" : "What to keep"}
              value={tab}
              onChange={show}
              items={[
                { key: "film", label: zh ? "回放视频" : "Replay video" },
                { key: "poster", label: zh ? "海报" : "Poster" },
              ]}
            />
          )}
          {both && (
            <div hidden={shown !== "film"}>
              <FilmView film={film} zh={zh} on={open && shown === "film"} screen={screen} onPoster={() => show("poster")} />
            </div>
          )}
          <div hidden={shown !== "poster"}>
            <PosterView made={picture} unshared={sendPicture.unshared} zh={zh} />
          </div>
        </div>
      </Sheet>
    ),
  };
}

function PosterView({ made, unshared, zh }: { made: Made | null | undefined; unshared: boolean; zh: boolean }) {
  const weChat = inWeChat();
  const hold = zh ? "长按图片，保存或者发给朋友" : "Press and hold the picture to save it or send it";
  const hint = !made ? null : weChat || unshared ? hold : byFinger() ? (zh ? "长按图片也能保存" : "You can also press and hold it to save") : null;
  return (
    <div className={`lb-poster ${made ? "is-made" : ""}`}>
      {made === null ? (
        <p className="hint">{zh ? "这台手机画不出海报，截个屏也行。" : "This phone couldn't draw the poster. A screenshot works too."}</p>
      ) : (
        <>
          {/* (its own shape from the start, so nothing jumps when the picture arrives) */}
          <div className="lb-poster-frame">{made ? <img src={made.url} alt={zh ? "今晚的海报" : "Tonight's poster"} width={1080} height={1440} /> : <span role="status">{zh ? "正在画…" : "Drawing it…"}</span>}</div>
          {hint && <p className={`hint ${weChat || unshared ? "is-loud" : ""}`}>{hint}</p>}
        </>
      )}
    </div>
  );
}

function PosterFoot({ made, send, zh }: { made: Made | null | undefined; send: Send; zh: boolean }) {
  if (!made || inWeChat()) return null;
  return (
    <Button size="lg" block icon={send.shareable ? Share : Download} onClick={() => (send.shareable ? void send.share() : send.save())}>
      {send.shareable ? (zh ? "发给朋友" : "Send it") : zh ? "保存图片" : "Save the picture"}
    </Button>
  );
}

/** The film's place: what it shows as it is being made, going by at whatever speed this phone draws it; then the film. */
function FilmView({ film, zh, on, screen, onPoster }: { film: Made | number | null | undefined; zh: boolean; on: boolean; screen: RefObject<HTMLCanvasElement | null>; onPoster: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [quiet, setQuiet] = useState(false);
  const made = typeof film === "object" && film ? film : null;
  const still = reduced();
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
  if (film === null)
    return (
      <div className="lb-poster">
        <p className="hint">{zh ? "这台手机做不了视频，海报还能存。" : "This phone couldn't make the video. There's still the poster."}</p>
        <Button tone="quiet" size="lg" icon={ImageDown} onClick={onPoster}>
          {zh ? "看海报" : "See the poster"}
        </Button>
      </div>
    );
  return (
    <div className="lb-poster">
      <div className={`lb-film ${made ? "is-made" : ""}`}>
        {/* (always here: the film is drawn on it) */}
        <canvas ref={screen} hidden={!!made || still} aria-hidden="true" />
        {!made && (still || !film) && <Clapperboard className="lb-film-soon" size={44} aria-hidden="true" />}
        {made && (
          <>
            <video ref={video} src={made.url} width={1080} height={1920} loop playsInline preload="auto" controls={still} aria-label={zh ? "这一局的精彩回放" : "The best of this game"} />
            {!still && (
              <button
                type="button"
                className="lb-film-sound"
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
      <p className="hint">{zh ? "只存在这部手机上，你不发谁也看不到" : "It stays on this phone until you send it"}</p>
      <span className="ui-visually-hidden" role="status">
        {made ? (zh ? "视频做好了" : "The video is ready") : zh ? "正在做视频" : "Making the video"}
      </span>
    </div>
  );
}

function FilmFoot({ film, send, zh }: { film: Made | number | null | undefined; send: Send; zh: boolean }) {
  if (film === null) return null;
  if (typeof film !== "object") {
    const done = film ?? 0;
    return (
      // (where the finger is going to be: it fills up, and then it's the button)
      <div className="lb-film-wait" role="progressbar" aria-label={zh ? "正在做视频" : "Making the video"} aria-valuenow={done} aria-valuemin={0} aria-valuemax={100} style={{ ["--done" as string]: done / 100 }}>
        <span className="tabular">{zh ? `正在做视频 ${done}%` : `Making the video ${done}%`}</span>
      </div>
    );
  }
  return (
    <div className="lb-film-foot">
      {send.shareable && !iphone() && (
        <Button tone="quiet" size="lg" icon={Download} onClick={send.save}>
          {zh ? "保存" : "Save"}
        </Button>
      )}
      <Button size="lg" block icon={send.shareable ? Share : Download} onClick={() => (send.shareable ? void send.share() : send.save())}>
        {send.shareable ? (iphone() ? (zh ? "发给朋友，或存到相册" : "Send it, or save it") : zh ? "发给朋友" : "Send it") : zh ? "保存视频" : "Save the video"}
      </Button>
    </div>
  );
}
