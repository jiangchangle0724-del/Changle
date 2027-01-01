// /party: how to dance tonight. On this device by itself, or on the TV with everyone; whichever this
// device is better at comes first. Someone with a code from a TV has their own way in.
import { render as paint } from "preact";
import { getLang, setLang, tr } from "./common";
import { Hall } from "./hall";
import { cover } from "./phone/pictures";
import { festiveSeason } from "../shared/songs";
import { themeOf } from "../shared/themes";
import { source } from "./track";

/** A phone or a tablet in the hand; else a laptop, or a TV's own browser. */
const hand = matchMedia("(pointer: coarse)").matches;
const season = festiveSeason(new Date().getMonth());
/** The three on the poster: the middle one in front. */
const cast = ["flash-step", season ? "song-gong-xi-fa-cai" : "song-gangnam-style", "song-qi-cai-yang-guang"];
/** Where they came from goes along (links from posters and codes carry it). */
const from = new URLSearchParams(location.search).get("from");
const to = (path: string) => (from ? `${path}?from=${encodeURIComponent(from)}` : path);
source();

/** A line that has to break breaks where one of these ends (the space after it is outside: inside, it's lost). */
const clause = (words: string) => [<span key={words} class="clause">{words.trimEnd()}</span>, words.endsWith(" ") ? " " : ""];

function Start() {
  const t = themeOf(cast[1]!);
  const solo = (
    <a key="solo" class="way is-solo-way" href={to("/party/solo")}>
      <b>{hand ? tr("就用这台手机跳", "Dance with just this phone") : tr("就用这台设备跳", "Dance on this device")}</b>
      <span>{hand ? tr("手机立起来，摄像头给你打分", "Stand it up: its camera scores you") : tr("对着摄像头跳，每一拍都打分", "Dance to its camera: every beat scores")}</span>
    </a>
  );
  const tv = (
    <a key="tv" class="way is-tv-way" href={to("/party/screen")}>
      <b>{tr("投到电视，大家一起跳", "On the TV, with everyone")}</b>
      <span>{tr("这台当舞台，|每个人用手机扫码上台", "This is the stage; |everyone scans in").split("|").map(clause)}</span>
    </a>
  );
  return (
    <div class="start" style={{ "--a": t.a, "--b": t.b, "--n": t.neon } as Record<string, string>}>
      <header class="top">
        <Hall />
        <span class="start-gap" />
        <button type="button" class="chip" onClick={() => (setLang(getLang() === "zh" ? "en" : "zh"), render())}>{getLang() === "zh" ? "EN" : "中文"}</button>
      </header>
      <div class="start-poster" aria-hidden="true">
        {cast.map((id, i) => <img key={id} class={`start-dancer d${i}`} src={cover(id)} alt="" width="480" height="600" />)}
      </div>
      <main class="start-ways">
        <h1>{tr("一起跳", "Dance Along")}</h1>
        <p>{tr("科目三、闪身步、第三套广播体操，|3D 老师一步一步教，|没跳过舞也学得会", "Kemusan, the flash step and 28 songs, |taught step by step by a 3D teacher. |No experience needed").split("|").map(clause)}</p>
        {hand ? [solo, tv] : [tv, solo]}
        <p class="start-more">
          <a href="/party/join">{tr("我有房间码", "I have a room code")}</a>
          <a href="/party/moves">{tr("先练练动作", "Practise the moves")}</a>
        </p>
      </main>
    </div>
  );
}

function render() {
  paint(<Start />, document.getElementById("app")!);
}
setLang(getLang());
render();
