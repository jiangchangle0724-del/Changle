// Just enough of a page for the words' modules to load in Node (voice-lines.ts).
const el = () => ({ addEventListener() {}, append() {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, style: {}, lang: "" });
const g = globalThis as Record<string, unknown>;
g.document ??= { documentElement: el(), createElement: el, createTextNode: el, addEventListener() {} };
g.window ??= globalThis;
g.location ??= { search: "", href: "https://changle.ca/party/screen", protocol: "https:", host: "changle.ca", pathname: "/party/screen", hash: "" };
g.localStorage ??= { getItem: () => null, setItem() {} };
export {};
