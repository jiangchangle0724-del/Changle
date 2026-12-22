const WHEEL = Array.from("0123456789").join("\n");

/** Figures that roll to their next value like a till's, each digit on a wheel of its own. A screen reader hears the number once. */
export function Roll({ text }: { text: string }) {
  const n = text.length;
  return (
    <span className="roll">
      <span className="ui-visually-hidden">{text}</span>
      <span aria-hidden="true">
        {Array.from(text, (c, i) =>
          // (counted from the right, so the cents stay the cents as the number grows)
          c >= "0" && c <= "9" ? (
            <span key={n - i} className="roll-digit">
              <span style={{ transform: `translateY(${-Number(c)}0%)` }}>{WHEEL}</span>
            </span>
          ) : (
            <span key={`${n - i}${c}`}>{c}</span>
          ),
        )}
      </span>
    </span>
  );
}
