export type RenderQuality = "high" | "balanced" | "efficient";

export interface RenderQualityState {
  level: RenderQuality;
  slowWindows: number;
  fastWindows: number;
  /** how many times a step up was too much and taken straight back: each doubles the wait before the next */
  setbacks?: number;
  /** windows since the last step up (a step down this soon after it is a setback) */
  sinceClimb?: number;
}

export const INITIAL_RENDER_QUALITY: RenderQualityState = {
  level: "high",
  slowWindows: 0,
  fastWindows: 0,
  setbacks: 0,
  sinceClimb: Infinity
};

/** fast windows (a second each) before a step up; doubled by every setback, up to sixteen times */
const CLIMB_WINDOWS = 5;
/** a step down within this many windows of a step up: the higher level was too much for this chip */
const SETBACK_WITHIN = 6;
const climbWindows = (setbacks: number) => CLIMB_WINDOWS * 2 ** Math.min(4, setbacks);

// (a phone's own density is 3: 1.65 drew the crowd soft, so the top tier is nearer the screen's own)
const PIXEL_RATIO_CAP: Record<RenderQuality, number> = {
  high: 2.25,
  balanced: 1.6,
  efficient: 1.15
};

/**
 * The most pixels the 3D picture is drawn at, whatever the screen's size: past it the picture is
 * drawn smaller and the browser scales it up (the words over it are the page's, and stay sharp).
 * Measured on the owner's computer, 2026-12-12 (a laptop chip's built-in graphics, the big screen's
 * page at the lowest quality): 6 ms a frame and 6 ms more for every million pixels. A density cap
 * alone never shrinks a big screen's picture, its density is 1: a 4K television's 8 million pixels,
 * or an ultrawide monitor's 4, ran at 17 to 30 frames a second however far the quality dropped. So:
 * a 1080p picture's pixels at the top (every phone's fit under it, and a 1080p television's), a
 * 720p picture's at the bottom.
 */
const PIXEL_BUDGET: Record<RenderQuality, number> = {
  high: 2_200_000,
  balanced: 1_500_000,
  efficient: 1_000_000
};

export function percentile95(samples: readonly number[]): number {
  const sorted = samples.filter((value) => Number.isFinite(value) && value >= 0).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  return sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)];
}

/**
 * How many of the screen's own pixels the picture is drawn at, each way: the device's density, capped
 * by the quality, and by the quality's pixel budget for a picture `width` by `height` CSS pixels (below
 * 1 on a big screen: drawn smaller, scaled up).
 */
export function pixelRatioForQuality(devicePixelRatio: number, quality: RenderQuality, width = 0, height = 0): number {
  const deviceRatio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const capped = Math.min(deviceRatio, PIXEL_RATIO_CAP[quality]);
  const area = width * height;
  if (!Number.isFinite(area) || area <= 0) return capped;
  return Math.min(capped, Math.sqrt(PIXEL_BUDGET[quality] / area));
}

/**
 * The quality after another window of frames (their 95th percentile, ms). Down a level after two
 * slow windows, straight to the bottom on a stall; up a level after five fast ones. A step up that
 * has to be taken back within a few windows was too much for this chip: each such setback doubles
 * the wait before the next try (5, 10, 20, 40, 80 windows), so a screen on the edge between two
 * levels settles on the lower one, where before it went up and down every few seconds, a hitch each
 * time.
 */
export function observeRenderQuality(state: RenderQualityState, p95FrameMs: number): RenderQualityState {
  if (!Number.isFinite(p95FrameMs) || p95FrameMs < 0) return state;
  const setbacks = state.setbacks ?? 0;
  const sinceClimb = (state.sinceClimb ?? Infinity) + 1;
  /** a step down: a setback when it comes this soon after a step up */
  const down = (level: RenderQuality): RenderQualityState => ({
    level,
    slowWindows: 0,
    fastWindows: 0,
    setbacks: level !== state.level && sinceClimb <= SETBACK_WITHIN ? setbacks + 1 : setbacks,
    sinceClimb: Infinity
  });

  if (p95FrameMs >= 36) return down("efficient");

  if (p95FrameMs > 23) {
    const slowWindows = state.slowWindows + 1;
    if (slowWindows < 2 || state.level === "efficient") {
      return { level: state.level, slowWindows, fastWindows: 0, setbacks, sinceClimb };
    }
    return down(state.level === "high" ? "balanced" : "efficient");
  }

  if (p95FrameMs < 18) {
    const fastWindows = state.fastWindows + 1;
    if (fastWindows < climbWindows(setbacks) || state.level === "high") {
      return { level: state.level, slowWindows: 0, fastWindows, setbacks, sinceClimb };
    }
    return {
      level: state.level === "efficient" ? "balanced" : "high",
      slowWindows: 0,
      fastWindows: 0,
      setbacks,
      sinceClimb: 0
    };
  }

  return { level: state.level, slowWindows: 0, fastWindows: 0, setbacks, sinceClimb };
}
