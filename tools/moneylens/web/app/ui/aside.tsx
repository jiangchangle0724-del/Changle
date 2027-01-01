// Controls that only screens opened later share; common.tsx has those of the first one.
import { getLang } from "../first-words";
import { spaced, svg } from "./common";

/** A bin: taking something out. */
export const IconBin = () =>
  svg(
    20,
    <>
      <path d="M4.5 7h15M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="M6.5 7l.8 11.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9L17.5 7M10.2 11v5M13.8 11v5" />
    </>,
    2,
  );

/** A moment, in the page's language and this device's own time: the day and the time, and the year when it is not this one. */
export function dateText(at: number): string {
  const date = new Date(at);
  return spaced(new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }), month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date));
}

/** The time of day alone, where the day is already said. */
export const timeText = (at: number): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(at));

/** Hand a file made on this device to the browser, then release its temporary URL. */
export function downloadText(text: string, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.hidden = true;
  try {
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Safari on a phone can still be reading the file a moment after the click: let go of it a minute later.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
