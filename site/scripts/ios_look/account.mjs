/**
 * What 「我的」, a chat and signing up ask the rooms server, answered for the iPhone simulator with made-up
 * people (scripts/ios_scenes.mjs puts the answers in the page's own fetch: there is no server beside it).
 */
const toy = (o) => ({ v: 2, skin: 1, hair: "crop", hairColor: 1, eye: "dot", iris: 0, brow: "soft", mouth: "smile", cheek: "blush", beard: "none", wear: "tee", color: 2, top: "none", topColor: -1, specs: "none", frame: 0, move: "wave", ...o });
const person = (n, name, ac, t, more = {}) => ({ id: `u${String(n).repeat(12)}`, name, ac, av: 1, fg: 1000001, city: "", gender: "private", bio: "", handle: `DEMO${n}${n}`, since: 0, figure: true, ...(t ? { toy: toy(t) } : {}), ...more });

const MINE = person(1, "常乐", 5, { skin: 2, hair: "messy", hairColor: 0, eye: "oval", wear: "varsity", color: 4 }, { city: "Vancouver", bio: "周末在 Burnaby 组局" });
const FRIENDS = [
  person(2, "小美", 0, { eye: "lash", mouth: "tongue", wear: "tang", top: "tophat", topColor: 7, move: "cheer" }),
  person(3, "Leo", 7, { skin: 4, hair: "none", wear: "hoodie", color: 6, beard: "beard", specs: "round" }),
  person(4, "阿May", 2, { hair: "bun", hairColor: 3, wear: "dress", color: 1, move: "heart" }),
];
const self = { ...MINE, email: "changle@example.test", phone: "", admin: false, face: "toy", hasFigure: false, draws: false, choices: null, perks: [], age: "25-34", birthday: "", birthdayGift: null, member: null, emailPending: null, deletePending: null, deleteWaits: false };

const HOUR = 3600_000;
const last = Date.now() - 14 * HOUR;
const played = ["king", "dice", "truth", "rogue"].map((game, i) => ({ id: 40 - i, game, mode: "online", room: "BB22", players: ["常乐", "小美", "Leo", "阿May", "小王"], drinks: i, minutes: 14, at: last - i * 1200_000 }));
const earlier = ["tune", "wheel", "king"].map((game, i) => ({ id: 30 - i, game, mode: "solo", room: "", players: ["常乐", "小美", "大刘"], drinks: 0, minutes: 11, at: last - 72 * HOUR - i * 1200_000 }));
const history = [...played, ...earlier];
const withWho = Object.fromEntries(played.map((r) => [r.id, FRIENDS.map((f) => f.id)]));
const said = (id, from, body, minutes) => ({ id, from: from.id, body, at: Date.now() - minutes * 60_000, read: true });

/** by path (and method, where that matters) */
export const ANSWERS = {
  "/me": { user: self },
  "/me/member": { standing: { member: null, master: false, left: { ai: 3 } } },
  "/me/history": { history, stats: { games: history.length, drinks: 6, favorite: "king", friends: 3 }, games: { king: 5, dice: 4, truth: 3, rogue: 4, tune: 1, wheel: 3, drama: 2 }, with: withWho, people: Object.fromEntries(FRIENDS.map((f) => [f.id, f])) },
  "/me/faces": { toy: null, anime: null },
  "/friends": { friends: FRIENDS.map((f, i) => ({ ...f, last: i ? null : said(3, f, "来！我带两瓶酒", 9), unread: i ? 0 : 1 })), incoming: [], outgoing: [], blocked: [] },
  "/friends/met": { people: [{ ...person(5, "Kevin Zhang", 3, { hair: "sidepart", wear: "suit" }), relation: "none", at: last, n: 3 }] },
  [`/users/${FRIENDS[0].id}`]: { user: FRIENDS[0], relation: "friends", stats: { games: 21, drinks: 9, favorite: "tune", friends: 6 }, shared: 4 },
  [`/chat/${FRIENDS[0].id}`]: { messages: [said(1, MINE, "今晚来玩吗？十点见", 14), said(2, FRIENDS[0], "来！我带两瓶酒", 9)] },
  [`POST /chat/${FRIENDS[0].id}`]: { message: said(3, MINE, "[toy:cheers:2004001000000200]", 0) }, // (干杯, as shared/toy.ts writes it)
  "/auth/code": { sent: true, ask: "a", dev: "123456" },
  "/auth/verify": { ticket: "ticket-for-the-iphone-simulator" },
  "/doors": { eat: false, go: false, tuan: false },
  "/status": { paused: false },
  "/copy": {},
};

const signedIn = { "changle.session": "a-session-for-the-iphone-simulator" };
const shown = { api: true, players: 0 };
const mine = { ...shown, raw: { ...signedIn, "changle.me": JSON.stringify(self) } };
const chat = `/chat/${FRIENDS[0].id}`;

export const SCENES = [
  { name: "toy-maker", path: "/me/toy", players: 0, steps: [["wait", 3500], ["click", ".toy-dice"], ["wait", 2200], ["click", ".toy-maker [role=tab]", 2], ["wait", 2200], ["click", ".toy-pick", 4], ["wait", 1600], ["click", ".toy-pick", 9], ["wait", 1600], ["click", ".toy-maker [role=tab]", 4], ["wait", 2200], ["click", ".toy-pick", 3], ["wait", 800], ["fps", "maker"], ["report"]], seconds: 28, film: true },
  { ...mine, name: "me-film", path: "/me", steps: [["wait", 6000], ["fps", "my page"], ["report"]], seconds: 13, film: true },
  { ...mine, name: "me-card", path: "/me", steps: [["wait", 3500], ["click", ".hero-foot .two button", 0]], seconds: 12 },
  { ...mine, name: "me-photo", path: "/me", steps: [["wait", 2500], ["click", ".night", 0], ["wait", 900], ["click", "dialog[open] .ui-sheet-footer button", 0], ["click", "img.card-pic", 0, "look"], ["wait", 800], ["report"]], seconds: 18 },
  { ...mine, name: "me-edit", path: "/me", steps: [["wait", 2500], ["click", ".home-head-right button", 0]], seconds: 8 },
  { ...mine, name: "chat-stickers", path: chat, steps: [["wait", 1200], ["click", ".chat-mini", 0], ["wait", 5000], ["click", ".tray-pick", 2], ["wait", 2500], ["fps", "a sticker"], ["report"]], seconds: 16, film: true },
  { ...shown, name: "signin", path: "/signin?next=/eat/", seconds: 7 },
  { ...shown, name: "signup", path: "/signin?next=/eat/", steps: [["type", "#si-email", "you@example.test"], ["click", ".signin button[type=submit]", 0], ["wait", 900], ["click", ".signin button[type=submit]", 0], ["wait", 900], ["type", "#su-name", "常乐"], ["click", ".signup .chip", 1]], seconds: 10 },
];

/** in the page, before anything of the site's runs */
export const stub = `(() => {
  const api = JSON.parse(sessionStorage.getItem("ios.api") ?? "null");
  if (!api) return;
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : (input.url ?? String(input)), location.href);
    if (url.host !== "rooms.changle.ca") return real(input, init);
    const path = url.pathname.replace(/^\\/api/, "");
    const answer = api[(init?.method ?? "GET") + " " + path] ?? api[path];
    return new Response(JSON.stringify(answer ?? { error: "none" }), { status: answer === undefined ? 404 : 200, headers: { "Content-Type": "application/json" } });
  };
})();
`;
