# 公仔：做零件

每个人的公仔（/me/toy，`src/account/toy/`）是一套零件拼的：身体、21 种发型、15 套衣服、18 顶帽子、7 副眼镜、3 种胡子和手里的道具。
零件全是这里的公式算出来的（signed distance functions），没有外来的模型，也不用 Blender。

```bash
cd site/scripts/toy && npm i && node build.mjs      # 约一分钟；改过的零件才重算（缓存在 node_modules/.toy）
```

它把每个零件写成一个小文件放进 `site/public/models/toy/`（文件名带内容的指纹，所以能让手机存一年），再写出 `site/src/account/toy/parts.ts`
（哪个零件在哪个文件）。两样都要提交。

| 文件 | 里面是什么 |
| --- | --- |
| `sdf.mjs` | 形状的积木：球、胶囊、圆角盒子、软软地合在一起、一缕头发 |
| `body.mjs` | 头、手、身子、腿 |
| `hair.mjs` | 发型（戴帽子时扎低的那几种也在这） |
| `wear.mjs` | 衣服 |
| `tops.mjs` | 帽子、眼镜、胡子 |
| `props.mjs` | 杯子、话筒、剑……和飘出来的爱心、音符 |
| `net.mjs` | 公式变成网格：surface nets，法线从公式里取，meshoptimizer 减面，压成小文件 |

加一样东西：在对应的文件里写它的公式，跑一遍 `build.mjs`，再到 `site/src/shared/toy.ts` 的名单里加一行（中英文名、默认配色）。
名单只能往后加，不能改 id：存在别人账号里的就是这些 id。

看样子：开着 `npm run dev`，打开 `/scripts/toy/look.html?sheet=hair`（还有 wear、tops、specs、beards、eyes、mouths、brows、moves、random），
或者看一个动作的每一帧：`?strip=wave,flip&n=12&every=0.12`。

动作在 `src/account/toy/moves.ts` 里编，一行一个姿势，手不穿头和身体（`src/account/toy/rig.ts` 会推开）；`npx tsx tests/toy.test.ts` 查。
