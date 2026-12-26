// (hooks.mjs hands this to the site's own files in place of React)
import React from "react";
export * from "react";
export default React;
/** What a page subscribes to in a browser is read once. */
export const useSyncExternalStore = (_, now, onServer) => (onServer ?? now)();
/** A part that is a file of its own: page.ts waits for those that are on their way. */
export const coming = new Set();
export const lazy = (load) =>
  React.lazy(() => {
    const file = load();
    coming.add(file);
    const here = () => coming.delete(file);
    file.then(here, here);
    return file;
  });
