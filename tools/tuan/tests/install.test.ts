// 放到手机桌面 (T116): which browser a page is open in, and what its phone calls the buttons.
import { describe, expect, it } from "vitest";
import { browserOf, phoneWords, TAPS, toldFrom, type Browser } from "../src/engine/install";

const iphone = (rest: string, os = "18_7") => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15";

describe("which browser", () => {
  it.each<[string, string, Browser, boolean?]>([
    ["Safari, iOS 27: Share is in the page menu", iphone("Version/27.1 Mobile/15E148 Safari/604.1"), "menu"],
    ["one after it", iphone("Version/28.0 Mobile/15E148 Safari/604.1"), "menu"],
    ["iOS 26: behind the three dots", iphone("Version/26.5 Mobile/15E148 Safari/604.1"), "more"],
    ["iOS 18: in the bar", iphone("Version/18.6 Mobile/15E148 Safari/604.1", "18_6"), "bar"],
    ["an iPad that says so", "Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1", "tablet"],
    ["an iPad that says it's a Mac", MAC, "tablet", true],
    ["Chrome", iphone("CriOS/143.0.7300.10 Mobile/15E148 Safari/604.1", "26_0"), "other"],
    ["Edge, which names Safari's version too", iphone("Version/18.0 EdgiOS/143.0 Mobile/15E148 Safari/605.1.15"), "other"],
    ["Firefox", iphone("FxiOS/145.0 Mobile/15E148 Safari/605.1.15"), "other"],
    ["Instagram", iphone("Mobile/15E148 Instagram 400.0.0.0"), "inside"],
    ["Facebook", iphone("Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]"), "inside"],
    ["an app's page with nothing said", iphone("Mobile/15E148"), "inside"],
    ["WeChat on an iPhone", iphone("Mobile/15E148 MicroMessenger/8.0.50(0x18003200) NetType/WIFI Language/zh_CN"), "wechat"],
    ["WeChat on Android", "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0 Mobile Safari/537.36 MicroMessenger/8.0.50", "wechat"],
  ])("%s", (_, ua, is, ipad = false) => {
    expect(browserOf(ua, ipad)).toBe(is);
    expect(TAPS[is].length).toBeGreaterThan(1);
  });

  it("an iPhone's app can be told of things from iOS 16.4 on, by Safari's own number where it says one", () => {
    expect(toldFrom(iphone("Version/16.3 Mobile/15E148 Safari/604.1", "16_3"))).toBe(false);
    expect(toldFrom(iphone("Version/16.4 Mobile/15E148 Safari/604.1", "16_4"))).toBe(true);
    expect(toldFrom(iphone("Version/27.0 Mobile/15E148 Safari/604.1", "18_7"))).toBe(true);
    expect(toldFrom(iphone("CriOS/110.0 Mobile/15E148 Safari/604.1", "15_7"))).toBe(false);
    expect(toldFrom(iphone("Mobile/15E148", "17_0"))).toBe(true);
    expect(toldFrom(MAC)).toBe(true);
  });
});

describe("what the phone calls its buttons", () => {
  it("is in the phone's language, whatever the page is read in", () => {
    expect(phoneWords("zh-CN").home).toBe("添加到主屏幕");
    expect(phoneWords("zh-Hans-CA").home).toBe("添加到主屏幕");
    expect(phoneWords("zh-TW").home).toBe("加入主畫面");
    expect(phoneWords("zh-Hant-CA").home).toBe("加入主畫面");
    expect(phoneWords("zh-HK").home).toBe("加至主畫面");
    expect(phoneWords("en-CA").home).toBe("Add to Home Screen");
    // (as the simulator showed them on iOS 27: not the same in the two)
    expect([phoneWords("zh-TW").share, phoneWords("zh-TW").fold]).toEqual(["分享", "檢視較多"]);
    expect([phoneWords("zh-HK").share, phoneWords("zh-HK").fold]).toEqual(["共享", "檢視更多"]);
    // (one it doesn't know: the English names, beside the buttons as they look)
    expect(phoneWords("ko-KR").home).toBe("Add to Home Screen");
  });
});
