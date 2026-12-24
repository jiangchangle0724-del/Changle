// What PDF.js takes for granted and a phone some years old does not have. The page's half of it and the worker each take
// this first; its build for browsers that are not the newest fills in the rest by itself. (iOS has it since 17.4. Without
// it every PDF was called damaged there, and an iPhone 8 or X never gets past 16.)
type Resolvers = { promise: Promise<unknown>; resolve: (value: unknown) => void; reject: (why?: unknown) => void };

(Promise as { withResolvers?: () => Resolvers }).withResolvers ??= () => {
  let resolve!: Resolvers["resolve"], reject!: Resolvers["reject"];
  const promise = new Promise<unknown>((yes, no) => ((resolve = yes), (reject = no)));
  return { promise, resolve, reject };
};
export {};
