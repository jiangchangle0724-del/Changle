/* The pad on its own (src/party/postit/paper/pad.ts), with its clock stepped by hand (pad-lab.html). */
import { Pad } from "../src/party/postit/paper/pad";
import { markerReady } from "../src/party/postit/paper/marker";
import { paperRgb, type PaperColor } from "../src/party/postit/art";

const q = new URLSearchParams(location.search);
const c = document.getElementById("c") as HTMLCanvasElement;
await markerReady();
const pad = new Pad(c, paperRgb((q.get("paper") as PaperColor) ?? "lemon"), q.has("still"), q.has("plain"));
pad.size(innerWidth, innerHeight, 72, q.get("lang") !== "en");
Object.assign(window, { pad, ready: true });
