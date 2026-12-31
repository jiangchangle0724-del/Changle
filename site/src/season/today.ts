import { useEffect, useState } from "react";
import { nyeNow } from "../router";

/** Something for the first time the front page is opened of a day, on this phone: there for `lasts` ms, and gone until tomorrow. */
export function useOnceToday(key: string, lasts: number): boolean {
  const [on, setOn] = useState(() => {
    try {
      const today = nyeNow().toDateString();
      const had = localStorage.getItem(key);
      localStorage.setItem(key, today);
      return had !== today;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!on) return;
    const over = window.setTimeout(() => setOn(false), lasts);
    return () => window.clearTimeout(over);
  }, [on, lasts]);
  return on;
}
