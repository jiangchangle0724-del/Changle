// A photo of the arena as it stands, for the result's poster (poster.ts): the 3D view, when there is one,
// says how to take it (Arena3D), and whoever wants a picture asks here. No 3D: no photo (null).
export type Photographer = (width: number, height: number) => Promise<HTMLCanvasElement | null>;

let photographer: Photographer | null = null;

/** The arena on screen takes the pictures now; the returned function lets go of it. */
export function onPhoto(next: Photographer): () => void {
  photographer = next;
  return () => {
    if (photographer === next) photographer = null;
  };
}

export const photo = (width: number, height: number): Promise<HTMLCanvasElement | null> => (photographer ? photographer(width, height).catch(() => null) : Promise.resolve(null));
