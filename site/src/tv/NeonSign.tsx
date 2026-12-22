/** How wide a name is, in ems of the neon's letters: a Chinese character is one, a Latin letter about three quarters. */
export const ems = (s: string) => [...s].reduce((n, ch) => n + (/[⺀-￯]/.test(ch) ? 1.04 : ch === " " ? 0.36 : /[A-Z]/.test(ch) ? 0.84 : 0.7), 0);

/** The size its letters have to be for a name to fit the sign. */
export const neonSize = (name: string) => Math.min(76, Math.round(720 / Math.max(1, ems(name))));

/**
 * The neon sign hanging in the room's window: the game the table has stopped at. While the table turns
 * the names run through it, dim; when it stops, the tubes stutter on.
 */
export function NeonSign({ name, sub, lit }: { name: string; sub?: string; lit: boolean }) {
  return (
    <div className={`tv-neon ${lit ? "is-lit" : ""}`}>
      <i className="tv-neon-wire" />
      <i className="tv-neon-wire is-right" />
      <h2 key={`${name}${lit}`} style={{ fontSize: neonSize(name) }}>
        {name}
      </h2>
      {sub && <p key={sub}>{sub}</p>}
    </div>
  );
}
