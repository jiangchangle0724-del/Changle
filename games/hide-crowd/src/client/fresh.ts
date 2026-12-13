// Which of a round's events a screen hasn't yet acted on (its calls, notices, sounds, the replay).

/**
 * What has happened since the last look: the events numbered past the last one seen (kept in `seen`).
 * The room numbers them on from round to round (room EVENTS_A_ROUND), because a second round's
 * starting again from one left every screen waiting, with no call, no notice and no sound, for a
 * number past the first round's last (Steve, 2026-12-04: "第二局就没有声音"). Should a list ever come
 * numbered below the last seen, it's a new round's all the same: every event in it is new. An empty
 * list says nothing either way (a round's first frames have none): what was seen stays seen, or a
 * round's events would all play again after any frame without them.
 */
export function freshEvents<E extends { id: number }>(events: readonly E[], seen: { current: number }): E[] {
  if (!events.length) return [];
  if (events[events.length - 1].id < seen.current) seen.current = 0;
  const fresh = events.filter((event) => event.id > seen.current);
  if (fresh.length) seen.current = fresh[fresh.length - 1].id;
  return fresh;
}

/**
 * Filter once at the session boundary, before sounds, notices, arena effects and replay
 * see the history. Keep the cutoff on later packets too (renders can skip a packet).
 * We sacrifice even a genuinely new event in the first frame rather than replay old hits.
 */
export function afterGap() {
  let cutoff = 0;
  let previous = 0;
  return <E extends { id: number }>(events: E[], gap: boolean): E[] => {
    const last = events.at(-1);
    if (!last) return events;
    if (gap) cutoff = last.id;
    else if (last.id < previous) cutoff = 0;
    previous = last.id;
    return cutoff ? events.filter((event) => event.id > cutoff) : events;
  };
}
