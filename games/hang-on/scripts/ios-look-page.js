// 自己走一遍的页面（scripts/ios-look.mjs 用）：模拟器里没人能点，带 ?look=场景 打开就自己点。
// 只有 LOOK=1 打的包里才有（vite.config.ts 的 pageHead），上线的没有。要拍照就去要一下 /hang-on/mark/<名字>：拍完了才有回话，等到了再往下走。
(async () => {
  const q = new URLSearchParams(location.search);
  const scene = q.get('look');
  if (!scene) return;
  const pre = q.get('as') ?? 'x';
  /** 只拍这几张（慢的机器上拍一张要一分多钟）；不写就都拍。 */
  const only = q.get('only')?.split('.') ?? null;
  const wanted = (name) => !only || only.includes(name.slice(0, 2));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const mark = (name) => fetch(`/hang-on/mark/${encodeURIComponent(name)}`).catch(() => {});
  const shoot = async (name) => {
    if (!wanted(name)) return;
    await wait(700);
    await mark(`${pre}-${name}`);
    await wait(300);
  };
  const until = async (what, f, ms = 60000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(120)) {
      try {
        if (f()) return true;
      } catch {
        // 还没有
      }
    }
    await mark(`never-${pre}-${what}`);
    return false;
  };
  const $ = (css) => document.querySelector(css);
  const shown = (e) => !!e && e.getClientRects().length > 0;
  const tap = (css) => {
    const e = [...document.querySelectorAll(css)].filter(shown).pop();
    if (!e) void mark(`never-${pre}-key-${css.replace(/\W+/g, '')}`);
    e?.click();
    return !!e;
  };
  addEventListener('error', (e) => void mark(`error-${pre}-${String(e.message).slice(0, 80)}`));
  try {
    localStorage.setItem('hang-on:taught', '1');
    localStorage.setItem('hang-on:lang', q.get('lang') ?? 'zh');
  } catch {
    // 存不了就算了
  }
  const size = () => mark(`size-${pre}-${innerWidth}x${innerHeight}-screen-${screen.width}x${screen.height}-safe-${['--st', '--sr', '--sb', '--sl'].map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '0').join('_')}`);

  const scenes = {
    async tour() {
      await until('lobby', () => window.hangOn?.link && !$('#boot') && !$('#home').hidden);
      await wait(1500);
      await size();
      await shoot('01-lobby');
      for (const [key, name] of [['#inviteBtn', '02-invite'], ['#levelCard', '04-map'], ['#meBtn', '05-looks'], ['#gachaBtn', '06-prizes'], ['#settingsBtn', '07-settings']]) {
        if (!wanted(name) && !(key === '#inviteBtn' && wanted('03'))) continue;
        if (!tap(key)) continue;
        await shoot(name);
        if (key === '#inviteBtn' && wanted('03')) {
          tap('#invitePic');
          await until('invitation', () => $('.card-img')?.naturalWidth > 1000, 20000);
          await shoot('03-invitation');
          tap('.sheet > header > .disc');
          await wait(500);
        }
        tap('.sheet > header > .disc');
        await wait(600);
      }
      tap('#startBtn');
      await until('countdown', () => window.hangOn.phase === 'countdown');
      await wait(500);
      if (wanted('08')) await mark(`${pre}-08-countdown`);
      await until('playing', () => window.hangOn.phase === 'playing');
      await wait(1200);
      await shoot('09-playing');
      if (wanted('10')) {
        tap('#pauseBtn');
        await shoot('10-paused');
        tap('.sheet .key.sun');
        await wait(600);
      }
      const sim = window.hangOn.sim;
      const g = sim.level.goal;
      sim.teleport(0, g.x + g.w / 2 - 50, g.y + g.h - 34);
      await until('won', () => sim.won);
      await wait(900);
      if (wanted('11')) await mark(`${pre}-11-won`);
      await until('results', () => window.hangOn.phase === 'results' && !$('#results').hidden);
      await wait(4300);
      await shoot('12-results');
      tap('#cardBtn');
      await until('card', () => $('.card-img')?.naturalWidth > 1000, 20000);
      await shoot('13-card');
    },
    async join() {
      await until('join', () => $('#joinBtn'));
      await wait(1200);
      await shoot('20-join');
    },
    async editor() {
      await wait(3500);
      await shoot('30-editor');
    },
  };
  await scenes[scene]?.();
  await mark(`done-${pre}-${scene}`);
})();
