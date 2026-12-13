/** One banner at a time. The outstanding timer is also the busy flag. */
export function callQueue<T>(show: (item: T | null) => void, duration: number, limit: number) {
  const waiting: T[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  function next() {
    timer = undefined;
    if (!waiting.length) return show(null);
    show(waiting.shift()!);
    timer = setTimeout(next, duration);
  }
  return {
    add(items: T[]) {
      waiting.push(...items);
      if (waiting.length > limit) waiting.splice(0, waiting.length - limit);
      if (timer === undefined) next();
    },
    reset() {
      clearTimeout(timer);
      timer = undefined;
      waiting.length = 0;
      show(null);
    }
  };
}
