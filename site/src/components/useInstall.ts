import { useEffect, useState } from "react";
import { copyText } from "../lib/clipboard";
import { homeSfx as sfx } from "../lib/homeAudio";
import { stepsFor, stopAsking, way, type Way } from "../lib/install";

/** The site on this phone's home screen, for a sheet that offers it (InstallSheet, BiggerSheet): what this browser can do, and whether it is done. */
export function useInstall(open: boolean) {
  // (what it was when the sheet opened: Chrome's offer is gone once it has been taken)
  const [how, setHow] = useState<Way | null>(way);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (open) {
      setHow(way());
      setDone(false);
      setCopied(false);
    }
  }, [open]);
  useEffect(() => {
    const landed = () => {
      stopAsking();
      setDone(true);
    };
    window.addEventListener("appinstalled", landed);
    return () => window.removeEventListener("appinstalled", landed);
  }, []);
  const android = /Android/.test(navigator.userAgent);
  const ask = async () => {
    const offer = window.installOffer;
    if (!offer) return setHow("menu");
    const { outcome } = await offer.prompt();
    // (an offer is good for one answer)
    window.installOffer = null;
    if (outcome === "accepted") {
      stopAsking();
      sfx.clink();
      setDone(true);
    } else setHow("menu");
  };
  const copy = (address = "https://changle.ca") => copyText(address).then(setCopied);
  return { how, steps: how && how !== "ask" ? stepsFor(how, android) : [], done, ask, copied, copy, android };
}
