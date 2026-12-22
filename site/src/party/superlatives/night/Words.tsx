import { partsOf } from "../words";

/** A title that breaks between words and not inside one (words.ts). */
export function Words({ children }: { children: string }) {
  const parts = partsOf(children);
  if (!parts || parts.length < 2) return <>{children}</>;
  return (
    <>
      {parts.map((p, i) => (
        <span key={i} className="aw-word">
          {p}
        </span>
      ))}
    </>
  );
}
