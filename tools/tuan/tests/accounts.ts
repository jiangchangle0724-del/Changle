// The changle.ca accounts the tests sign in with. The rooms server isn't part of this tool, so the
// tests run a stand-in for it (tests/rooms/worker.ts) that knows these sessions and nothing else.

/** A session, as the site keeps one on a phone: what a page sends as "Authorization: Bearer …". */
export const SESSION = {
  /** the site's owner */
  owner: "test-session-owner-0000000",
  /** the owner again, on a phone his key hasn't opened */
  ownerLocked: "test-session-owner-locked0",
  /** runs the test shop */
  leader: "test-session-leader-000000",
  /** has an account, runs nothing */
  visitor: "test-session-visitor-00000",
  /** have accounts, run nothing: shops add them as helpers (店员账号); the second also asks for a shop of its own */
  helper: "test-session-helper-000000",
  helper2: "test-session-helper2-00000",
  /** have accounts, run nothing: each asks to open a shop, once (an account asks for one shop; the tests share a database) */
  asker1: "test-session-asker1-000000",
  asker2: "test-session-asker2-000000",
  asker3: "test-session-asker3-000000",
  asker4: "test-session-asker4-000000",
  asker5: "test-session-asker5-000000",
  asker6: "test-session-asker6-000000",
  /** the phone-in-a-browser tests: one for each browser, which share a database too */
  askerChromium: "test-session-asker-chromium",
  askerWebkit: "test-session-asker-webkit00",
  /** helpers at someone else's shop who ask for a shop of their own (T29 B25): one for each browser */
  helpAskChromium: "test-session-helpask-chromium",
  helpAskWebkit: "test-session-helpask-webkit0",
  /** ask for a hall, and set it up while they wait (T106): one for each browser */
  hallAskChromium: "test-session-hallask-chromium",
  hallAskWebkit: "test-session-hallask-webkit0",
  /** ask for a cake shop, and get it ready while they wait (T108): one for each browser */
  cakeAskChromium: "test-session-cakeask-chromium",
  cakeAskWebkit: "test-session-cakeask-webkit0",
  /** take a shop that was got ready for them (T122): one for each browser */
  takerChromium: "test-session-taker-chromium",
  takerWebkit: "test-session-taker-webkit00",
  /** 卖出第一单: each runs one shop of its own, made by the phone-in-a-browser test of each browser */
  firstChromium: "test-session-first-chromium",
  firstWebkit: "test-session-first-webkit00",
  /** a changle.ca member (会员), who runs a shop */
  member: "test-session-member-000000",
  /** one account, before and after it moved to another email; and whoever signed up with the one it left (tests/whose.test.ts) */
  moving: "test-session-moving-000000",
  moved: "test-session-moved-0000000",
  nextOne: "test-session-nextone-00000",
  /** a session the rooms server has never heard of */
  nobody: "test-session-nobody-000000",
  /** the rooms server can't answer for this one (503) */
  down: "test-session-down-00000000",
} as const;

export const ACCOUNTS: Record<string, { id: string; name: string; email: string; master: boolean; owner?: boolean; member?: { until: number } | null } | "down"> = {
  [SESSION.owner]: { id: "uowner01", name: "Steve", email: "owner@example.com", master: true, owner: true },
  [SESSION.ownerLocked]: { id: "uowner01", name: "Steve", email: "owner@example.com", master: false, owner: true },
  [SESSION.leader]: { id: "uleader1", name: "团长", email: "leader@example.com", master: false },
  [SESSION.member]: { id: "umember1", name: "小唐", email: "member@example.com", master: false, member: { until: 4_102_444_800_000 } },
  [SESSION.visitor]: { id: "uvisit01", name: "路人", email: "visitor@example.com", master: false },
  [SESSION.moving]: { id: "umoving1", name: "小林", email: "moving@example.com", master: false },
  [SESSION.moved]: { id: "umoving1", name: "小林", email: "moved@example.com", master: false },
  [SESSION.nextOne]: { id: "unextone", name: "后来的人", email: "moving@example.com", master: false },
  [SESSION.helper]: { id: "uhelper1", name: "小陈", email: "helper@example.com", master: false },
  [SESSION.helper2]: { id: "uhelper2", name: "小周", email: "helper2@example.com", master: false },
  ...Object.fromEntries(
    (["asker1", "asker2", "asker3", "asker4", "asker5", "asker6", "askerChromium", "askerWebkit", "helpAskChromium", "helpAskWebkit", "hallAskChromium", "hallAskWebkit", "cakeAskChromium", "cakeAskWebkit", "takerChromium", "takerWebkit", "firstChromium", "firstWebkit"] as const).map((name) => [SESSION[name], { id: `u${name}`, name: `店主 ${name.slice(5)}`, email: `${name.toLowerCase()}@example.com`, master: false }]),
  ),
  [SESSION.down]: "down",
};
