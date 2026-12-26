/** iPhone or iPad (an iPad says it's a Mac, with a touch screen). */
export const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Where this phone keeps the button that puts its picture on a TV. */
export const howToMirror = (zh: boolean) =>
  apple()
    ? zh
      ? "从屏幕右上角往下滑，点「屏幕镜像」，选你的电视"
      : "Swipe down from the top right corner, tap Screen Mirroring, pick your TV"
    : zh
      ? "从屏幕顶上往下滑，点「投屏」，选你的电视"
      : "Swipe down from the top, tap Cast or Smart View, pick your TV";
