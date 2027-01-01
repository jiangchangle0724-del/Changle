// What the pages use that an iPhone before iOS 15.4 and a browser of 2021 haven't got (T219): the last of a list, and whether
// a thing has a name of its own. First in both apps (main.tsx, my.tsx), before anything asks for them.
if (![].at) {
  Object.defineProperty(Array.prototype, "at", {
    configurable: true,
    writable: true,
    value(this: unknown[], n: number) {
      return this[n < 0 ? this.length + n : n];
    },
  });
}
Object.hasOwn ??= (of, name) => Object.prototype.hasOwnProperty.call(of, name);

export {};
