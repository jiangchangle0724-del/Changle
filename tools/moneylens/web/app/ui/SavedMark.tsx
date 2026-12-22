/** Kept, filed or sent: a tick that draws itself, as the month's line does. What it means is said beside it. */
export const SavedMark = () => (
  <span class="saved-mark" aria-hidden="true">
    <svg viewBox="0 0 48 48" focusable="false">
      <circle class="saved-ring" cx={24} cy={24} r={20} pathLength={1} />
      <path class="saved-tick" d="M15 24.5l6.5 6.5L33.5 18" pathLength={1} />
    </svg>
  </span>
);
