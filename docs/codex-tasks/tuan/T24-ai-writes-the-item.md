# T24: AI 帮我写: one tap turns a good's photo into its name and description

**Files:** new `tools/tuan/src/server/claude.ts`; `tools/tuan/src/server/worker.ts` (one route and the merchant home's
`ai` flag); `tools/tuan/src/server/store.ts` and `tools/tuan/src/server/schema.ts` plus a new
`tools/tuan/migrations/0051_ai_uses.sql` (the daily count); `tools/tuan/src/api.ts` (`MyHome.ai`, the answer's type);
`tools/tuan/src/client/api.ts` (one call); `tools/tuan/src/client/ui/Editor.tsx` (the item sheet only);
`tools/tuan/src/client/ui/Growth.tsx` (one line); `tools/tuan/src/client/i18n-my.ts`; `tools/tuan/src/client/styles.css`
(tokens only); tests: a new `tools/tuan/tests/ai.test.ts`, and new tests at the end of
`tools/tuan/tests/e2e/editor.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: Steve wants the tool smart, with his Claude API (2026-12-12). Writing a good's name and a line about it is the
slowest part of a merchant's first group buy, and most of our merchants write in one language while their buyers
read two. The key is not in Cloudflare yet: everything here must work, and be tested, without it, and switch on by
itself the day Steve adds it.

## How the tool already calls Claude (follow it)

`tools/suibian/src/server/intent.ts` is the pattern: model `claude-haiku-5-5`, `POST https://api.anthropic.com/v1/messages`,
headers `content-type: application/json`, `x-api-key`, `anthropic-version: 2026-10-21`, body with
`thinking: { type: "disabled" }` and `output_config: { effort: "low", format: { type: "json_schema", schema } }`, a
10s abort, the answer's first `text` block parsed as JSON, any failure thrown. The key is the Worker secret
`ANTHROPIC_API_KEY`, never in code, tests or logs. Declare it as optional on the Worker's env type the way suibian does.

## 1. `server/claude.ts`

`askClaude<T>(key, { system, content, schema, maxTokens }, fetchFn = fetch): Promise<T>`: the same call as above,
`content` being a user message's content blocks (text and `{ type: "image", source: { type: "base64", media_type,
data } }`), 15s abort, throws on anything but a parsed answer. No retries.

## 2. The route: `POST /tuan/api/my/shops/<slug>/ai/item`

(Add it to the route list at the top of `worker.ts`.)

- Signed in, with the `goods` right on that shop (`may(db, who, shop.id, "goods")`, as the other goods routes);
  otherwise the usual refusal.
- No `ANTHROPIC_API_KEY`: `503 { error: "off" }`.
- Body `{ photo: string, note?: string, lang: "zh" | "en" }`: `photo` is one of the shop's own picture ids (the large
  copy, `photoKey(id, false)` in `env.PHOTOS`); an id that isn't there is `400`. `note` is what the merchant has typed
  in the name field, at most 60 characters.
- At most **40 a day per shop** (Vancouver days, as the tool's other daily counts) and **400 a day for the whole
  tool**, counted in a new table `ai_uses (day TEXT, shop_id TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, shop_id))`
  (migration `0051_ai_uses`, added to `MIGRATIONS` in `schema.ts` after `0050_demo`, as every migration is). Over
  either: `429 { error: "busy" }`. A call that fails still counts (it cost us).
- Claude is asked with the photo and this system prompt (keep its meaning, wording may change):
  > You write listings for small shops in Greater Vancouver on 温村好物 Van Finds: home kitchens, bakeries, farms,
  > handmade goods. From the photo, and the merchant's note if any, write the good's name and one line about it.
  > Name: what a buyer would search for, at most 40 characters, in both languages, the merchant's language first:
  > "韭菜猪肉水饺 Pork & Chive Dumplings" or "Sourdough Loaf 酸种面包". Detail: one or two sentences in the merchant's
  > language (at most 80 Chinese characters or 160 English ones): what it is, how much (a count or weight only if the
  > photo shows it), how to eat or keep it. Never claim anything about health, allergens, organic, halal, kosher or
  > where it's from unless the note says so. No prices, no emoji, no hashtags. Section: one of the shop's sections
  > given, if one fits, else "". If the photo shows no food or good, say so in `problem`.
  Pass the shop's kind and its existing sections in the text block. Schema: `{ name: string, detail: string,
  section: string, problem: string }`, all required.
- The answer is cleaned before it goes out: each field trimmed, `name` cut to 60, `detail` to 300, `section` kept only
  if it is one of the shop's sections; `problem` non-empty means `422 { error: "photo" }`. Claude failing: `502
  { error: "ai" }`.
- `GET /tuan/api/my` (the merchant home) gains `ai: boolean`: `!!env.ANTHROPIC_API_KEY`.

## 3. The item sheet (`Editor.tsx`)

- When `ai` is true and the item has at least one photo, a quiet button **AI 帮我写 / Write it for me** sits right
  under the photos. Without the key, or without a photo, nothing shows: no hint that it exists.
- Tapped: the button shows a spinner (the tool's own, as other busy buttons), name and detail fields show the
  Skeleton shimmer (T15's), and the call goes out with the first photo, what's in the name field, and the page's
  language.
- Back: an empty name or detail is filled at once; a field the merchant already typed in keeps their words and the
  suggestion appears under it as a line with **换成这个 / Use this**. The section is picked only if none is chosen.
  A line under the button: **AI 写的，发布前看一眼 / Written by AI: check it before you publish.**
- Errors are short and kind, in both languages: `photo` → "照片里看不出是什么商品，换一张试试", `busy` → "今天
  用得太多了，明天再来", anything else → "没写出来，再试一次". The merchant's fields are never cleared by a
  failure.
- Every word on the page in `i18n-my.ts`, both languages; straight quotes in English, 「」 in Chinese.

## 4. 站长 · 增长 (`Growth.tsx`)

One line under the shops panel: **AI 帮我写：这个月 N 次 / Write it for me: N this month**, summed from `ai_uses`
(add the number to the growth answer). Hidden when it's 0 and there's no key.

## 5. Tests

- `tests/ai.test.ts` (vitest, fetch stubbed, no network): the request (URL, the three headers, model, the image
  block, the schema); cleaning (long name cut, unknown section dropped, `problem` → 422); no key → 503; no `goods`
  right → refused; the 41st call of a shop's day → 429, and the 401st of the tool's; a failed call still counted.
- `editor.spec.ts`: the button is absent by default (tests run without a key). Then, with `page.route` answering
  `/tuan/api/my` with `ai: true` added and `/tuan/api/my/shops/*/ai/item` with a canned answer: add a photo, tap the
  button, the empty name and detail fill; with a typed name the suggestion shows under it and **Use this** swaps it
  in; a canned `busy` shows its message and the fields stay as they were.

## Done when

The command above passes in full, the new tests are in, nothing outside the files above changed, and the PR shows a
phone screenshot of the sheet after a canned answer. Do not add a key anywhere, even a fake one, outside the tests'
stubs.
