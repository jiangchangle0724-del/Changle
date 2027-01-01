import { bringPlaces } from "../../../src/app/local";

/**
 * The cities' lists of shops (src/app/local.ts), asked for once: a screen that is up by then is drawn again with them
 * (`useRates`, room.ts). Where they do not come, they are asked for again the next time.
 */
let coming: Promise<void> | undefined;
export const placesSoon = (): Promise<void> => (coming ??= bringPlaces().then((came) => { if (came) dispatchEvent(new Event("rates")); }).catch(() => { coming = undefined; }));
