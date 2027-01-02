import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/* The back office's 用户 / Members (src/account/AdminMembers.tsx, AdminPerson.tsx; Steve, 2027-01-02): everybody with an account,
   one tap from all there is about them and from giving them VIP, signing them out and shutting them out; and what everybody sees of
   their own (src/account/me/Safety.tsx, PrivacyNews.tsx). Everyone here is made up, and no server is asked. */

const H = 3600_000;
const D = 24 * H;
const person = (id: string, name: string, more: Record<string, unknown> = {}) => ({ id, name, city: '', gender: 'private', bio: '', av: 0, ac: 1, handle: id.slice(-6).toUpperCase(), since: Date.now() - 40 * D, email: `${id}@example.test`, banned: false, online: false, seen: Date.now() - 2 * H, master: false, where: null, near: { city: 'Burnaby', country: 'CA' }, vip: null, ...more });
type Person = ReturnType<typeof person> & { member?: boolean };
const place = (net: string, phone: string, city: string, last: number, more: Record<string, unknown> = {}) => ({ net, phone, city, region: 'BC', country: 'CA', first: Date.now() - 20 * D, last: Date.now() - last, how: '', signed: 0, ...more });
const OWNER = { ...person('uowner000001', '主人', { master: true, online: true }), phone: '', face: 'none', notes: true, admin: true, owner: true, age: '', birthday: '' };
const ANN = person('uann00000001', '安安', { city: 'Vancouver', gender: 'female', bio: '周末打羽毛球' });
const BEN = person('uben00000001', 'Ben', { online: true });
const SEEN = [
  place('203.0.113.24', 'iPhone · Safari', 'Burnaby', 5 * 60_000, { how: 'code', signed: Date.now() - 3 * D, others: 1 }),
  place('2001:db8:1:2::/64', 'iPhone · WeChat', 'Richmond', 2 * D),
  place('198.51.100.7', 'Mac · Safari', 'Burnaby', 6 * D, { how: 'google', signed: Date.now() - 6 * D }),
];

/** A back office with these people in it, which does what it's told and remembers it. `broken`: that path fails. */
async function office(page: Page, o: { me?: typeof OWNER; unlocked?: boolean; broken?: () => string; oops?: unknown[] } = {}) {
  const people: Person[] = [structuredClone(OWNER), structuredClone(ANN), structuredClone(BEN)];
  const sent: { path: string; body: unknown }[] = [];
  const asked: string[] = [];
  const me = o.me ?? OWNER;
  await page.route(/rooms\.changle\.ca/, route => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api/, '');
    const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4173', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    const answer = (json: unknown, status = 200) => route.fulfill({ status, json, headers });
    const of = (id: unknown) => people.find(p => p.id === id);
    if (path.startsWith('/admin/') && path === o.broken?.()) return answer({ error: 'broken' }, 500);
    if (route.request().method() === 'POST' && path.startsWith('/admin/')) {
      const body = route.request().postDataJSON() as { uid: string; months?: number; life?: boolean; end?: boolean; on?: boolean };
      sent.push({ path, body });
      const p = of(body.uid)!;
      if (path === '/admin/members') {
        p.member = !body.end;
        p.vip = (body.end ? null : { tier: body.life ? 'life' : 'gift', until: body.life ? null : Date.now() + 31 * D * (body.months ?? 1), since: Date.now() }) as never;
      }
      if (path === '/admin/ban') p.banned = body.on !== false;
      return answer({ ok: true });
    }
    switch (path) {
      case '/me':
        return answer({ user: me });
      case '/me/seen':
        return answer({ seen: SEEN.map(({ others: _, ...s }: Record<string, unknown>) => s), phones: 2 });
      case '/me/history':
        return answer({ history: [], stats: { games: 0, drinks: 0, favorite: null, friends: 0 } });
      case '/friends':
        return answer({ friends: [], incoming: [], outgoing: [], asks: [] });
      case '/friends/met':
        return answer({ people: [] });
      case '/status':
        return answer({ paused: false });
      case '/copy':
        return answer({ zh: {}, en: {} });
      case '/admin/overview':
        return answer({ paused: false, counts: { users: people.length, online: 2, rooms: 0, guests: 0 }, online: people.filter(p => p.online), rooms: [], banned: { users: people.filter(p => p.banned), devices: [] }, todo: { scenes: 0, cards: 0, unlocked: !!o.unlocked, pay: 'live', oops: 0 } });
      case '/admin/events':
      case '/admin/ai':
        return answer({ error: 'none' }, 404);
      case '/admin/oops':
        return answer({ problems: o.oops ?? [], late: 0 });
      case '/admin/users': {
        asked.push(url.search);
        const q = url.searchParams.get('q') ?? '';
        const f = url.searchParams.get('f') ?? 'all';
        const kinds: Record<string, (p: Person) => boolean> = { all: () => true, online: p => p.online, vip: p => !!p.vip, fresh: p => p.since > Date.now() - 7 * D, banned: p => p.banned };
        const users = people.filter(p => (q ? `${p.name} ${p.email} ${p.id === ANN.id || p.id === BEN.id ? SEEN[0].net : ''}`.includes(q) : kinds[f](p)));
        return answer({ users, more: false, counts: Object.fromEntries(Object.entries(kinds).map(([k, is]) => [k, people.filter(is).length])) });
      }
      case '/admin/user': {
        const p = of(url.searchParams.get('uid'));
        if (!p) return answer({ error: 'none' }, 404);
        return answer({ person: p, phone: p.id === ANN.id ? '+1 604 555 0123' : '', age: '25-34', birthday: p.id === ANN.id ? '07-24' : '', google: false, phones: 2, seen: p.id === BEN.id ? [] : SEEN, games: p.id === ANN.id ? [{ game: 'truth', n: 14, at: Date.now() }, { game: 'king', n: 3, at: Date.now() }] : [], friends: 1, vip: p.vip && { ...(p.vip as object), source: 'admin', note: '', on: true }, lifeLeft: 5 });
      }
      default:
        return answer({});
    }
  });
  await page.addInitScript(who => {
    localStorage.setItem('changle.session', 'a-made-up-session');
    if (!localStorage.getItem('changle.me')) localStorage.setItem('changle.me', JSON.stringify(who));
  }, me);
  return { sent, asked, people };
}
const rows = (page: Page) => page.locator('.adm-people .adm-open');
const card = (page: Page) => page.locator('dialog[open] .adm-card');
const key = (page: Page, name: string) => card(page).locator('.adm-dos').getByText(name, { exact: true });

test.use({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, locale: 'zh-CN', serviceWorkers: 'block' });

test('a tap on 用户 shows everybody, and a tap on one all there is about them', async ({ page }) => {
  await office(page);
  await page.goto('/admin');
  await page.getByRole('tab', { name: '用户' }).tap();
  await expect(rows(page)).toHaveCount(3);
  await rows(page).filter({ hasText: '安安' }).tap();
  // who they are
  for (const words of ['uann00000001@example.test', '+1 604 555 0123', '女', '25 到 34', '7 月 24 日', 'Vancouver', '周末打羽毛球']) await expect(card(page).locator('.adm-facts')).toContainText(words);
  // where they sign in: the phone, the place, the address, when and how
  const first = card(page).locator('.seen li').first();
  for (const words of ['iPhone · Safari', 'Burnaby, BC', '加拿大', '5分钟前', 'IP 203.0.113.24', '用验证码登录']) await expect(first).toContainText(words);
  await expect(card(page).locator('.seen li').nth(1)).toContainText('iPhone · 微信');
  await expect(card(page).locator('.seen li').nth(2)).toContainText('Mac 或 iPad');
  await expect(card(page).locator('.adm-played')).toContainText('14');
  // the phone's back button closes the card, not the page
  await page.goBack();
  await expect(card(page)).toHaveCount(0);
  await expect(page).toHaveURL(/desk=members/);
});

test('送 VIP, 踢出 and 拉黑 say what they do before they do it, and the card shows what came of it', async ({ page }) => {
  const { sent } = await office(page);
  await page.goto('/admin?desk=members');
  await rows(page).filter({ hasText: '安安' }).tap();
  await key(page, '送 VIP').tap();
  expect(sent).toEqual([]);
  await card(page).getByRole('button', { name: '一年' }).tap();
  await card(page).getByRole('button', { name: '送一年' }).tap();
  await expect(card(page).locator('.adm-vip-line')).toContainText('VIP 到');
  await key(page, '踢出').tap();
  await expect(card(page).locator('.adm-asked')).toContainText('重新登录就能回来');
  await card(page).getByRole('button', { name: '踢出 安安' }).tap();
  await expect(card(page).locator('.adm-asked')).toHaveCount(0);
  await key(page, '拉黑').tap();
  await card(page).getByRole('button', { name: '拉黑 安安' }).tap();
  await expect(key(page, '解除拉黑')).toBeVisible();
  await expect(key(page, '踢出')).toHaveCount(0);
  expect(sent).toEqual([
    { path: '/admin/members', body: { uid: ANN.id, months: 12, note: '' } },
    { path: '/admin/kick', body: { uid: ANN.id } },
    { path: '/admin/ban', body: { uid: ANN.id, on: true } },
  ]);
  await page.goBack();
  await expect(rows(page).filter({ hasText: '安安' })).toContainText('已拉黑');
  await page.locator('.adm-kinds').getByText('已拉黑').tap();
  await expect(rows(page)).toHaveCount(1);
  await rows(page).tap();
  await key(page, '解除拉黑').tap();
  await expect(key(page, '拉黑')).toBeVisible();
  expect(sent.at(-1)).toEqual({ path: '/admin/ban', body: { uid: ANN.id, on: false } });
});

test("what didn't go through is said over the card, where he is looking", async ({ page }) => {
  let broken = '';
  await office(page, { broken: () => broken });
  await page.goto('/admin?desk=members');
  await rows(page).filter({ hasText: '安安' }).tap();
  await key(page, '拉黑').tap();
  broken = '/admin/ban';
  await card(page).getByRole('button', { name: '拉黑 安安' }).tap();
  const said = page.locator('.ui-toast');
  await expect(said).toContainText('没成功');
  // (a sheet is in the browser's top layer: the message has to be there too, or it's behind it)
  expect(await said.evaluate(n => n.matches(':popover-open'))).toBe(true);
  const at = (await said.boundingBox())!;
  expect(at.y).toBeLessThan(40);
  expect(at.height).toBeLessThan(120);
  await expect(key(page, '拉黑')).toBeVisible();
});

test('typing looks through everybody, by an IP too, and a card leads to who else is on one', async ({ page }) => {
  const { asked } = await office(page);
  await page.goto('/admin?desk=members');
  await page.locator('.adm-kinds').getByText('在线').tap();
  await expect(rows(page)).toHaveCount(2);
  await page.locator('.adm-search input').fill('安安');
  await expect(rows(page)).toHaveCount(1);
  await rows(page).tap();
  await card(page).getByRole('button', { name: '这个 IP 上还有 1 个人' }).tap();
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator('.adm-search input')).toHaveValue('203.0.113.24');
  await expect(rows(page)).toHaveCount(2);
  expect(asked.at(-1)).toContain('q=203.0.113.24');
  await page.locator('.adm-search input').fill('没有这个人');
  await expect(page.locator('.adm-people .adm-none')).toContainText('没找到');
  await page.getByRole('button', { name: '清空' }).tap();
  await expect(rows(page)).toHaveCount(2);
});

test("nothing to do to himself on the owner's own card; somebody not seen yet says so; no lock yet says so too", async ({ page }) => {
  await office(page, { unlocked: true });
  await page.goto('/admin?desk=members');
  await rows(page).filter({ hasText: '主人' }).tap();
  await expect(card(page).locator('.seen li')).toHaveCount(3);
  await expect(card(page).locator('.adm-dos > *')).toHaveCount(1);
  await page.goBack();
  await rows(page).filter({ hasText: 'Ben' }).tap();
  await expect(card(page)).toContainText('TA 下次打开网站就有了');
  await expect(card(page)).toContainText('没填：手机号、性别、生日、城市、简介');
  await page.goBack();
  await page.locator('.adm-nolock').tap();
  await expect(page).toHaveURL(/desk=settings/);
});

for (const [lang, width] of [['zh-CN', 320], ['en-CA', 320], ['en-CA', 1180]] as const)
  test(`readable by everyone, nothing wider than the screen: ${lang}, ${width} wide`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 720 }, isMobile: width < 900, hasTouch: true, locale: lang, serviceWorkers: 'block', reducedMotion: 'reduce', baseURL: 'http://127.0.0.1:4173' });
    const page = await context.newPage();
    await office(page, { unlocked: true });
    await page.goto('/admin?desk=members');
    await expect(rows(page)).toHaveCount(3);
    const fits = () => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('dialog[open] .ui-sheet-body')].every(n => n.scrollWidth <= n.clientWidth));
    expect(await fits()).toBe(true);
    await rows(page).filter({ hasText: '安安' }).tap();
    await key(page, lang === 'zh-CN' ? '送 VIP' : 'Give VIP').tap();
    await expect(card(page).locator('.adm-facts')).toBeVisible();
    expect(await fits()).toBe(true);
    const found = await new AxeBuilder({ page }).include('dialog[open]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(found.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
    await context.close();
  });

test('on your own page: told once that it is kept, and your phones and places under 账号与安全', async ({ page }) => {
  // (a photo for a face: no 3D stage to wait for)
  const you = { ...OWNER, ...person('uyou00000001', '小雨'), face: 'photo', av: 1, master: false, owner: false, admin: false, since: Date.UTC(2026, 11, 1) };
  await office(page, { me: you });
  await page.goto('/me', { waitUntil: 'domcontentloaded' });
  const note = page.locator('.me-news');
  await expect(note).toContainText('留 90 天');
  await note.getByRole('button', { name: '看看我的' }).tap();
  const seen = page.locator('dialog[open] .seen li');
  await expect(seen).toHaveCount(3);
  await expect(seen.first()).toContainText('203.0.113.24');
  // (who else is on your network is none of your business)
  await expect(page.locator('dialog[open]')).not.toContainText('个人');
  await page.goBack();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /账号与安全/ })).toBeVisible();
  await page.waitForTimeout(600);
  await expect(note).toHaveCount(0);
});

test('数据 · 出错: one key copies every kind of trouble, for one chat', async ({ page }) => {
  const trouble = (id: string, k: string, w: string, m: string, s: string) => ({ id, k, m, s, w: { [w]: 3 }, b: { 'iPhone 18 Safari 26': 3 }, v: { 'a1b2c3d4': 3 }, first: Date.now() - 3 * D, last: Date.now() - H, days: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2] });
  await office(page, { oops: [trouble('1', 'error', 'g/limbo', 'TypeError: x is undefined', 'at play (/assets/Limbo-AbCd1234.js:2:10)'), trouble('2', 'freeze', 'home', '5 s', '')] });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void ((window as unknown as { copied: string }).copied = t) } });
  });
  await page.goto('/admin?desk=numbers');
  await page.getByRole('button', { name: '2 条一起复制' }).tap();
  await expect(page.locator('.ui-toast')).toContainText('复制好了');
  const copied = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  for (const words of ['一共 2 种', '1.', '林波舞 (/g/limbo)', 'TypeError: x is undefined', 'Limbo-AbCd1234.js:2:10', '2.', '首页 (/home)', '卡住了好几秒', '上线后告诉我']) expect(copied).toContain(words);
});
