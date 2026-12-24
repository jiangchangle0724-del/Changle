import { IOS } from "./screenAnchor";

/**
 * A sheet has gone, or another page has come: what an iPhone paints behind Safari's bar is the page's own colour again
 * (.foot-edge in styles/global.css says how Safari chooses it). By itself it leaves the old one there: it looks for a
 * colour only when something fixed comes or changes its shape, and from what is as big as the screen, like the room's
 * light, it takes none while it has one. So for a frame an edge that says the page's colour stands over everything; then
 * it gets out of the way, and Safari looks once more, at what the page itself has at its foot. (While another sheet is
 * open, that one's own edge says it.)
 */
export function pageAgain() {
  if (!IOS) return;
  const edge = document.createElement("i");
  const seen = (then: () => void) => requestAnimationFrame(() => requestAnimationFrame(then));
  const aside = () => {
    edge.style.width = "1px";
    seen(() => edge.remove());
  };
  edge.className = "foot-edge";
  edge.style.zIndex = "9999";
  if (document.querySelector("body > .sheet-backdrop, dialog[open]")) aside();
  else seen(aside);
  document.body.append(edge);
}
