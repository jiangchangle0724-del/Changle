// What a page says of its own trouble (client oops.ts): which page, on what, and never whose room or whose fault.
import assert from "node:assert/strict";
import test from "node:test";
import { browserOf, pageOf, told } from "../src/client/oops";

const HERE = "https://changle.ca";
const broken = (stack: string, message = "x is undefined") => Object.assign(new TypeError(message), { stack });

test("the page is said without the room's code", () => {
  assert.equal(pageOf("/hide/r/4821"), "g/hide-in-the-crowd/room");
  assert.equal(pageOf("/hide/tv/4821"), "g/hide-in-the-crowd/tv");
  assert.equal(pageOf("/hide/practice"), "g/hide-in-the-crowd/practice");
  // (what the back office takes: site/worker/oops.ts)
  for (const path of ["/hide/r/4821", "/hide/tv/4821", "/hide/practice", "/hide/credits", "/hide/"]) assert.match(pageOf(path), /^[a-z0-9/-]{1,60}$/);
});

test("the browser is said by its family and its year, in the back office's own letters", () => {
  assert.equal(browserOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"), "iOS 18 Safari 18");
  assert.equal(browserOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003237)"), "iOS 18 WeChat 8");
  assert.equal(browserOf("Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36"), "Android 15 Chrome 140");
  assert.match(browserOf(""), /^[\w .?]{1,40}$/);
});

test("an error in the game's own code is told with its own lines; an extension's, no signal, a sound not allowed yet aren't", () => {
  const own = broken(`TypeError: x is undefined\n    at a (${HERE}/hide/parts/Arena3D-FTHLIALL.js:1:2345)\n    at b (chrome-extension://abc/x.js:1:1)\n    at c (${HERE}/hide/app.js:3:99)`);
  assert.deepEqual(told("error", own, "", HERE), { m: "TypeError: x is undefined", s: "at a (/hide/parts/Arena3D-FTHLIALL.js:1:2345)\nat c (/hide/app.js:3:99)" });
  // (Safari's way of writing one; and an error with no stack, by where it was)
  assert.equal(told("promise", broken(`a@${HERE}/hide/app.js:1:2\n[native code]`), "", HERE)?.s, `a@/hide/app.js:1:2`);
  assert.equal(told("error", "Script broke", `${HERE}/hide/app.js:1:2`, HERE)?.s, "/hide/app.js:1:2");
  assert.equal(told("error", broken("TypeError: y\n    at b (chrome-extension://abc/x.js:1:1)"), "", HERE), null);
  assert.equal(told("promise", broken(own.stack!, "Failed to fetch"), "", HERE), null);
  assert.equal(told("promise", undefined, "", HERE), null);
  assert.deepEqual(told("webgl", "the 3D picture was lost", "", HERE), { m: "the 3D picture was lost", s: "" });
});
