// The page's own time: this device's, less however long it has been held. Everything a screen works out from
// when a frame came (the clocks, the crowd between two frames, the hour of the day) reads it here, so holding
// it stops all of it at once. Only a phone playing by itself holds it (Room.tsx: a menu open, the page put
// away); a room on the server doesn't wait for anyone.
let heldFor = 0;
let heldSince: number | null = null;

export const wallNow = (): number => (heldSince ?? Date.now()) - heldFor;
export const isHeld = (): boolean => heldSince !== null;

export function hold(on: boolean): void {
  if (on) heldSince ??= Date.now();
  else if (heldSince !== null) {
    heldFor += Date.now() - heldSince;
    heldSince = null;
  }
}
