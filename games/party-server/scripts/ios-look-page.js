// Plays a page by itself for scripts/ios-look.mjs: one scene a visit (?look=…). Only pages built with
// LOOK=1 carry it (scripts/build.mjs), never the ones that ship. /party/mark/<name> asks for a picture.
(async () => {
  const scene = new URLSearchParams(location.search).get("look");
  if (!scene) return;
  if (localStorage.getItem("party:lang") !== "zh") {
    localStorage.setItem("party:lang", "zh");
    location.reload();
    return;
  }
  localStorage.setItem("party:best", '{"song-gong-xi-fa-cai":92,"song-apt":60}');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const mark = (name) => fetch(`/party/mark/${encodeURIComponent(name)}`).catch(() => {});
  /** Something to photograph: said, and then nothing moves on for a while. */
  const shoot = async (name) => {
    await wait(400);
    await mark(name);
    await wait(4500);
  };
  const until = async (what, f, ms = 60000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(200)) {
      try {
        if (f()) return true;
      } catch {
        // not yet
      }
    }
    await mark(`never-${what}`);
    return false;
  };
  const $ = (css, d = document) => d.querySelector(css);
  const mine = () => window.partyDebug;

  const scenes = {
    async start() {
      await wait(3000);
      await shoot("phone-0-start");
    },

    // the host's phone, with the TV's page elsewhere
    async host() {
      await wait(1500);
      await shoot("phone-1-join");
      $("form button[type=submit]").click();
      await until("lobby", () => $(".shelves"));
      await wait(1500);
      await shoot("phone-2-lobby");
      $('.pick[data-id="song-gangnam-style"]').scrollIntoView({ block: "center" });
      await shoot("phone-3-songs");
      $('.pick[data-id="song-gangnam-style"]').click();
      await wait(900);
      await shoot("phone-4-sheet");
      history.back();
      await wait(800);
      // a lesson: the second move's feet (the first is only marching), its steps on the TV's floor; then its hands
      mine().act({ type: "START_LEARNING", routineId: "square-easy", mode: "learn" });
      await until("learning", () => mine().state().phase === "learning");
      await wait(2500);
      for (let k = 0; k < 2; k++, await wait(2500)) mine().act({ type: "LESSON", to: "next" });
      await until("feet", () => $(".run-stage").textContent === "只练脚");
      await wait(4500);
      await shoot("phone-4b-feet");
      await until("hands", () => $(".run-stage").textContent === "只练手");
      await wait(4500);
      await shoot("phone-4c-hands");
      mine().act({ type: "BACK_TO_LOBBY" });
      await until("songs-again", () => $(".shelves"));
      mine().act({ type: "START_LEARNING", routineId: "test-short", mode: "dance" });
      await wait(4000);
      await shoot("phone-5-warmup");
      mine().act({ type: "START_DANCING" });
      const moving = setInterval(() => mine().tap(), 500);
      await until("dancing", () => mine().state().phase === "dancing");
      await wait(5000);
      await shoot("phone-6-dance");
      await until("over", () => $(".run-finish") && !$(".run-finish").hidden, 60000);
      mine().act({ type: "FINISH_NOW" });
      await until("results", () => $(".after"));
      clearInterval(moving);
      await wait(2500);
      await shoot("phone-7-results");
      $(".share-btn")?.click();
      await wait(2500);
      await shoot("phone-8-card");
    },

    // one phone by itself: the phone's page is in a frame over the stage; its camera, a pretend one
    async solo() {
      const frame = () => $(".solo-phone")?.contentWindow;
      const d = () => frame().document;
      await until("songs", () => $(".solo-list", d()), 90000);
      await until("stage", () => mine().stage() !== undefined, 90000);
      await wait(5000);
      await mark(`stage-${JSON.stringify(mine().stage()).replace(/[^\w]+/g, "-")}`);
      await shoot("solo-1-songs");
      $('.pick[data-id="song-gangnam-style"]', d()).click();
      await wait(900);
      await shoot("solo-2-sheet");
      $(".sheet-go.is-second", d()).click();
      await wait(1200);
      await shoot("solo-3-camera");
      frame().partyDebug.camera({});
      await wait(7000);
      await shoot("solo-4-ready");
      // (no .solo-ready: YouTube couldn't be had, and it's back at the songs)
      $(".solo-ready .chip", d())?.click();
      await wait(1000);
      // a lesson: the second move's feet
      frame().partyDebug.act({ type: "START_LEARNING", routineId: "square-easy", mode: "learn" });
      await until("learning", () => mine().state().phase === "learning" && mine().run().length);
      await wait(2500);
      for (let k = 0; k < 2; k++, await wait(2500)) frame().partyDebug.act({ type: "LESSON", to: "next" });
      await until("feet", () => {
        const now = mine().run().filter((b) => b.t <= mine().now()).at(-1);
        return now.part === "feet" && !now.ready;
      });
      await wait(1500);
      await shoot("solo-4b-feet");
      frame().partyDebug.act({ type: "BACK_TO_LOBBY" });
      await until("songs-again", () => $(".solo-list", d()));
      await wait(1000);
      frame().partyDebug.camera({ lagMs: 30 });
      frame().partyDebug.act({ type: "START_LEARNING", routineId: "test-short", mode: "dance" });
      await wait(6000);
      await shoot("solo-5-warmup");
      frame().partyDebug.act({ type: "START_DANCING" });
      await until("dancing", () => mine().state().phase === "dancing");
      await wait(5000);
      await shoot("solo-6-dance");
      await until("results", () => $(".is-after", d()), 100000);
      await wait(6500);
      await shoot("solo-7-results");
      frame().partyDebug.camera({ up: "one" });
      await wait(700);
      await mark("solo-8-sign");
      await wait(9000);
      await shoot("solo-9-next");
    },

    // a dance lent to another game (/party/act), by itself: from its title to its last cheer
    async act() {
      await until("title", () => mine().step() === "title");
      await wait(2600);
      await shoot("act-1-title");
      // (nobody here to tap the video, and YouTube won't play in a data centre: the coach's own band)
      [...document.querySelectorAll(".act-btn")].find((b) => b.textContent === "不用原曲")?.click();
      await until("learn", () => mine().step() === "learn", 20000);
      await wait(5000);
      await shoot("act-2-learn");
      [...document.querySelectorAll(".act-btn")].find((b) => b.textContent === "会了，直接跳")?.click();
      await wait(1500);
      [...document.querySelectorAll(".act-btn")].find((b) => b.textContent === "不放原曲，直接跳")?.click();
      await until("dance", () => mine().step() === "dance", 25000);
      await wait(8000);
      await mark(`act-stage-${mine().stage()}-band-${mine().band()}`);
      await shoot("act-3-dance");
      await until("over", () => mine().step() === "over", 60000);
      await wait(600);
      await shoot("act-4-over");
    },

    async moves() {
      await wait(8000);
      await shoot("phone-9-moves");
    },
  };
  try {
    await scenes[scene]();
  } catch (e) {
    await mark(`error-${String(e).slice(0, 90)}`);
  }
  await mark(`done-${scene}`);
})();
