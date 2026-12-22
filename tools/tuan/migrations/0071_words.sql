-- 商家的话，两种语言 (T82; Steve, 2026-12-21: 选了英文，商家填的还是中文): what a merchant wrote, said in the
-- other language (src/engine/words.ts), a row a text. A Chinese text's is English, an English one's Chinese.
CREATE TABLE words (
  shop_id TEXT NOT NULL,
  src TEXT NOT NULL,                    -- the text, as it was written
  said TEXT NOT NULL DEFAULT '',        -- the same in the other language, '' where none can be shown in its place
  kind TEXT NOT NULL,                   -- what the text is (WORD_KINDS)
  own INTEGER NOT NULL DEFAULT 0,       -- 1: the shop's own wording, never written over by a translation
  at INTEGER NOT NULL,
  PRIMARY KEY (shop_id, src)
) WITHOUT ROWID;
CREATE INDEX words_by_src ON words (src);

-- The shops with words still to be said: one that saved something since, and every shop there was when this came.
CREATE TABLE words_due (
  shop_id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,                  -- when it last changed
  busy INTEGER NOT NULL DEFAULT 0       -- being done until then
);
INSERT INTO words_due (shop_id, at) SELECT id, 0 FROM shops;
