import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import { stylesAhead } from '../../site/scripts/styles-ahead';

// 页面是从哪个提交做出来的，闪退记录里用（src/report.ts）：Cloudflare 的构建会说，本机问 git，都没有就是 dev
const commit = (): string => {
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
};
const BUILD = (process.env.WORKERS_CI_COMMIT_SHA || commit() || 'dev').slice(0, 7);

/**
 * 物理引擎（Rapier）的 wasm 单独一个文件。它的包把 wasm 用 base64 塞在 JS 里，3.4 MB 的一大串：手机要先下完、当成代码读一遍、
 * 再一个字一个字译回来才开始编译。拆出来以后 JS 只剩二十几 KB 的壳，wasm 边下边编译（instantiateStreaming），主机页还能提前下。
 * 是同一份 wasm（从那串 base64 译出来的，一个字节不差），所以录好的回放、验收结果都不变；测试和脚本照旧用包里原来的。
 */
function wasmFile(): Plugin {
  const B64 = /\w+\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)\.buffer/;
  let ref = '';
  return {
    name: 'rapier-wasm-file',
    apply: 'build',
    transform(code, id) {
      if (!id.includes('rapier2d-compat')) return null;
      const m = B64.exec(code);
      if (!m) throw new Error('Rapier 的包换了样子，找不到里面的 wasm（vite.config.ts 的 wasmFile）');
      ref = this.emitFile({ type: 'asset', name: 'physics.wasm', source: Buffer.from(m[1] as string, 'base64') });
      // 页面头里已经开始下的那一份（下面）先用；没有、断了才自己下
      const url = `import.meta.ROLLUP_FILE_URL_${ref}`;
      return { code: code.replace(m[0], `((w) => (delete globalThis.__physics, w ? w.catch(() => fetch(${url})) : fetch(${url})))(globalThis.__physics)`), map: null };
    },
    // 主机页一打开就下：不等 JS 下完、跑到要用它的那一行。不用 <link rel="preload">：iPhone 的 Safari 不认它下的那一份，
    // 会再下一遍（913 KB）；自己先 fetch 好放着，哪个浏览器都只下一遍。
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const file = Object.keys(ctx.bundle ?? {}).find((f) => f.endsWith('.wasm'));
        if (!file || !ctx.path.endsWith('/index.html') || ctx.path !== '/index.html') return html;
        return { html, tags: [{ tag: 'script', children: `globalThis.__physics=fetch("/hang-on/${file}")`, injectTo: 'head-prepend' }] };
      },
    },
  };
}

// 六个页面：/（主机）、/pad/（手柄）、/watch/（观众，11-26）、/editor/（关卡编辑器，11-26）、/play.html（物理开发页）、/music.html（背景音乐试听）。
// build 出到 dist/hang-on，Worker 的静态资源根是 dist，所以线上就是 changle.ca/hang-on/、/hang-on/pad/、/hang-on/watch/、/hang-on/editor/。
export default defineConfig({
  base: '/hang-on/',
  // stylesAhead（主站的）：晚加载的样式先下好再放上页面，iPhone 弱网时页面不会停住不画
  plugins: [wasmFile(), stylesAhead()],
  define: { __BUILD__: JSON.stringify(BUILD) },
  build: {
    outDir: 'dist/hang-on',
    rollupOptions: { input: { host: 'index.html', pad: 'pad/index.html', watch: 'watch/index.html', editor: 'editor/index.html', play: 'play.html', music: 'music.html' } },
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
  },
  server: {
    // 本地开发：vite 出页面，wrangler dev 出房间（npm run dev 两个一起起）
    proxy: { '/hang-on/api': { target: 'http://127.0.0.1:8787', ws: true }, '/hang-on/r': 'http://127.0.0.1:8787' },
  },
});
