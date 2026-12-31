// a pretend YouTube player for the checks: it does what it's told and writes it down
(() => {
  const log = (window.__yt = []);
  class Player {
    constructor(el, o) {
      this.o = o; this.id = o.videoId; this.state = -1; this.vol = 100; this.t = o.playerVars.start || 0;
      const box = document.createElement('div');
      box.className = 'fake-yt';
      box.style.cssText = 'width:100%;height:100%;display:grid;place-items:center;background:linear-gradient(135deg,#1d3557,#e63946);color:#fff;font:700 28px sans-serif';
      box.textContent = 'YouTube ' + o.videoId;
      el.replaceWith(box); this.box = box;
      window.__player = this;
      log.push(['new', o.videoId, JSON.stringify(o.playerVars)]);
      setTimeout(() => { if (window.__ytBad && window.__ytBad.includes(o.videoId)) return o.events.onError({ data: 150 }); o.events.onReady({ target: this }); }, 120);
    }
    // (its clock goes while it plays, as the real one's does)
    _s(n) { if (this.state === 1) this.t = this.getCurrentTime(); this.since = performance.now(); this.state = n; this.o.events.onStateChange({ data: n }); }
    playVideo() { log.push(['play']); setTimeout(() => this._s(1), 60); }
    pauseVideo() { log.push(['pause']); setTimeout(() => this._s(2), 30); }
    setVolume(v) { log.push(['vol', v]); this.vol = v; }
    mute() { log.push(['mute']); } unMute() { log.push(['unmute']); } isMuted() { return false; }
    seekTo(t) { log.push(['seek', t]); this.t = t; this.since = performance.now(); } loadVideoById(v) { const o = typeof v === 'string' ? { videoId: v } : v; log.push(['load', o.videoId, o.startSeconds || 0]); this.t = o.startSeconds || 0; } cueVideoById() {}
    getPlayerState() { return this.state; } getCurrentTime() { return this.t + (this.state === 1 ? (performance.now() - this.since) / 1000 : 0); } getDuration() { return 120; }
    destroy() { log.push(['destroy']); this.box.remove(); }
  }
  window.YT = { Player };
})();
window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady();
