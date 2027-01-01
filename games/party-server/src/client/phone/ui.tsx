// A phone's page, whole (/party/join): get on the stage, pick (or ask for) a song, the phone lit up as
// a glow stick while its player dances, their stars. Plain views of a PhoneView (view.ts); what moves
// every frame is moved by join.ts through `live`.
import type { ComponentChildren, JSX } from "preact";
import { useRef, useState } from "preact/hooks";
import { captionOf } from "../../shared/card";
import { ROUTINES, METRONOME_ID } from "../../shared/catalog";
import { lookAt, lookName } from "../../shared/looks";
import type { Results, Team } from "../../shared/protocol";
import { buildShow, type Mode } from "../../shared/show";
import { EXERCISES, HOT, SONGS, festiveSeason, songById, songMoves, type Song } from "../../shared/songs";
import { starsOf } from "../../shared/stars";
import { getLang, tr } from "../common";
import { Hall } from "../hall";
import { whole } from "../whole";
import { awardName, danceBy, danceName, difficultyName, remindWords, routineFrom, routineName, showMinutes, songTitle, teamName, teamOutcome, teamPoints, teamWinsLine } from "../words";
import { starsInAll } from "./best";
import { Face, Hold, Sheet, Slot, SongCard, Star, Stars, cover, face, themeVars } from "./bits";
import { SoloAfter, SoloBar, SoloLobby, SoloReady } from "./solo";
import { live, type Do, type Mate, type PhoneView } from "./view";

type P = { v: PhoneView; d: Do };
const set = (k: keyof typeof live) => (e: Element | null) => {
  live[k] = e as HTMLElement | null;
};

// ---------- coming in

/** A hand round a phone, thumb over it: how it's held to dance. */
function HoldIt() {
  return (
    <svg class="hold-it" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <g transform="rotate(14 32 32)">
        <rect x="21" y="3" width="22" height="40" rx="6" fill="var(--color-text)" />
        <rect x="24" y="7" width="16" height="32" rx="3" fill="var(--c, var(--gel-pink))" />
      </g>
      <path d="M12 41c0-7 5-12 11-13 3-.5 4 3.4 1.4 4.8 6-2.6 17-4.4 21-1.4 3.4 2.6 2.6 6.6-.6 7.6 2.8.8 3.2 5-.2 6 1.8 1.2 1.4 4.8-1.6 5.4.8 2-1 4-4 4.4C27 62 12 56 12 41z" fill="var(--gel-lemon)" />
      <path d="M31 33.4l13.6-1.8M32 40.6l12.6-1.6M33 47.4l10.6-2" stroke="#c9a91c" stroke-width="1.6" stroke-linecap="round" fill="none" />
    </svg>
  );
}

function Join({ v, d }: P) {
  const wish = lookName(v.look, getLang());
  return (
    <main><form
      class="join"
      onSubmit={(e) => {
        e.preventDefault();
        d.join();
      }}
    >
      {!v.codeKnown && <h1 class="sr">{tr("输入房间码", "Enter the room code")}</h1>}
      {!v.codeKnown ? (
        <label class="join-code">
          <span>{tr("大屏上的房间码", "The code on the big screen")}</span>
          <span class="code-slots">
            <input id="code" value={v.code} maxLength={4} autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="next" onInput={(e) => d.setCode(e.currentTarget.value)} />
            {[0, 1, 2, 3].map((i) => (
              <b key={i} class={i === Math.min(3, v.code.length) ? "is-next" : ""} aria-hidden="true">{v.code[i]}</b>
            ))}
          </span>
        </label>
      ) : (
        <h1 class="join-title">{tr("选好你的团子，上台！", "Pick your dancer and get on stage!")}</h1>
      )}
      <div class={`chooser${v.codeKnown ? "" : " is-small"}`}>
        <button type="button" class="turn" aria-label={tr("上一个", "The one before")} onClick={() => d.look(-1)}><Arrow back /></button>
        <button type="button" class="chosen" onClick={() => d.look(1)} aria-label={tr(`${wish}，点一下换一个`, `${wish}: tap for another`)}>
          <img key={v.look} src={face(v.look, "-a")} alt="" width="400" height="480" />
        </button>
        <button type="button" class="turn" aria-label={tr("下一个", "The next one")} onClick={() => d.look(1)}><Arrow /></button>
      </div>
      <p class="chosen-name" aria-live="polite">{wish}</p>
      <label class="join-name">
        <span class="sr">{tr("你的名字（不填也行）", "Your name (or leave it)")}</span>
        <input id="name" value={v.name} maxLength={16} placeholder={tr("你的名字（不填也行）", "Your name (or leave it)")} autocomplete="nickname" enterkeyhint="go" onInput={(e) => d.setName(e.currentTarget.value)} />
      </label>
      <button type="submit" class="btn big">{tr("上台", "Get on stage")}</button>
      <div class="join-how">
        <HoldIt />
        <p>{v.motion.asks ? tr("手机会问「运动与方向」：点允许，然后像荧光棒一样握着它跳。", "It will ask about motion: tap Allow, then hold it like a glow stick and dance.") : tr("像荧光棒一样握着手机，跟着电视上的老师跳。", "Hold your phone like a glow stick and dance with the coach on the TV.")}</p>
      </div>
      {v.codeKnown && (
        <p class="join-room">
          {tr("房间", "Room")} <b>{v.code}</b>
          <button type="button" class="link" onClick={() => d.setCode("")}>{tr("换一个", "Change")}</button>
        </p>
      )}
    </form></main>
  );
}

function Arrow({ back }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style={back ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

// ---------- between dances

/** The way to have the phone (or its camera) follow its player, when it doesn't yet; or what the camera sees. */
function Following({ v, d, run }: P & { run?: boolean }) {
  if (v.camera.on)
    return (
      <div class="camera">
        <Slot el={v.camera.view} cls="cam-slot" />
        <p class="cam-status" ref={set("camStatus")} />
        {run && <p class="cam-alike" ref={set("camAlike")} />}
        {!run && (
          <div class="row">
            <button type="button" class="btn quiet" onClick={d.flip}>{tr("换前后摄像头", "Switch camera")}</button>
            <button type="button" class="btn quiet" onClick={() => d.camera(false)}>{tr("关摄像头", "Camera off")}</button>
          </div>
        )}
        {!run && <p class="hint">{tr("画面只在这台手机上，不录也不上传。", "The picture stays on this phone: nothing is recorded or sent.")}</p>}
      </div>
    );
  if (v.follow !== "none") return null;
  const m = v.motion;
  return (
    <div class="motion">
      {m.can && !m.dead && !m.denied && <button type="button" class="btn big motion-btn" onClick={d.motion}>{tr("点一下，让手机跟上你", "Tap so your phone can follow you")}</button>}
      {m.denied && <p class="hint">{tr("刚才点了不允许：把这个页面关掉，重新扫码进来，再点允许。也可以用摄像头跳。", "Motion was turned down: close this page, scan the code again and allow it this time. Or dance with the camera.")}</p>}
      {(m.dead || !m.can) && <p class="hint">{tr("这台设备感觉不到你在动。", "This device can't feel you move.")}</p>}
      {v.camera.can && (!m.can || m.dead || m.denied) && <CameraBtn v={v} d={d} />}
    </div>
  );
}

function CameraBtn({ v, d, quiet }: P & { quiet?: boolean }) {
  return (
    <>
      <button type="button" class={`btn camera-btn${quiet ? " quiet" : ""}`} disabled={v.camera.opening} onClick={() => d.camera(true)}>
        {v.camera.opening ? tr("正在打开摄像头……", "Opening the camera…") : tr("手机立起来，用摄像头跳", "Stand your phone up, use its camera")}
      </button>
      {v.camera.wechat && <p class="hint">{tr("微信里可能打不开摄像头：点右上角「…」，选在浏览器打开。", "WeChat may not open the camera: tap … at the top right and open this page in your browser.")}</p>}
    </>
  );
}

/** You, on the stage: your 团子 moves as you do, and says whether the phone feels it. */
function MyCard({ v, d }: P) {
  const me = v.me!;
  const on = v.follow !== "none";
  return (
    <section class={`my-card${me.team !== undefined ? ` t${me.team}` : ""}`} style={{ "--c": me.color } as JSX.CSSProperties}>
      <button type="button" class="my-body" onClick={() => d.look(1)} aria-label={tr("换一个团子", "Another dancer")}>
        <span ref={set("me")}>
          <img class="me-a" src={face(me.look, "-a")} alt="" width="400" height="480" />
          <img class="me-b" src={face(me.look, "-b")} alt="" width="400" height="480" />
        </span>
      </button>
      <div class="my-side">
        <p class="my-name room-line">
          <b>{me.name}</b>
          {me.isHost && <span class="host">{tr("主人", "Host")}</span>}
          {me.team !== undefined && <span class={`team-chip t${me.team}`}>{teamName(me.team)}</span>}
        </p>
        {on && v.follow === "hand" && (
          <>
            <p class={`try${v.waved ? " is-done" : ""}`}>{v.waved ? tr("跟上你了，电视上那个就是你", "It's with you: that's you on the TV") : tr("挥一挥手机，看看电视", "Wave your phone and watch the TV")}</p>
            <span class="level"><i ref={set("level")} /></span>
          </>
        )}
        {!on && !v.camera.on && <p class="try is-off">{tr("手机还没跟上你", "Your phone isn't following you yet")}</p>}
        {v.camera.on && <p class="try is-done">{tr("摄像头在看你跳", "The camera is watching you")}</p>}
      </div>
      <Following v={v} d={d} />
    </section>
  );
}

/** Songs, as covers in rows by what they are. */
export function Shelves({ v, d }: P) {
  // (one phone by itself: nobody else to ask, and the songs are up before there's a room)
  const host = !!v.solo || !!v.me?.isHost;
  const festive = festiveSeason(new Date().getMonth());
  const who = (id: string) => v.mates.filter((m) => m.want === id);
  const mine = v.me?.want;
  const tap = (id: string) => (host ? d.pick(id) : d.want(id));
  const wanted = [...new Set(v.mates.map((m) => m.want).filter((x): x is string => !!x))].sort((a, b) => who(b).length - who(a).length);
  const row = (title: string, note: string, ids: readonly string[], about?: (id: string) => string) =>
    ids.length > 0 && (
      <section class="shelf" key={title}>
        <h2 class="shelf-title">{title}{note && <span>{note}</span>}</h2>
        <div class={`shelf-row${ids.length === 2 ? " is-two" : about ? " is-three" : ""}`}>
          {ids.map((id) => <SongCard key={id} id={id} mine={!host && mine === id} who={who(id)} onTap={() => tap(id)} about={about?.(id)} />)}
        </div>
      </section>
    );
  // (what everybody's dancing has a row of its own, and so have the school exercises: nowhere else)
  const ids = (f: (s: Song) => boolean) => SONGS.filter((s) => f(s) && !HOT.includes(s.id) && !EXERCISES.includes(s.id)).map((s) => s.id);
  const newYear = row(tr("过年就跳这些", "For the New Year"), "", ids((s) => !!s.festive));
  return (
    <div class="shelves picker">
      {host && row(tr("大家想跳", "Asked for"), "", wanted)}
      {row(tr("全网都在跳", "Viral right now"), "", HOT)}
      {/* (all three in sight at once: the row's name says the rest, so the cards only say whose) */}
      {row(tr("第三套广播体操", "China's morning exercises"), tr("小时候天天做的那几套", ""), EXERCISES, (id) => (id === EXERCISES[0] ? tr("小学", "Primary") : tr("中学", "Secondary")))}
      {festive && newYear}
      {/* (since the songs are danced whole, two moves or twenty-six: the ones for a first time have a row of their own) */}
      {row(tr("几个动作跳到底", "A few moves, over and over"), tr("第一次跳选这里", "start here"), ids((s) => !s.anthem && !s.festive && isSimple(s)).sort((a, b) => songMoves(songById(a)!).length - songMoves(songById(b)!).length))}
      {row(tr("出了名的舞", "The famous dances"), tr("跳的就是原版", "the real moves"), ids((s) => !s.anthem && !s.festive && !isSimple(s)))}
      {row(tr("派对金曲", "Party anthems"), tr("整支照 MV 跳", "danced as in their videos"), ids((s) => !!s.anthem))}
      {!festive && newYear}
      {row(tr("从零学舞步", "Real steps, from zero"), tr("自带音乐，没网也行", "with their own tunes"), ROUTINES.map((r) => r.id).filter((id) => !HOT.includes(id)))}
    </div>
  );
}

/** Who's on the stage: tap one (the host) to move them to the other team, or show them out. */
function People({ v, d }: P) {
  const host = !!v.me?.isHost;
  const one = (m: Mate) => {
    const inside = (
      <>
        <Face m={m} size={56} />
        <span class="mate-name">{m.name}</span>
        {m.isHost && <span class="host">{tr("主人", "Host")}</span>}
      </>
    );
    return (
      <li key={m.id} class={`mate${m.how === "none" ? " is-off" : ""}`}>
        {host && m.id !== v.me!.id ? <button type="button" class="mate-btn" onClick={() => d.open({ kind: "person", id: m.id })} aria-label={tr(`${m.name}：换队或请离开`, `${m.name}: another team, or remove`)}>{inside}</button> : <span class="mate-btn">{inside}</span>}
      </li>
    );
  };
  return (
    <section class="people">
      <h2 class="shelf-title">{v.teams ? <span class="teams-title">{`${tr("分两队比赛", "Team battle")} · ${teamWinsLine(v.teams.wins)}`}</span> : tr(`台上 ${v.mates.length} 人`, `${v.mates.length} on stage`)}</h2>
      {v.teams ? (
        <div class="teams">
          {([0, 1] as const).map((t) => (
            <div key={t} class={`team t${t}`}>
              <p class="team-name">{teamName(t)}</p>
              <ul class="players">{v.mates.filter((m) => m.team === t).map(one)}{!v.mates.some((m) => m.team === t) && <li class="mate is-none">{tr("还没有人", "Nobody yet")}</li>}</ul>
            </div>
          ))}
        </div>
      ) : (
        <ul class="players">{v.mates.map(one)}</ul>
      )}
      {host && v.mates.length >= 2 && !v.teams && <button type="button" class="btn quiet" onClick={() => d.act({ type: "TEAMS", on: true })}>{tr("分两队比赛", "Team battle")}</button>}
      {host && v.teams && (
        <div class="row teams-tools">
          <button type="button" class="btn quiet" onClick={() => d.act({ type: "TEAMS_SHUFFLE" })}>{tr("重新分队", "Shuffle the teams")}</button>
          <button type="button" class="btn quiet" onClick={() => d.act({ type: "TEAMS", on: false })}>{tr("不分队了", "No teams")}</button>
        </div>
      )}
    </section>
  );
}

function Lobby({ v, d }: P) {
  const host = !!v.me?.isHost;
  return (
    <main class="lobby">
      <MyCard v={v} d={d} />
      {!v.speaker && <p class="alert">{tr("大屏没连上：投屏的那台设备要亮着，开着这个房间。", "The big screen isn't connected: keep its device awake with this room open.")}</p>}
      <div class="lobby-head">
        <h1>{host ? tr("你来选歌", "You pick the song") : tr("想跳哪首？", "What do you want to dance?")}</h1>
        <p>{whole(host ? tr("点一首就能开始", "Tap one to start") : tr("点一下，主人和电视都看得到", "Tap it: the host and the TV will see"))}</p>
        {host && <button type="button" class="btn dice" onClick={d.surprise}>{tr("随便来一首", "Surprise us")}</button>}
      </div>
      <Shelves v={v} d={d} />
      <People v={v} d={d} />
      {v.measure && host && <button type="button" class="btn quiet" onClick={() => d.act({ type: "START_LEARNING", routineId: METRONOME_ID })}>{tr("开始：120 拍节拍器", "Start: 120 BPM metronome")}</button>}
    </main>
  );
}

/** A song whose dance is a few moves over and over. */
const isSimple = (s: Song) => songMoves(s).length <= 8;
/** What there is to learn in a song (how hard it's marked, only where it isn't marked kindly). */
const howMuch = (s: Song) => {
  const n = songMoves(s).length;
  const moves = tr(`${n} 个动作`, `${n} moves`);
  return s.difficulty === "easy" ? [isSimple(s) ? tr(`好学：${moves}`, `Easy: ${moves}`) : moves] : [moves, difficultyName(s.difficulty)];
};

/** The host picked a song: what to do with it, right there. */
function DanceSheet({ v, d, id }: P & { id: string }) {
  const song = songById(id);
  const r = ROUTINES.find((x) => x.id === id);
  const title = song ? songTitle(song) : r ? routineName(r) : (danceName(id) ?? "");
  const hot = EXERCISES.includes(id) ? tr("童年回忆", "Schoolyard classic") : HOT.includes(id) ? tr("全网都在跳", "Viral") : null;
  const tags = song ? [hot ?? (song.festive ? tr("新年舞", "A New Year dance") : song.anthem ? tr("整支照 MV 跳", "As in its video") : tr("原版舞", "Its own dance")), ...howMuch(song)] : r ? [...(hot ? [hot] : []), difficultyName(r.difficulty)] : [];
  const n = ([0, 1] as const).map((t) => v.mates.filter((m) => m.team === t).length);
  const go = (m: Mode, label: string, note: string, cls: string) => {
    const show = buildShow(id, m);
    return (
      <button type="button" class={`btn big sheet-go ${cls}`} onClick={() => d.start(id, m)}>
        <span>{label}</span>
        <small>{`${note} · ${show ? showMinutes(show) : ""}`}</small>
      </button>
    );
  };
  return (
    <Sheet title={title} onClose={() => d.open(null)} cls="is-dance">
      <div class="sheet-hero" style={themeVars(id)}>
        <div>
          <h2 class="sheet-title">{title}</h2>
          {(song || (r && routineFrom(r))) && <p class="sheet-meta">{danceBy(id)}</p>}
          <p class="sheet-tags">{tags.map((t) => <span key={t}>{t}</span>)}</p>
        </div>
        <img src={cover(id)} alt="" width="480" height="600" />
      </div>
      {go("learn", tr("先学再跳", "Learn it first"), tr("一个动作一个动作教：脚、手、合起来", "move by move: feet, hands, together"), "")}
      {go("dance", tr("直接跳", "Just dance"), tr("放歌就跳", "straight to the song"), "is-second")}
      {v.solo && v.camera.can && (
        <button type="button" class="switch" role="switch" aria-checked={v.solo.scoring} onClick={d.noCamera}>
          <span>{tr("摄像头给我打分", "Score me with the camera")}</span>
          <i aria-hidden="true" />
        </button>
      )}
      <button type="button" class="switch" role="switch" aria-checked={!v.quiet} onClick={() => d.act({ type: "VOICE", on: v.quiet })}>
        <span>{tr("老师开口喊拍", "The teacher calls the steps")}</span>
        <i aria-hidden="true" />
      </button>
      {!v.solo && <div class="sheet-teams">
        <button type="button" class="switch" role="switch" aria-checked={!!v.teams} onClick={() => d.act({ type: "TEAMS", on: !v.teams })}>
          <span>{tr("分两队比赛", "Team battle")}</span>
          <i aria-hidden="true" />
        </button>
        {v.teams && (
          <p class="sheet-teams-line">
            <span class="sheet-teams-sizes">{tr(`红 ${n[0]} 人 · 蓝 ${n[1]} 人`, `Red ${n[0]} · Blue ${n[1]}`)}</span>
            <button type="button" class="link" onClick={() => d.act({ type: "TEAMS_SHUFFLE" })}>{tr("重新分", "Shuffle")}</button>
          </p>
        )}
        {v.teams && v.mates.length < 2 && <p class="hint">{tr("两个人以上才比得起来。", "It takes two or more to have a contest.")}</p>}
      </div>}
      <button type="button" class="btn quiet" onClick={() => d.open(null)}>{tr("换一首", "Pick another")}</button>
    </Sheet>
  );
}

/** Everything there is to set, out of the way. */
function MoreSheet({ v, d }: P) {
  const host = !!v.me?.isHost;
  const between = v.screen === "lobby" || v.screen === "results";
  if (v.solo)
    return (
      <Sheet title={tr("更多", "More")} onClose={() => d.open(null)}>
        <h2 class="sheet-title">{tr("更多", "More")}</h2>
        <button type="button" class="btn quiet lang" onClick={d.lang}>{getLang() === "zh" ? "English" : "中文"}</button>
        <a class="btn quiet" href="/party/screen" target="_top">{tr("投到电视，和大家一起跳", "On the TV, with everyone")}</a>
        <a class="btn quiet" href="/party/moves" target="_top">{tr("慢慢练动作", "Practise the moves")}</a>
        <button type="button" class="btn quiet" onClick={() => (d.open(null), d.act({ type: "START_CALIBRATION" }))}>{tr("校准声音（用蓝牙音箱时）", "Set the sound's delay (for a Bluetooth speaker)")}</button>
      </Sheet>
    );
  return (
    <Sheet title={tr("更多", "More")} onClose={() => d.open(null)}>
      <h2 class="sheet-title">{tr("更多", "More")}</h2>
      <button type="button" class="btn quiet lang" onClick={d.lang}>{getLang() === "zh" ? "English" : "中文"}</button>
      {!v.camera.on && v.camera.can && between && <CameraBtn v={v} d={d} quiet />}
      {v.camera.on && <button type="button" class="btn quiet" onClick={() => d.camera(false)}>{tr("关掉摄像头，拿着手机跳", "Camera off: dance with the phone in hand")}</button>}
      {host && v.screen === "lobby" && (
        <>
          <button type="button" class="btn quiet" onClick={() => (d.open(null), d.act({ type: "START_CALIBRATION" }))}>{tr("校准电视延迟", "Calibrate the TV delay")}</button>
          <p class="hint">{tr("跳两首以后会自己对准，一般不用管。觉得声音和判定对不上，再来量一次。", "It works itself out after a song or two. Measure it if the sound and the verdicts seem out of step.")}</p>
        </>
      )}
      {v.back && <a class="btn quiet" href={v.back}>{tr("回到桌上", "Back to the table")}</a>}
      {!v.back && <a class="btn quiet" href="/" target="_top">{tr("回大厅（离开房间）", "Home (leave the room)")}</a>}
      {host && between && <button type="button" class={`btn ${v.endArmed ? "danger" : "quiet"}`} onClick={d.end}>{v.endArmed ? tr("确定结束房间", "Yes, end the room") : tr("结束房间", "End the room")}</button>}
    </Sheet>
  );
}

/** The picture to send, or to press and hold. */
function CardSheet({ v, d }: P) {
  if (!v.card) return null;
  return (
    <Sheet title={tr("我的战绩", "My result")} onClose={() => d.open(null)} cls="is-card">
      <img class="card-img" src={v.card.src} alt={tr("战绩图片", "A picture of the result")} width="1080" height="1440" />
      {v.card.canSend && <button type="button" class="btn big" onClick={() => void d.send()}>{tr("发给朋友", "Send it")}</button>}
      <p class="hint">{tr("长按图片可以保存，或者直接转发", "Press and hold the picture to save it or send it")}</p>
    </Sheet>
  );
}

function PersonSheet({ v, d, id }: P & { id: string }) {
  const m = v.mates.find((x) => x.id === id);
  if (!m) return null;
  // (not the only one on a team, with two or more in the room: there'd be nobody to play against)
  const alone = m.team !== undefined && v.mates.filter((x) => x.team === m.team).length === 1 && v.mates.length >= 2;
  const to: Team = m.team === 0 ? 1 : 0;
  return (
    <Sheet title={m.name} onClose={() => d.open(null)}>
      <div class="sheet-person"><Face m={m} size={72} /><h2 class="sheet-title">{m.name}</h2></div>
      {m.team !== undefined && !alone && <button type="button" class="btn swap" onClick={() => (d.act({ type: "TEAM_SWAP", playerId: m.id }), d.open(null))}>{tr(`换到${teamName(to)}`, `Move to ${teamName(to)}`)}</button>}
      <button type="button" class="btn quiet kick" onClick={() => (d.act({ type: "KICK", playerId: m.id }), d.open(null))}>{tr(`请 ${m.name} 离开`, `Remove ${m.name}`)}</button>
    </Sheet>
  );
}

// ---------- dancing: the phone is a glow stick

function HostBar({ v, d }: P) {
  const r = v.run!;
  if (r.paused)
    return (
      <footer class="run-host is-open">
        <button type="button" class="btn big" onClick={() => d.act({ type: "RESUME" })}>{tr("继续", "Carry on")}</button>
        {r.teach && <button type="button" class="btn quiet" onClick={() => d.act({ type: "VOICE", on: v.quiet })}>{v.quiet ? tr("让老师出声", "Teacher's voice on") : tr("让老师别出声", "Teacher's voice off")}</button>}
        <button type="button" class="btn quiet" onClick={() => d.act({ type: "BACK_TO_LOBBY" })}>{tr("停下，回去选歌", "Stop and pick a song")}</button>
      </footer>
    );
  if (!r.running)
    return (
      <footer class="run-host is-open">
        {/* (the metronome waits to be started; a song starts by itself once its video is there) */}
        {!r.song && <button type="button" class="btn big" onClick={() => d.act({ type: "START_DANCING" })}>{tr("开始跳", "Dance")}</button>}
        <button type="button" class="btn quiet" onClick={() => d.act({ type: "BACK_TO_LOBBY" })}>{tr("停下，回去选歌", "Stop and pick a song")}</button>
      </footer>
    );
  return (
    <footer class="run-host">
      <p class="run-host-hint">{tr("按住才算，免得手掌碰到", "Hold to use, so a palm can't")}</p>
      {r.teach && (
        <div class="run-host-row is-lesson">
          {!r.warm && <Hold label={tr("再来一遍", "Once more")} onFire={() => d.act({ type: "LESSON", to: "again" })} />}
          <Hold label={r.warm ? tr("热身够了，开始学", "Warm enough: teach me") : tr("会了，下一个", "Got it, next")} kind="is-main" onFire={() => d.act({ type: "LESSON", to: "next" })} />
        </div>
      )}
      <div class="run-host-row">
        <Hold label={tr("暂停", "Pause")} onFire={() => d.act({ type: "PAUSE" })} />
        {r.lesson && <Hold label={r.teach ? tr("直接开跳", "Just dance") : tr("开始跳", "Dance")} kind={r.teach ? "" : "is-main"} onFire={() => d.act({ type: "START_DANCING" })} />}
        {!r.lesson && !r.song && <Hold label={tr("这段再来", "Again")} kind="is-again" onFire={() => d.act({ type: "RESTART_SECTION" })} />}
        <span class="run-finish" ref={set("finish")} hidden><Hold label={tr("看结果", "Results")} kind="is-main" onFire={() => d.act({ type: "FINISH_NOW" })} /></span>
        <Hold label={tr("停下", "Stop")} onFire={() => d.act({ type: "BACK_TO_LOBBY" })} />
      </div>
    </footer>
  );
}

function Run({ v, d }: P) {
  const r = v.run!;
  const me = v.me;
  const cam = v.camera.on;
  const off = v.follow === "none" && !cam;
  return (
    <main class={`run${r.paused || r.held ? " is-still" : ""}${off ? " is-off" : ""}${cam ? " is-cam" : ""}`} style={{ "--c": me?.color ?? "#8f7bff" } as JSX.CSSProperties}>
      <div class="run-flash" ref={set("flash")} aria-hidden="true" />
      <header class="run-top">
        <h1 class="run-song">{r.title}</h1>
        {me?.team !== undefined && <span class={`team-chip t${me.team}`}>{teamName(me.team)}</span>}
      </header>
      <div class="run-mid">
        <p class="run-stage phase" ref={set("stage")} />
        {cam ? (
          <Following v={v} d={d} run />
        ) : (
          <div class="run-me">
            <span ref={set("me")}>
              <img class="me-a" src={face(me?.look ?? 0, "-a")} alt="" width="400" height="480" />
              <img class="me-b" src={face(me?.look ?? 0, "-b")} alt="" width="400" height="480" />
            </span>
          </div>
        )}
        <p class="run-word" ref={set("word")} />
        {off ? (
          <Following v={v} d={d} run />
        ) : (
          <>
            <div class="run-dots" ref={set("dots")} aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div>
            <p class="run-move" ref={set("move")} />
            <p class="run-next" ref={set("next")} />
          </>
        )}
      </div>
      {me?.isHost ? <HostBar v={v} d={d} /> : <p class="run-foot">{r.paused ? tr("暂停了，等主人继续", "Paused: the host will carry on") : r.held ? tr("等电视上的视频，它一动就接着跳", "Waiting for the video on the TV") : r.teach && !r.warm ? tr("看电视，跟着老师的口令", "Watch the TV and follow the teacher's call") : tr("看电视，跟着老师发光的手跳", "Watch the TV: follow the coach's glowing hand")}</p>}
    </main>
  );
}

// ---------- after

function TeamCard({ v, r }: { v: PhoneView; r: Results }) {
  const t = r.teams;
  if (!t) return null;
  const side = v.me ? t.of[v.me.id] : undefined;
  return (
    <section class={`team-result${t.winner !== null ? ` t${t.winner}` : ""}`}>
      <p class="team-result-title">{teamOutcome(t)}</p>
      <p class="team-result-score"><span class="t0">{`${teamName(0)} ${teamPoints(t.scores[0])}`}</span> : <span class="t1">{`${teamPoints(t.scores[1])} ${teamName(1)}`}</span></p>
      {side !== undefined && t.winner !== null && <p class="team-result-mine">{side === t.winner ? tr(`你们${teamName(side)}赢了这一首`, `Your team, ${teamName(side)}, took this one`) : tr(`你们${teamName(side)}这一首输了，下一首赢回来`, `Your team, ${teamName(side)}, lost this one: win the next`)}</p>}
      <p class="hint">{teamWinsLine(t.wins)}</p>
    </section>
  );
}

function ShareBtn({ d }: { d: Do }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" class="btn share-btn" disabled={busy} onClick={() => (setBusy(true), void d.share().finally(() => setBusy(false)))}>
      {tr("晒一下我的战绩", "Share my result")}
    </button>
  );
}

function After({ v, d }: P) {
  const r = v.results;
  const host = !!v.me?.isHost;
  const p = r?.players.find((x) => x.id === v.me?.id);
  const s = p ? starsOf(p.participation) : null;
  const won = r ? (["hype", "effort", "steady"] as const).filter((k) => r.awards[k] === v.me?.id) : [];
  const seen = useRef("");
  const key = r ? `${r.routineId}|${p?.participation}|${r.together}` : "";
  const fresh = seen.current !== key;
  seen.current = key;
  return (
    <main class="after" style={{ ...themeVars(r?.routineId ?? null), "--c": v.me?.color ?? "#8f7bff" } as JSX.CSSProperties}>
      <section class="podium" key={key}>
        <img class="podium-me" src={face(v.me?.look ?? 0, s && s.stars >= 2 ? "-b" : "-a")} alt="" width="400" height="480" />
        {s ? <Stars n={s.stars} fresh={fresh} /> : null}
        <h1 class="after-title">{!p ? tr("这一首没看到你跳", "We didn't see you dance this time") : s!.superstar ? tr("超级巨星！", "SUPERSTAR!") : captionOf(s!.stars, false, getLang() === "zh")}</h1>
        <p class="after-score">{p ? (r!.difficulty === "easy" ? tr(`你跟上了 ${p.participation}% 的拍子`, `You moved on ${p.participation}% of the beats`) : tr(`得分 ${p.participation}`, `Score ${p.participation}`)) : tr("下一首拿着手机跳，或者开摄像头跳。", "Dance the next one with it in your hand, or use its camera.")}</p>
        {p && (
          <p class="after-tags">
            {v.record && <span class="is-award">{tr("新纪录！", "A new best!")}</span>}
            {won.map((k) => <span key={k} class="is-award">{awardName(k)}</span>)}
            {p.bestStreak >= 4 && <span>{tr(`连着 ${p.bestStreak} 拍`, `${p.bestStreak} in a row`)}</span>}
            {r!.golds > 0 && <span class="is-gold">{tr(`金色 ${p.gold} / ${r!.golds}`, `Gold ${p.gold} of ${r!.golds}`)}</span>}
          </p>
        )}
        {p && r!.routineId !== METRONOME_ID && <ShareBtn d={d} />}
      </section>
      {r && <TeamCard v={v} r={r} />}
      {r?.remind && <Remind r={r.remind} />}
      <section class="again">
        <h2 class="shelf-title">{host ? tr("下一首", "Next") : tr("下一首想跳？点一下", "What next? Tap one")}</h2>
        <div class="again-row">
          {v.after.map((id) => <SongCard key={id} id={id} small mine={!host && v.me?.want === id} who={v.mates.filter((m) => m.want === id)} onTap={() => (host ? d.pick(id) : d.want(id))} />)}
        </div>
        {host && (
          <div class="row">
            <button type="button" class="btn" onClick={() => d.act({ type: "START_DANCING" })}>{tr("再跳一遍", "Dance it again")}</button>
            <button type="button" class="btn quiet" onClick={() => d.act({ type: "BACK_TO_LOBBY" })}>{tr("看全部的歌", "All the songs")}</button>
          </div>
        )}
      </section>
      <People v={v} d={d} />
    </main>
  );
}

function Remind({ r }: { r: NonNullable<Results["remind"]> }) {
  const w = remindWords(r);
  return <p class="remind"><strong class="remind-title">{w.title}</strong><span class="remind-text">{w.text}</span></p>;
}

function Calibrating({ v, d }: P) {
  const host = !!v.me?.isHost;
  return (
    <main class="calibrate">
      <h1>{v.solo ? tr("听到响一声，就点一下", "Tap each time you hear a click") : host ? tr("听到电视响一声，就点一下", "Tap each time you hear the TV") : tr("主人在量电视的延迟", "The host is measuring the TV's delay")}</h1>
      {host && (
        <>
          {/* pointerdown, not click: a click comes after the finger lifts, later than the tap */}
          <button type="button" class="tap-pad" onPointerDown={(e) => d.calTap(e)}><b>{v.calTaps}</b><span>/ 8</span></button>
          <button type="button" class="btn quiet" onClick={() => d.act({ type: "SKIP_CALIBRATION" })}>{tr("跳过校准", "Skip calibration")}</button>
        </>
      )}
    </main>
  );
}

function Over({ v, d }: P) {
  const text = v.over === "noRoom" ? tr("找不到这个房间，看看房间码对不对", "No room with that code: check it on the big screen") : v.over === "full" ? tr("房间满了（最多 20 人）", "The room is full (20 at most)") : v.over === "ended" ? tr("这一场结束了，跳得开心！", "That's a wrap: good dancing!") : tr("加入不了", "Couldn't join");
  return (
    <main class="over">
      <img src={face(v.look, v.over === "ended" ? "-b" : "-a")} alt="" width="400" height="480" />
      <h1>{text}</h1>
      {v.solo && <a class="btn big" href="/party/solo" target="_top">{tr("再来一局", "Go again")}</a>}
      {!v.solo && (v.over === "ended" || v.over === "noRoom") && <a class="btn big" href="/g/dance-along?from=qr">{tr("自己开一局", "Start your own")}</a>}
      {!v.solo && <button type="button" class="btn quiet" onClick={d.again}>{tr("换个房间码", "Try another code")}</button>}
    </main>
  );
}

function Dots() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      {[5, 12, 19].map((x) => <circle key={x} cx={x} cy="12" r="2.2" fill="currentColor" />)}
    </svg>
  );
}

function Top({ v, d, children }: P & { children?: ComponentChildren }) {
  const got = v.solo ? starsInAll(SONGS.map((s) => s.id)) : 0;
  return (
    <header class="top">
      {/* (not in a room, where a slip of the thumb would take them off the stage: it's behind ⋯ there) */}
      {(v.solo || v.screen === "join" || v.screen === "over" || v.screen === "joining") && <Hall />}
      <span class="brand">{tr("一起跳", "Dance Along")}</span>
      {children}
      {v.screen === "join" || v.screen === "over" || v.screen === "joining" ? (
        <button type="button" class="chip" onClick={d.lang}>{getLang() === "zh" ? "EN" : "中文"}</button>
      ) : (
        <>
          {v.solo ? got > 0 && <span class="top-got" role="img" aria-label={tr(`一共 ${got} 颗星`, `${got} stars in all`)}><Star on />{got}</span> : <span class="top-room">{`${tr("房间", "Room")} ${v.code}`}</span>}
          <button type="button" class="chip is-round" aria-label={tr("更多", "More")} onClick={() => d.open({ kind: "more" })}><Dots /></button>
        </>
      )}
    </header>
  );
}

export function Phone({ v, d }: P) {
  const sheet = v.sheet;
  const c = v.me?.color ?? lookAt(v.look).color;
  if (v.solo && (v.screen === "lobby" || v.screen === "results" || v.screen === "run"))
    return (
      <>
        <div class={`page is-${v.screen}`} key={v.key} inert={!!sheet} style={{ "--c": c } as JSX.CSSProperties}>
          {v.solo.ready ? (
            <SoloReady v={v} d={d} />
          ) : (
            <>
              {v.screen !== "run" && <Top v={v} d={d} />}
              {v.screen === "lobby" && <SoloLobby v={v} d={d} />}
              {v.screen === "run" && <SoloBar v={v} d={d} />}
              {v.screen === "results" && <SoloAfter v={v} d={d} />}
            </>
          )}
        </div>
        {sheet?.kind === "dance" && <DanceSheet v={v} d={d} id={sheet.id} />}
        {sheet?.kind === "more" && <MoreSheet v={v} d={d} />}
        {sheet?.kind === "card" && <CardSheet v={v} d={d} />}
        <p class={`toast${v.notice ? " is-on" : ""}`} role="status">{v.notice && whole(v.notice)}</p>
      </>
    );
  return (
    <>
      <div class={`page is-${v.screen}`} key={v.key} inert={!!sheet} style={{ "--c": c } as JSX.CSSProperties}>
        {v.screen !== "run" && <Top v={v} d={d} />}
        {v.screen === "join" && <Join v={v} d={d} />}
        {v.screen === "joining" && <main class="joining"><p class="phase">{tr("上台中……", "Getting on stage…")}</p></main>}
        {v.screen === "lobby" && <Lobby v={v} d={d} />}
        {v.screen === "calibrating" && <Calibrating v={v} d={d} />}
        {v.screen === "run" && <Run v={v} d={d} />}
        {v.screen === "results" && <After v={v} d={d} />}
        {v.screen === "over" && <Over v={v} d={d} />}
      </div>
      {sheet?.kind === "dance" && <DanceSheet v={v} d={d} id={sheet.id} />}
      {sheet?.kind === "more" && <MoreSheet v={v} d={d} />}
      {sheet?.kind === "person" && <PersonSheet v={v} d={d} id={sheet.id} />}
      {sheet?.kind === "card" && <CardSheet v={v} d={d} />}
      <p class={`toast${v.notice ? " is-on" : ""}`} role="status">{v.notice && whole(v.notice)}</p>
      {v.measure && <p class="sync" ref={set("sync")} />}
      {v.measure && <div class="measure-clock" ref={set("clock")} />}
    </>
  );
}
