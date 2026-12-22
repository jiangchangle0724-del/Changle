import { Check, Copy, ImageDown, Maximize } from "lucide-react";
import QRCode from "qrcode";
import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Lang, T } from "../i18n";
import { askWhere } from "../lib/here";
import { reduced } from "../lib/motion";
import { nyeNow } from "../router";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { nye } from "./nyeText";

type Season = { season?: "nye" | "cny" };

// Read the wall clock at each whole second, including after the browser suspends a background tab.
export function useClock() {
  const [now, setNow] = useState(nyeNow);
  useEffect(() => {
    let timer: number;
    const tick = () => {
      window.clearTimeout(timer);
      const date = nyeNow();
      setNow(date);
      timer = window.setTimeout(tick, 1000 - date.getMilliseconds());
    };
    tick();
    // (a TV on Los Angeles's time in Vancouver: an hour behind; the next tick has it right)
    void askWhere();
    document.addEventListener("visibilitychange", tick);
    return () => {
      document.removeEventListener("visibilitychange", tick);
      window.clearTimeout(timer);
    };
  }, []);
  return now;
}

export function useGameIndex(count: number) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), 20_000);
    return () => window.clearInterval(timer);
  }, [count]);
  return index;
}

export const Confetti = memo(function Confetti({ season = "nye" }: Season) {
  if (reduced()) return null;
  return (
    <div className={season + "-confetti"} aria-hidden="true">
      {Array.from({ length: 72 }, (_, i) => (
        <i key={i} style={{
          left: (i * 37) % 100 + "%",
          "--delay": (i % 16) - 5,
          "--drift": ((i * 17) % 31 - 15) * 100 + "%",
        } as CSSProperties} />
      ))}
    </div>
  );
});

export function Units({ left, season = "nye" }: { left: number } & Season) {
  const { tr } = useStore();
  const values = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  return (
    <div className={season + "-units"} role="timer">
      {(["days", "hours", "minutes", "seconds"] as const).map((unit, i) => (
        <div key={unit} className={season + "-unit" + (values[i] >= 100 ? " " + season + "-triple" : "")}>
          <div className={season + "-value"}>
            {String(values[i]).padStart(2, "0").split("").map((digit, j) => (
              <span className={season + "-digit"} key={j + digit}>{digit}</span>
            ))}
          </div>
          <small>{tr(nye[unit])}</small>
        </div>
      ))}
    </div>
  );
}

export function FullScreen({ season = "nye" }: Season) {
  const { tr } = useStore();
  const [full, setFull] = useState(Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (full || !document.fullscreenEnabled) return null;
  return (
    <div className={season + "-fullscreen"}>
      <Button tone="quiet" icon={Maximize} onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}>
        {tr(nye.fullscreen)}
      </Button>
    </div>
  );
}

// Both posters use the same export size and leave a four-module quiet zone around the QR.
export async function posterCanvas(link: string, ink = "color-bg") {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(`--${name}`).trim();
  const night = token(ink);
  const qr = await QRCode.toCanvas(link + "poster", {
    margin: 4, scale: 7, errorCorrectionLevel: "M", color: { dark: night, light: token("color-paper") },
  });
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx, qr, token, night };
}

export async function posterFile(canvas: HTMLCanvasElement, name: string) {
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject()));
  return new File([png], name, { type: "image/png" });
}

type MakePoster = (lang: Lang) => Promise<File>;

async function sharePoster(lang: Lang, makePoster: MakePoster) {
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

async function copyLink(url: string) {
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

export function Share({ season = "nye", link, label, makePoster }: Season & {
  link: string;
  label: T;
  makePoster: MakePoster;
}) {
  const { lang, tr, ui } = useStore();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const reset = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(reset.current), []);
  const copy = async () => {
    setFailed(false);
    try {
      await copyLink(link + "wx");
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
      await sharePoster(lang, makePoster);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={season + "-share"}>
      <Button tone="quiet" busy={busy} icon={ImageDown} onClick={poster}>{tr(label)}</Button>
      <Button tone="quiet" icon={copied ? Check : Copy} onClick={copy}>
        <span role="status">{ui(copied ? "copied" : "copyLink")}</span>
      </Button>
      {failed && <p role="alert">{tr(nye.failed)}</p>}
    </div>
  );
}
