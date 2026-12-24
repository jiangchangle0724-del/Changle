// A whole table inside the page: the rooms server's own rules (shared/engine/room.ts) behind a WebSocket that never
// leaves it, so a big screen or a phone can be filmed with its clock held (tape.py), and told what to play:
//   await __table.ready; __table.sit([{id, name, c, h}]); __table.play("love-rainy-umbrella", ["p1", "p2"]); __table.g("p0", "cue", {...})
(() => {
  const Real = window.WebSocket;
  const lines = new Set();
  let eng = null, id = 0, DRAMA = null, READS = null;
  class Line extends EventTarget {
    constructor() {
      super();
      this.readyState = 0; this.bufferedAmount = 0; this.binaryType = "arraybuffer"; this.pid = ""; this.screen = false;
      void table.ready.then(() => { this.readyState = 1; this.tell("open", new Event("open")); });
    }
    tell(kind, e) { this.dispatchEvent(e); this["on" + kind]?.(e); }
    hear(m) { if (this.readyState === 1) this.tell("message", new MessageEvent("message", { data: typeof m === "string" ? m : JSON.stringify(m) })); }
    close() { if (this.readyState === 3) return; this.readyState = 3; lines.delete(this); this.tell("close", new CloseEvent("close", { code: 1000 })); }
    send(raw) {
      if (raw === "?") return this.hear("!");
      if (typeof raw !== "string") return;
      const m = JSON.parse(raw);
      if (m.t === "ping") return this.hear({ t: "pong", c: m.c, s: Date.now() });
      if (m.t === "hello") {
        const err = m.screen ? eng.screenHello(m.pid, !!m.create, m.game) : eng.hello(m.pid, m.name, !!m.create, null, m.look);
        if (err) { eng.flush(); return this.hear({ t: "error", code: err }); }
        this.pid = m.pid; this.screen = !!m.screen; lines.add(this);
        eng.setScreens([...lines].filter((l) => l.screen).length);
        commit();
        return this.hear({ t: "strokes", list: [] });
      }
      if (m.t === "act") { this.screen ? m.a?.a === "g" && eng.screenAct(this.pid, m.a.g) : eng.act(this.pid, m.a); commit(); }
    }
  }
  Object.assign(Line, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  Object.assign(Line.prototype, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  window.WebSocket = new Proxy(Real, { construct: (R, [url, p]) => (/\/room\/[A-Z0-9]+\/ws/.test(String(url)) ? new Line() : new R(url, p)) });
  const commit = () => {
    const out = eng.flush(), now = Date.now();
    if (out.changed || out.light) for (const l of [...lines]) l.hear({ t: "room", room: eng.view(l.pid), now });
    for (const e of out.events) for (const l of [...lines]) l.hear({ t: "event", e, now });
    clearTimeout(id);
    const at = eng.nextAlarm();
    if (at) id = setTimeout(() => { eng.due(); commit(); }, Math.max(20, at - Date.now()));
  };
  const table = (window.__table = {
    ready: null,
    get eng() { return eng; },
    get s() { return eng.d.game?.s; },
    sit(people) { for (const p of people) eng.hello(p.id, p.name, p === people[0], null, { c: p.c, h: p.h }); commit(); },
    act(pid, a) { eng.act(pid, a); commit(); },
    g(pid, x, rest = {}) { eng.act(pid, { a: "g", g: { x, ...rest } }); commit(); },
    /** Deal this very story to these people (the others watch). */
    play(story, on, config = {}) {
      const reading = READS.findIndex((x) => x.id === story);
      const host = eng.d.seats[0].id, mode = reading >= 0 ? "read" : story.startsWith("classic-") ? "classic" : "show";
      if (eng.d.game?.id !== "drama") eng.act(host, { a: "start", game: "drama" });
      this.g(host, "config", { mode, diff: "starter", ...config });
      for (const q of eng.d.seats) this.g(q.id, "want", { want: on.includes(q.id) ? "act" : "watch" });
      const s = this.s;
      if (mode === "show") s.used = DRAMA.SCENES.map((x) => x.id).filter((x) => x !== story);
      else s.used = [...(s.used ?? [])];
      this.g(host, "start");
      if (mode === "read") { s.read = reading; commit(); }
      return s.phase;
    },
    /** 朗读: the reader is on this line now (from 0). */
    read(line) { this.g(this.s.cast[0], "cue", { at: this.s.cue, to: line }); return this.s.cue; },
    /** 跟读: the next line. */
    next() { this.g(eng.d.seats[0].id, "cue", { at: this.s.cue }); return this.s.cue; },
    /** The cards are read: up goes the curtain. */
    action() { for (const q of [...this.s.cast]) this.g(q, "ready"); return this.s.phase; },
    commit,
  });
  table.ready = (async () => {
    const [{ RoomEngine, freshRoom }, data, reads] = await Promise.all([import("/src/shared/engine/room.ts"), import("/src/data/drama.ts"), import("/src/data/dramaReadings.ts")]);
    DRAMA = data;
    READS = reads.READINGS;
    eng = new RoomEngine(freshRoom("QWEN", Date.now()), { now: () => Date.now(), rand: () => Math.random(), anyDay: true });
  })();
})();
