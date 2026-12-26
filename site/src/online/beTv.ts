import { primeAudio } from "../lib/primeAudio";
import { navigate } from "../router";
import { useRoom } from "./RoomContext";

/** The whole screen, and sideways, where a browser lets a page have them (Android, a computer; an iPhone gives neither). Inside the tap. */
export function fillScreen() {
  void document.documentElement
    .requestFullscreen?.({ navigationUI: "hide" })
    .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape"))
    .catch(() => {});
}

/**
 * This phone turns into the table's big screen (the DJ booth's: it's the speaker, a page of its own). Its seat stays,
 * asleep, for 变回玩家; a host first hands the table to somebody who's still on their phone, so there's always one.
 * Inside the tap: the sound is woken for that page (an iPhone allows it only then), and it goes sideways where a
 * browser lets a page (Android).
 */
export function useBeTv() {
  const { room, me, isHost, code, act } = useRoom();
  return () => {
    const next = isHost ? room?.seats.find((s) => s.id !== me && s.on && !s.watch) : undefined;
    if (next) act({ a: "makeHost", pid: next.id });
    primeAudio();
    fillScreen();
    // (the word about the host goes first)
    window.setTimeout(() => navigate(`/tv/${code}`), next ? 120 : 0);
  };
}
