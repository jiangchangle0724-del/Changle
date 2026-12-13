# T18: 示例店的照片: covers, logos, goods and album pictures for three example shops, served from the site

**Files:** `tools/tuan/src/client/demo/` (new: the pictures below and `README.md`), `tools/tuan/scripts/build.mjs`
(copy the folder to `dist/client/tuan/demo/`, as `share/sell.jpg` is copied). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npm run build`, then `ls dist/client/tuan/demo | wc -l` gives 27.

Why (Steve, 2026-12-13): three example shops, each in its own style, for new merchants to see what a shop on
温村好物 can look like (they are marked 示例店 and take no orders: T16). They need real-looking pictures.

## The pictures

Make each with the built-in imagegen, one at a time: photographic, natural light, appetising, no words or
logos on anything, no people's faces, no brand names or packaging that reads as a real brand. Every picture
JPEG, quality chosen so each is under 180,000 bytes, no EXIF/XMP/ICC. Covers 1600 × 900; logos 800 × 800;
goods and album 1200 × 900.

**1. 阿婆私房菜 · Granny Wong's Kitchen** (home kitchen, Richmond; warm, homely, wood and enamel, soft window light)
`granny-cover.jpg` a home dinner table with several Cantonese home dishes, steam rising;
`granny-logo.jpg` a round clay pot of braised pork seen from above on a warm red cloth;
`granny-dumplings.jpg` 50 hand-folded pork and napa cabbage dumplings on a floured tray;
`granny-pork.jpg` 梅菜扣肉, glossy slices over preserved mustard greens in a bowl;
`granny-lionhead.jpg` four 红烧狮子头 in a brown sauce in a takeaway box;
`granny-zongzi.jpg` two 腊味糯米鸡 lotus-leaf parcels, one opened;
`granny-soup.jpg` winter melon and pork rib soup in a large bowl;
`granny-album-1.jpg` hands folding dumplings; `granny-album-2.jpg` a small home kitchen stove with pots.

**2. 云朵烘焙 · Cloud Nine Bakery** (bakery, Burnaby; bright, clean, white and pale pink, marble)
`cloud-cover.jpg` a white marble counter with breads and a cake in soft morning light;
`cloud-logo.jpg` one swirl of whipped cream on a pale pink background;
`cloud-toast.jpg` a tall Hokkaido milk bread loaf, one slice cut;
`cloud-basque.jpg` a 6-inch burnt basque cheesecake with a slice out;
`cloud-croissant.jpg` four butter croissants in an open kraft box;
`cloud-cookies.jpg` a heap of mixed handmade cookies on parchment, a small scale beside them;
`cloud-mochi.jpg` matcha red bean mochi buns, one torn open;
`cloud-album-1.jpg` dough being shaped on a floured bench; `cloud-album-2.jpg` a tray of buns out of the oven.

**3. 菲沙河谷小农场 · Fraser Valley Green Farm** (farm, Langley; bold, earthy, big pictures, deep green)
`farm-cover.jpg` a small Fraser Valley farm in winter morning light, mountains far off;
`farm-logo.jpg` a single brown egg in straw, from above;
`farm-eggs.jpg` a dozen free-range brown eggs in a paper carton;
`farm-spinach.jpg` fresh spinach in a wooden crate;
`farm-honey.jpg` a jar of golden local honey with a wooden dipper;
`farm-carrots.jpg` a bunch of winter carrots with soil on them;
`farm-squash.jpg` a pile of winter squash and pumpkins;
`farm-album-1.jpg` hens on grass by a red coop; `farm-album-2.jpg` a farm stand table with produce.

`README.md`: one line per file, what it shows, and that the pictures are made with imagegen for the example shops.

## Done when

`npm run build` copies all 27 to `dist/client/tuan/demo/`; the PR lists each file with its size, and shows a
contact sheet of all 27 (one image in the PR description).
