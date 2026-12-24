// A round's 3D picture goes when the round does. What's shared with the next one (the people, and what three.js shares by
// itself) would keep every canvas there has been, and the page around it, if one thing were forgotten
// (src/client/ui/letGo.ts): on an iPhone, until there's no memory left. Chromium only, which can be asked what's alive.
import { expect } from "@playwright/test";
import { noErrors, phone, test } from "./helpers";

// (3D without a graphics chip)
test.use({ launchOptions: { ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

test("round after round by yourself, no picture of one that's over stays behind", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium says what's still alive");
  const me = await phone(browser, "Mia");
  const asked = await me.context().newCDPSession(me);
  /** how many of a kind the page still holds on to, once its garbage is out */
  const alive = async (kind: string): Promise<number> => {
    await asked.send("HeapProfiler.collectGarbage");
    const { result } = await asked.send("Runtime.evaluate", { expression: `${kind}.prototype` });
    const { objects } = await asked.send("Runtime.queryObjects", { prototypeObjectId: result.objectId! });
    const { result: count } = await asked.send("Runtime.callFunctionOn", { objectId: objects.objectId!, functionDeclaration: "function () { return this.length; }", returnByValue: true });
    await asked.send("Runtime.releaseObject", { objectId: objects.objectId! });
    return count.value as number;
  };
  await me.goto("/hide/practice");
  await me.getByRole("tab", { name: "自由玩" }).tap();
  // (the seawall and the night market: between them, every kind of thing there is)
  for (const place of [0, 3]) {
    await me.locator(".pick-options .arena-option").nth(place).tap();
    await expect(me.locator(".arena--3d canvas")).toBeVisible();
    // (drawn, with its people in it)
    await expect(me.locator(".arena__cover")).toHaveClass(/is-gone/, { timeout: 60_000 });
    expect(await alive("WebGL2RenderingContext")).toBe(1);
    await me.goBack();
    await expect(me.locator(".practice-pick")).toBeVisible();
  }
  await expect.poll(() => alive("WebGL2RenderingContext")).toBe(0);
  noErrors(me);
});
