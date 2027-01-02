// The page read through a browser's translator (T238): Chrome and Edge, on any phone or computer, take each text of ours out
// and put a <font> with their own words in its place. Preact goes on changing the text it drew, which nobody sees any more:
// how many stayed at 1 with three in the cart, 中文 did nothing, and what was to go in before one of them stopped the page.
// So a text that was taken out knows what stands for it: changed, it's back in its own place (and is translated anew); moved,
// taken away or built next to, it's what stands for it that's meant. Fetched once the page is there, before any of them starts.

/** Each text of ours that was taken out, and what stands for it. */
const stands = new WeakMap<Node, ChildNode>();

/** It's ours again, wherever it is now. */
function own(text: Node): void {
  stands.delete(text);
  for (const name of ["data", "parentNode", "nextSibling"]) Reflect.deleteProperty(text, name);
}
/** …and where what stood for it is. */
function back(text: Node): void {
  const stand = stands.get(text);
  own(text);
  stand?.parentNode?.replaceChild(text, stand);
}
function taken(text: Text, stand: ChildNode): void {
  stands.set(text, stand);
  Object.defineProperties(text, {
    parentNode: { configurable: true, get: () => stand.parentNode },
    nextSibling: { configurable: true, get: () => stand.nextSibling },
    data: {
      configurable: true,
      get: () => text.nodeValue,
      set: (words: string) => {
        back(text);
        text.nodeValue = words;
      },
    },
  });
}

let heard = false;
/** What Preact asks of the page, asked of what's there. (Nobody's page is touched before one of these is at work.) */
function hear(): void {
  if (heard) return;
  heard = true;
  const { insertBefore, removeChild } = Node.prototype;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, before: Node | null): T {
    if (stands.has(node)) back(node);
    const next = (before && stands.get(before)) ?? before;
    // (gone with what a translator put together from several: after all the rest, then, rather than nowhere)
    return insertBefore.call(this, node, next?.parentNode === this ? next : null) as T;
  };
  Node.prototype.removeChild = function <T extends Node>(this: Node, node: T): T {
    const stand = stands.get(node) ?? node;
    if (stand !== node) own(node);
    if (stand.parentNode === this) removeChild.call(this, stand);
    return node;
  };
}

const isText = (node: Node | undefined): node is Text => node?.nodeType === Node.TEXT_NODE;
const isStand = (node: Node | null | undefined): node is HTMLElement => node?.nodeName === "FONT";

new MutationObserver((records) => {
  for (const { addedNodes, removedNodes, previousSibling, nextSibling } of records) {
    // ("show original": each is put back by whoever took it out)
    for (const node of addedNodes) if (stands.has(node)) own(node);
    const [text] = removedNodes;
    if (!isText(text) || text.isConnected || stands.has(text)) continue;
    // (one for the other; or put in beside it, and then it's taken out)
    const stand = [addedNodes[0], previousSibling, nextSibling].find(isStand);
    if (!stand) continue;
    hear();
    taken(text, stand);
  }
}).observe(document.body, { childList: true, subtree: true });

export {};
