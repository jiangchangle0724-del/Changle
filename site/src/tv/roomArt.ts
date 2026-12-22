import { ART } from "../lib/art";

/** The room's pictures and where its lanterns hang: for Room.tsx, and for the page's own first picture (scripts/openings.ts). */
export const roomArt = (name: "city" | "room" | "soft" | "lantern") => `${ART}/tv/${name}.webp`;

/** Paper lanterns in front of the window: the middle of each one's paper on the stage, and how wide its picture is. */
export const LANTERNS = [
  [96, 168, 136],
  [214, 70, 98],
  [934, 92, 104],
  [1046, 176, 132],
];

/** The room out of focus, 96 pixels wide: written into the page, so there is a room from the first moment (scripts/art/tv.py, pack). */
export const BLUR = "data:image/webp;base64,UklGRooCAABXRUJQVlA4IH4CAADwDwCdASpgADYAPpU+mEglo6KhMrW9mLASiUAYxwVqQhOljALqQ9EA1EwyLRdGmwDcKbNFrEQ0bLOg+VQ9WFBmEBqKS1xzE6LZX/A11uLEUcKb7HZooKX0ToZvUJm+rhrOva3i+g379TVsDizVg9FVvn4iKaJQJ6Zi1jdTGVV0fAoMbMTvaxAAAP77bdQ3GnLXOhJ/FHux+P272MTY2PRftPCuhzJFel07gdU1cL+whNrCZDR2aiGA/JF71302cxxiBcSYuFULBSBlk3+l8siJ/PT6mCUk/HG7edJjvtdu8X1lRJcn0OqPz1XQRh1yZosmP12VqepXgAj9aoZWb2hTA/l89CuKWdGQUfTZgoguerif5cRYY1M+w8/gAZLQzWyuZLg89EUgZj4U6XaaNmL4Pj2ojEm8Z4oNy47G+9bLnUp5ZrOXS7yQxVj2TwB2VnDEy259bszF/BWG7TqLGLrDNckN4bP4zH6jIFIb939bK1W3Vk8Q5i0612epHRmM686Fz1daELErGQtPxVrwMQJj8aCrwuuaUlYZJPACPpkTGmpZrE6ZOHhxP4SNV6aSfJmkM1ClTL8cOIWHW7M+bj2CqWAffrJxYSFbttMN4ZUmrPbbLdjLSqx1zJfdREnwAFWo0nuerVvSwEU11DknpOZChRr1rHNhtm0IXFVw4krANZeyKpdr3uqihbZkleJ6vENJmbOJz7TkzqXq8sQTDQkbMb3q7s8JgHmD6zVhLAm2DS/CR3FsvWjUAmUG8tEndKi1jG2nupGWblKgoNkfLQf7aNubMPCg/IYqZ6zI6o5YMgR9tzliEfSN4sS8FB+yEcwp5OnNYhgkKpDvOwAAAA==";
