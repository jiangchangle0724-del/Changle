import { Check, Copy, ImageDown, Maximize } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lang, T } from "../i18n";
import { handOut } from "../lib/handOut";
import { askWhere, hereNow } from "../lib/here";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { nye } from "./nyeText";

// Read the wall clock at each whole second, including after the browser suspends a background tab.
export function useClock() {
  const [now, setNow] = useState(hereNow);
  useEffect(() => {
    let timer: number;
    const tick = () => {
      window.clearTimeout(timer);
      const date = hereNow();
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

export function FullScreen() {
  const { tr } = useStore();
  const [full, setFull] = useState(Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (full || !document.fullscreenEnabled) return null;
  return (
    <div className="nye-fullscreen">
      <Button tone="quiet" icon={Maximize} onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}>
        {tr(nye.fullscreen)}
      </Button>
    </div>
  );
}

type MakePoster = (lang: Lang) => Promise<File>;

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

export function Share({ link, label, makePoster }: {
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
      await handOut(await makePoster(lang), { lang });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="nye-share">
      <Button tone="quiet" busy={busy} icon={ImageDown} onClick={poster}>{tr(label)}</Button>
      <Button tone="quiet" icon={copied ? Check : Copy} onClick={copy}>
        <span role="status">{ui(copied ? "copied" : "copyLink")}</span>
      </Button>
      {failed && <p role="alert">{tr(nye.failed)}</p>}
    </div>
  );
}
