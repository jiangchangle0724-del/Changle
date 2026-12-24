// One phone by itself (/party/solo): this page lies over the stage (tv/solo.ts), see-through where it
// shows nothing. Between dances it's the songs, under the coach showing them off; before one, getting
// ready: the phone stood up, its player far enough back, both hands up to start; while one plays, a bar
// along the bottom; after it, the stars.
import type { JSX } from "preact";
import { useRef, useState } from "preact/hooks";
import { captionOf } from "../../shared/card";
import { songById } from "../../shared/songs";
import { starsOf } from "../../shared/stars";
import { getLang, tr } from "../common";
import { awardName, danceName, remindWords, songArtist, songTitle } from "../words";
import { Slot, SongCard, Stars, cover, themeVars } from "./bits";
import { Shelves } from "./ui";
import { live, type Do, type PhoneView } from "./view";

type P = { v: PhoneView; d: Do };
const set = (k: keyof typeof live) => (e: Element | null) => {
  live[k] = e as HTMLElement | null;
};

/** A laptop, with its camera over the screen: nothing to stand up. */
const desk = matchMedia("(pointer: fine)").matches;

/** The songs, and over them the one the coach is showing: a tap on the stage picks it. */
export function SoloLobby({ v, d }: P) {
  const id = v.solo!.demo;
  const song = id ? songById(id) : null;
  return (
    <main class="solo-page">
      {song ? (
        <button type="button" class="solo-now" onClick={() => d.pick(song.id)}>
          <span class="solo-now-in" key={song.id} style={themeVars(song.id)}>
            <span class="solo-now-song"><b>{songTitle(song)}</b><i>{songArtist(song)}</i></span>
            <span class="solo-now-go">{tr("跳这首", "Dance this")}</span>
          </span>
        </button>
      ) : (
        <div class="solo-now" />
      )}
      <section class="solo-list">
        <div class="lobby-head">
          <h1>{tr("选一首，马上跳", "Pick one and dance")}</h1>
          <p>{v.camera.can ? desk ? tr("摄像头看着你跳，给你打分", "Its camera watches and scores you") : tr("手机立起来，摄像头给你打分", "Stand the phone up: its camera scores you") : tr("跟着老师跳", "Dance with the coach")}</p>
          <button type="button" class="btn dice" onClick={d.surprise}>{tr("随便来一首", "Surprise me")}</button>
        </div>
        <Shelves v={v} d={d} />
      </section>
    </main>
  );
}

/** A phone leaning on something, its player a couple of steps back, the lines of what it sees. */
function StandBack() {
  return (
    <svg class="stand-back" viewBox="0 0 300 130" width="300" height="130" aria-hidden="true">
      <path d="M52 72 246 12M52 72 246 120" stroke="var(--c)" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round" opacity="0.8" />
      <path d="M52 72 246 12V120z" fill="var(--c)" opacity="0.1" />
      <path d="M12 120h276" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.35" />
      <g transform="rotate(-14 40 118)">
        <rect x="30" y="50" width="16" height="68" rx="5" fill="var(--color-text)" />
        <rect x="42" y="55" width="3" height="58" rx="1.5" fill="var(--c)" />
      </g>
      <path d="M12 120l12-34" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.5" />
      <g stroke="var(--color-text)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M246 54v32M246 86l-10 32M246 86l10 32M246 58l-17-20 3-18M246 58l17-20-3-18" />
      </g>
      <circle cx="246" cy="34" r="10" fill="var(--color-text)" />
    </svg>
  );
}

/** Both hands going up (or one), and a ring that fills while they stay there. */
function HandsUp({ part, one }: { part: number; one?: boolean }) {
  return (
    <svg class="hands-up" viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">
      <circle cx="36" cy="36" r="32" fill="rgba(14,12,34,0.88)" stroke="rgba(255,255,255,0.25)" stroke-width="5" />
      <circle cx="36" cy="36" r="32" fill="none" stroke="var(--gel-lemon)" stroke-width="5" stroke-linecap="round" pathLength="1" stroke-dasharray={`${part.toFixed(3)} 2`} transform="rotate(-90 36 36)" />
      <circle cx="36" cy="28" r="6.5" fill="#fff" />
      <path d={one ? "M36 38v13M36 40l-9 10M36 40l11-9-1.500-15" : "M36 38v13M36 40l-11-9 1.500-13M36 40l11-9-1.500-13"} fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

/** Getting ready for the song picked: the video tapped once where a browser wants it, the camera, the sign. */
export function SoloReady({ v, d }: P) {
  const r = v.solo!.ready!;
  const title = danceName(r.id) ?? "";
  const cam = v.camera;
  return (
    <main class={`solo-ready is-${r.step}`} style={{ ...themeVars(r.id), "--c": v.me?.color ?? "#8f7bff" } as JSX.CSSProperties}>
      <header class="solo-ready-top">
        <button type="button" class="chip" onClick={d.unready}>{tr("换一首", "Another")}</button>
        <p>{title}</p>
      </header>
      {r.step === "ask" && (
        <div class="solo-ready-mid">
          <StandBack />
          <h1>{desk ? tr("退后两三步，让我看到全身", "Step back so it sees all of you") : tr("手机立起来，退后两三步", "Stand the phone up and step back")}</h1>
          <p>{tr("摄像头看着你跳，每一拍都给你打分。画面只在这台设备上，不录也不上传。", "The camera watches you dance and scores every beat. The picture stays on this device: nothing is recorded or sent.")}</p>
          <button type="button" class="btn big" disabled={cam.opening} onClick={() => d.camera(true)}>{cam.opening ? tr("正在打开摄像头……", "Opening the camera…") : tr("打开摄像头", "Open the camera")}</button>
          <button type="button" class="btn quiet" onClick={d.noCamera}>{tr("不打分，直接跟着跳", "Just follow along, no score")}</button>
          {cam.wechat && <p class="hint">{tr("微信里可能打不开摄像头：点右上角「…」，选在浏览器打开。", "WeChat may not open the camera: tap … at the top right and open this page in your browser.")}</p>}
        </div>
      )}
      {r.step === "tap" && (
        <div class="solo-ready-mid">
          <span class={r.video === "soon" ? "tap-up is-soon" : "tap-up"} aria-hidden="true" />
          <h1>{r.video === "soon" ? tr("先别走开，视频马上来", "Stay here: the video is coming") : tr("点一下上面的视频", "Tap the video above")}</h1>
          <p>{r.slow ? tr("网有点慢，视频还在路上……", "A slow connection: the video is still on its way…") : tr("点过一次，歌才能出声。只要这一次。", "One tap and the songs can play with sound. Just this once.")}</p>
        </div>
      )}
      {r.step === "look" && (
        <div class="solo-ready-mid is-look">
          <div class="solo-look">
            <Slot el={cam.view} cls="cam-slot" />
            <HandsUp part={r.up} />
          </div>
          <h1 class="cam-status" ref={set("camStatus")} />
          <p>{r.seen ? tr("举起双手，不用碰手机就开始", "Raise both hands to start: no need to touch the phone") : tr("手机靠稳，屏幕朝着你", "Lean the phone on something, its screen facing you")}</p>
          <button type="button" class="link" onClick={d.go}>{tr("不举手，直接开始", "Start without the sign")}</button>
        </div>
      )}
      {r.step === "wait" && (
        <div class="solo-ready-mid is-wait">
          <img src={cover(r.id)} alt="" width="480" height="600" />
          <h1>{title}</h1>
          <p>{r.slow ? tr("网有点慢，歌还在路上……", "A slow connection: the song is still on its way…") : tr("歌一来就开始，准备好……", "It starts the moment the song is here: get ready…")}</p>
        </div>
      )}
    </main>
  );
}

/** While a dance plays: what the camera sees, and the few buttons (nobody holds this phone, so plain ones). */
export function SoloBar({ v, d }: P) {
  const r = v.run!;
  const cam = v.camera.on;
  if (r.paused)
    return (
      <main class="solo-bar is-paused">
        <button type="button" class="btn big" onClick={() => d.act({ type: "RESUME" })}>{tr("继续", "Carry on")}</button>
        {r.teach && <button type="button" class="btn quiet" onClick={() => d.act({ type: "START_DANCING" })}>{tr("不学了，直接跳", "Skip to the dance")}</button>}
        {r.teach && <button type="button" class="btn quiet" onClick={() => d.act({ type: "VOICE", on: v.quiet })}>{v.quiet ? tr("让老师出声", "Teacher's voice on") : tr("让老师别出声", "Teacher's voice off")}</button>}
        <button type="button" class="btn quiet" onClick={() => d.act({ type: "BACK_TO_LOBBY" })}>{tr("停下，回去选歌", "Stop and pick a song")}</button>
      </main>
    );
  return (
    <main class="solo-bar">
      <h1 class="sr">{r.title}</h1>
      {cam && <Slot el={v.camera.view} cls="solo-cam" />}
      <div class="solo-side">
        <p class="solo-says">{cam ? <span ref={set("camAlike")} /> : <span>{r.teach && !r.warm ? tr("跟着老师的口令", "Follow the teacher's call") : tr("跟着老师发光的手跳", "Follow the coach's glowing hand")}</span>}</p>
        <div class={`solo-tools${r.running && r.teach ? " is-lesson" : ""}`}>
          {r.running && r.teach && !r.warm && <button type="button" class="btn quiet" onClick={() => d.act({ type: "LESSON", to: "again" })}>{tr("再来一遍", "Once more")}</button>}
          {r.running && r.teach && <button type="button" class="btn" onClick={() => d.act({ type: "LESSON", to: "next" })}>{r.warm ? tr("热身够了，开始学", "Teach me") : tr("会了，下一个", "Got it, next")}</button>}
          {r.running && <button type="button" class="btn quiet" onClick={() => d.act({ type: "PAUSE" })}>{tr("暂停", "Pause")}</button>}
          <span ref={set("finish")} hidden><button type="button" class="btn" onClick={() => d.act({ type: "FINISH_NOW" })}>{tr("看结果", "Results")}</button></span>
          <button type="button" class="btn quiet" onClick={() => d.act({ type: "BACK_TO_LOBBY" })}>{tr("停下", "Stop")}</button>
        </div>
      </div>
    </main>
  );
}

/** What next, big enough to see from where they dance: the same song again, or the next one. A tap, or the sign for it while the camera's still watching. */
function NextUp({ v, d }: P) {
  const signs = v.solo!.signs;
  const next = v.after[0];
  return (
    <div class="solo-next">
      <button type="button" class="solo-go is-again" onClick={() => d.act({ type: "START_DANCING" })}>
        {signs && <HandsUp part={signs.both} />}
        <b>{tr("再跳一遍", "Again")}</b>
        <small>{signs ? tr("举双手", "Both hands up") : tr("这一首", "This one")}</small>
      </button>
      {next && (
        <button type="button" class="solo-go is-next" data-id={next} style={themeVars(next)} onClick={() => d.start(next, "dance")}>
          <img src={cover(next)} alt="" width="480" height="600" />
          {signs && <HandsUp part={signs.one} one />}
          <b>{danceName(next)}</b>
          <small>{signs ? tr("下一首 · 举一只手", "Next · one hand up") : tr("下一首", "Next")}</small>
        </button>
      )}
    </div>
  );
}

function ShareBtn({ d }: { d: Do }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" class="btn big share-btn" disabled={busy} onClick={() => (setBusy(true), void d.share().finally(() => setBusy(false)))}>
      {tr("晒一下我的战绩", "Share my result")}
    </button>
  );
}

/** After it: your 团子 on the turntable above does your best moves again; here, how it went and what next. */
export function SoloAfter({ v, d }: P) {
  const r = v.results;
  const p = r?.players.find((x) => x.id === v.me?.id);
  const s = p ? starsOf(p.participation) : null;
  const seen = useRef("");
  const key = r ? `${r.routineId}|${p?.participation}|${r.together}` : "";
  const fresh = seen.current !== key;
  seen.current = key;
  return (
    <main class="solo-page is-after" style={themeVars(r?.routineId ?? null)}>
      <div class="solo-gap" />
      <section class="solo-list">
        {s && <Stars n={s.stars} fresh={fresh} />}
        <h1 class="after-title">{!p ? tr("跳完啦！", "What a dance!") : s!.superstar ? tr("超级巨星！", "SUPERSTAR!") : captionOf(s!.stars, false, getLang() === "zh")}</h1>
        <p class="after-score">{!p ? tr("打开摄像头跳，每一拍都有分", "Dance with the camera on and every beat scores") : r!.difficulty === "easy" ? tr(`你跟上了 ${p.participation}% 的拍子`, `You moved on ${p.participation}% of the beats`) : tr(`得分 ${p.participation}`, `Score ${p.participation}`)}</p>
        {p && (
          <p class="after-tags">
            {v.record && <span class="is-award">{tr("新纪录！", "A new best!")}</span>}
            {p.bestStreak >= 4 && <span>{tr(`连着 ${p.bestStreak} 拍`, `${p.bestStreak} in a row`)}</span>}
            {r!.golds > 0 && <span class="is-gold">{tr(`金色 ${p.gold} / ${r!.golds}`, `Gold ${p.gold} of ${r!.golds}`)}</span>}
            {r!.awards.steady === v.me?.id && p.participation >= 75 && <span class="is-award">{awardName("steady")}</span>}
          </p>
        )}
        <NextUp v={v} d={d} />
        {p && <ShareBtn d={d} />}
        {r?.remind && <p class="remind"><strong class="remind-title">{remindWords(r.remind).title}</strong><span class="remind-text">{remindWords(r.remind).text}</span></p>}
        <h2 class="shelf-title">{tr("或者跳这些", "Or one of these")}</h2>
        <div class="again-row">
          {v.after.slice(1).map((id) => <SongCard key={id} id={id} onTap={() => d.pick(id)} />)}
          <button type="button" class="pick is-all" onClick={() => d.act({ type: "BACK_TO_LOBBY" })}><b>{tr("看全部的歌", "All the songs")}</b></button>
        </div>
      </section>
    </main>
  );
}
