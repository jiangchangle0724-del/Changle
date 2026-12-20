// Only the installed app paints a preview under a swipe.
export function edgePreview(previous: () => HTMLElement | undefined, token: (name: string) => string) {
  let page: HTMLElement | undefined, under: HTMLElement | undefined;
  let width = 0, x = 0;
  let slide: Animation | undefined, reveal: Animation | undefined;

  function cancel() {
    if (slide) slide.onfinish = null;
    slide?.cancel();
    reveal?.cancel();
    slide = reveal = undefined;
  }
  function clear() {
    cancel();
    if (page) {
      page.style.removeProperty("transform");
      page.classList.remove("swiping");
    }
    under?.remove();
    under = page = undefined;
  }
  const front = (px: number) => ({ transform: "translateX(" + px + "px)" });
  function behind(px: number) {
    const left = width - px;
    return { ...front(-left * depth), filter: "brightness(" + (1 - dim * left / width) + ")",
      clipPath: "inset(0 " + left * (1 - depth) + "px 0 0)" };
  }
  const depth = -parseFloat(token("page-depth")) / 100;
  const dim = 1 - Number(token("page-dim"));
  function paint(main: HTMLElement, offset: number, size: number) {
    width = size;
    x = offset;
    if (!page) {
      page = main;
      under = previous();
      if (under) document.body.append(under);
      page.classList.add("swiping");
    }
    Object.assign(page.style, front(x));
    if (under) Object.assign(under.style, behind(x));
  }
  function settle(back: boolean, done: () => void) {
    if (!page) return done();
    const to = back ? width : 0;
    const timing = { duration: parseFloat(token("dur-push")) * (0.5 + 0.5 * Math.abs(to - x) / width),
      easing: token(back ? "ease-push" : "ease-settle"), fill: "both" as const };
    reveal = under?.animate([behind(x), behind(to)], timing);
    slide = page.animate([front(x), front(to)], timing);
    slide.onfinish = done;
  }
  function catchSlide() {
    if (!page || !slide) return;
    const at = new DOMMatrix(getComputedStyle(page).transform).m41;
    cancel();
    return at;
  }
  return { clear, paint, settle, catchSlide, settling: () => !!slide };
}
