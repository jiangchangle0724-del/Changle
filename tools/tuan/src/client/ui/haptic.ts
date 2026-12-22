// A tick under the finger when something goes into the cart, comes out, or is picked, as a phone's own
// controls give. Android has an API for it; iPhone's Safari has none, but gives one when a switch
// (<input type="checkbox" switch>, iOS 17.4) is thrown, so an unseen one is thrown by its label.
// Where neither is there, nothing happens. Never on its own: only from the tap that asked for it.
let label: HTMLLabelElement | null = null;

export function tick(): void {
  if (navigator.webdriver) return;
  try {
    if (navigator.vibrate) {
      navigator.vibrate(8);
      return;
    }
    if (!label) {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      // (a browser that doesn't know the switch has nothing to throw)
      if (!("switch" in input)) return;
      label = document.createElement("label");
      label.className = "haptic";
      label.setAttribute("aria-hidden", "true");
      input.tabIndex = -1;
      label.append(input);
      document.body.append(label);
    }
    label.click();
  } catch {
    // (a browser that won't: the tap has done its work already)
  }
}
