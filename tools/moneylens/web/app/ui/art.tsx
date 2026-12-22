// The wallet as a picture, for the screens before a vault is open: three account cards fanned out behind a white
// front card that carries a month's line, its categories' light and their strip, and no figures (nothing on it is
// anyone's money). Locked, a frosted pane lies over the front card with a lock on it. It is a picture only, hidden
// from screen readers; the first time it is drawn its cards fan out and the line draws itself, except with reduced
// motion (styles.css, `.door-art`).
import { t } from "../first-words";
import { categoryClass } from "./category";
import { smoothPath } from "./line";

/** The categories its light and strip are drawn in, the largest first: as a month might go, and nobody's. */
const PARTS: readonly (readonly [string, number])[] = [["housing", 46], ["groceries", 18], ["dining", 12], ["transport", 9], ["subscriptions", 8], ["shopping", 7]];
/** Where the light falls on the front card (in hundredths of its width and height), and how large each glow is. */
const GLOWS: readonly (readonly [number, number, number])[] = [[88, 16, 44], [70, -6, 28], [104, 62, 30], [58, 30, 20]];
/** A month's running total as a line might draw it, in a box 300 by 70. */
const LINE: readonly (readonly [number, number])[] = [[0, 66], [18, 30], [52, 27], [86, 25], [120, 21], [150, 20], [178, 16], [210, 14], [238, 11], [262, 9]];

/** `small`: for a screen whose form is what matters (opening the vault), so that its field stays above a phone's keyboard. */
export function WalletArt({ locked = false, small = false }: { locked?: boolean; small?: boolean }) {
  const line = smoothPath(LINE);
  const whole = PARTS.reduce((sum, [, share]) => sum + share, 0);
  let left = 0;
  return (
    <div class={`door-art${locked ? " is-locked" : ""}${small ? " is-small" : ""}`} aria-hidden="true">
      <span class="door-card door-card-3 acct-2" />
      <span class="door-card door-card-2 acct-1" />
      <span class="door-card door-card-1 acct-0" />
      <span class="door-front">
        <svg class="door-light" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
          {GLOWS.map(([x, y, r], i) => (
            <circle key={i} class={categoryClass(PARTS[i]![0])} cx={x} cy={y} r={r} />
          ))}
        </svg>
        <span class="door-brand">{t("brand")}</span>
        <svg class="door-line" viewBox="0 0 300 70" preserveAspectRatio="none" focusable="false">
          <path class="door-line-area" d={`${line}L262,70L0,70Z`} />
          <path class="door-line-now" d={line} pathLength={1} />
          <circle class="door-line-dot" cx={262} cy={9} r={4.5} />
        </svg>
        <svg class="door-strip" viewBox="0 0 100 6" preserveAspectRatio="none" focusable="false">
          {PARTS.map(([category, share]) => {
            const x = left;
            left += (share / whole) * 100;
            return <rect key={category} class={categoryClass(category)} x={x} y={0} width={Math.max(0, (share / whole) * 100 - 0.8)} height={6} />;
          })}
        </svg>
        {locked && (
          <span class="door-lock">
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M7 10.5V8a5 5 0 0 1 10 0v2.5M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5ZM12 14.5v2" />
            </svg>
          </span>
        )}
      </span>
    </div>
  );
}
