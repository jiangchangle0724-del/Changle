import { useEffect, useState, type RefObject } from "react";

/**
 * On a phone the keyboard covers the drawing you are guessing at. While a box inside `stage` has the
 * keyboard up, this is true and the stage knows how much of the screen is left (--vvh, --vvt: the part
 * you can see, and how far the page was pushed up to show the box): draw-wall.css fits the hint, the
 * board and the box into just that.
 */
export function useTyping(stage: RefObject<HTMLElement | null>): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    // how tall the page is without a keyboard. Most phones leave it so and lay the keyboard over it; on
    // some (older Android, WeChat's browser there) the page itself gets shorter
    let wide = 0;
    let full = 0;
    const look = () => {
      if (window.innerWidth !== wide) {
        wide = window.innerWidth;
        full = 0;
      }
      full = Math.max(full, window.innerHeight);
      const el = stage.current;
      const box = document.activeElement;
      const on = !!el && box instanceof HTMLInputElement && el.contains(box) && vv.height < full - 110 && vv.scale < 1.05;
      if (on) {
        el.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
        el.style.setProperty("--vvt", `${Math.round(vv.offsetTop)}px`);
      }
      setTyping(on);
    };
    // (the keyboard is going: back to the whole screen at once. An iPhone may still say the page is pushed up)
    const blur = () => window.setTimeout(look, 0);
    vv.addEventListener("resize", look);
    vv.addEventListener("scroll", look);
    document.addEventListener("focusin", look);
    look();
    document.addEventListener("focusout", blur);
    return () => {
      vv.removeEventListener("resize", look);
      vv.removeEventListener("scroll", look);
      document.removeEventListener("focusin", look);
      document.removeEventListener("focusout", blur);
    };
  }, [stage]);
  return typing;
}
