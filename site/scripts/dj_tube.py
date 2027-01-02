"""打碟 · DJ Booth: YouTube's player, standing in, for the checks where a whole song plays (dj_party_check.py, dj_night.py,
dj_midnight_check.py), and the room's deck as a page has it."""
import os, sys

sys.path.insert(0, os.path.dirname(__file__))
from party_test import view  # noqa: E402

# YouTube's IFrame API, standing in: a player that loads, buffers a video's start the first time,
# plays an ad first (__ytConf.ads), errors on a video it won't play (__ytConf.bad), and with
# __ytConf.sound false wants a tap on the video before it plays with sound (muted is fine);
# __ytConf.wordMs: how late its words come (the real one's are messages from another page);
# __ytConf.slowMs: how long a slow line takes to bring a video before anything is seen of it
FAKE_YT = r"""(() => {
const C = (window.__ytConf = Object.assign({ readyMs: 500, bufferMs: 900, againMs: 180, lateMs: 250, wordMs: 0, ads: {}, bad: {}, sound: true }, window.__ytConf || {}));
window.YT = { Player: function (el, o) {
  const f = document.createElement('iframe'); f.className = 'fake-yt'; f.title = 'YouTube';
  f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#14223a';
  el.replaceWith(f);
  const ev = o.events || {};
  const S = (window.__yt = { video: o.videoId, state: -1, t: 0, muted: false, activated: false, loaded: {}, adLeft: Object.assign({}, C.ads), heard: [], log: [] });
  let tick = 0, pend = 0, last = 0;
  const note = (k, x) => S.log.push([Math.round(performance.now()), k, x]);
  let told = -1;
  const set = (st) => {
    if (S.state === st) return;
    S.state = st; note('state', st);
    const tell = () => { told = st; if (ev.onStateChange) ev.onStateChange({ data: st }); };
    if (C.wordMs) setTimeout(tell, C.wordMs); else tell();
  };
  const halt = () => { clearInterval(tick); tick = 0; clearTimeout(pend); pend = 0; };
  const inAd = () => S.adLeft[S.video] > 0;
  const heard = () => { const sp = window.__fakeDj && window.__fakeDj.speaker; S.heard.push({ video: S.video, at: performance.now(), ctx: sp ? sp.heardTime() : null }); note('heard', S.video); };
  const run = () => {
    last = performance.now();
    tick = setInterval(() => {
      const now = performance.now(); const dt = (now - last) / 1000; last = now;
      if (inAd()) { S.adLeft[S.video] -= dt * 1000; if (!inAd()) { note('ad over', S.video); if (!S.muted) heard(); } return; }
      S.t += dt;
    }, 20);
  };
  const play = (byUser) => {
    if (C.bad[S.video]) { setTimeout(() => ev.onError && ev.onError({ data: C.bad[S.video] }), 150); return; }
    if (!S.muted && !C.sound && !S.activated && !byUser) { note('blocked', S.video); if (ev.onAutoplayBlocked) ev.onAutoplayBlocked(); return; }
    if (byUser) S.activated = true;
    if (S.state === 1) return;
    halt(); set(3);
    pend = setTimeout(() => {
      pend = 0; S.loaded[S.video] = true;
      // (its sound came on while it was getting going, with no tap: the browser won't have it)
      if (!S.muted && !C.sound && !S.activated) { set(2); note('paused by the browser', S.video); return; }
      set(1); if (!S.muted && !inAd()) heard(); run();
    }, S.loaded[S.video] ? C.againMs : C.bufferMs);
  };
  this.playVideo = () => { note('playVideo', S.muted ? 'muted' : 'sound'); play(false); };
  // (YouTube's words: paused after this whatever it was doing, a cover too; and one sent to a place plays from there, unless it was
  // paused, a cover too. Where the browser won't have that it's a stopped, black picture)
  this.pauseVideo = () => { note('pauseVideo', ''); halt(); if ([1, 3, 5].includes(S.state)) set(2); };
  this.seekTo = (s) => { note('seekTo', s); S.t = s; if (S.state === 5) { play(false); if (S.state === 5) set(2); } };
  this.mute = () => { S.muted = true; };
  this.unMute = () => {
    if (!S.muted) return;
    S.muted = false;
    // like Safari: a video playing muted pauses when its sound comes on with no tap
    if (S.state === 1 && !C.sound && !S.activated) { halt(); set(2); note('paused by the browser', S.video); return; }
    if (S.state === 1 && !inAd()) heard();
  };
  this.isMuted = () => S.muted;
  this.setVolume = () => {};
  this.cueVideoById = (id, start) => { halt(); note('cue', id); S.video = id; S.t = start || 0; set(-1); setTimeout(() => set(5), 80); };
  // (what it says comes late, as the real one's messages do: for a moment it's still the video before's)
  let late = null;
  const said = () => (late && performance.now() < late.till ? late : { state: told, t: inAd() ? 0 : S.t, video: S.video });
  this.loadVideoById = (id) => { late = { ...said(), till: performance.now() + C.lateMs }; note('load', id); if (C.slowMs) { halt(); S.video = id; S.t = 0; set(-1); pend = setTimeout(() => play(false), C.slowMs); return; } this.cueVideoById(id); setTimeout(() => play(false), 100); };
  this.getPlayerState = () => said().state;
  this.getCurrentTime = () => said().t;
  this.getVideoUrl = () => 'https://www.youtube.com/watch?v=' + said().video;
  this.getDuration = () => (inAd() || S.state < 0 ? 0 : C.length || 269);
  this.destroy = () => { halt(); f.remove(); window.__yt = null; };
  S.end = () => { halt(); set(0); };
  S.userTap = () => play(true);
  // a click on a video that plays: paused, by nobody here
  S.userPause = () => { note('paused by hand', S.video); halt(); set(2); };
  // the browser itself plays one on that it had stopped (an iPhone or iPad, a call that ended)
  S.osPlay = () => { note('played on by the browser', S.video); play(true); };
  const me = this;
  setTimeout(() => ev.onReady && ev.onReady({ target: me }), C.readyMs);
} };
if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady();
})();"""


def deck(pg):
    return (view(pg) or {}).get("deck") or {}

