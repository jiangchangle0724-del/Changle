import { test, expect, type Page, type Locator, type Request, type Browser, type APIRequestContext } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { SESSION } from "../accounts.ts";
import { phone, putAway, start, shopOnly, order, sheets, catchCopies, copied, ORDER_URL, WECHAT } from "./help.ts";

test.skip(process.env.AUDIT !== "1", "Opt in to regenerating the phone audit");
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, trace: "off" });
test.afterEach(putAway);

type Frame = { screen: string; action: string; note: string; taps: number; chars: number; scroll: number; ms: number; jpeg: string };
const flows: { id: string; title: string; frames: Frame[] }[] = [];

// Keep counts across full document navigations. A label forwarding a click to an
// input still has just one pointerdown. Count scroll distance in both directions.
function observe() {
  let y = scrollY;
  const begin = () => sessionStorage.auditStart ||= String(Date.now());
  addEventListener("pointerdown", begin, true);
  addEventListener("input", begin, true);
  const add = (key: string, n: number) => sessionStorage[key] = String(Number(sessionStorage[key] || 0) + n);
  addEventListener("pointerdown", () => add("auditTaps", 1), true);
  addEventListener("input", e => {
    if (e instanceof InputEvent && e.data) add("auditChars", Array.from(e.data).length);
  }, true);
  addEventListener("scroll", () => {
    add("auditScroll", Math.abs(scrollY - y));
    y = scrollY;
  });
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) sessionStorage.auditShift = String(performance.timeOrigin + e.startTime);
  }).observe({ type: "layout-shift", buffered: true });
}

function audit(page: Page, id: string, title: string) {
  const frames: Frame[] = [];
  flows.push({ id, title, frames });
  let response = 0;
  const pending = new Set<Request>();
  page.on("request", request => {
    if (["document", "xhr", "fetch", "image", "font", "script", "stylesheet"].includes(request.resourceType())) pending.add(request);
  });
  page.on("requestfailed", request => pending.delete(request));
  page.on("requestfinished", request => {
    if (pending.delete(request)) response = Date.now();
  });
  return async (screen: string, action: string, act: () => Promise<unknown>, note = "") => {
    if (!frames.length) {
      page.setDefaultTimeout(15000);
      await page.addInitScript(observe);
      await page.context().route("**/*", route => new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort());
    } else {
      await page.evaluate(() => {
        sessionStorage.auditTaps = sessionStorage.auditChars = sessionStorage.auditScroll = "0";
        sessionStorage.auditStart = "";
      });
    }
    const begin = Date.now();
    await test.step(title + " · " + screen, act);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // Wait for quiet, but never charge the quiet window to the action.
    const read = () => page.evaluate(() => ({
      start: Number(sessionStorage.auditStart),
      taps: Number(sessionStorage.auditTaps || 0), chars: Number(sessionStorage.auditChars || 0),
      scroll: Number(sessionStorage.auditScroll || 0), shift: Number(sessionStorage.auditShift || 0),
      moving: document.getAnimations().some(a => a.timeline === document.timeline && a.playState === "running" && a.effect?.getComputedTiming().endTime !== Infinity),
    }));
    await page.waitForTimeout(180);
    let state = await read();
    while (pending.size || state.moving || Date.now() - Math.max(response, state.shift) < 180) {
      if (Date.now() - begin > 15000) throw Error("Screen did not settle: " + screen);
      await page.waitForTimeout(60);
      state = await read();
    }
    const ms = Math.round(Math.max(0, Math.max(response, state.shift) - (state.start || begin)));
    const jpeg = (await page.screenshot({ type: "jpeg", quality: 60, scale: "css" })).toString("base64");
    const { taps, chars, scroll } = state;
    frames.push({ screen, action, note, taps, chars, scroll, ms, jpeg });
  };
}

async function fill(field: Locator, value: string) {
  await field.click();
  await field.fill(value);
}

async function upload(input: Locator, file: string) {
  const page = input.page();
  const chooser = page.waitForEvent("filechooser");
  await input.locator("..").click();
  await (await chooser).setFiles("demo/photos/" + file + ".jpg");
}

async function buyers(browser: Browser, request: APIRequestContext) {
  const { url } = await start(request);
  for (const home of [false, true]) {
    const page = await phone(browser, home ? {} : { userAgent: WECHAT });
    const step = home ? audit(page, "home", "首页搜商品下单") : audit(page, "link", "微信链接下单");
    const dock = page.locator(".dock");
    if (home) {
      const search = page.getByRole("searchbox");
      const tile = page.locator(".good-cell", { hasText: "黄小米" });
      await step("首页", "打开 /tuan", async () => {
        await page.goto("/tuan");
        await search.waitFor();
      });
      await step("搜索结果", "输入「黄小米」", async () => {
        await fill(search, "黄小米");
        await tile.waitFor();
      });
      await step("商品详情", "点黄小米", () => tile.getByRole("link").click());
      await step("已加入", "点加入", () => dock.locator(".detail-add").click(), "加入后仍在详情页，底栏同时出现购物车和结算。");
      await step("购物车", "点底栏购物车", () => dock.locator(".dock-cart").click(), "只有一件商品，仍需再点去结算。");
    } else {
      await step("团购页", "从微信打开团购链接", async () => {
        await page.goto(url);
        await page.locator(".items").first().waitFor();
      });
      for (const name of ["五常大米", "黄小米"]) {
        await step("团购页", "加一份" + name, () => page.getByRole("button", { name: "加一份 " + name }).click());
      }
    }
    await step("结算", "点去结算", async () => {
      await (home ? page.getByRole("dialog") : dock).getByRole("button", { name: "去结算" }).click();
      await page.locator("form.page").waitFor();
    }, "默认自提，三个地点都未选。");
    await step("自提点", "选大学区", () => page.locator(".choice", { hasText: "大学区" }).click());
    await step("联系方式", "填称呼「小林」和十位电话", async () => {
      await fill(page.locator('input[name="name"]'), "小林");
      await fill(page.locator('input[name="phone"]'), home ? "6045550112" : "6045550111");
    });
    await step("订单页", "提交订单", async () => {
      await page.locator('form.page button[type="submit"]').click();
      await expect(page).toHaveURL(ORDER_URL);
      await expect(page.locator(".placed")).toHaveText("下单成功");
    });
    await putAway();
  }
}

async function apply(browser: Browser) {
  const page = await phone(browser);
  const email = "asker5@example.com";
  await page.route("**/api/auth/**", route => {
    if (route.request().url().endsWith("/code")) return route.fulfill({ json: { sent: true, dev: "" } });
    const body = route.request().postDataJSON();
    return body.code === "424242" && body.email === email
      ? route.fulfill({ json: { token: SESSION.asker5, user: { id: "u" } } })
      : route.fulfill({ status: 400, json: { error: "wrong" } });
  });
  const step = audit(page, "apply", "申请开店");
  const tap = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const free = page.getByRole("link", { name: "免费开店" }).first();
  await step("开店介绍", "打开 /tuan/sell", async () => {
    await page.goto("/tuan/sell");
    await free.waitFor();
  });
  await step("先登录", "点免费开店", async () => {
    await free.click();
    await page.getByRole("heading", { name: "先登录" }).waitFor();
  }, "尚未看到申请表，先要邮箱验证。");
  await step("邮箱验证", "填测试邮箱，点发验证码", async () => {
    await fill(page.getByRole("textbox", { name: "邮箱" }), email);
    await tap("发验证码");
    await page.locator('[name="code"]').waitFor();
  });
  await step("经营类别", "在自动聚焦的框填六位码，点登录", async () => {
    await page.locator('[name="code"]').fill("424242");
    await tap("登录");
    await page.locator(".kind-tiles").waitFor();
  });
  await step("店铺名称", "选烘焙甜点", () => page.getByRole("button", { name: "烘焙甜点" }).click());
  await step("店铺链接", "填周末烘焙及 weekend-bakes", async () => {
    await fill(page.locator('[name="shopname"]'), "周末烘焙");
    await expect(page.locator('[name="slug"]')).toHaveValue("");
    await fill(page.locator('[name="slug"]'), "weekend-bakes");
  }, "中文店名没有生成链接，需要另想英文地址。");
  await step("联系与收款", "点下一步", () => tap("下一步"), "整步可跳过。");
  await step("声明", "点跳过", () => tap("跳过"));
  await step("确认许可", "勾选食品许可声明", () => page.getByText("我确认：我有所卖食品需要的许可", { exact: false }).click());
  await step("已送审", "提交申请", async () => {
    await tap("提交申请");
    await page.getByRole("heading", { name: "申请交上去了" }).waitFor();
  });
}

test("六条手机流程", async ({ browser, request }) => {
  test.setTimeout(360000);
  await buyers(browser, request);
  await apply(browser);
  await putAway();
  await merchant(browser, request);
  await putAway();
  await report(await phone(browser));
});

async function merchant(browser: Browser, request: APIRequestContext) {
  const merchantPhone = () => phone(browser, { session: SESSION.leader });
  const enter = async (page: Page, name: string, value: string) => {
    const field = page.locator(`[name="${name}"]`);
    if (!(await field.evaluate((el) => el === document.activeElement))) await field.click();
    await field.fill(value);
  };
  {
    const { name, slug } = await shopOnly(request);
    const page = await merchantPhone();
    await catchCopies(page);
    const step = audit(page, "launch", "第一次开团");
    const shop = page.locator(".page-desk", { hasText: name });
    const next = () => page.locator(".dock").getByRole("button", { name: "下一步" }).click();
    const done = () => page.locator(".sheet").getByRole("button", { name: "确定" }).click();
    await step("商家后台", "打开新店", async () => {
      await page.goto(`/tuan/my?shop=${slug}`);
      await expect(shop.getByText("开店准备")).toBeVisible();
    });
    await step("商品", "点开一个团", async () => {
      await shop.getByRole("link", { name: "周末卖一批" }).click();
      await expect(page.locator(".btn-primary", { hasText: "加商品" })).toBeVisible();
    });
    await step("团名", "填写周末饺子团", async () => enter(page, "title", "周末饺子团"));
    for (const [good, price] of [["韭菜饺子", "8"], ["葱油饼", "4"]]) {
      await step("商品表单", "点加商品", async () => {
        await page.getByRole("button", { name: "加商品", exact: true }).click();
        await expect(page.locator('[name="item-name"]')).toBeFocused();
      });
      await step("名称和价格", `填写${good}、${price} 元`, async () => {
        await enter(page, "item-name", good);
        await enter(page, "item-price", price);
      });
      await step("商品照片", `选${good}照片`, async () => {
        await upload(page.locator('[name="item-photo"]'), good === "葱油饼" ? "scallion-pancake" : "dumplings-chive");
        await expect(page.locator(".sheet img.photo-preview")).toHaveAttribute("src", /^\/tuan\/img\//);
      });
      await step("商品列表", `点确定，加入${good}`, async () => {
        await done();
        await expect(page.locator(".row-btn", { hasText: good }).locator("img.row-photo")).toBeVisible();
      }, good === "韭菜饺子" ? "确定后表单关闭，录第二件要再点加商品。" : "");
    }
    await step("时间和取货", "点下一步，沿用一周后 20:00 截单", async () => {
      await next();
      await expect(page.locator('[name="closes"]')).toHaveValue(/T20:00$/);
    });
    await step("自提点表单", "点加自提点", async () => {
      await page.getByRole("button", { name: "加自提点" }).click();
      await expect(page.locator('[name="point-name"]')).toBeFocused();
    }, "只有一个取货点也要打开单独的表单并确认。");
    await step("自提点资料", "填写温哥华西区、社区中心门口", async () => {
      await enter(page, "point-name", "温哥华西区");
      await enter(page, "point-address", "社区中心门口");
    });
    await step("取货列表", "点确定", async () => {
      await done();
      await expect(page.locator(".row-btn", { hasText: "温哥华西区" })).toBeVisible();
    });
    await step("发布预览", "点下一步，核对商品和自提点", async () => {
      await next();
      await expect(page.locator(".row-btn").first()).toContainText("商品 2 样");
      await expect(page.locator(".row-btn").nth(1)).toContainText("自提点 1 个");
    });
    const dialog = page.getByRole("dialog");
    await step("分享面板", "点开始接单", async () => {
      await page.locator(".dock").getByRole("button", { name: "开始接单" }).click();
      await expect(dialog).toContainText("开团了！发到群里吧");
    });
    await step("分享链接", "点复制链接", async () => {
      await dialog.getByRole("button", { name: "复制链接" }).click();
      await expect.poll(() => copied(page)).toBe(page.url().replace("/my/t/", "/t/"));
    });
    await putAway();
  }
  {
    const { id } = await start(request);
    for (const [i, name] of ["小白", "小林", "小李"].entries()) {
      await order(request, id, { name, phone: `604555010${i}` }, [["五常大米 10kg", 1000]]);
    }
    const page = await merchantPhone();
    const step = audit(page, "orders", "处理三笔订单");
    const first = page.locator(".order", { hasText: "小白" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await step("订单列表", "打开已有三单的团", async () => {
      await page.goto(`/tuan/my/t/${id}`);
      await expect(page.locator(".order")).toHaveCount(3);
    });
    await step("单笔确认", "确认小白的订单", async () => {
      await first.getByRole("button", { name: "确认", exact: true }).click();
      await expect(first.locator(".chip")).toHaveText("已确认");
    });
    for (const name of ["已收款", "已取货"]) {
      await step("单笔处理", `小白一单点${name}`, async () => {
        const mark = first.getByRole("button", { name, exact: true });
        await mark.click();
        await expect(mark).toHaveAttribute("aria-pressed", "true");
      });
    }
    await step("筛选", "点未取货 2", async () => {
      await button("未取货 2").click();
      await expect(page.locator(".order")).toHaveCount(2);
    });
    await step("批量模式", "点批量处理", async () => {
      await button("批量处理").click();
      await expect(page.locator(".order-pick")).toHaveCount(2);
    });
    const dock = page.locator(".bulk-dock");
    for (const [name, toast] of [["确认", "确认了 2 单"], ["已收款", "2 单标为已收款"], ["已取货", "2 单标为已取货"]]) {
      await step("批量选择", "全选小林、小李两单", async () => {
        await button("选中符合条件的 2 单").click();
        await expect(dock).toContainText("已选 2 单");
      });
      await step("批量提交", `点${name}`, async () => {
        await dock.getByRole("button", { name, exact: true }).click();
        await expect(page.getByText(toast)).toBeVisible();
        await expect(dock).toHaveCount(0);
      }, name === "已取货" ? "" : "提交后选择清空，下一项操作要重新全选。");
    }
    await step("退出批量", "点完成", async () => {
      await button("完成").click();
      await expect(button("批量处理")).toBeVisible();
    });
    const { orders } = await sheets(request, id);
    expect(orders).toHaveLength(3);
    for (const one of orders) {
      expect(one.status).toBe("confirmed");
      expect(one.paidAt).not.toBeNull();
      expect(one.pickedAt).not.toBeNull();
    }
    await putAway();
  }
  {
    const { slug } = await shopOnly(request);
    const page = await merchantPhone();
    const step = audit(page, "dress", "装修店铺");
    const line = "每天现包的手工饺子";
    await step("装修店铺", "打开装修页", async () => {
      await page.goto(`/tuan/my/s/${slug}`);
      await expect(page.locator("h1")).toHaveText("装修店铺");
    });
    await step("风格", "选手作暖调", async () => {
      await page.locator("label.pick", { hasText: "手作暖调" }).click();
      await expect(page.locator(".preview")).toHaveClass(/theme-warm/);
    });
    await step("颜色", "选翡翠", async () => {
      await page.getByRole("radio", { name: "翡翠" }).check();
    });
    await step("封面", "选猪肉饺子封面", async () => {
      await upload(page.locator('[name="cover"]'), "dumplings-pork");
      await expect(page.locator(".preview-cover img")).toBeVisible();
    });
    await step("店标", "选虾仁饺子店标", async () => {
      await upload(page.locator('[name="logo"]'), "dumplings-shrimp");
      await expect(page.locator(".preview .shop-logo img")).toBeVisible();
    });
    await step("一句话介绍", `填写「${line}」`, async () => {
      await enter(page, "tagline", line);
      await expect(page.locator(".preview-line")).toHaveText(line);
    }, "整店预览在表单上方。");
    await step("收款方式", "改填「取货时付现金」", async () => {
      await enter(page, "pay", "取货时付现金");
    }, "收款方式是自由文本，在版块和相册设置之后。");
    await step("保存结果", "点保存", async () => {
      await page.getByRole("button", { name: "保存", exact: true }).click();
      await expect(page.getByText("存好了。")).toBeVisible();
    }, "保存键在表单末尾，保存后仍在装修页。");
    await step("店铺主页", "点看店铺主页", async () => {
      await page.getByRole("link", { name: "看店铺主页" }).click();
      await expect(page.locator(".shop-page")).toHaveClass(/theme-warm/);
      await expect(page.locator(".shop-tagline")).toHaveText(line);
      await expect(page.locator(".cover .cover-img")).toBeVisible();
      await expect(page.locator(".shop-head .shop-logo img")).toBeVisible();
      await expect(page.getByText("取货时付现金")).toBeVisible();
    });
  }
}

// Lay out the original viewport JPEGs in reading order. Use the bundled browser
// as a JPEG encoder so a clean checkout needs no image tools or new packages.
async function sheet(page: Page, title: string, frames: Frame[]) {
  const encoded = await page.evaluate(async ({ title, frames }) => {
    const rows = frames.length > 8 ? 3 : 2;
    const cols = Math.ceil(frames.length / rows);
    const canvas = document.createElement("canvas");
    canvas.width = cols * 348 + 20;
    canvas.height = rows * 768 + 80;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#eff3f1";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0b493d";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText(title, 24, 46);
    ctx.imageSmoothingQuality = "high";
    for (const [i, frame] of frames.entries()) {
      const img = new Image();
      img.src = "data:image/jpeg;base64," + frame.jpeg;
      await img.decode();
      if (img.width !== 390 || img.height !== 844) throw Error("Unexpected viewport");
      const x = 24 + (i % cols) * 348;
      const y = 68 + Math.floor(i / cols) * 768;
      ctx.font = "bold 21px sans-serif";
      ctx.fillText(String(i + 1).padStart(2, "0") + "   " + frame.screen, x, y + 24);
      ctx.drawImage(img, x, y + 36, 328, 710);
    }
    for (let q = 85; q >= 30; q -= 5) {
      const data = canvas.toDataURL("image/jpeg", q / 100).split(",")[1];
      if (data.length < 800000) return data;
    }
    throw Error("Sheet exceeds 600 KB");
  }, { title, frames });
  return Buffer.from(encoded, "base64");
}

async function report(page: Page) {
  const dir = "../../docs/audit/tuan-2026-12-13";
  await mkdir(dir, { recursive: true });
  const lines = [
    "# 温村好物 · 六条手机流程体检",
    "",
    "2026-12-13 · 本地 Worker 与 Chromium，390 × 844。每条路径使用独立的新浏览器上下文，商家已登录。申请使用测试邮箱和模拟验证码，图片为仓库内的示例照片。拼图从左到右逐行阅读，编号对应表格。",
    "",
    "一次按下计一次点击，含聚焦输入框与打开选图器。输入按实际插入字符计，含验证码。滚动为页面上下移动的累计距离除以 844，含浏览器自动滚动，不含弹层内部。屏数按记录的界面状态计，包含同页变化。",
    "",
    "从每步首次按下或输入（首屏从导航开始）计至最后一次布局偏移或页面资源及接口请求完成（不计视频流），连续 180 ms 安静且有限动画结束后截图。没有后续信号计 0。合并填写的步骤含字段切换时间。等待总和是本次本机观测值，不含人工阅读、收信和系统相册操作，不能推算线上耗时。",
  ];
  expect(flows).toHaveLength(6);
  for (const { id, title, frames } of flows) {
    await writeFile(dir + "/" + id + ".jpg", await sheet(page, title, frames));
    const sum = (key: "taps" | "chars" | "ms") => frames.reduce((n, f) => n + f[key], 0);
    lines.push("", "## " + title, "", "[" + title + "拼图](" + id + ".jpg)", "",
      "| 步 | 界面 | 操作与选择 | 点击 | 输入字符 | 滚动（屏） | 稳定耗时（ms） | 观察 |",
      "|---:|---|---|---:|---:|---:|---:|---|");
    frames.forEach((f, i) => lines.push(
      `| ${i + 1} | ${f.screen} | ${f.action} | ${f.taps} | ${f.chars} | ${(f.scroll / 844).toFixed(2)} | ${f.ms} | ${f.note} |`
    ));
    lines.push("", `**合计**　${sum("taps")} 次点击，${sum("chars")} 个字符，${frames.length} 屏，等待 ${(sum("ms") / 1000).toFixed(3)} 秒。`);
  }
  lines.push("", "## 简化建议（按优先顺序）", "",
    "1. 处理订单 7–12 · 批量确认和收款后都要重选两单。提供「继续处理这两单」，保留订单编号和人数，收款与交付仍分别确认。",
    "2. 第一次开团 4–11 · 每件商品都要重开表单。在确定旁加「保存并继续添加」，保留分类并清空名称、价格和照片。",
    "3. 装修店铺 7–9 · 保存和查看店铺分开。把保存固定在底部，成功提示里直接提供「查看店铺」。",
    "4. 申请开店 6 · 中文店名留空链接栏。自动建议一个可用短地址，让店主按需改写。",
    "5. 第一次开团 13–15 · 首个自提点直接在时间下方展开填写，只有增加第二个点时才打开新表单。",
    "6. 首页搜商品 3–6 · 单品购买时，在详情页提供「直接结算」，保留购物车供继续选购。",
    "7. 微信链接 4–6、首页搜商品 6–8 · 选择自提点后把称呼和电话带入视野，将未选地点折叠为「更改自提点」。",
    "8. 装修店铺 7 · 收款方式靠手写。提供现金、转账快捷选项，选择转账后再询问收款地址，另留补充说明。",
    "9. 申请开店 7–8 · 联系与收款整步可跳过。将可选项折叠在店名页下，让申请人直接前往声明。",
    "10. 装修店铺 4–6 · 在封面、店标和介绍旁提供随手可开的预览，避免往返页首核对。", "");
  await writeFile(dir + "/README.md", lines.join("\n"));
}
