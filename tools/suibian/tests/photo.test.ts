// The poster's photos pass through this site: Google's photo host only, pictures only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { placePhoto } from "../src/server/photo";

const picture = (type = "image/jpeg", length = 1000) => (async () => new Response("x", { headers: { "content-type": type, "content-length": String(length) } })) as unknown as typeof fetch;

test("a Google place photo comes through, kept a day", async () => {
  const res = await placePhoto("https://lh3.googleusercontent.com/places/abc=s480", picture());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/jpeg");
  assert.match(res.headers.get("cache-control") ?? "", /max-age=86400/);
});

test("nothing else does: other sites, plain http, not a picture, too big, no address", async () => {
  assert.equal((await placePhoto("https://evil.example/x.jpg", picture())).status, 400);
  assert.equal((await placePhoto("https://googleusercontent.com.evil.example/x", picture())).status, 400);
  assert.equal((await placePhoto("http://lh3.googleusercontent.com/x", picture())).status, 400);
  assert.equal((await placePhoto("https://lh3.googleusercontent.com/x", picture("text/html"))).status, 502);
  assert.equal((await placePhoto("https://lh3.googleusercontent.com/x", picture("image/png", 6_000_000))).status, 413);
  assert.equal((await placePhoto(null, picture())).status, 400);
});
