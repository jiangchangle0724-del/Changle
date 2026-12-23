// The cookie that gives a phone its key back (src/server/phone.ts): what is read from one, and where it goes.
import assert from "node:assert/strict";
import test from "node:test";
import { KEY_COOKIE, keptKey, withKey } from "../src/server/phone";

const KEY = "AbC-_".repeat(8) + "xyz";
const asks = (cookie?: string, at = "https://changle.ca/when/api/e/abcd2345") => new Request(at, { headers: cookie === undefined ? {} : { cookie } });

test("only a key is read from it, wherever it stands among the others", () => {
  assert.equal(KEY.length, 43);
  assert.equal(keptKey(asks()), null);
  assert.equal(keptKey(asks("")), null);
  assert.equal(keptKey(asks(`${KEY_COOKIE}=${KEY}`)), KEY);
  assert.equal(keptKey(asks(`a=1; ${KEY_COOKIE}=${KEY};b=2`)), KEY);
  assert.equal(keptKey(asks(`${KEY_COOKIE}=short`)), null);
  assert.equal(keptKey(asks(`${KEY_COOKIE}=${KEY}<script>`)), null);
  assert.equal(keptKey(asks(`not_${KEY_COOKIE}=${KEY}`)), null);
  // two of them (one of a key that no longer is one): the first that can be a key
  assert.equal(keptKey(asks(`${KEY_COOKIE}=x; ${KEY_COOKIE}=${KEY}`)), KEY);
});

test("it goes to that one gathering's page and what the page asks, out of any script's reach, for as long as the gathering lasts", () => {
  const until = Date.now() + 60 * 86_400_000;
  const all = withKey(new Response("{}"), KEY, "abcd2345", until, asks()).headers.getSetCookie();
  assert.equal(all.length, 2);
  assert.deepEqual(all.map((one) => /Path=([^;]+)/.exec(one)![1]), ["/when/abcd2345", "/when/api/e/abcd2345"]);
  for (const one of all) {
    assert.match(one, new RegExp(`^${KEY_COOKIE}=${KEY}; `));
    assert.match(one, /; HttpOnly/);
    assert.match(one, /; SameSite=Lax/);
    assert.match(one, /; Secure/);
    const seconds = Number(/Max-Age=(\d+)/.exec(one)![1]);
    assert.ok(seconds > 59 * 86_400 && seconds <= 60 * 86_400, `${seconds}`);
  }
  // on a computer by itself there is no https to ask for; and one whose time is up is let go of
  assert.doesNotMatch(withKey(new Response("{}"), KEY, "abcd2345", until, asks(undefined, "http://127.0.0.1:8790/when/api/e/abcd2345")).headers.getSetCookie()[0], /Secure/);
  assert.match(withKey(new Response("{}"), KEY, "abcd2345", Date.now() - 1000, asks()).headers.getSetCookie()[0], /Max-Age=0;/);
});
