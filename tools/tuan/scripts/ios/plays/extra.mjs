/**
 * From a shop's goods to checkout on an iPhone, by the page between the two (结算前再看看, T249): what goes with the cart, one of
 * them put in, a good's details over it, and the finger from the edge at each, which goes one step back and no further.
 *
 *   bash scripts/ios/hand.sh extra        (in tools/tuan; README, "On an iPhone")
 */
export default async (h) => {
  const { slug } = JSON.parse(process.env.MADE);
  const shop = `/tuan/s/${slug}`, MAC = process.platform === "darwin";
  const count = (css) => h.js(`document.querySelectorAll(${JSON.stringify(css)}).length`);
  const words = (css) => h.js(`document.querySelector(${JSON.stringify(css)})?.textContent ?? ""`);
  /** brought into sight, and left to come to rest: a finger put down while the page still moves under it presses nothing */
  const scrolled = async (css) => {
    await h.js(`(document.querySelector(${JSON.stringify(css)})?.scrollIntoView({ block: "center", behavior: "instant" }), 1)`);
    await h.wait(1500);
  };
  /** pressed, and what it does has come. Not felt (it happens on a slow Mac), it's pressed once more, as anyone would; said, so that it's seen when it does */
  const press = async (css, came, what, ...how) => {
    await h.tap(css, ...how);
    if (!(await h.until(came, 6000))) {
      h.say(`(not felt: ${css}, once more)`);
      await h.tap(css, ...how);
    }
    h.check(await h.until(came, 15000), what);
  };
  /**
   * a finger from the very edge of the glass on the left: one step back, as the phone does it (elsewhere the page is only told
   * of one). Which way of lifting it Safari takes for going, and not for changing one's mind, is found out on the first
   */
  const ways = [[2000, 0.15], [1000, 0.3], [1500, 0.02], [500, 0.5], [3000, 0]];
  const edge = async (name, went, what) => {
    for (const [speed, end] of MAC ? [...ways] : [[0, 0]]) {
      if (MAC) await h.glass({ do: "pull", x: 0, y: 367, tx: 390, ty: 367, s: 0.05, speed, end });
      else await h.js("(history.back(), 1)");
      if (await h.until(went, 4000)) {
        if (MAC) ways.splice(0, ways.length, [speed, end]), h.say(`(a finger at ${speed}, held ${end})`);
        break;
      }
    }
    await h.wait(1500);
    await h.shot(name);
    h.check(await h.js(went), what);
  };
  await h.open(shop);
  await h.js(`(localStorage.setItem("tuan.lang", "zh"), location.reload(), 1)`).catch(() => {});
  h.check(await h.seen(".good-buy .add", 30000), "the shop's goods are here");
  await scrolled(".good-buy .add");
  const GO = ".dock a.btn-primary", there = (css) => `!!document.querySelector(${JSON.stringify(css)})`;
  await press(".good-buy .add", there(GO), "one in the cart, and the way to checkout is at the foot");
  await h.wait(2500);
  await h.shot("shop");
  await press(GO, there(".extra-goods"), "what goes with it comes before checkout");
  await h.wait(1500);
  await h.shot("before-checkout");
  h.check((await words(".extra-goods + .dock .btn")) === "不用了，去结算", "with the way on at its foot");

  await press(".extra-goods .add", `document.querySelector(".extra-goods .pic-n")?.textContent === "1"`, "one tap puts one in");
  h.check(/^去结算 · \$/.test(await words(".extra-goods + .dock .btn")), "and the way on says what it comes to");
  await h.shot("one-in");

  await press(".extra-goods .good", there(".sheet"), "a good's details open over it", 1, [0, -0.3]);
  await h.wait(1500);
  await h.shot("details");
  await edge("details-edge", `!${there(".sheet")} && ${there(".extra-goods")}`, "a finger from the edge puts the details away, and no more");

  await press(".extra-goods + .dock .btn", `${there("form.page")} && !${there(".extra-goods")}`, "on from it is checkout");
  await h.wait(1500);
  await h.shot("checkout");
  await edge("checkout-edge", `location.pathname === ${JSON.stringify(shop)} && ${there(".shop-head h1")}`, "a finger from the edge there is the shop, and not the page between");

  await press(GO, there("form.page"), "and from the shop again it's straight to checkout");
  h.check((await count(".extra-goods")) === 0, "asked once a cart");
  await h.shot("checkout-again");
  const errors = await h.errors().catch(() => []);
  h.check(!errors.length, `no errors (${JSON.stringify(errors)})`);
};
