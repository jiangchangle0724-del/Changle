// The way back to changle.ca's front page: the same house and word at the top left of every game and tool
// there (Steve, 2026-12-22; site/src/ui/HallButton.tsx in this repository, lucide's house).
import { tr } from "./common";

export function Hall({ cls = "chip" }: { cls?: string }) {
  return (
    <a class={`${cls} hall`} href="/" target="_top" aria-label={tr("回大厅", "Back to changle.ca's home page")}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </svg>
      <span>{tr("大厅", "Home")}</span>
    </a>
  );
}
