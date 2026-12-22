// Sounds made here with Web Audio, with no file to fetch: a new order's chime on the merchant's pages
// (ding.tsx), and 到你了 for whoever waits in a line (Line.tsx). A browser lets a page make a sound
// only after a tap on it, so taps get the sound ready.
import { useEffect } from "preact/hooks";

let audio: AudioContext | null = null;

/** The sound, made ready (from a tap: before one, a browser keeps it silent). */
export function readySound(): void {
  try {
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume().catch(() => undefined);
  } catch {
    audio = null;
  }
}

/** Taps and keys on the page get the sound ready, until it is (the phone can stop it again in the background: then the next tap). */
export function useSoundReady(): void {
  useEffect(() => {
    const events = ["pointerdown", "pointerup", "touchend", "keydown"] as const;
    const go = () => audio?.state !== "running" && readySound();
    for (const event of events) addEventListener(event, go, true);
    return () => {
      for (const event of events) removeEventListener(event, go, true);
    };
  }, []);
}

/** Notes, each its pitch and when after the first: soft sines that ring out. */
export async function notes(list: [number, number][]): Promise<void> {
  const sound = audio;
  if (!sound) return;
  if (sound.state !== "running") await sound.resume().catch(() => undefined);
  if (sound.state !== "running") return;
  const start = sound.currentTime + 0.02;
  for (const [hz, after] of list) {
    const tone = sound.createOscillator();
    const loud = sound.createGain();
    tone.type = "sine";
    tone.frequency.value = hz;
    loud.gain.setValueAtTime(0.0001, start + after);
    loud.gain.exponentialRampToValueAtTime(0.3, start + after + 0.012);
    loud.gain.exponentialRampToValueAtTime(0.0001, start + after + 0.6);
    tone.connect(loud).connect(sound.destination);
    tone.start(start + after);
    tone.stop(start + after + 0.65);
  }
}

/** 到你了: three notes rising, twice over, and a buzz where the phone can. */
export function ringTurn(): void {
  void notes([0, 0.95].flatMap((from): [number, number][] => [[784, from], [1046.5, from + 0.16], [1318.5, from + 0.32]]));
  // (a phone buzzes only for a page that has been tapped: asking before that only earns a warning)
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([220, 120, 220, 120, 420]);
}
