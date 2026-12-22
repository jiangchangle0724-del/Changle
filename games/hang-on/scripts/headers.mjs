// 页面对浏览器说的话（site/scripts/headers.mjs）：只跑自己的脚本，别的网站不能把它框进去。
// 写进 dist/_headers，Cloudflare 跟着文件一起读。`npm run build` 的最后一步。
//   'unsafe-eval'：物理（Rapier）是 WebAssembly，Pixi 现拼画图用的小函数。
//   字体来自 Google Fonts（index.html、play.html、music.html、editor/ 的 <link>）。
import { writeFile } from 'node:fs/promises';
import { pageHeaders } from '../../../site/scripts/headers.mjs';

const more = {
  'script-src': ["'unsafe-eval'"],
  'style-src': ['https://fonts.googleapis.com'],
  'font-src': ['https://fonts.gstatic.com'],
  'worker-src': ['blob:'],
};
const forGood = '/hang-on/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n';
await writeFile('dist/_headers', forGood + pageHeaders('/hang-on/*', { more }));
