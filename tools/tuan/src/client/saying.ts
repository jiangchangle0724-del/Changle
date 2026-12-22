// 商家的话，两种语言 (T82, src/engine/words.ts): wherever a buyer's page puts a merchant's words, as they are or in a
// name for a screen reader, the reader sees them in their own language. One place does it for every page: each
// piece of text about to be drawn that is a merchant's (an answer brought its translation: `said`, i18n.ts) is
// drawn translated. So a page passes names around, compares them and sends them back as the merchant wrote them,
// and never has to think of it. Only words put together into a longer line (`${name} ×2`, a list joined with
// commas) are said by whoever puts them together. What someone types is never touched: a field's value isn't text.
import { Fragment, options } from "preact";
import { hearSaying } from "./api";
import { learn, said } from "./i18n";

hearSaying(learn);

const SPOKEN = ["aria-label", "alt", "title", "placeholder"] as const;
const before = options.vnode;

options.vnode = (node) => {
  const drawn = typeof node.type === "string";
  const props = node.props as Record<string, unknown>;
  // (translate="no": the merchant's own words, on purpose)
  if ((drawn && props.translate !== false) || node.type === Fragment) {
    const { children } = props;
    if (typeof children === "string") props.children = said(children);
    else if (Array.isArray(children)) {
      children.forEach((child, at) => {
        if (typeof child !== "string") return;
        const is = said(child);
        if (is === child) return;
        // (the list may be the page's own: a copy takes the change)
        if (props.children === children) props.children = [...children];
        (props.children as unknown[])[at] = is;
      });
    }
    if (drawn) for (const name of SPOKEN) if (typeof props[name] === "string") props[name] = said(props[name]);
  }
  before?.(node);
};
