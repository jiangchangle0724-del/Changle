// The page read through a browser's translator (T238): Chrome and Edge, on any phone or computer, take each text of ours out
// and put a <font> with their own words in its place; Safari puts a text of its own there. Preact goes on changing the text it
// drew, which nobody sees any more: how many stayed at 1 with three in the cart, 中文 did nothing, and what was to go in before
// one of them stopped the page.
// So a text that was taken out knows what stands for it: changed, it's back in its own place (and is translated anew); moved,
// taken away or built next to, it's what stands for it that's meant. Fetched once the page is there, before any of them starts.

/** Each text of ours that was taken out, and what was put there for it. */
const stands = new WeakMap<Node, ChildNode>();
/** What stands for it now: that may have been changed for another since. */
function standing(text: Node): ChildNode | undefined {
  let stand = stands.get(text);
  for (let next = stand && stands.get(stand); next; next = stands.get(next)) stand = next;
  return stand;
}

/** Put in or taken out from here since the observer last looked: no translator's doing. */
const byUs = new Set<Node>();

/** It's ours again, wherever it is now. */
function own(text: Node): void {
  stands.delete(text);
  for (const name of ["data", "parentNode", "nextSibling"]) Reflect.deleteProperty(text, name);
}
/** …and where what stood for it is. */
function back(text: Node): void {
  const stand = standing(text);
  own(text);
  if (!stand?.parentNode) return;
  stand.parentNode.replaceChild(text, stand);
  byUs.add(text).add(stand);
}
function taken(text: Text, stand: ChildNode): void {
  stands.set(text, stand);
  Object.defineProperties(text, {
    parentNode: { configurable: true, get: () => standing(text)?.parentNode ?? null },
    nextSibling: { configurable: true, get: () => standing(text)?.nextSibling ?? null },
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
    const next = (before && standing(before)) ?? before;
    // (gone with what a translator put together from several: after all the rest, then, rather than nowhere)
    return insertBefore.call(this, node, next?.parentNode === this ? next : null) as T;
  };
  Node.prototype.removeChild = function <T extends Node>(this: Node, node: T): T {
    const stand = standing(node) ?? node;
    if (stand !== node) {
      own(node);
      byUs.add(stand);
    }
    if (stand.parentNode === this) removeChild.call(this, stand);
    return node;
  };
}

const isText = (node: Node | null | undefined): node is Text => node?.nodeType === Node.TEXT_NODE;
const isStand = (node: Node | null | undefined): node is HTMLElement => node?.nodeName === "FONT";
/** So many texts for texts at once are a translator's. (Preact may put one of its own where another was.) */
const SEVERAL = 3;

new MutationObserver((records) => {
  /** under each, what was taken out and what was put there, in their order */
  const swapped = new Map<Node, { gone: Text[]; came: Text[] }>();
  for (const { target, addedNodes, removedNodes, previousSibling, nextSibling } of records) {
    const under = swapped.get(target) ?? { gone: [], came: [] };
    swapped.set(target, under);
    for (const node of addedNodes) {
      // ("show original": each is put back by whoever took it out)
      if (stands.has(node)) own(node);
      else if (isText(node) && node.parentNode === target && !byUs.has(node)) under.came.push(node);
    }
    for (const text of removedNodes) {
      if (!isText(text) || text.isConnected || stands.has(text) || byUs.has(text)) continue;
      // (one for the other; or put in beside it, and then it's taken out)
      const stand = [addedNodes[0], previousSibling, nextSibling].find(isStand);
      if (!stand) under.gone.push(text);
      else {
        hear();
        taken(text, stand);
      }
    }
  }
  byUs.clear();
  const pairs = [...swapped.values()].flatMap(({ gone, came }) => gone.flatMap((text, at): [Text, Text][] => (came[at] ? [[text, came[at]]] : [])));
  if (!heard && pairs.length < SEVERAL) return;
  if (pairs.length) hear();
  for (const [text, stand] of pairs) taken(text, stand);
}).observe(document.body, { childList: true, subtree: true });

export {};
