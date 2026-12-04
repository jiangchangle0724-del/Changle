// A turn toward an angle that eases in and out and comes to rest on it: the table's as the turn passes
// (RoundBoard.tsx), and a move's camera's as it follows the token round (ui/Ride.tsx).

/** The steps a turn is worked out in (s), however far apart the frames come. */
const STEP = 1 / 240;

/**
 * A frame of a turn toward `goal` (degrees), `dt` seconds on from the last: no faster than `max`
 * degrees a second, its speed changing by `accel` a second at most, slowing so as to stop on the goal.
 * Within a twentieth of a degree and hardly moving, it's there, and still: `true`.
 *
 * Worked out in steps of a 240th of a second, not a frame at a time. The speed that just stops in time
 * (the root of twice `accel` times what's left) is right for a moment and too much for a long frame:
 * on a screen drawing fewer than thirty frames a second the turn went past its goal and back again by
 * a quarter of a degree, every frame, and never came to rest. The board trembled, drawn again each
 * frame for nothing, and the map that follows the team on turn never stood still either (12-04). In
 * steps this small it goes past its goal by an eighth of a degree at the most as it stops (half a
 * degree, a frame at a time at sixty a second).
 */
export function turnStep(s: { at: number; vel: number }, goal: number, dt: number, max: number, accel: number): boolean {
  let left = dt;
  while (left > 1e-9) {
    const h = Math.min(STEP, left);
    left -= h;
    const err = goal - s.at;
    const want = Math.sign(err) * Math.min(max, Math.sqrt(2 * accel * Math.abs(err)));
    s.vel += Math.max(-accel * h, Math.min(accel * h, want - s.vel));
    s.at += s.vel * h;
    if (Math.abs(goal - s.at) < 0.05 && Math.abs(s.vel) < 3) {
      s.at = goal;
      s.vel = 0;
      return true;
    }
  }
  return false;
}
