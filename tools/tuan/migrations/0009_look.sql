-- 温村好物 Van Finds (Steve, 2026-11-29): the tool becomes a place for Greater Vancouver's small
-- shops (home kitchens, bakers, handmade jewellery and soap, farms), group buys one of the things a
-- shop may do, and each shop dresses its own page.
--
-- category: what kind of shop it is, from the longer list (src/engine/types.ts SHOP_KINDS). The
-- kind column keeps the nearest of its first three, which its CHECK allows (a table with others
-- pointing at it can't be rebuilt here without them).
-- tagline: one line under its name.
-- look: how its page is dressed, as JSON (src/engine/look.ts): a style, a color and a type from
-- short lists, a cover picture and a logo, the page's parts in its order, more pictures, its hours,
-- and how to reach it.
ALTER TABLE shops ADD COLUMN category TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN tagline TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN look TEXT NOT NULL DEFAULT '{}';
