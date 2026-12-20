import { Check, Copy, ImageDown, Tv, Users } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { GAME_BY_ID, type GameMeta } from "../games/registry";
import { t, type Lang } from "../i18n";
import { setLight } from "../lib/motion";
import { back, go, nyeNow } from "../router";
import { usePenaltyText, useStore } from "../store";
import { Button } from "../ui/Button";
import { GameHeader } from "../ui/GameHeader";
import { Countdown } from "./NyeTv";
import { nye, tonight } from "./nyeText";
import "./nye.css";

const kids = [GAME_BY_ID.draw, GAME_BY_ID.postit, GAME_BY_ID.straightface];
const link = "https://changle.ca/nye?from=";

function Pick({ game, small }: { game: GameMeta; small?: boolean }) {
  const { lang, tr, ui } = useStore();
  const { isCustom } = usePenaltyText();
  const how = tr(isCustom && game.howCustom ? game.howCustom : game.how);
  const other = lang === "zh" ? "en" : "zh";
  return (
    <article className={`nye-pick ui-category-${game.category}`}>
      <game.icon className="nye-icon" aria-hidden="true" strokeWidth={1.8} />
      <h3>
        {tr(game.name)}
        {!small && <small lang={other === "zh" ? "zh-CN" : "en"}>{game.name[other]}</small>}
      </h3>
      <span className="nye-min">
        <Users aria-hidden="true" />
        <span aria-hidden="true">{game.minPlayers}+</span>
        <span className="ui-visually-hidden">{ui("playersCount", { n: `${game.minPlayers}+` })}</span>
      </span>
      <Button tone="quiet" onClick={() => go({ kind: "home", tab: "party", game: game.id })}>
        {tr(nye.play)}<span className="ui-visually-hidden"> {tr(game.name)}</span>
      </Button>
      {!small && <p title={how}>{how}</p>}
    </article>
  );
}

// The artwork has its own 1080 × 1350 coordinate system. Use the room's ink, light,
// kind colours and typefaces, with enough quiet space around the QR for a phone camera.
async function makePoster(lang: Lang) {
  const now = nyeNow();
  const year = now.getFullYear() + (now.getMonth() === 0 && now.getDate() === 1 ? 0 : 1);
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(`--${name}`).trim();
  const night = token("color-bg");
  const gold = token("gel-honey");
  const qr = await QRCode.toCanvas(link + "poster", {
    margin: 4, scale: 7, errorCorrectionLevel: "M", color: { dark: night, light: token("color-paper") },
  });
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  const text = (value: string, x: number, y: number, size: number, color: string, width: number) => {
    ctx.fillStyle = color;
    ctx.font = `800 ${size}px ${token("font-display")}`;
    ctx.fillText(value, x, y, width);
  };
  const light = ctx.createRadialGradient(540, 0, 0, 540, 0, 900);
  light.addColorStop(0, gold);
  light.addColorStop(1, night);
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  // Clock ticks framing the year, with longer marks on each hour.
  ctx.save();
  ctx.translate(540, 595);
  ctx.fillStyle = gold;
  for (let i = -12; i <= 12; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI / 30);
    ctx.fillRect(-3, -524, 6, i % 5 === 0 ? 50 : 20);
    ctx.restore();
  }
  ctx.restore();
  text(String(year), 540, 370, 204, gold, 710);
  text(t(lang, nye.together), 540, 484, lang === "zh" ? 80 : 42, token("color-text"), 940);
  tonight.forEach((game, i) => {
    const y = 550 + 92 * i;
    ctx.fillStyle = token(`type-${game.category}`);
    ctx.beginPath();
    ctx.roundRect(96, y, 888, 80, 40);
    ctx.fill();
    text(t(lang, game.name), 540, y + 56, 44, night, 800);
  });
  ctx.drawImage(qr, 96, 1052);
  ctx.textAlign = "left";
  text("changle.ca/nye", 400, 1158, 52, gold, 590);
  text(t(lang, nye.scan), 400, 1236, 32, token("color-text"), 590);
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject()));
  return new File([png], `changle-${year}.png`, { type: "image/png" });
}

async function sharePoster(lang: Lang) {
  const file = await makePoster(lang);
  const data = { files: [file] };
  if (navigator.share && navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      // A browser that declines the file can still save the picture.
    }
  }
  const a = document.createElement("a");
  a.download = file.name;
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function copyLink() {
  const url = link + "wx";
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const field = document.createElement("textarea");
    field.value = url;
    field.readOnly = true;
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    try {
      field.select();
      if (!document.execCommand("copy")) throw new Error();
    } finally {
      field.remove();
    }
  }
}

function Share() {
  const { lang, tr, ui } = useStore();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const reset = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(reset.current), []);
  const copy = async () => {
    setFailed(false);
    try {
      await copyLink();
      setCopied(true);
      clearTimeout(reset.current);
      reset.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setFailed(true);
    }
  };
  const poster = async () => {
    setFailed(false);
    setBusy(true);
    try {
      await sharePoster(lang);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="nye-share">
      <Button tone="quiet" busy={busy} icon={ImageDown} onClick={poster}>{tr(nye.poster)}</Button>
      <Button tone="quiet" icon={copied ? Check : Copy} onClick={copy}>
        <span role="status">{ui(copied ? "copied" : "copyLink")}</span>
      </Button>
      {failed && <p role="alert">{tr(nye.failed)}</p>}
    </div>
  );
}

export default function Nye() {
  const { lang, tr, setLang } = useStore();
  useEffect(() => {
    setLight(getComputedStyle(document.documentElement).getPropertyValue("--gel-honey").trim());
  }, []);
  return (
    <div className="nye">
      <GameHeader title={nye.title} lang={lang} onBack={back} onLang={() => setLang(lang === "zh" ? "en" : "zh")} />
      <Countdown />
      <section className="nye-five">
        <h2>{tr(nye.five)}</h2>
        {tonight.map((game) => <Pick key={game.id} game={game} />)}
      </section>
      <section className="nye-kids">
        <h2>{tr(nye.kids)}</h2>
        {kids.map((game) => <Pick key={game.id} game={game} small />)}
      </section>
      <div className="nye-tv-link">
        <Button block icon={Tv} onClick={() => go({ kind: "nye", tv: true })}>{tr(nye.tv)}</Button>
        <p>{tr(nye.tvHint)}</p>
      </div>
      <Share />
    </div>
  );
}
