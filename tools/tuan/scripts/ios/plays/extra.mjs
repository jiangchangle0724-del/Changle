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
  const scrolled = (css) => h.js(`(document.querySelector(${JSON.stringify(css)})?.scrollIntoView({ block: "center", behavior: "instant" }), 1)`);
  /** a finger from the left edge: one step back, as the phone does it (elsewhere the page is only told of one) */
  const edge = async (name) => {
    if (MAC) await h.glass({ do: "pull", x: 2, y: 420, tx: 340, ty: 425, s: 0.02, speed: 900, end: 0 });
    else await h.js("(history.back(), 1)");
    await h.wait(3500);
    await h.shot(name);
  };
  await h.open(shop);
  await h.js(`(localStorage.setItem("tuan.lang", "zh"), location.reload(), 1)`).catch(() => {});
  h.check(await h.seen(".good-buy .add", 30000), "the shop's goods are here");
  await h.wait(1500);
  const go = async () => {
    h.check(await h.seen(".dock a.btn-primary", 15000), "the way to checkout is at the foot");
    await h.tap(".dock a.btn-primary");
  };

  await scrolled(".good-buy .add");
  await h.tap(".good-buy .add");
  await h.wait(2500);
  await h.shot("shop");
  await go();
  h.check(await h.seen(".extra-goods", 15000), "what goes with it comes before checkout");
  await h.wait(1500);
  await h.shot("before-checkout");
  h.check((await words(".extra-goods + .dock .btn")) === "不用了，去结算", "with the way on at its foot");

  await h.tap(".extra-goods .add");
  h.check(await h.until(`document.querySelector(".extra-goods .pic-n")?.textContent === "1"`, 8000), "one tap puts one in");
  h.check(/^去结算 · \$/.test(await words(".extra-goods + .dock .btn")), "and the way on says what it comes to");
  await h.shot("one-in");

  await h.tap(".extra-goods .good", 1, [0, -0.3]);
  h.check(await h.seen(".sheet", 15000), "a good's details open over it");
  await h.wait(1500);
  await h.shot("details");
  await edge("details-edge");
  h.check((await count(".sheet")) === 0 && (await count(".extra-goods")) === 1, "a finger from the edge puts the details away, and no more");

  await h.tap(".extra-goods + .dock .btn");
  h.check(await h.until(`!!document.querySelector("form.page") && !document.querySelector(".extra-goods")`, 15000), "on from it is checkout");
  await h.wait(1500);
  await h.shot("checkout");
  await edge("checkout-edge");
  h.check(await h.until(`location.pathname === ${JSON.stringify(shop)} && !!document.querySelector(".shop-head h1")`, 8000), "a finger from the edge there is the shop, and not the page between");

  await go();
  h.check(await h.until(`!!document.querySelector("form.page")`, 15000), "and from the shop again it's straight to checkout");
  h.check((await count(".extra-goods")) === 0, "asked once a cart");
  await h.shot("checkout-again");
  const errors = await h.errors().catch(() => []);
  h.check(!errors.length, `no errors (${JSON.stringify(errors)})`);
};
