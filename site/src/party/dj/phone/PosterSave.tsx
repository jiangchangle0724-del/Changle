/**
 * 今晚这张唱片 on a phone (Dec 21; 今晚回顾海报, Dec 2, made over): the night as a picture to keep, there
 * as soon as the set is over, nothing to press for it: the record with a groove for each song in its own
 * colours (album.ts, the TV's), everyone at the table as their 团子 with what they were tonight over
 * their heads (麦霸, 点歌王, 气氛担当), what played and whose, this phone's photos, and the code for
 * someone else's night. Drawn here: nothing goes anywhere till its owner sends it.
 */
import { Download, Share2 } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../../games/registry";
import { recapLink } from "../../../games/recapPoster";
import { haptic } from "../../../lib/sfx";
import { trackShare } from "../../../lib/track";
import { playersOf } from "../../../online/players";
import { useRoom } from "../../../online/RoomContext";
import { firstName } from "../../../shared/dj/midnight";
import type { DjView, ReqView, SeatView } from "../../../shared/protocol";
import { Button } from "../../../ui/Button";
import { Skeleton } from "../../../ui/Skeleton";
import { albumOf, DISPLAY, drawAlbum, fit, groovesOf, labelOf, TEXT, type Groove } from "../album";
import { DumplingArt } from "../crowd/Dumpling";
import { isXmas, propsOf } from "../crowd/moves";
import { colorOf } from "../crowd/who";
import { AUTO_BY } from "../deck/words";
import { useDjNames } from "../names";
import { honorsOf, posterOf, statsOf, type Poster } from "../poster";
import { myPhotos } from "./SendPhotos";

/** three by four: how 小红书 and 朋友圈 show a picture whole */
const W = 1080;
const H = 1440;
/** the 团子 on it at most, and the songs named */
const CROWD = 7;
const SONGS = 5;

const alpha = (hex: string, a: number) => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${a})` : hex;
};

/** A drawn 团子 off the page (DumplingArt) as a picture: arms up, singing out. */
async function pictureOf(svg: SVGSVGElement, color: string): Promise<HTMLImageElement | null> {
  const s = svg.cloneNode(true) as SVGSVGElement;
  s.querySelectorAll(".du-shut, .du-smile").forEach((x) => x.remove());
  s.querySelector(".du-arm.is-left")?.setAttribute("transform", "rotate(126 15 88)");
  s.querySelector(".du-arm.is-right")?.setAttribute("transform", "rotate(-126 105 88)");
  s.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  s.setAttribute("width", "480");
  s.setAttribute("height", "608");
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(s).replaceAll("var(--tc)", color))}`;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

type Guest = { name: string; color: string; art: SVGSVGElement | null; badge: string | null };

async function draw(o: { p: Poster; zh: boolean; host: string | null; songs: ReqView[]; grooves: Groove[]; guests: Guest[]; by: (r: ReqView) => string }): Promise<Blob | null> {
  const { p, zh, songs, grooves, guests } = o;
  await Promise.all([document.fonts.load(`900 100px ${DISPLAY}`, "changle 0123456789"), document.fonts.load(`700 40px ${TEXT}`)]).catch(() => undefined);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d");
  if (!c) return null;
  const main = grooves[0]?.main ?? "#ff5fa2";
  const last = grooves.at(-1)?.second ?? "#b072ff";
  c.fillStyle = "#0e0c22";
  c.fillRect(0, 0, W, H);
  for (const [x, y, r, color, a] of [
    [100, 0, 900, main, 0.42],
    [W, 900, 900, last, 0.3],
  ] as const) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, alpha(color, a));
    g.addColorStop(1, alpha(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  c.textBaseline = "alphabetic";
  const say = (text: string, x: number, y: number, size: number, color: string, font: string, weight = 800) => {
    c.font = `${weight} ${size}px ${font}`;
    c.fillStyle = color;
    c.fillText(text, x, y);
    return c.measureText(text).width;
  };
  say([p.date, o.host && (zh ? `${o.host} 的派对` : `${o.host}'s party`)].filter(Boolean).join(" · "), 64, 100, 34, main, DISPLAY);
  say(zh ? "今晚这张唱片" : "Tonight's record", 60, zh ? 226 : 206, zh ? 116 : 84, "#f5f4fd", DISPLAY, 900);

  // the record, standing behind everyone
  c.save();
  c.shadowColor = "rgba(4, 3, 12, 0.8)";
  c.shadowBlur = 70;
  c.shadowOffsetY = 30;
  c.beginPath();
  c.arc(W / 2, 626, 360, 0, Math.PI * 2);
  c.fillStyle = "#0b0a13";
  c.fill();
  c.restore();
  const count = zh ? `${songs.length} 首歌` : `${songs.length} ${songs.length === 1 ? "song" : "songs"}`;
  drawAlbum(c, W / 2, 626, 360, grooves, labelOf(p.date, count, main)(c));

  // this phone's photos, pinned at the record's sides
  const pins = [
    { x: 906, y: 420, r: 0.1 },
    { x: 176, y: 470, r: -0.12 },
    { x: 900, y: 700, r: -0.07 },
  ];
  const pics = myPhotos.slice(-pins.length);
  for (let i = 0; i < pics.length; i++) {
    const bmp = await createImageBitmap(pics[i]).catch(() => null);
    if (!bmp) continue;
    c.save();
    c.translate(pins[i].x, pins[i].y);
    c.rotate(pins[i].r);
    c.fillStyle = "#ffffff";
    c.shadowColor = "rgba(4, 3, 12, 0.7)";
    c.shadowBlur = 30;
    c.fillRect(-116, -140, 232, 290);
    c.shadowBlur = 0;
    const s = Math.max(208 / bmp.width, 240 / bmp.height);
    c.drawImage(bmp, (bmp.width - 208 / s) / 2, (bmp.height - 240 / s) / 2, 208 / s, 240 / s, -104, -128, 208, 240);
    bmp.close();
    c.restore();
  }

  // everyone, along its foot
  const n = guests.length;
  if (n) {
    const gap = Math.min(186, (W - 90) / n);
    const tall = Math.min(222, gap * 1.36);
    const foot = 1040;
    const art = await Promise.all(guests.map((g) => (g.art ? pictureOf(g.art, g.color) : null)));
    guests.forEach((g, i) => {
      const x = W / 2 + (i - (n - 1) / 2) * gap;
      const f = c.createRadialGradient(x, foot - 4, 0, x, foot - 4, gap * 0.6);
      f.addColorStop(0, alpha(g.color, 0.55));
      f.addColorStop(1, alpha(g.color, 0));
      c.save();
      c.translate(0, (foot - 4) * 0.72);
      c.scale(1, 0.28);
      c.fillStyle = f;
      c.fillRect(x - gap, foot - 4 - gap, gap * 2, gap * 2);
      c.restore();
      const img = art[i];
      if (img) c.drawImage(img, x - (tall * 120) / 152 / 2, foot - tall, (tall * 120) / 152, tall);
      c.textAlign = "center";
      c.font = `800 25px ${TEXT}`;
      c.fillStyle = "#f5f4fd";
      c.fillText(fit(c, g.name, gap - 12), x, foot + 34);
      if (g.badge) {
        c.font = `900 ${zh ? 24 : 23}px ${zh ? DISPLAY : TEXT}`;
        const w = c.measureText(g.badge).width + 34;
        const y = foot - tall - 30;
        c.beginPath();
        c.roundRect(x - w / 2, y - 24, w, 46, 23);
        c.fillStyle = main;
        c.fill();
        c.beginPath();
        c.moveTo(x - 10, y + 20);
        c.lineTo(x, y + 34);
        c.lineTo(x + 10, y + 20);
        c.fill();
        c.fillStyle = "#0e0c22";
        c.fillText(g.badge, x, y + 8);
      }
      c.textAlign = "left";
    });
  }

  // the night in numbers
  let x = 64;
  for (const [k, what] of statsOf(p, zh).slice(0, 4)) {
    x += say(String(k), x, 1134, 44, "#f5f4fd", DISPLAY, 900) + 10;
    x += say(what, x, 1132, 27, "#b6b4d0", TEXT, 700) + 34;
  }
  // what played, and whose
  const hue = new Map(grooves.map((g) => [g.id, g.main]));
  [...songs.filter((r) => r.first), ...songs.filter((r) => !r.first)].slice(0, SONGS).forEach((r, i) => {
    const y = 1194 + i * 43;
    c.beginPath();
    c.arc(76, y - 10, 12, 0, Math.PI * 2);
    c.fillStyle = hue.get(r.id) ?? main;
    c.fill();
    c.beginPath();
    c.arc(76, y - 10, 5, 0, Math.PI * 2);
    c.fillStyle = "#0e0c22";
    c.fill();
    c.font = `800 30px ${TEXT}`;
    const t = fit(c, r.text ?? (zh ? "一首歌" : "A song"), 420);
    let w = say(t, 104, y, 30, "#f5f4fd", TEXT, 800);
    // (跨年: the new year's first song says so)
    if (r.first) w += 16 + say(firstName(r.first, zh), 104 + w + 16, y, 24, "#ffcf6b", TEXT, 800);
    c.font = `700 24px ${TEXT}`;
    say(fit(c, o.by(r), 700 - w - 130), 104 + w + 16, y, 24, "#b6b4d0", TEXT, 700);
  });
  if (songs.length > SONGS) say(zh ? `还有 ${songs.length - SONGS} 首` : `and ${songs.length - SONGS} more`, 104, 1194 + SONGS * 43 - 6, 24, "#b6b4d0", TEXT, 700);

  // the code
  const code = QRCode.create(recapLink(GAME_BY_ID.dj.slug), { errorCorrectionLevel: "M" }).modules;
  const side = 196;
  c.beginPath();
  c.roundRect(W - 64 - side - 24, 1156, side + 24, side + 24, 26);
  c.fillStyle = "#ffffff";
  c.fill();
  c.fillStyle = "#0e0c22";
  const unit = side / code.size;
  for (let row = 0; row < code.size; row++) for (let col = 0; col < code.size; col++) if (code.data[row * code.size + col]) c.fillRect(W - 64 - side - 12 + col * unit, 1168 + row * unit, unit + 0.4, unit + 0.4);
  c.textAlign = "right";
  say(zh ? "扫码，你家也开一场" : "Scan for your own night", W - 64, 1410, 23, "#f5f4fd", TEXT, 800);
  c.textAlign = "left";
  return new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.93));
}

export function PosterSave({ v, zh }: { v: DjView; zh: boolean }) {
  const { now, room } = useRoom();
  const nameOf = useDjNames(zh);
  const box = useRef<HTMLDivElement>(null);
  const [made, setMade] = useState<{ url: string; blob: Blob } | null>(null);
  const [failed, setFailed] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const p = posterOf(v, now(), zh);
  const songs = useMemo(() => albumOf(v), [v.deck?.heard]); // eslint-disable-line react-hooks/exhaustive-deps
  // everyone who was here, whoever was something tonight first; what each was, over their head
  const badges = new Map<string, string>();
  if (p.spark) badges.set(p.spark.pid, zh ? "气氛担当" : "Hype");
  if (p.asker) badges.set(p.asker.pid, zh ? "点歌王" : "Top picker");
  if (p.star) badges.set(p.star.pid, zh ? "麦霸" : "Top singer");
  const seats: SeatView[] = playersOf(room?.seats ?? []);
  const crowd = [...seats.filter((s) => badges.has(s.id)), ...seats.filter((s) => !badges.has(s.id))].slice(0, CROWD).sort((a, b) => seats.indexOf(a) - seats.indexOf(b));
  const props = propsOf(
    seats.map((s) => s.id),
    room?.host,
    isXmas(new Date()),
  );
  const host = room?.host ? nameOf(room.host) : null;

  // drawn once, by itself, a moment after the page is in
  const key = `${v.phaseAt}|${zh}`;
  useEffect(() => {
    let gone = false;
    let url = "";
    const t = window.setTimeout(async () => {
      const art = box.current ? Array.from(box.current.querySelectorAll<SVGSVGElement>("svg")) : [];
      const guests: Guest[] = crowd.map((s, i) => ({ name: s.name, color: colorOf(s), art: art[i] ?? null, badge: badges.get(s.id) ?? null }));
      const grooves = await groovesOf(songs);
      const blob = await draw({ p, zh, host, songs, grooves, guests, by: (r) => (r.auto ? (zh ? AUTO_BY.zh : AUTO_BY.en) : nameOf(r.by)) }).catch(() => null);
      if (gone) return;
      if (!blob) return setFailed(true);
      url = URL.createObjectURL(blob);
      setMade({ url, blob });
    }, 60);
    return () => {
      gone = true;
      window.clearTimeout(t);
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const file = made ? new File([made.blob], `changle-dj-${p.date.replace(/\s+/g, "")}.jpg`, { type: "image/jpeg" }) : null;
  const canShare = !!file && !!navigator.canShare?.({ files: [file] });
  const save = async () => {
    if (!made || !file) return;
    haptic(15);
    if (canShare) {
      try {
        await navigator.share({ files: [file], title: zh ? "今晚这张唱片" : "Tonight's record" });
        trackShare("dj");
        return;
      } catch (e) {
        // (the share sheet closed without a pick: nothing more to do)
        if ((e as { name?: string }).name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = made.url;
    a.download = file.name;
    a.click();
    trackShare("dj");
    setSaid(zh ? "存好了" : "Saved");
  };
  const words = [zh ? "今晚这张唱片" : "Tonight's record", p.date, ...statsOf(p, zh).map(([n, what]) => `${n} ${what}`), ...honorsOf(p, zh, nameOf).map((h) => `${h.what}: ${h.who}`)].join(zh ? "，" : ", ");
  return (
    <section className="djr-end-poster" aria-label={zh ? "今晚的海报" : "Tonight's poster"}>
      <div ref={box} hidden>
        {crowd.map((s) => (
          <DumplingArt key={s.id} prop={props.get(s.id) ?? "sprout"} />
        ))}
      </div>
      {made ? <img src={made.url} width={W} height={H} alt={words} /> : <div className="djr-end-wait">{failed ? <p>{zh ? "这台手机画不了海报，电视上那张可以拍下来" : "This phone couldn't draw it. Take a photo of the TV's"}</p> : <Skeleton lang={zh ? "zh" : "en"} lines={1} height="100%" />}</div>}
      {!failed && (
        <Button tone="primary" size="lg" block disabled={!made} icon={canShare ? Share2 : Download} onClick={() => void save()}>
          {said ?? (canShare ? (zh ? "发给朋友，或者存下来" : "Send it or save it") : zh ? "存下这张海报" : "Save the poster")}
        </Button>
      )}
    </section>
  );
}
