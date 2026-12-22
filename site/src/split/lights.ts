/** Lights thrown up from something worth a cheer (the seal coming down), in everyone's colours: they rise, fall and go out. */
import { reduced } from "../lib/motion";
import { tokenMs } from "../ui/tokenTime";

export function throwLights(from: HTMLElement, tones: number[]) {
  if (reduced() || !from.animate) return;
  const time = tokenMs("--dur-emphasis") * 3;
  const { width } = from.getBoundingClientRect();
  for (let i = 0; i < 30; i++) {
    const light = document.createElement("span");
    light.className = `split-light is-tone-${tones[i % tones.length]}${i % 3 ? "" : " is-long"}`;
    light.setAttribute("aria-hidden", "true");
    from.append(light);
    // (up and out, mostly up, then down past where it began)
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
    const far = width * (0.35 + Math.random() * 0.45);
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
    const turn = (Math.random() - 0.5) * 720;
    const flight = light.animate(
      [
        { transform: "translate(0, 0) scale(0.4)", opacity: 1, easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" },
        { transform: `translate(${x}px, ${y}px) rotate(${turn / 2}deg) scale(1)`, opacity: 1, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.8, 0.5)" },
        { transform: `translate(${x * 1.25}px, ${y + width * 0.7}px) rotate(${turn}deg) scale(0.7)`, opacity: 0 },
      ],
      { duration: time * (0.75 + Math.random() * 0.5), fill: "both" },
    );
    const over = () => light.remove();
    flight.finished.then(over, over);
  }
}
