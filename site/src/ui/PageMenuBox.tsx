import type { SVGProps } from "react";

/** Safari's page menu button, left of the address, as iOS 18 and 26 draw it: a box over two lines. (iOS 27's is three lines, lucide's TextAlignStart; before 18 it was aA.) */
export function PageMenuBox(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="4" y="3.5" width="16" height="8.5" rx="2" />
      <path d="M4 16h16M4 20.5h10.5" />
    </svg>
  );
}
