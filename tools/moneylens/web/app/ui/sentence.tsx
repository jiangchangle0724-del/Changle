// A sentence with amounts in it, as its lines and its bold parts go.
import type { ComponentChildren } from "preact";

/**
 * A sentence whose lines end between its parts. Told to keep its words whole (`word-break: keep-all`, styles.css),
 * Safari ends a line at a space and nowhere else, and then cut "$146.13" in two rather than look for a better place. So
 * every mark of a Chinese sentence says that a line may end after it, and an aside in brackets before it, or after.
 */
export const parted = (text: string): ComponentChildren => text.split(/(）?[，。；：、！？]+|）)/).map((part, i) => (i % 2 ? [part, <wbr key={i} />] : part.split(/(?=（)/).map((bit, j) => (j ? [<wbr key={j} />, bit] : bit))));

/** The same with its amounts set apart from its words. */
export const amounts = (text: string): ComponentChildren => text.split(/(-?(?:US|CA)?[$€£¥][\d,]+(?:\.\d+)?)/).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : parted(part)));
