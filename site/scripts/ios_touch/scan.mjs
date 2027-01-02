/**
 * The camera that reads QR codes, with two fingers on it, on an iPhone (../ios_touch.mjs). Steve, 2027-01-01, from the sofa:
 * they made the whole page bigger, the camera's picture stayed as it was, and the TV's code was never read. A page is
 * pinched first without the camera, to see that two fingers do zoom one here. The simulator has no camera: a drawn room
 * stands in, with a TV and a code on it that is too small to read until the camera comes nearer, and an iPhone's own zoom.
 * (Every browser's: tests/visual/scan.spec.ts.)
 */
import QRCode from "qrcode";

const { size, data } = QRCode.create("https://changle.ca/t/GTMD?from=qr", { errorCorrectionLevel: "M" }).modules;
const room = ({ size, data, dots }) => {
  const code = document.createElement("canvas");
  code.width = code.height = (size + 6) * 16;
  const ink = code.getContext("2d");
  ink.fillStyle = "#fff";
  ink.fillRect(0, 0, code.width, code.height);
  ink.fillStyle = "#0e0c22";
  data.forEach((on, i) => on && ink.fillRect(((i % size) + 3) * 16, (Math.floor(i / size) + 3) * 16, 16, 16));
  const open = async () => {
    let zoom = 1;
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1920;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    let tick = 0;
    const draw = () => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = "#4a4038";
      g.fillRect(0, 0, 1080, 1920);
      g.setTransform(zoom, 0, 0, zoom, 540, 960);
      g.fillStyle = "#131030";
      g.fillRect(-380, -240, 760, 430);
      for (let i = 0; i < 9; i++) (g.fillStyle = ["#ff5fa2", "#8c86ff", "#ffb82e"][i % 3]), g.fillRect(-340, -200 + i * 40, 120 + ((i * 53) % 90), 14);
      const side = (size + 6) * dots;
      g.drawImage(code, 30 - side / 2, -20 - side / 2, side, side);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = tick++ % 2 ? "#000" : "#111";
      g.fillRect(0, 0, 2, 2);
    };
    draw();
    setInterval(draw, 120);
    const stream = c.captureStream(10);
    const [track] = stream.getVideoTracks();
    track.getCapabilities = () => ({ zoom: { min: 1, max: 10 } });
    track.getSettings = () => ({ facingMode: "environment", zoom });
    track.applyConstraints = async (asked) => void (zoom = asked?.advanced?.[0]?.zoom ?? zoom);
    return (window.drawnCamera = stream);
  };
  // (Safari may have no cameras at all to ask for at an address without https)
  if (window.MediaDevices) MediaDevices.prototype.getUserMedia = open;
  if (!navigator.mediaDevices) Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: open } });
  return 1;
};
const big = "window.visualViewport.scale";
const lit = `document.querySelector('.scan-steps [aria-pressed="true"]')?.textContent ?? ""`;

export default async (h) => {
  await h.open("/", { players: 0 });
  await h.seen(".dock-join", 60000);
  await h.calm();
  await h.glass({ do: "pinch", scale: 2.5, speed: 2 });
  await h.wait(1500);
  const page = await h.js(big);
  h.check(page > 1.2, `two fingers zoom a page here (${page.toFixed(2)} times)`);
  await h.shot("scan-0-a-page");

  // (afresh: a page that was zoomed lies elsewhere on the glass)
  await h.open("/", { players: 0 });
  await h.seen(".dock-join", 60000);
  await h.calm();
  await h.js(`(${room})(${JSON.stringify({ size, data: Array.from(data), dots: 0.45 })})`);
  await h.js(`(() => { window.where = []; for (const t of ["touchstart", "gesturestart"]) document.addEventListener(t, (e) => window.where.push([t, e.defaultPrevented, ...Array.from(e.touches ?? []).map((f) => [Math.round(f.clientX), Math.round(f.clientY), f.target.className || f.target.tagName])]), { passive: true }); return 1; })()`);
  await h.tap(".dock-join");
  await h.seen(".join-scan", 20000);
  await h.wait(800);
  await h.tap(".join-scan");
  const there = await h.seen(".scan-steps", 60000);
  h.check(there, "the camera is on, with its three steps");
  await h.wait(1500);
  await h.shot("scan-1-far");
  h.check((await h.js(lit)) === "1×", "as far as it was");

  await h.glass({ do: "pinch", scale: 3, speed: 2 });
  await h.wait(1500);
  const [now, step] = [await h.js(big), await h.js(lit)];
  h.say("the fingers:", JSON.stringify(await h.js("window.where")));
  h.check(now === 1, `the page stays as it is (${now})`);
  h.check(parseFloat(step) > 1.3, `the camera comes nearer (${step})`);
  await h.shot("scan-2-nearer");

  await h.tap(".scan-steps button", 2);
  await h.wait(600);
  const at4 = await h.js(`location.pathname.startsWith("/t/") ? "4×" : ${lit}`);
  h.check(at4 === "4×", `and a step goes straight there (${at4})`);
  if (!(await h.until(`location.pathname === "/t/GTMD"`, 4000))) await h.glass({ do: "pinch", scale: 2, speed: 2 });
  h.check(await h.until(`location.pathname === "/t/GTMD"`, 30000), "near enough, the code is read, and its table opens");
};
