/**
 * A short line in Chinese, broken only after its punctuation: a browser breaks Chinese anywhere, so
 * 「偷偷投票」 could end one line with 偷 and start the next with 偷. English passes through as it is.
 */
export function Phrases({ children }: { children: string }) {
  const parts = children.match(/[^，。；！？]+[，。；！？]*/g);
  if (!parts || parts.length < 2) return <>{children}</>;
  return (
    <>
      {parts.map((s, i) => (
        <span key={i} style={{ display: "inline-block" }}>
          {s}
        </span>
      ))}
    </>
  );
}
