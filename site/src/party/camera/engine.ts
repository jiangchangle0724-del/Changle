/**
 * What a game that watches through the camera needs before it can (木头人蹦迪, 憋住别笑): MediaPipe's WebAssembly,
 * served from changle.ca itself (/party/camera/wasm, built by games/party-server), fetched here so the phone can say
 * how far it has come: 3 MB is a second at home and half a minute in a basement bar.
 */
export const WASM = "/party/camera/wasm";
/** what the models run on, unpacked (about 3 MB on the way here) */
export const ENGINE_BYTES = 11_153_617;
/** nothing more of it for this long: the connection is gone */
const STALL_MS = 15_000;

/** in WeChat's own browser: a camera there is up to WeChat */
export const WECHAT = typeof navigator !== "undefined" && /MicroMessenger/i.test(navigator.userAgent);

/** "loading": the camera, and what sees people in its picture, are on their way; "lost": the second never came (the network) */
export type CamStatus = "off" | "loading" | "denied" | "noCamera" | "failed" | "lost" | "on";

/** The network didn't bring it (rather than the phone not managing it). */
export class Lost extends Error {}

/** A big file, telling how many bytes of it are here as they come. */
export async function bring(url: string, onBytes: (got: number) => void): Promise<Uint8Array<ArrayBuffer>[]> {
  const stop = new AbortController();
  let stall = 0;
  const alive = () => {
    window.clearTimeout(stall);
    stall = window.setTimeout(() => stop.abort(), STALL_MS);
  };
  alive();
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok || !r.body) throw new Error(String(r.status));
    const reader = r.body.getReader();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      parts.push(value);
      got += value.byteLength;
      onBytes(got);
    }
    return parts;
  } catch (e) {
    throw new Lost(String(e));
  } finally {
    window.clearTimeout(stall);
  }
}

/** it tried and can't */
export const camDown = (status: CamStatus) => status === "denied" || status === "noCamera" || status === "failed" || status === "lost";

/** Why the camera isn't judging, in words (null when it is). `coming`: how much of the judge has arrived, once the camera is on; `failed`: what to do on a phone that can't. */
export function camTrouble(status: CamStatus, zh: boolean, coming: number | null = null, failed?: string): string | null {
  if (WECHAT && (status === "denied" || status === "noCamera")) {
    const iphone = /iPhone|iPad/.test(navigator.userAgent);
    return zh
      ? `微信里开不了摄像头：点右上角「···」，选「${iphone ? "在 Safari 中打开" : "在浏览器打开"}」`
      : `WeChat can't open the camera: tap ··· at the top right, then ${iphone ? "Open in Safari" : "Open in Browser"}`;
  }
  switch (status) {
    case "loading":
      if (coming !== null) return zh ? `裁判在路上 ${Math.floor(coming * 100)}%` : `The judge is on its way: ${Math.floor(coming * 100)}%`;
      return zh ? "摄像头准备中……" : "Getting the camera ready…";
    case "denied":
      return zh ? "没拿到摄像头权限：在浏览器里允许，或者换 Safari、Chrome 打开，再点一次" : "No camera permission: allow it in the browser, or open this page in Safari or Chrome, then try again";
    case "noCamera":
      return zh ? "这部手机找不到摄像头" : "No camera found on this phone";
    case "lost":
      return zh ? "裁判没请来：网络太慢或者断了，再点一次" : "The judge didn't arrive: the connection is slow or gone. Try again";
    case "failed":
      return failed ?? (zh ? "这部手机认不出画面里的人，大家自己看谁动了" : "This phone can't make people out. Judge by eye");
    default:
      return null;
  }
}
