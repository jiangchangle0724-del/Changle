/*
 * The wish jar's server, played in the page (scripts/ios_scenes.mjs puts this first in the runner's copy
 * of the built site, never the one that ships): the simulator can't ask the real one. A jar of made-up
 * wishes, a vote, and a wish of one's own.
 */
(() => {
  // (first thing on the page, before the app asks for anything; the other scripts of this folder come after it, this one too)
  if (!sessionStorage.getItem("ios.wishes") || window.iosWishes) return;
  window.iosWishes = true;
  const now = Date.now();
  const words = [
    ["海龟汤：只能问「是」或「不是」", "Strange stories, yes-or-no questions only"],
    ["比手画脚", "Charades"],
    ["传话走样，戴着耳机传", "Whispers, with headphones on"],
    ["烫手词语：接不上词，它就在你手里响", "Hot-potato words"],
    ["掼蛋", "Guandan"],
    ["半小时破案，每人一个角色", "A mystery in half an hour"],
    ["接着唱", "Sing on"],
    ["手机当球拍打乒乓", "Ping-pong with your phone as the bat"],
    ["拼车：谁坐哪一辆", "Carpool"],
    ["一起点菜", "Order together"],
    ["今晚的相册", "Tonight's album"],
    ["下雨天带孩子去哪玩", "Where to go when it rains"],
  ];
  const list = words.map(([zh, en], i) => ({ id: i + 8, text: zh, zh, en, desc: "", rules: "", kind: i < 8 ? "game" : "feature", paper: i % 7, name: "", house: true, votes: [6, 2, 0, 9, 14, 3, 1, 5, 2, 0, 4, 1][i], status: "new", at: now - i * 60_000, voted: false, mine: false }));
  const answer = (json) => new Response(JSON.stringify(json), { status: 200, headers: { "Content-Type": "application/json" } });
  const real = window.fetch.bind(window);
  window.fetch = async (url, o = {}) => {
    const m = /\/api\/wishes(?:\/(\d+)\/vote)?(?:\?|$)/.exec(String(url?.url ?? url));
    if (!m) return real(url, o);
    const body = o.body ? JSON.parse(o.body) : {};
    if (m[1]) {
      const w = list.find((x) => x.id === Number(m[1]));
      w.votes += body.up ? 1 : -1;
      w.voted = body.up;
      return answer({ votes: w.votes, voted: w.voted });
    }
    if (o.method === "POST" || o.body) {
      const wish = { ...list[0], id: 99, text: body.text, zh: undefined, en: undefined, paper: body.paper, house: undefined, votes: 1, voted: true, mine: true, at: Date.now() };
      list.unshift(wish);
      return answer({ wish });
    }
    return answer({ wishes: list });
  };
})();
