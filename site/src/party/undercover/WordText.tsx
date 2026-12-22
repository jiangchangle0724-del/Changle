import { cut } from "./fit";

/** A word as it's set on a card: a long Chinese one breaks between the words in it, or not at all (`.uc-cut`, games/Undercover.css). */
export function WordText({ children }: { children: string }) {
  const lines = cut(children);
  if (!lines) return <>{children}</>;
  return (
    <span className="uc-cut">
      {lines[0]}
      {lines[1] && (
        <>
          <wbr />
          {lines[1]}
        </>
      )}
    </span>
  );
}
