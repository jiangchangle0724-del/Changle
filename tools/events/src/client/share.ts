// 叫上朋友: a picture of the ticket with a code to scan (for WeChat groups, Moments and 小红书, where a
// link can't be tapped), or the event's own link. Loaded only when someone shares.
import type { Lang } from "../labels";
import type { World } from "../view/days";
import type { Ev } from "../view/ev";
import * as I from "../view/icons";
import { dayName, pick2, placeOf, whenOf } from "../view/parts";
import { poster } from "./poster";
import { Sheet } from "./sheet";
import { track } from "./track";

export interface Tools {
  lang: Lang;
  say: (words: string, ms?: number) => void;
  close: string;
}

const wechat = () => /MicroMessenger/i.test(navigator.userAgent);

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // an older browser, or WeChat's: by way of a field
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    (Sheet.top?.el ?? document.body).append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      // nothing more to try
    }
    ta.remove();
    return ok;
  }
}

export function shareEvent(e: Ev, day: string, w: World, o: Tools) {
  const t = pick2(o.lang);
  const link = `https://changle.ca/go/e/${e.s}?${new URLSearchParams({ lang: o.lang, from: "friend" })}`;
  const line = [`${dayName(day, w)} ${whenOf(e, day, o.lang).big}`, placeOf(e, o.lang)].filter(Boolean).join(t("｜", " | "));
  const text = `${e.t}\n${line}`;
  const canShare = !!navigator.share && !wechat();
  const s = Sheet.open({
    id: "s-share",
    close: o.close,
    html:
      `<h2 class="panel-h">${t("叫上朋友一起去", "Bring a friend")}</h2><div class="pad"><div class="post" style="position:relative;width:min(62vw,250px);aspect-ratio:3/4;margin:0 auto;border-radius:18px;overflow:hidden;background:var(--raised);box-shadow:var(--lift-2)"></div>` +
      `<p class="fine" style="text-align:center;margin:10px 0 2px">${wechat() ? t("长按图片，发给朋友或存到手机", "Long-press the picture to send or save it") : t("发图、发链接都行，扫码就能看", "Send the picture or the link")}</p>` +
      `<div class="mine-acts" style="padding:8px 0 0">${canShare ? `<button type="button" class="btn main" data-s1>${I.SHARE}<span>${t("发给朋友", "Send")}</span></button>` : ""}<button type="button" class="btn" data-s2>${I.PICTURE}<span>${t("存图片", "Save picture")}</span></button><button type="button" class="btn" data-s3>${I.LINK}<span>${t("复制链接", "Copy link")}</span></button></div></div>`,
  });
  let file: File | null = null;
  const box = s.el.querySelector<HTMLElement>(".post")!;
  poster(e, day, w)
    .then(async (blob) => {
      file = new File([blob], `changle-${e.s}.jpg`, { type: blob.type });
      const img = new Image();
      img.alt = e.t;
      // (a data: address: WeChat can't save a picture from a blob: one)
      img.src = await new Promise<string>((done, fail) => {
        const r = new FileReader();
        r.onload = () => done(String(r.result));
        r.onerror = fail;
        r.readAsDataURL(blob);
      });
      // in WeChat the picture itself is what's pressed and held
      img.style.cssText = "width:100%;height:100%;object-fit:cover;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto";
      box.replaceChildren(img);
      img.animate({ opacity: [0, 1] }, 200);
    })
    .catch(() => box.remove());
  s.el.addEventListener("click", async (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>("[data-s1],[data-s2],[data-s3]");
    if (!b) return;
    if ("s1" in b.dataset) {
      try {
        // (an iPhone gets the link alone: with words beside it, Copy in its share sheet takes the words and leaves the link behind)
        const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
        await navigator.share({ title: e.t, ...(!iphone && { text }), url: link });
        track("share");
      } catch (err) {
        if ((err as Error).name !== "AbortError" && (await copy(`${text}\n${link}`))) o.say(t("已复制，去微信粘贴", "Copied: paste it in a chat"));
      }
    } else if ("s2" in b.dataset) {
      if (!file) return o.say(t("图还在画，等一下", "Still drawing, one moment"));
      track("share");
      if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] }))
        return void navigator.share({ files: [file] }).catch(() => undefined);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
    } else if (await copy(`${text}\n${link}`)) {
      track("share");
      o.say(t("已复制，去微信粘贴", "Copied: paste it in a chat"));
    }
  });
}

/** The wallet, for friends: one address with all of it (/go/s/…), or as words. */
export async function sharePlan(slugs: string[], lines: string[], asText: boolean, o: Tools) {
  if (!slugs.length) return;
  const t = pick2(o.lang);
  const url = `https://changle.ca/go/s/${slugs.join(",")}?${new URLSearchParams({ lang: o.lang, from: "friend" })}`;
  if (!asText && navigator.share && !wechat()) {
    try {
      await navigator.share({ title: t("想约你去这几场", "Want to go to these?"), url });
      track("share");
      return;
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
    }
  }
  const words = asText && lines.length ? `${t("想约你去这几场：", "Want to go to these?")}\n\n${lines.join("\n")}\n\n${url}` : `${t("想约你去这几场：", "Want to go to these?")} ${url}`;
  if (await copy(words)) {
    track("share");
    o.say(t("已复制，去微信粘贴", "Copied: paste it in a chat"));
  }
}
