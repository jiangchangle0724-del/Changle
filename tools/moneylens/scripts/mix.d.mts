/** What to do to each of the app's stylesheets, given all of them, one after the other, in the order they load. */
export function mixer(every: string): (css: string) => string;
