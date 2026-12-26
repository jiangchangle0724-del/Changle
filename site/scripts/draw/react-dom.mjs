// (hooks.mjs hands this to the site's own files in place of React DOM: a sheet that isn't open yet has no place on a drawn page)
export const createPortal = () => null;
export const flushSync = (what) => what();
