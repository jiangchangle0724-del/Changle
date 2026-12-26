import { ART } from "../lib/art";
import { skin } from "../lib/skin";
import type { Skin } from "../shared/season";
import type { Hour } from "./daylight";

/** The room's pictures and where its lanterns hang: for Room.tsx, and for the page's own first picture (scripts/openings.ts). */
type Name = `${"city" | "room" | "clouds" | "bank"}-${Hour}` | "soft" | "soft-dusk" | "soft-day" | "lantern" | "plane";
/** (the room by night keeps the name it had when there was only the night: a page from before may still ask for it) */
export const roomArt = (name: Name) => {
  const worn = name.startsWith("room") && skin();
  return worn ? feastRoom(worn, name.slice(5) as Hour) : `${ART}/tv/${name === "room-night" ? "room" : name}.webp`;
};
/** The room dressed for a feast: a tree by the window (scripts/art/xmas.py), a tall clock and balloons (newyear.py), a kumquat tree and plum blossom (spring.py). */
export const feastRoom = (worn: Skin, hour: Hour) => `/art/${worn}/v1/room${hour === "night" ? "" : `-${hour}`}.webp`;

/** Paper lanterns in front of the window: the middle of each one's paper on the stage, and how wide its picture is. */
export const LANTERNS = [
  [96, 168, 136],
  [214, 70, 98],
  [934, 92, 104],
  [1046, 176, 132],
];

/** The room out of focus, 96 pixels wide, at each hour: written into the page, so there is a room from the first moment (scripts/art/tv.py, window). */
export const BLUR: Record<Hour, string> = {
  night: "data:image/webp;base64,UklGRpgCAABXRUJQVlA4IIwCAABwEACdASpgADYAPpE+mEglo6KhMVYtyLASCUAYTwL6UFZEL4EogRltcaNifSCpHxoq9zYSnh8j3uTEC6XRsSaMHfWyuslmKM85disz27R/be2UHW3JrdgMxWtKky7lAx/iH87MdhnEe07zTglRSrbrxTOlKdNe4SJ/2WeqS5EwCVHnB/6uWlp2xhiAAAD++23UNyJqu+GhpmvCu1U48x+pQCHGWo3rthp2xGh8rXzCXN2NRapDLfP7h/Cv3nUY+0/UDrLHzHl4bR4ziR1c+ivk34OnQL/gkh0OoMdKUdx7m29licuY1JkBFQFCOupEg+4XrcHa8BOSlRHerGP38ZC8K0LFXGheCuc3ag1csF0T4GWq8pCzbKAOVEQX0rMWvbawfjcgsnAd0TyOVMyreoHh/NX9dP9WzcLiK8SChNLkgHGg072lfIgh9JjSsmowmE9p1qAHUiKpKYidcMZrbtvwEqwCNfxNdgUClroc4udnAsZzAoCwlGNerJIfLKQ5L1mlEIuibR9wbY52v/ui7FxyTPjQDMfsFhEouE+lphGQc70Akv7ifRxAOj3qZSNwOYEwETV9krKT2HKBEGlXD65CHkldFKQJiNCyuK+JNamMe0VEpGiQOiUR2nk9iPMLcOEYCCWfw/hXrYfxfcW/YUmR7STlbl7opCYYTHJsBEiCEm3YWJ2zWNqi42N5X4ASKAWv0i9BwhT1/bhmXNOMxYZ7RO91R7WFB3AEeQdPSF8RLKsfFuAx3j4ECsBISUO0h3T2uKD+yMJJXZOhK/FB0udw1GP2238Ou4E2NbTSBvaDwWAihsDRneol+pyBCPKuWCLBfZJNrZp8e03dPxzj6WuHH/KIFr01BpvfrQAA",
  dusk: "data:image/webp;base64,UklGRrACAABXRUJQVlA4IKQCAADwEACdASpgADYAPpE8l0glo6IhMVndyLASCWQAtoQTEmp5IEdv7dyKhRB2kLXrztbi7QAf9JXZGDg+4JJL0fuN9uM9jWN52StTKIoIMe1FsTWStrQBNZk2tiXY3a+H8BaIhXKxH8Zz2wc48XmtzVneK3c/4hZSXdMxHno3yehLt4X2yztmS1tpgTpcYwxkWSAA/vkYadFBpDRzCNLy/a4MOvJUhNH/JNH9qNoPMf4S22DFZbfFWIShq1sdnc23mswV2x3OekBJq4IMA/mqPDUkRWAKyHcPjnILxt+kpE5vTryh0b3uDX/H/iUa2NGUBtN1mhP6vZ7VuIFddEbdkO1vmc71uZyGPYtCpzfQit158L9iHWsCq4rzCn3djUjJMEa3WTsTisXiSIn/NRnLcN/RQ3qt8zsSn4n3Ntz+1JT5m/kCiKdk2U2EQ9Z2EnramMxQL73Lq6HQRtdlc+wHN7IvXVgNJ+faHpeDjKU8zL1MtSOuEqvrvUDwg6cF2DpONKPUrWEGoHrzMJ0qTGm1lct//SczSWuIZO0fWTIoCKFF3mSYa0D4Oeekn+yU2qHZeLRnzfcjhUx07YVmDzaiYMVFFmc9tOmfdCq7K8XnJoWYfgVE/T0tAh/rh4xOcHdeiulQBN2UYyS/6pUdBo0ubrnkLxrkmdZSfTtdHjIMkUwR0WHUbA5gTgNkBL5Gp5T2I7uNvHnU8COmQFT+jFWeN6GYiPZ2L6bCGuqJOgqKXkDvTrb0iN7NfikJ7kwGOhTZ4AVQBmSSHma8UwNuzEXw5KiwV/EPOj07q7V7cPQB05zwL9BddVt6Cc035iI6E0v7KX8igGMCq9K5sRw2ixzutzC4lvqY5jvA7QYl+Do7V4xc0t8s5TxDaFQBwYMzfzdSsD6AAAAA",
  day: "data:image/webp;base64,UklGRjgDAABXRUJQVlA4ICwDAABQEQCdASpgADYAPpE6lkgloyIhMrpNmLASCWYAucvMTNmSh7QUbcbne/R9vN4J2QYUHedgzvMu+ZaKu/pJ0s+k72T1cp2QMbcug02lvfzkSdWuacuZLvuNX0e97u7jKu1vowoqOkUyrNjOWBQA/5RpsQDY3Xa8X3I1DzEziJb2/OxSWVXDuTCtvfgMkdpI2ofHBMAA/vrtNFPwXe0DLXIl1S9KIMra/bKLU21qh+f/xLtgX6TdQ5dgXxo/7W/zBmD4Htv5p8tI10b6b9b6bZ/DzL0OY3Cquo8+8GY+xlPrCg9xByqiZtDeR1S42FV8zvIAgyWBzFCkvB7luJcq8G88gNLpgMDU3MuDRD9RKAHK2XkcugFVYYriXu/Vd5n7M0OzWOM/yvJO3Et+6Yy9JwNpyBHax2Zuz/Af7gg4wwcRkef244pdRMAKY6/gDA9VF3e7pOlGJlezmdz3t/v45oc0X81SE5SsH3eEvuRcpwlX7BSsvjxsCmrs9Wp8gysTkyd+c+X37NdI59wbd3psDE0l9+6Qy0jBbgN5E/GaxK6b06vXAwds1YInyKRTetAWd1sJHZSK8hhdSnIo36DDc4i3B/imQzDqeCeRh7YkXVnduf68iEb8NjC+JTFXBgDGP6ZBtqS26sniliGklNIn7Y9zrzwpVpDl1ZWS0KSBN3gWZwP7y0g5O60uccpDtmAnDhFo5ItcamvvVKpwStEx+3uxL1X0ZDCBlDcI3TOPfWaxUbv0gFi8TNkyzRTOwxgb2AHw+43Lo0+JZh4jUQcKui9TjYaGrzzvNb4bntkA/pHzVDNJ0UGvsQSFIYHqz2U1KleORdo6/IfkCh+HYF+ar+2tM8+sP/KQqjHYDGF1Aj/PIVzUlcy1dgbpiAg4bxjY3u5TkWxP/vEQJChBxFXMNjuhUSvwHKNfzgXn7VG7FEGfUnt+/lV8xG2xhRZXe9UHh7qIYnNNxEWae83EKy6RHhKtlgr5gXtE35bFb46S14u6/fe2TTa1V7P9DuLAE65ERRY6GZ2BRM/TvgPte8wcnBJ4wFf5N4R6fBJT1yMUdzgj347nRwpzP8OgAAAAAA==",
};
