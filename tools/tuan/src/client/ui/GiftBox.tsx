// 送礼物 (T158): the gift itself, drawn: a box in its paper with a ribbon and a bow, which comes undone. Its colors are the
// shops' (brandStyle) and its ribbon goes with them (styles.css); opened, the bow lets go and the lid flies off.
import type { Wrap } from "../../engine/present";
import { brandStyle } from "./common";

export function GiftBox({ wrap, open = false, small = false }: { wrap: Wrap; open?: boolean; small?: boolean }) {
  return (
    <svg class={small ? "gift-box gift-box-small" : "gift-box"} data-wrap={wrap} data-open={open ? "" : undefined} style={brandStyle(wrap)} viewBox="0 0 200 190" aria-hidden="true" focusable="false">
      <ellipse class="gift-shade" cx="100" cy="179" rx="70" ry="7" />
      <g>
        <rect class="gift-paper" x="36" y="80" width="128" height="98" rx="10" />
        <path class="gift-dots" d="M54 120h.01M72 142h.01M54 162h.01M146 120h.01M128 142h.01M146 162h.01" />
        <rect class="gift-ribbon" x="88" y="80" width="24" height="98" />
        <rect class="gift-under" x="36" y="80" width="128" height="22" />
      </g>
      <g class="gift-lid">
        <rect class="gift-paper gift-over" x="27" y="60" width="146" height="34" rx="9" />
        <rect class="gift-ribbon" x="88" y="60" width="24" height="34" />
        <g class="gift-bow">
          <path class="gift-ribbon" d="M100 61C90 36 62 13 46 24 30 36 52 61 100 61ZM100 61C110 36 138 13 154 24 170 36 148 61 100 61Z" />
          <path class="gift-loop" d="M92 55C82 42 65 31 56 35 49 41 64 54 92 55ZM108 55C118 42 135 31 144 35 151 41 136 54 108 55Z" />
          <rect class="gift-knot" x="87" y="45" width="26" height="20" rx="9" />
        </g>
      </g>
    </svg>
  );
}
